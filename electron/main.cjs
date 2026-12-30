const { app, BrowserWindow, ipcMain, shell: electronShell } = require('electron');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const http = require('http');

let mainWindow = null;
let javaProcess = null;
const BACKEND_PORT = process.env.PORT || 8765;
const BACKEND_URL = `http://localhost:${BACKEND_PORT}`;
// The first start after an update recompiles the backend (and may download libraries), so be generous
const BACKEND_WAIT_MS = 180000;

function isBackendRunning() {
  return new Promise((resolve) => {
    const req = http.get(`${BACKEND_URL}/api/status`, (res) => {
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(1000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

function startJavaBackend() {
  const rootDir = path.resolve(__dirname, '..');
  const isWindows = process.platform === 'win32';
  const portableJdkDir = path.join(rootDir, '.jdks', 'jdk-21');
  const portableJava = path.join(portableJdkDir, 'bin', isWindows ? 'java.exe' : 'java');

  console.log('[Electron] Starting Java backend daemon...');

  const env = { ...process.env, PORT: String(BACKEND_PORT) };

  // Prefer the project's portable JDK 21 (Maven would otherwise pick up an old system Java).
  // Windows env names are case-insensitive and usually spelled "Path": update the existing key, never add a second one.
  if (fs.existsSync(portableJava)) {
    env.JAVA_HOME = portableJdkDir;
    const pathKey = Object.keys(env).find((k) => k.toLowerCase() === 'path') || 'PATH';
    env[pathKey] = path.join(portableJdkDir, 'bin') + path.delimiter + (env[pathKey] || '');
  }

  // The command runs through a shell, so quote the wrapper path: project folders may contain spaces
  const wrapper = path.join(rootDir, isWindows ? 'mvnw.cmd' : 'mvnw');
  const mvnCmd = isWindows ? `"${wrapper}"` : `'${wrapper.replace(/'/g, "'\\''")}'`;

  javaProcess = spawn(mvnCmd, ['compile', 'exec:java'], {
    cwd: rootDir,
    env,
    shell: true,
    stdio: 'inherit',
  });

  javaProcess.on('exit', (code) => {
    console.log(`[Electron] Java backend exited with code ${code}`);
  });
}

async function waitForBackend(timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const running = await isBackendRunning();
    if (running) return true;
    await new Promise((r) => setTimeout(r, 600));
  }
  return false;
}

// Shown while the backend is not reachable. The window is frameless, so the page brings its own close button.
function statusPage(message, { spinner = false, retry = false } = {}) {
  const html = `<!DOCTYPE html><meta charset="UTF-8"><title>T-Insider Terminal</title>
<style>
  body { margin: 0; height: 100vh; display: flex; flex-direction: column; gap: 18px; align-items: center;
    justify-content: center; background: #090F22; color: #e2e8f0; font: 14px 'Segoe UI', sans-serif;
    -webkit-app-region: drag; }
  button, a { -webkit-app-region: no-drag; cursor: pointer; }
  #close { position: fixed; top: 8px; right: 12px; border: 0; background: none; color: #e2e8f0; font-size: 20px; }
  a { color: #00adb5; }
  .ring { width: 44px; height: 44px; border-radius: 50%; border: 4px solid rgba(255,255,255,0.12);
    border-top-color: #00adb5; animation: spin 0.8s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
</style>
<button id="close" title="Close" onclick="window.electronAPI.close()">&times;</button>
${spinner ? '<div class="ring"></div>' : ''}
<div>${message}</div>
${retry ? `<a href="${BACKEND_URL}">Try again</a>` : ''}`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

// Load the app only once the backend answers: a page loaded too early stays blank for good
async function loadBackendApp(win) {
  if (!(await isBackendRunning())) {
    await win.loadURL(statusPage('Starting T-Insider...', { spinner: true }));
    await waitForBackend(BACKEND_WAIT_MS);
  }
  if (win.isDestroyed()) return;

  console.log(`[Electron] Loading Backend App at ${BACKEND_URL}`);
  try {
    await win.loadURL(BACKEND_URL);
  } catch (e) {
    console.error(`[Electron] Could not load the app: ${e.message}`);
    if (win.isDestroyed()) return;
    await win.loadURL(statusPage('T-Insider could not reach its backend. See logs/backend.log.', { retry: true }));
  }
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#090F22',
    icon: path.join(__dirname, '..', 'src', 'main', 'resources', 't-insider.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Links opened from the UI (e.g. terminal "Open as URL") go to the default browser, never a new app window
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) electronShell.openExternal(url);
    return { action: 'deny' };
  });

  // Check if Vite dev server is running on 5173
  const isDevRunning = await new Promise((resolve) => {
    const req = http.get('http://localhost:5173', (res) => resolve(true));
    req.on('error', () => resolve(false));
    req.setTimeout(500, () => {
      req.destroy();
      resolve(false);
    });
  });

  if (isDevRunning) {
    console.log('[Electron] Loading Vite Dev Server at http://localhost:5173');
    mainWindow.loadURL('http://localhost:5173');
  } else {
    // Rejects only if the window is closed while loading
    loadBackendApp(mainWindow).catch((e) => console.error(`[Electron] ${e.message}`));
  }
}

// IPC Window Controls
ipcMain.on('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window-maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.on('window-close', () => {
  if (mainWindow) mainWindow.close();
});

ipcMain.handle('window-is-maximized', () => {
  return mainWindow ? mainWindow.isMaximized() : false;
});

app.whenReady().then(async () => {
  // The launcher scripts start the backend themselves; a second Maven build would compete with theirs
  if (!process.env.TINSIDER_BACKEND_STARTED && !(await isBackendRunning())) {
    startJavaBackend();
  }

  await createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// The backend is usually started by tinsider.cmd (a separate process), so ask it to exit over HTTP.
// Closing the window must not leave the OpenJDK process running in the background.
function requestBackendShutdown() {
  return new Promise((resolve) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port: BACKEND_PORT,
        path: '/api/shutdown',
        method: 'POST',
        headers: { 'X-TInsider-Shutdown': '1', 'Content-Length': 0 },
        timeout: 1500,
      },
      (res) => {
        res.resume();
        res.on('end', resolve);
      }
    );
    req.on('error', resolve);
    req.on('timeout', () => {
      req.destroy();
      resolve();
    });
    req.end();
  });
}

let isQuitting = false;
app.on('before-quit', (event) => {
  if (isQuitting) return;
  isQuitting = true;
  event.preventDefault();

  console.log('[Electron] Stopping Java backend...');
  requestBackendShutdown().then(() => {
    // Fallback for a backend this process spawned itself: kill the whole tree (mvnw -> java)
    if (javaProcess && javaProcess.pid) {
      try {
        if (process.platform === 'win32') {
          spawn('taskkill', ['/pid', String(javaProcess.pid), '/T', '/F'], { stdio: 'ignore' });
        } else {
          javaProcess.kill('SIGTERM');
        }
      } catch (e) {}
    }
    setTimeout(() => app.exit(0), 400);
  });
});
