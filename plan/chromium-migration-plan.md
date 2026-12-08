# T-Insider: Migration from JavaFX to Chromium (Electron + Vite + React + HTML/CSS)

## 1. Background & Motivation
The current T-Insider desktop application uses JavaFX and embedded JediTerm (Swing) for its user interface. The goal is to completely eliminate JavaFX and all Java UI components, replacing them with a modern Chromium-based HTML/CSS frontend hosted in Electron with a Vite + React + TypeScript single-page application.

The Java runtime is retained strictly as a headless backend daemon, continuing to leverage its battle-tested, high-performance SSH engine (Apache MINA SSHD with modern Ed25519 cryptography), local pseudo-terminal engine (Pty4j for Windows CMD, PowerShell, Git Bash, WSL), and JSON storage management.

---

## 2. Target Architecture Overview

```
┌────────────────────────────────────────────────────────┐
│                   Electron Shell                       │
│  - Native frameless window, titlebar controls          │
│  - Child process manager (spawns/monitors Java backend)│
└──────────────────────────┬─────────────────────────────┘
                           │ Loads
┌──────────────────────────▼─────────────────────────────┐
│       Chromium Frontend (Vite + React + TS)            │
│  - Pure HTML5 / CSS3 (Space Blue dark theme)           │
│  - Terminal Emulator: @xterm/xterm + addons            │
│  - Split Pane Workspace (horizontal & vertical splits) │
│  - Dashboards: Connections, Hosts, Snippets, Terminals │
│  - Sidebar drawer, Top toolbar, Settings dialogs       │
└──────────────────────────┬─────────────────────────────┘
                           │ HTTP REST (Configs/CRUD)
                           │ WebSocket (Bidirectional PTY/SSH)
┌──────────────────────────▼─────────────────────────────┐
│          Headless Java Backend (Java 21)               │
│  - Embedded HTTP & WebSocket Server (Javalin / Jetty)  │
│  - TerminalSessionManager (PTY & SSH streams)          │
│  - StorageManager (hosts, snippets, highlights, themes)│
│  - Apache MINA SSHD (SSH client)                       │
│  - Pty4J (Local Windows/Linux PTYs)                    │
└────────────────────────────────────────────────────────┘
```

---

## 3. Phased Implementation Plan

### Phase 1: Java Backend Transformation (Headless Server)
1. **Dependency Updates (`pom.xml`)**:
   - Add Javalin (`io.javalin:javalin`) with embedded Jetty WebSocket support or Undertow.
   - Retain: `pty4j`, `sshd-core`, `bcprov-jdk18on`, `eddsa`, `gson`, `slf4j`.
   - Prepare to remove JavaFX (`javafx-controls`, `javafx-fxml`, `javafx-swing`) and JediTerm once the headless server is fully operational.
2. **REST Endpoints for Configuration & CRUD**:
   - `GET /api/status` - Health check & backend ready signal.
   - `GET /api/shells` - Detect available local shells (`cmd`, `powershell`, `bash`, `wsl`).
   - `GET /api/hosts`, `POST /api/hosts`, `DELETE /api/hosts/{id}` - Host profiles CRUD.
   - `GET /api/snippets`, `POST /api/snippets`, `DELETE /api/snippets/{id}` - Snippets & Packages CRUD.
   - `GET /api/highlights`, `POST /api/highlights`, `DELETE /api/highlights/{id}` - Word/Regex Highlights CRUD.
   - `GET /api/themes` - Available terminal and UI themes.
   - `GET /api/settings`, `POST /api/settings` - Global settings.
3. **WebSocket Terminal Bridge (`/ws/terminal/{sessionId}`)**:
   - Manages bi-directional binary/text streaming between `xterm.js` and active PTY/SSH channels.
   - Protocol messages:
     - `connect`: { type: 'local' | 'ssh', shell: string, hostProfileId?: string }
     - `input`: Keystrokes/data from frontend -> PTY/SSH stdin.
     - `output`: Streamed data from PTY/SSH stdout -> frontend.
     - `resize`: { cols: number, rows: number } -> PTY/SSH window resize.
     - `disconnect`: Terminate session and cleanup resources.
4. **Headless Launcher (`com.tinsider.Launcher`)**:
   - Refactor entry point to start the headless server on a dynamic or configurable port (defaulting to e.g. `8765`).
   - Emit startup status and assigned port to stdout for Electron handshake.

---

