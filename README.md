# T-Insider

T-Insider is a desktop SSH client and multi-pane terminal workspace. It pairs a **headless Java 21 backend**
(SSH, local shells, storage) with a **Chromium-based UI** built with React and TypeScript, packaged as an
**Electron** desktop app.

- Tabbed terminals with recursive split panes and drag & drop
- Local shells (PowerShell, Command Prompt, Git Bash, WSL) and SSH sessions
- Saved hosts, command snippets and live word/regex highlighting
- Bundled colour themes, applied to the whole UI

> The app always opens in its own Electron window. The backend is also reachable at
> `http://localhost:8765`, but you have to open that address in a browser yourself.

---

## 1. Quick start

### Requirements

| Requirement | Notes |
|:------------|:------|
| **Node.js 18+** (with npm; an LTS release, 18 to 22, is the best tested) | Needed for Electron and the frontend build. If it is missing, the splash screen shows a download link and instructions, and continues once you click *Check Again*. <https://nodejs.org> |
| **Java 21+** | Optional. If no suitable JDK is found, the launcher downloads a portable JDK 21 into `.jdks/`. |
| **Git** | Optional. Only used by the auto-updater (see [Updates](#6-updates)). |

### Run it

- **Windows:** double-click `tinsider.cmd` (or the `T-Insider` shortcut).
- **Linux / macOS:** run `./tinsider.sh`.

On the **first launch** the launcher sets everything up for you:

1. Finds Java 21, or downloads a portable JDK 21 into `.jdks/`.
2. Runs `npm install` for the Electron shell and the frontend (`node_modules/`, `frontend/node_modules/`).
3. Builds the frontend into `frontend/dist/` if it is missing.
4. Starts the backend on port `8765`, then opens the Electron window.

On Windows a splash screen shows the progress of each step, including a progress bar while the JDK and the
app dependencies download. The first launch can take a few minutes (Electron alone is about 100 MB);
later launches start in seconds. Setup output is written to `logs/`.

There is deliberately **no browser fallback**: if Electron cannot be installed, the launcher stops with an error
and points you to `logs/npm-install.log`.

When you close the app window, Electron also stops the backend, so no Java process is left running.

---

## 2. Features

### Workspace
- **Tabs** with a consistent width that shrinks as more are opened, drag to reorder, close buttons that react to hover.
- **Recursive split panes**, horizontal and vertical, with draggable dividers.
- **Split placeholder:** *Split* opens an empty pane with **Drop Tab Here** and a **Duplicate Session** button that
  starts a copy of the pane you split from. Drop another tab onto it to move that tab in.
- **Drag & drop:** drag a tab onto the edge of a pane to split and move it there.
- **Pane header** buttons (rename, split, close) appear only while the cursor is over the terminal.
- **Temporary rename:** double-click a pane title, or use the pencil button or the header right-click menu
  (*Rename* / *Reset to Original Name*). The tab name is unchanged.
- **(+) tab button** opens the shell or host currently selected in the toolbar dropdown.
- The cursor is focused automatically when you return from the dashboard or paste a snippet.

### Terminals
- `@xterm/xterm` with fit and search addons, UTF-8 and ANSI-256 colours.
- Local PTY sessions through Pty4J. SSH through Apache MINA SSHD with 15-second keepalives, password and key
  authentication, and Ed25519, RSA and ECDSA keys.
- Quiet terminals stay open: the UI pings the backend every 15 seconds and WebSockets have a 12-hour idle timeout.

### Dashboards
- **Access Points:** *Local Terminals* and *Remote Connections* panels, each card with a Connect button.
  **Add** creates a host; right-click a host for Edit / Delete (disabled on local terminals).
- **Snippets / Highlights:** items grouped into package cards, with search.
- **Sessions:** every open session, with *Open* and *Disconnect* buttons and a live status (Connecting, Connected, Connection failed or Disconnected).
- Right-click any host, snippet or highlight for *Edit* and *Delete*.

### Snippets
- Packages and standalone snippets, searchable.
- **Run** (send and press Enter) or **Paste** (without Enter) into the active terminal. The target is the pane you
  last clicked.
- *Auto-enter snippet* can be toggled in Settings.
- In the terminal sidebar every package is a collapsible card with a smooth open/close animation.

### Highlighting
- Word or regular-expression rules with a custom colour and a case-sensitivity toggle, grouped into packages.
- Turn highlights on per terminal: a whole package at once, or a single rule. The package eye shows
  off / partial / all-on.
- A built-in **Default** package (ERROR, WARN, INFO, DEBUG and others) cannot be edited, deleted, or assigned to.

### Look and feel
- Bundled themes live in `bundled-themes/` (`*.terminal` files). They are tracked in git, so every user always
  gets them, and a user file with the same name can't replace one.
- Add your own themes as `*.terminal` files in `themes/`. That folder is git-ignored, so updates never touch it.
- An optional gradient mode for window and dialog backgrounds.
- Codicon icons from `codicon.ttf`; the whole UI is themed from the theme file.
- Zoom the terminal with `Ctrl +` / `Ctrl -` / `Ctrl 0`; toggle full screen with `F11`.
- Split the active pane with `Ctrl+Shift+Arrow` (the new pane opens on that side). `Ctrl+Tab` moves from the terminal to the tab bar and back.

---

## 3. Your data

All user data is stored as JSON in the **`config/`** folder next to the project:

| File | Contents |
|:-----|:---------|
| `hosts.json` | Saved SSH hosts (including credentials, in plain text) |
| `snippets.json`, `packages.json` | Snippets and snippet packages |
| `highlights.json`, `highlight_packages.json` | Highlight rules and highlight packages |
| `settings.json` | Theme, gradient mode, default shell, auto-enter snippet, full screen |

How the folder is found: the `TINSIDER_CONFIG_DIR` environment variable if set, otherwise `./config` relative to
the working directory (the project root, where the launchers run the backend). This is the same location earlier
versions used, so existing data keeps working after an update.

`config/` is listed in `.gitignore`, so updates never overwrite your data and it is never committed. Back it up if
it matters to you.

### Saved passwords

Host passwords are stored encrypted (AES-256-GCM, `enc:v1:...` in `hosts.json`), never in clear text, and the UI never
receives them: the edit dialog only shows that a password is saved, and leaving the field empty keeps it. Passwords
saved by older versions are encrypted automatically the first time the new version starts; nothing changes for the user.

The key is generated on first use and stored **outside the project**: `%APPDATA%\T-Insider\master.key` on Windows
(wrapped with the Windows account through DPAPI) and `~/.config/t-insider/master.key` on Linux/macOS (owner-only
file). Set `TINSIDER_KEY_DIR` to use another folder. The key is git-ignored and must never be shared.

A saved password can only be read by the same user on the same computer. If the key is lost (new Windows profile,
config copied to another PC) the host stays, and connecting shows "The saved password for this host can't be read on
this computer" until the password is entered again. Key-based login (Private Key Path) avoids stored passwords entirely.

---

## 4. Architecture

```
┌───────────────────────────────────────────────────────────┐
│ Electron shell  (electron/main.cjs)                       │
│  - frameless window, custom title bar controls            │
│  - starts the backend if needed, stops it on quit         │
└─────────────────────────────┬─────────────────────────────┘
                              │ loads http://localhost:8765
┌─────────────────────────────▼─────────────────────────────┐
│ Frontend  (frontend/, Vite + React 18 + TypeScript)       │
│  - xterm.js terminals, split panes, dashboards, modals    │
│  - theme engine (utils/themeApplicator.ts)                │
└─────────────────────────────┬─────────────────────────────┘
                              │ REST  /api/*     WebSocket  /ws/terminal/{sessionId}
┌─────────────────────────────▼─────────────────────────────┐
│ Backend  (src/main/java, Java 21, Javalin 6 / Jetty)      │
│  - TerminalManager: Pty4J PTYs and MINA SSHD sessions     │
│  - StorageManager: JSON files in config/                  │
│  - serves the built frontend from frontend/dist           │
└───────────────────────────────────────────────────────────┘
```

### REST API (port `8765`)

| Method | Path | Purpose |
|:-------|:-----|:--------|
| GET | `/api/status` | Health check and active session count |
| GET | `/api/shells` | Local shells detected on this machine |
| GET / POST / DELETE | `/api/hosts` | Host profiles |
| GET / POST / DELETE | `/api/snippets`, `/api/packages` | Snippets and snippet packages |
| GET / POST / DELETE | `/api/highlights`, `/api/highlight-packages` | Highlight rules and packages |
| GET | `/api/themes` | Available themes |
| GET / POST | `/api/settings` | Application settings |
| POST | `/api/shutdown` | Stop the backend (local requests only; used by the Electron shell) |

### Terminal WebSocket

`/ws/terminal/{sessionId}` carries JSON messages with an `action` of `connect`, `data`, `resize`, `ping`, or
`close`; the server answers with `connected`, `pong`, `error`, `closed`, and raw terminal output. A session ends
when its last socket closes.

### Project layout

```
tinsider.cmd / tinsider.sh   launchers (Windows / Linux, macOS)
electron/                    Electron main process and preload script
frontend/                    React + TypeScript UI (src/components, src/utils, src/api, src/styles)
src/main/java/com/tinsider/  backend: server, terminal, storage, model, config
src/main/resources/          app icon and codicon font
splash/                      Windows splash screen and JDK / dependency install scripts
update/                      Git auto-update scripts (auto-update.ps1 Windows, auto-update.sh Linux/macOS)
bundled-themes/              themes shipped with the app (tracked in git)
themes/                      your own *.terminal themes (git-ignored)
config/                      your data (git-ignored)
logs/                        launcher, backend and install logs (git-ignored)
plan/                        migration notes
```

---

## 5. Development

```bash
# one-time: Electron + frontend dependencies
npm install

# backend + Vite dev server (HMR) + Electron, all together
npm run dev
```

| Command | What it does |
|:--------|:-------------|
| `npm run dev` | Runs the backend, the Vite dev server (`:5765`, or the next free port) and Electron with live reload |
| `npm run dev:backend` | Backend only (`mvnw compile exec:java`) |
| `npm run dev:frontend` | Vite dev server only |
| `npm run build:frontend` | Type-checks and builds the frontend into `frontend/dist/` |
| `npm run build:backend` | Compiles the Java backend |
| `npm run build` | Both of the above |
| `npm start` | Opens Electron against an already running backend |

After a frontend change, rebuild it (`npm run build:frontend`) when you run through `tinsider.cmd`. The backend serves
`frontend/dist`, and the launcher only builds when `dist` is missing. Backend changes need a restart of the backend.

### Tech stack

| Layer | Technology |
|:------|:-----------|
| Desktop shell | Electron 30 |
| UI | React 18, TypeScript, Vite |
| Terminal | `@xterm/xterm` 5.5 with fit, search and WebGL addons |
| Backend | Java 21, Javalin 6.4 |
| Local PTY | Pty4J 0.12.13 (with JNA) |
| SSH | Apache MINA SSHD 2.13.0, BouncyCastle 1.78, EdDSA 0.3.0 |
| Storage | Gson 2.10.1, JSON files |

### Local shells on Windows

Git Bash is detected in `C:\Program Files\Git\bin\bash.exe`, `C:\Program Files (x86)\Git\bin\bash.exe`,
`%USERPROFILE%\AppData\Local\Programs\Git\bin\bash.exe`, or through `bash.exe` / `git.exe` on `PATH`. WSL is
detected through `C:\Windows\System32\bash.exe`. PowerShell and Command Prompt are always available.

---

## 6. Updates

T-Insider can pull updates automatically on every launch: the Windows splash screen runs `update/auto-update.ps1`, and
`tinsider.sh` (Linux/macOS) runs `update/auto-update.sh`. Both use the same safety rules and the same settings in
`splash/launcher.config.properties`. After a Linux/macOS update, `tinsider.sh` restarts itself once so the new version is used.
Results are logged to `logs/update.log`.

```properties
auto.update.enabled=true
target.branch=main
```

The updater fast-forwards the checkout to `origin/<target.branch>`. It does nothing when Git is missing,
the folder is not a Git repository, HEAD is detached, you are on a different branch, there are uncommitted changes
or unpushed commits, or a Git operation is in progress. It only ever fast-forwards, so it cannot cause conflicts.

Your `config/` folder is git-ignored and is not touched by an update.

After an update the launcher rebuilds the UI automatically: it stores the git commit of the last frontend build in
`frontend/dist/.build-commit` and rebuilds (on the splash screen) when `HEAD` differs. `npm install` is re-run only when a
`package.json` or `package-lock.json` changed. Backend changes are recompiled on every launch. This needs Node.js; if it is
missing, the splash screen asks you to install it.

---

## 7. Troubleshooting

| Symptom | What to check |
|:--------|:--------------|
| Splash screen says "Node.js is required" | Click **Download Node.js**, install the LTS version, then click **Check Again** (no restart needed). |
| Electron does not open (the backend works in a browser) | The launcher repairs a missing `electron.exe` itself (from the Electron download cache, or by re-running Electron's installer). If it still fails, read `logs/npm-install.log` and `logs/npm-install.err.log`, then delete `node_modules/` and relaunch. Installing a Node.js LTS release also helps. |
| Window opens but is blank or the backend is unreachable | Read `logs/backend.log`. Port `8765` must be free; the launcher stops a stale process on that port. |
| UI changes do not show up | Restart T-Insider (it rebuilds after an update), or run `npm run build:frontend` and reload. Check `logs/npm-build.log` if the build failed. |
| Java keeps running after closing the app | Update to the current version; closing the window now stops the backend. |
| Bash is missing from the shell list | See *Local shells on Windows* above. |

## End-to-end tests

Playwright (Java) tests in `src/test` drive a running T-Insider through its UI, using the same page-object layout as our other test projects (`ui/page`, `ui/component`, `testdata`, CSV data in `src/test/resources/testdata`).

```
./mvnw test -DskipE2e=false                              # against http://localhost:8765
./mvnw test -DskipE2e=false -DbaseUrl=http://localhost:8799 -Dpw.headless=false
```

A normal build skips them. `AccessPointLifecycleTest` creates a connection, edits it, finds it in Access Points, connects, then deletes it (and `SnippetPackageTest` does the same for a snippet package), so run them against a throwaway config (`TINSIDER_CONFIG_DIR`) and key folder (`TINSIDER_KEY_DIR`) rather than your own hosts. `PasswordSecurityTest` also needs `-Dtest.configDir=<that config folder>` to read `hosts.json`; without it those tests are skipped. The connect step uses the public demo SSH server `test.rebex.net` (user `demo`, password `password`), so it needs internet access; change the host in `access_point_lifecycle.csv` to use your own.
