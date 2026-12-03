# T-insider: Architecture & Developer Guide

T-insider is a modern multi-pane terminal emulation and SSH client application designed with a high-performance **headless Java 21 backend** and a sleek **Chromium-based HTML5 / CSS3 / React frontend**.

---

## 1. Architecture Overview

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
│  - Embedded HTTP & WebSocket Server (Javalin 6)        │
│  - TerminalManager (PTY & SSH streams)                 │
│  - StorageManager (hosts, snippets, highlights, themes)│
│  - Apache MINA SSHD (SSH client)                       │
│  - Pty4J (Local Windows/Linux PTYs)                    │
└────────────────────────────────────────────────────────┘
```

---

## 2. Technology Stack

| Layer | Technology | Purpose |
|:------|:-----------|:--------|
| **Frontend UI** | HTML5, CSS3, React 18, TypeScript, Vite | Modern Chromium-rendered single page application with signature Space Blue styling. |
| **Terminal Engine** | `@xterm/xterm` (v5.5.0) + Addons | High-performance WebGL/Canvas terminal emulation with live regex/word color highlighting. |
| **Desktop Container** | Electron (v30+) / Chromium App Mode | Frameless desktop window with native window controls and process management. |
| **Headless Backend** | Java 21 (LTS) | Headless daemon managing SSH tunnels, local processes, and JSON storage. |
| **Server Framework** | Javalin 6 (`io.javalin`) | Ultra-lightweight embedded HTTP REST & WebSocket server. |
| **Local PTY Spawning** | JetBrains Pty4J (0.12.13) | Local terminal processes (PowerShell, CMD, Git Bash, WSL on Windows; Bash/Zsh on Linux/Mac). |
| **SSH Client Core** | Apache MINA SSHD (2.13.0) | High-performance SSH client with keepalive heartbeats and terminal channel streaming. |
| **Cryptography** | BouncyCastle & I2P EdDSA | Modern Ed25519 OpenSSH host keys, RSA, ECDSA, and PEM parsing. |
| **Configuration & Storage** | Google Gson (2.10.1) | JSON persistence in `config/*.json`. |

---

## 3. Quick Start & Execution

### Option A: Standard Launcher (One-Click)
- **Windows:** Double-click `tinsider.cmd`
- **Linux/macOS:** Run `./tinsider.sh`

The launcher automatically:
1. Detects or sets up Java 21.
2. Starts the headless backend daemon at `http://localhost:8765`.
3. Opens the Chromium UI via Electron (or Edge/Chrome App Mode as native desktop window).

### Option B: Developer Mode (Full Live Reload)
To run with live Vite HMR (Hot Module Replacement):
```bash
# Install frontend dependencies
npm install

# Run backend, frontend dev server, and Electron concurrently
npm run dev
```

### Option C: Build for Production
```bash
# Build Vite frontend into dist/
npm run build:frontend

# Compile Java backend
npm run build:backend
```

---

## 4. Key Application Features

### 1. Multi-Tab & Recursive Split Workspace
- Supports infinite horizontal and vertical terminal splitting.
- Visual draggable dividers for customizable multi-terminal layouts.
- Dedicated title bar per terminal pane with 1-click split and close controls.

### 2. High-Performance Web Terminal (`xterm.js`)
- Standard WebGL & Canvas hardware-accelerated terminal emulation.
- Crisp font rendering with JetBrains Mono, Cascadia Code, and Consolas fallbacks.
- Native ANSI-256 color palettes and UTF-8 encoding.

### 3. SSH Client & Modern Cryptography
- Powered by **Apache MINA SSHD** on Java 21 backend.
- 15-second keepalive heartbeats preventing timeout disconnects.
- Ed25519 OpenSSH host keys, RSA, ECDSA, and password authentication.

### 4. Local System Shells (PTY)
- Auto-detects available system shells: PowerShell, Command Prompt, Git Bash, WSL.
- Direct bidirectional streaming between native PTY processes and the browser over WebSockets.

### 5. Interactive Snippet Management
- Command snippet library grouped by custom packages.
- 1-click execution into the active terminal session or clipboard copy.
- Search and filter command templates on the fly.

### 6. Real-Time Word & Regex Highlighting
- Live word and regular expression matching with custom hex colors.
- Color preview tags, case-sensitivity toggles, and package grouping.

### 7. SSH Host Profiles Manager
- Quick-connect host database supporting customizable SSH targets, credentials, custom ports, and key files.
- Quick search across host profiles, IPs, usernames, and tags.

---

## 5. Local Shell Requirements (Windows)

For **Bash** to be detected and available as a local shell option on Windows, it must be installed in one of the following locations:
1. **System-wide Git Bash**: Installed at `C:\Program Files\Git\bin\bash.exe` or `C:\Program Files (x86)\Git\bin\bash.exe`.
2. **User-local Git Bash**: Installed at `%USERPROFILE%\AppData\Local\Programs\Git\bin\bash.exe`.
3. **System Environment PATH**: If `bash.exe` or `git.exe` is in your `PATH`.
4. **WSL (Windows Subsystem for Linux)**: WSL's Bash available at `C:\Windows\System32\bash.exe`.