### Phase 2: Frontend Single Page Application (`frontend/`)
1. **Initialize Vite + React + TypeScript Project**:
   - Setup project structure under `frontend/`.
   - Configure `@xterm/xterm`, `@xterm/addon-fit`, `@xterm/addon-search`, `@xterm/addon-webgl`.
   - Lucide icons or Codicons for sleek modern styling.
2. **Theme & CSS System**:
   - Port T-Insider's signature dark aesthetic (`#090F22` background, `#161B30` panels, `#00adb5` accents, `#e2e8f0` text) into pure CSS variables.
   - Responsive layouts using CSS Flexbox and Grid.
3. **API Client & WebSocket Manager**:
   - Strongly-typed TypeScript client for REST endpoints.
   - Resilient WebSocket client with automatic reconnection and session handling.

---

### Phase 3: Terminal Workspace & Core Terminal Engine
1. **Xterm Component (`XtermView`)**:
   - Implements `@xterm/xterm` with automatic resizing via `FitAddon`.
   - Custom theme mapping from T-Insider themes.
   - Live word and regex highlighting support matching user-defined packages.
2. **Split Workspace Layout**:
   - Multi-tab support for different sessions and workspaces.
   - Horizontal and vertical splitting with draggable split dividers (replicating `TerminalSplitPane`).
   - Tab switching, reordering, and close handling.
3. **Toolbar & Quick Host Selector**:
   - Searchable host dropdown for fast SSH connection launch.
   - Quick local terminal launcher buttons (CMD, PowerShell, Git Bash).
   - Split horizontally / vertically buttons.

---

### Phase 4: Dashboards, Sidebar & Modals
1. **Navigation Rail & Sidebar**:
   - Slim vertical rail for switching between Dashboard, Active Terminals, and Settings.
   - Collapsible sidebar drawer for Snippets (with one-click "send to active terminal" or "auto-enter") and Highlights toggle.
2. **Dashboard Views**:
   - **Connections Dashboard**: Active terminal sessions table with quick disconnect/focus.
   - **Hosts Dashboard**: Grid/list of saved SSH host profiles with search, filter, Add/Edit/Delete dialogs.
   - **Snippets Dashboard**: Snippets grouped by packages, with Add/Edit/Delete dialogs and search.
   - **Terminals Dashboard**: System shell launchpad.
   - **Highlights Dashboard**: Color rule management, regex vs literal word toggle, color picker.
3. **Modals & Dialogs**:
   - Host Profile modal (hostname, port, username, password/key auth, tags).
   - Snippet modal (name, command, package selector).
   - Highlight modal (pattern, regex, color hex, package).
   - Settings & Theme modal.

---

### Phase 5: Electron Shell Integration & Launch Scripts
1. **Electron Main Process (`electron/main.ts`)**:
   - Frameless, native-feeling window with custom titlebar.
   - Backend lifecycle manager: Spawns the Java backend process (via `mvnw` or portable JDK `java.exe`), verifies health check on `/api/status`, and terminates the Java daemon gracefully when Electron closes.
2. **Build & Package Scripts**:
   - `npm run dev`: Concurrently runs Java backend, Vite dev server, and Electron with live reload.
   - `npm run build`: Builds Vite SPA to `dist/`, packages Electron app.
3. **Update Launcher Scripts (`tinsider.cmd`, `tinsider.sh`)**:
   - Update scripts to launch the Electron + Java application seamlessly on Windows and Linux.

---

### Phase 6: JavaFX Cleanup & Verification
1. Remove all legacy JavaFX classes under `src/main/java/com/tinsider/ui/`.
2. Remove JavaFX dependencies and plugins from `pom.xml`.
3. Verify all features:
   - Local terminal execution (CMD, PowerShell, Bash).
   - SSH terminal execution and key verification.
   - Split panes and tab drag-and-drop.
   - Snippets execution and auto-enter.
   - Live word/regex highlighting.
   - Host profiles and config persistence.

---

## 4. Verification & Testing
1. **Backend Integration Tests**:
   - REST API tests verifying JSON storage persistence for hosts, snippets, highlights.
   - WebSocket streaming test verifying PTY output transmission.
2. **Frontend UI Tests**:
   - Component rendering tests for dashboards and modals.
   - Terminal input/output latency and resize handling tests.
3. **End-to-End Test**:
   - Launch application via `tinsider.cmd`.
   - Confirm Electron window renders with zero JavaFX dependencies.
   - Connect to local shell, type commands, split pane, execute snippet, verify highlighting.
