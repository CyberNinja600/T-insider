const { app, BrowserWindow, ipcMain, shell: electronShell } = require('electron');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const http = require('http');

let mainWindow = null;
let javaProcess = null;
const BACKEND_PORT = process.env.PORT || 8765;
const BACKEND_URL = `http://localhost:${BACKEND_PORT}`;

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

async function waitForBackend(timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const running = await isBackendRunning();
    if (running) return true;
    await new Promise((r) => setTimeout(r, 600));
  }
  return false;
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
    console.log(`[Electron] Loading Backend App at ${BACKEND_URL}`);
    mainWindow.loadURL(BACKEND_URL);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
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
  const running = await isBackendRunning();
  if (!running) {
    startJavaBackend();
    await waitForBackend();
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
