const { app, BrowserWindow, ipcMain, Notification, shell, session } = require('electron');
const path = require('node:path');

const APP_ID = 'com.cems.desktop';
app.setAppUserModelId(APP_ID);

// Allow the renderer to use the Notification API; the product asks the user
// explicitly on first launch before sending anything.
function configurePermissions() {
  const defaultSession = session.defaultSession;
  defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(permission === 'notifications');
  });
  defaultSession.setPermissionCheckHandler((_webContents, permission) => permission === 'notifications');
}

let mainWindow = null;

function iconPath() {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'icon.png')
    : path.join(__dirname, '..', 'build', 'icon.png');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 360,
    minHeight: 520,
    show: false,
    frame: false,
    backgroundColor: '#061b26',
    icon: iconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.removeMenu();
  mainWindow.once('ready-to-show', () => mainWindow.show());

  const devUrl = !app.isPackaged ? process.env.VITE_DEV_SERVER_URL : undefined;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('did-fail-load', (_event, code, description, url) => {
    console.error(`[CEMS] did-fail-load ${code} ${description} ${url}`);
  });
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error('[CEMS] renderer gone', details);
  });
  mainWindow.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    if (level >= 2) console.error(`[renderer] ${message} (${sourceId}:${line})`);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function sendNotification(payload) {
  if (!Notification.isSupported()) return false;
  const title = typeof payload?.title === 'string' && payload.title.trim() ? payload.title : 'CEMS';
  const body = typeof payload?.body === 'string' ? payload.body : '';
  const notification = new Notification({
    title,
    body,
    icon: iconPath(),
    silent: false,
  });
  notification.on('click', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });
  notification.show();
  return true;
}

ipcMain.handle('cems:notify', (_event, payload) => sendNotification(payload));
ipcMain.handle('cems:request-notification-permission', () => true);
ipcMain.handle('cems:get-notification-permission', () => (Notification.isSupported() ? 'granted' : 'unsupported'));

ipcMain.on('cems:window-minimize', () => mainWindow?.minimize());
ipcMain.on('cems:window-toggle-maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('cems:window-close', () => mainWindow?.close());
ipcMain.on('cems:app-quit', () => app.quit());

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    configurePermissions();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
