# T-Insider Development Plan

This is the living plan for T-Insider. It describes how the app is built, what it does, how code
is written and how updates reach users.

> **Two rules that apply to every change**
>
> 1. **Every update must ship with e2e test scripts** (see [Testing](#6-testing-and-e2e-requirements)).
> 2. **This plan must be updated in the same change** (see [Keeping this plan current](#7-keeping-this-plan-current)).
>
> A change that breaks either rule is not finished.

---

## 1. Architecture

T-Insider is a terminal and SSH workspace: an Electron desktop shell around a React interface,
talking to a headless Java backend.

```
 Electron shell (electron/main.cjs, preload.cjs)
        |  loads http://localhost:8765
        v
 React 18 + TypeScript UI (frontend/, built by Vite into frontend/dist)
        |  REST (/api/*)  and  WebSocket (/ws, one per terminal pane)
        v
 Java 21 backend (Javalin 6.4, port 8765)
        |-- PtyTerminalSession  (Pty4J: local shells)
        |-- SshTerminalSession  (Apache MINA SSHD: remote hosts)
        `-- StorageManager      (JSON files in ./config)
```

### 1.1 Components

| Layer | Location | Responsibility |
|---|---|---|
| Launcher | `tinsider.cmd`, `tinsider.sh`, `splash/` | Finds or downloads a JDK 21, installs npm packages, builds the UI when needed, starts the backend, runs auto-update, shows the splash screen, then starts Electron |
| Desktop shell | `electron/` | Window, custom title bar actions, backend start/stop, shutdown handling |
| UI | `frontend/src/` | Dashboard, terminal workspace, dialogs. Served by the backend from `frontend/dist` |
| Backend | `src/main/java/com/tinsider/` | REST API, terminal WebSocket, sessions, storage, themes |
| Auto-update | `update/auto-update.ps1` | Safe `git pull` during the splash screen |
| E2E tests | `src/test/` | Playwright-Java tests (see section 6) |

### 1.2 Backend packages

- `server/` - `BackendServer` (start/stop, static files, shutdown), `HttpServerRoutes` (REST),
  `WebSocketTerminalHandler` (terminal I/O).
- `terminal/` - `TerminalManager` and the `TerminalSession` implementations (local PTY, SSH).
- `storage/StorageManager` - reads and writes the JSON config files.
- `config/` - `ThemeManager` and the theme model. Bundled themes live in `bundled-themes/`;
  users can drop their own into `themes/`. Both folders are never overwritten by user data.
- `model/` - `HostProfile`, `Snippet`, `SnippetPackage`, `WordHighlight`, `HighlightPackage`.

### 1.3 Frontend structure

- `components/layout/` - title bar, slim nav rail, top toolbar, terminal sidebar.
- `components/dashboard/` - Access Points, Snippets, Sessions, Highlighter views.
- `components/terminal/` - `TerminalWorkspace` (tabs and split panes), `SplitPaneView`, `XtermView`.
- `components/modals/` - host, snippet, package, highlight, settings and confirm dialogs.
- `components/common/` - `Codicon`, `SearchableSelect`, `ColorPicker`, `ContextMenu`, `Collapse`.
- `api/` - REST client and terminal WebSocket. `utils/` - theme applicator, terminal highlighter,
  session status store, split animation. `styles/` - `variables.css`, `global.css`, `codicon.css`.

### 1.4 Data and configuration

- User data (hosts, snippets, packages, highlights, settings) lives in `./config`. It can be moved
  with the `TINSIDER_CONFIG_DIR` environment variable. The port can be changed with `PORT`
  (default 8765).
- `config/` holds plaintext host passwords and is **git-ignored**. It must never be committed,
  published or overwritten by an update, and never used by automated tests.
- `POST /api/shutdown` needs the header `X-TInsider-Shutdown: 1`.

### 1.5 Runtime requirements

Node.js 18+ (for the UI build and Electron). Java 21+ is found on the machine or downloaded as a
portable JDK into `.jdks/` by the launcher.

---

## 2. Features

Each feature lists what it does and the rules that must stay true.

### 2.1 Access Points (hosts and local shells)
- Local shells (PowerShell, Command Prompt, Git Bash and others found on the machine) and saved
  SSH hosts. Double-click or Connect opens a terminal tab.
- Host profile: name, host/IP, port, username, password, optional private key path.
- Saved passwords are encrypted (see 3.6) and never returned to the UI. The edit dialog shows only that a
  password is saved; an empty field keeps it, typing replaces it, and "Remove saved password" clears it.
- SSH failures print a short plain sentence in the terminal (wrong password, host unreachable, saved password
  unreadable). No log level, exception name or stack trace is ever shown to the user.
- Validation: host and username cannot be blank or whitespace-only; port must be 1-65535.
  Errors show inline under the field.
- The last opened host is selected again on the next launch.

### 2.2 Snippets
- Command snippets grouped into snippet packages, plus standalone snippets.
- In terminal mode the sidebar shows them with two actions: **Run** (send and press Enter) and
  **Paste without enter**. The Settings option *Auto-enter snippet* decides whether Run presses
  Enter.
- Validation: snippet name, command and package name cannot be blank or whitespace-only.

### 2.3 Highlights
- Word or regex rules with a color, optional name, case-insensitive flag and optional package.
- Highlights are switched on **per terminal pane**. A single rule, or a whole package through the
  eye icon, can be activated. A package card shows `all-active` or `partial-active`.
- Matching text is painted by `terminalHighlighter.ts` using xterm decorations.
- The color picker is the themed `ColorPicker` component, not the native color input.
- Validation: the match pattern cannot be blank or whitespace-only.

### 2.4 Terminal and split panes
- Tabs with split panes (horizontal and vertical). Closing a pane gives its space back to its
  sibling; sibling ratios must never collapse to zero.
- A loading ring shows while a terminal connects (same ring as the app boot loader).
- Context menu, search, zoom (Ctrl +, Ctrl -, Ctrl 0), sidebar hide and show, fullscreen.

### 2.5 Sessions
- One card per open terminal tab with a real status: Connected, Connecting, Connection failed,
  Disconnected (`utils/sessionStatus.ts`, set by `XtermView`).
- Open returns to the terminal; Disconnect closes the tab.

### 2.6 Themes and settings
- Themes (`.terminal` files) drive the whole UI through CSS variables set in `themeApplicator.ts`.
  The last theme is cached so the start-up loader already uses its colors.
- Settings: theme, theme gradient, auto-enter snippet. Stored by the backend.

### 2.7 Splash screen and launcher messages
- `splash/splash-launcher.ps1` shows a progress splash while the launcher downloads the JDK,
  installs dependencies, updates, builds and starts the app. The splash closes when the UI starts.
- The backend can still be compiling when the window opens (mostly right after an update). Electron
  then shows a spinner and loads the app once `/api/status` answers, waiting up to 3 minutes before
  showing an error with a retry link. The launchers set `TINSIDER_BACKEND_STARTED=1` so Electron
  does not start a second backend.
- Text and version come from `splash/launcher.config.properties` (`splash.message`, `version`).
  Machine-specific overrides go in `splash/launcher.config.local.properties` (git-ignored).
- If Node.js is missing, the splash shows a clear prompt instead of failing silently: cropped
  logo, numbered step cards, a dark command bar with a copy button (`winget install
  OpenJS.NodeJS.LTS`) and rounded Download / Check Again / Exit buttons (design reference:
  `plan/Gemini_Generated_Image_6d88c2727e8966a4.jpeg`). Icons here come from the Windows
  `Segoe MDL2 Assets` font, because the Codicon rule (3.1) covers the React UI only.
- To preview that panel without uninstalling Node.js, set `TINSIDER_SIMULATE_NO_NODE=1` before
  starting the launcher (see 3.5: close the app first).
- Inside the app, `index.html` shows a boot loader until the theme and data are loaded, so the
  default theme never flashes.

---

## 3. Conventions

### 3.1 Codicons
- All icons come from the bundled Codicon font (`codicon.ttf`). Do not add other icon sets,
  images or emoji for UI icons.
- Register every glyph once in `CODI_MAP` in `components/common/Codicon.tsx` and render it with
  `<Codicon name="..." size={..} color={..} />`. Do not scatter raw `\uXXXX` escapes through
  components (the existing chevron/eye glyphs in the sidebar are the exception and are tied to
  CSS classes).
- Icon color comes from theme variables (`var(--accent-cyan)`, `inherit`, ...), never a fixed hex.
- Check the glyph code on the Codicon list before adding it. Tests find buttons ignoring a leading
  glyph, so an icon never changes a button's label.

### 3.2 Writing frontend code
- React function components with TypeScript, strict types, no `any`. Props get an interface.
- Colors, fonts and sizes come from CSS variables set by the theme. Hard-coded colors are a bug,
  except the session status dots, which are a deliberate exception.
- Dropdowns use `SearchableSelect`, open **downward only** and are searchable.
- Dialogs use `withModalTransition` and are wrapped in `ModalOverlay`. Clicking the backdrop never closes a
  dialog (it bounces instead), and a drag that starts inside and ends on the backdrop is ignored, so typed
  text is never lost by accident. Dialogs close only through their own buttons (and Escape in confirm dialogs). Forms show inline `.field-error` messages, clear the error as
  the user types, and treat whitespace-only like empty. Do not rely on the `required` attribute.
- State shared across components that is not React state (like session status) uses a small
  module store with `useSyncExternalStore`.
- Animations are short CSS transitions; they must not block clicks or leave layout in a bad state.
- Before finishing a change, `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` and
  `npm run build` in `frontend/` must pass.
- Remove dead code and unused files when you touch an area. Do not leave commented-out code.

### 3.3 Writing backend code
- Java 21, one responsibility per class, packages as in 1.2. New endpoints go in
  `HttpServerRoutes` and return JSON.
- Anything a user can type or store is validated in the UI and must not crash the backend.
- Never log secrets (passwords, key contents).
- Model fields that the UI sends must exist in the Java model, or they are silently dropped. (A
  removed Tags field was dropped this way.)

### 3.4 Naming and structure
- Components: `PascalCase.tsx`. Utilities: `camelCase.ts`. CSS classes: `kebab-case`.
- Page objects, components, test data and tests follow the layout in section 6.2.

### 3.6 Secrets (host passwords)
- Passwords are encrypted by `security/SecretVault` (AES-256-GCM, stored as `enc:v1:<base64>`). A hash cannot be
  used: SSH needs the original password.
- The master key is random and lives in the user's profile, never in the project or `config/`: Windows
  `%APPDATA%\T-Insider\master.key` (DPAPI-wrapped), Linux/macOS `~/.config/t-insider/master.key` (owner-only).
  `TINSIDER_KEY_DIR` overrides the folder. Key files and `*.key`, `*.pem` and similar are git-ignored; keep that
  list complete when adding new secret files.
- `StorageManager` returns passwords in stored form; only `SecretVault.reveal` (used by `TerminalManager`) gives
  plain text, and only right before connecting. `GET/POST /api/hosts` never contain a password, only
  `hasPassword`; a POST without a password keeps the saved one, `clearPassword: true` removes it.
- Plain text passwords from older versions are encrypted on start-up and on load; the file is replaced
  atomically, each value is read back before the migration counts, and on any failure the original is restored.
- A password that cannot be decrypted must never crash or drop the host: the user gets the "can't be read"
  message and re-enters it. An unreadable key file is kept aside as `master.key.unreadable-<time>`, not deleted.
- Never log passwords, keys or decrypted values.

### 3.5 Safety rules
- Never commit or publish `config/`, `.env`, logs or machine-local files.
- Automated tests must never use the real `config/` folder (see 6.4).
- Do not run the full launcher while the app may be open: it stops whatever is on port 8765.

---

## 4. Auto-update

### 4.1 How it works
1. `tinsider.cmd` starts `splash/splash-launcher.ps1`.
2. If `auto.update.enabled=true` in `splash/launcher.config.properties`, the splash runs
   `update/auto-update.ps1` with the target branch (`target.branch`, normally `main`).
3. The script fetches from the remote, then pulls with `--ff-only`, so an update can never create
   conflicts. There is **no total time limit**: both commands run with `--progress` and are stopped
   only after a stall (no output for `FetchStallSeconds`, default 15, or `PullStallSeconds`,
   default 30). A slow but active download always finishes, and the splash shows its percentage.
4. The script writes a result file; the splash reads it. On success it refreshes the shown
   version. On an error it shows a warning and starts the app **without** updating.
5. After an update the launcher notices the git commit changed since the last UI build, reinstalls
   npm packages only if a package manifest changed, and rebuilds the frontend
   (`frontend/dist/.build-commit` stores the commit that was built).

### 4.2 When it deliberately does nothing
The update is skipped, never forced, when: git is missing; the folder is not a git repository;
HEAD is detached; the current branch is not the target branch; there are uncommitted, staged or
untracked changes; a git operation is in progress (lock, rebase, merge, cherry-pick); or the local
branch has commits that are not on the remote. This protects developers working in the same folder.

### 4.3 What an update must never touch
`config/` (user data) and `themes/` (user themes) are git-ignored and are never overwritten.
Bundled themes in `bundled-themes/` may be updated.

### 4.4 Release checklist
- Merge to the target branch only when the e2e suite passes (section 6).
- Bump `version` in `splash/launcher.config.properties` for a user-visible release.
- If dependencies changed, make sure both `package-lock.json` files are committed so the launcher
  reinstalls them.
- Test one real update: start from the previous version, let the splash update it, and check that
  hosts, snippets, highlights and settings are intact.
- Auto-update only works from a clean tree on the target branch; the update log is `logs/update.log`.

---

## 5. Roadmap and open items

Keep this list short and current. Move finished items into section 2 or the change log.

- [ ] Rebuild the four themes that have no `.terminal` file: Ayu-dark, Forest-night-tinsider,
      Forest-night-tinsider_mixsed, Seoul256-light.
- [ ] Decide whether the session status dots should use theme colors instead of fixed green,
      amber, red and gray.
- [ ] Optional: start the backend directly with Java instead of through Maven to shorten launch
      time (needs a cached classpath that is refreshed when `pom.xml` or backend code changes).
- [ ] Highlight dialog: e2e coverage of the color picker drag and hex typing.
- [ ] A local OpenSSH container as the connect target for the e2e tests instead of the public demo
      server `test.rebex.net`.

---

## 6. Testing and e2e requirements

### 6.1 The rule
**Every update that changes behavior - a new feature, a changed feature or a bug fix - must come
with e2e test scripts in the same change.** A feature is not done until its tests exist and pass.

- New feature: tests for the main flow and for its validation or error cases.
- Changed feature: update the affected tests so they describe the new behavior.
- Bug fix: add a test that fails without the fix.
- Removed feature: remove its tests and test data.
- Pure refactors with no visible change keep the existing tests passing.

### 6.2 Layout (Playwright-Java, JUnit 5, Maven, Allure)
All under `src/test/`:

```
java/com/tinsider/e2e/
  BaseUiTest.java               browser setup/teardown, one page per test
  config/                       ConfigurationManager, properties
  testdata/ + testdata/ui/      one data class per CSV (fields mapped with @Parsed)
  ui/component/                 reusable widgets (buttons, modal, nav rail, dropdown, context menu)
  ui/page/<feature>/            one page object per screen or dialog
  ui/helper/                    PatternHelper, TimeoutConstant, WebRoute
  util/api/AppApiClient.java    seeds and cleans data through the REST API
  util/provider/, util/tag/     @TestDataSource, @Smoke, @Regression, @Validation
  tests/                        the test classes
resources/
  config.properties, allure.properties, junit-platform.properties
  testdata/ui/*.csv             test data, one row per test case (TC-1, TC-2, ...)
```

### 6.3 How to write a test
- A page object has one method per user action and returns locators for assertions. Tests contain
  assertions and flow only, no raw selectors.
- Test data lives in a CSV with `Test Case ID` and `Test Case Description`, loaded with
  `@TestDataSource(id = "TC-n", ...)`. Fixed seed data for terminal-mode tests may be constants.
- Tag tests: `@Smoke` for the main flow, `@Regression` for broader checks, `@Validation` for field
  validation.
- Tests that build on each other (create, edit, delete) are ordered and not retried. Independent
  tests must not depend on each other.
- Tests that change the shared backend settings hold the `app-settings` resource lock.
- Tests clean up what they create, and restore any setting they change.
- Terminal text can wrap, so match command text with `wrappedText(...)`.
- Dialog labels are not bound to inputs; use `ModalComponent.getFormGroup` and friends.

### 6.4 Running the tests safely
Run against a throwaway backend with its own empty config **and key** folder, never the real `config/` or key:

```
TMPCFG="$(mktemp -d)"
TMPKEY="$(mktemp -d)"
TINSIDER_CONFIG_DIR="$TMPCFG" TINSIDER_KEY_DIR="$TMPKEY" PORT=8799 ./mvnw -q exec:java &
./mvnw test -DskipE2e=false -DbaseUrl=http://localhost:8799 -Dtest.configDir="$TMPCFG" -Dpw.slowMotion=0 -Dpw.timeout=8000 -Dpw.headless=true
curl -X POST -H "X-TInsider-Shutdown: 1" localhost:8799/api/shutdown
```

`skipE2e` is `true` by default so a normal `mvn package` does not run browser tests. Reports:
`target/allure-results`. The connect test needs internet access (public demo SSH server); the
terminal-mode tests need a local PowerShell.

### 6.5 Current coverage

| Area | Test class |
|---|---|
| Host lifecycle (create, edit, find, connect, delete) | `AccessPointLifecycleTest` |
| Host field validation | `HostProfileValidationTest` |
| Snippet package and snippet lifecycle | `SnippetPackageTest` |
| Snippet and package validation | `SnippetPackageValidationTest` |
| Highlight package and rule lifecycle | `HighlightLifecycleTest` |
| Highlight validation | `HighlightValidationTest` |
| Settings (gradient, auto-enter, theme persisted) | `SettingsTest` |
| Sessions tab and statuses | `SessionsTest` |
| Dialog behavior: drag-select released outside, click outside (bounce), Cancel | `ModalBehaviorTest` |
| Password encryption, hidden in edit dialog, legacy migration, friendly SSH failure messages (needs `-Dtest.configDir`) | `PasswordSecurityTest` |
| Terminal mode: snippet run and paste, auto-enter, highlights, case toggle, toolbar | `TerminalModeTest` |

Not yet covered: terminal split panes, per-terminal highlight state across tabs, splash screen and
auto-update (these are launcher scripts, tested by hand using the release checklist).

---

## 7. Keeping this plan current

**This file must be updated in the same change as the code it describes.** Before a change is
finished, check each item and edit the matching section:

- [ ] New or changed feature -> section 2.
- [ ] New convention or a rule that turned out to be needed -> section 3.
- [ ] Changed launcher, splash or update behavior -> sections 2.7 and 4.
- [ ] New or changed test classes -> section 6.5.
- [ ] Finished or new open items -> section 5.
- [ ] Add a line to the change log below.

### Change log

| Date | Change | Tests added or updated |
|---|---|---|
| 2026-12-15 | Migrated to Electron + React + Java backend; added snippets, highlights, split panes, sessions, themed color picker, boot loader, validation | `src/test/` suite (61 tests) |
| 2026-12-15 | Created this development plan | - |
| 2026-12-17 | Dialogs no longer close on a backdrop click or a drag released outside; a backdrop click gives a bounce | `ModalBehaviorTest` (3 tests) |
| 2026-12-17 | Host passwords encrypted with a per-user key outside the project, hidden from the UI, plain text migrated automatically, plain error messages for failed SSH | `PasswordSecurityTest` (5 tests) |
| 2026-12-15 | Auto-update: replaced fixed 7s fetch / 20s pull timeouts with stall-based detection and pull progress on the splash | - (launcher script; checked by hand, see 4.4) |
| 2026-12-17 | Redesigned the "Node.js is required" splash (cropped logo, step cards, command bar with copy button, styled buttons) | - (launcher script; previewed by rendering the splash) |
| 2026-12-30 | Fixed a blank window when the backend was still compiling after an update: Electron waits for it, then loads | - (Electron shell; checked with a delayed stand-in backend) |
