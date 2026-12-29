'use strict';

const { app, BrowserWindow, ipcMain, Notification, shell, session, dialog, clipboard } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { fileURLToPath, pathToFileURL } = require('node:url');
const vault = require('./vault.cjs');

const APP_ID = 'com.cems.desktop';
app.setAppUserModelId(APP_ID);

// Allow tests/automation to use an isolated profile before Electron touches the
// real userData directory. Must be applied before app ready / single-instance lock.
if (typeof process.env.CEMS_USER_DATA_DIR === 'string' && process.env.CEMS_USER_DATA_DIR.trim()) {
  const overridePath = path.resolve(process.env.CEMS_USER_DATA_DIR.trim());
  try {
    fs.mkdirSync(overridePath, { recursive: true });
    app.setPath('userData', overridePath);
  } catch (error) {
    console.error('[CEMS] Failed to apply CEMS_USER_DATA_DIR:', error);
    throw error;
  }
}

const EXPORT_MAX_BYTES = 128 * 1024 * 1024;
const CLIPBOARD_MAX_BYTES = 1024 * 1024;
const AUTH_FAILURE_DELAY_MS = 200;
// Test-only settings, honoured only when CEMS_E2E=1. They let the automated
// Electron suite verify export/guide handlers without native OS dialogs or
// launching an external Markdown viewer.
const E2E_MODE = process.env.CEMS_E2E === '1';
const E2E_EXPORT_DIR =
  E2E_MODE && typeof process.env.CEMS_E2E_EXPORT_DIR === 'string' && process.env.CEMS_E2E_EXPORT_DIR.trim()
    ? path.resolve(process.env.CEMS_E2E_EXPORT_DIR.trim())
    : null;

let mainWindow = null;

let lockConfig = vault.createDefaultLockConfig();
let lockConfigCorrupt = false;
let sessionUnlocked = true;
let failedAttempts = 0;
let lockedUntil = null;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getDevServerUrl() {
  if (app.isPackaged) return null;
  const candidate = process.env.CEMS_DEV_URL || process.env.VITE_DEV_SERVER_URL;
  if (typeof candidate !== 'string' || !candidate.trim()) return null;
  try {
    const parsed = new URL(candidate.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.href;
  } catch (error) {
    console.error('[CEMS] Invalid dev server URL:', error && error.message ? error.message : error);
    return null;
  }
}

function comparePaths(a, b) {
  if (process.platform === 'win32') return a.toLowerCase() === b.toLowerCase();
  return a === b;
}

function isAllowedAppUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.length === 0) return false;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  const devServerUrl = getDevServerUrl();
  if (devServerUrl) {
    try {
      const devUrl = new URL(devServerUrl);
      if (
        (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
        parsed.origin === devUrl.origin &&
        parsed.username === '' &&
        parsed.password === ''
      ) {
        return true;
      }
    } catch {
      // Ignore invalid dev URL and continue with file URL checks.
    }
  }

  if (parsed.protocol !== 'file:') return false;
  if (parsed.hostname !== '') return false;
  try {
    parsed.hash = '';
    parsed.search = '';
    const targetPath = path.normalize(fileURLToPath(parsed));
    const expectedPath = path.normalize(path.resolve(__dirname, '..', 'dist', 'index.html'));
    const targetUrl = pathToFileURL(targetPath).href;
    const expectedUrl = pathToFileURL(expectedPath).href;
    return comparePaths(targetUrl, expectedUrl);
  } catch {
    return false;
  }
}

function validateSender(event) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    throw new Error('Untrusted IPC sender: main window is not available.');
  }
  if (!event || event.sender !== mainWindow.webContents) {
    throw new Error('Untrusted IPC sender.');
  }
  const senderFrame = event.senderFrame;
  const mainFrame = mainWindow.webContents.mainFrame;
  if (!senderFrame || !mainFrame || senderFrame !== mainFrame) {
    throw new Error('Untrusted IPC sender frame.');
  }
  const frameUrl = typeof senderFrame.url === 'string' ? senderFrame.url : '';
  if (!frameUrl || !isAllowedAppUrl(frameUrl)) {
    throw new Error('Untrusted IPC sender frame URL.');
  }
  const currentUrl = mainWindow.webContents.getURL();
  if (!currentUrl || !isAllowedAppUrl(currentUrl)) {
    throw new Error('Untrusted IPC sender URL.');
  }
  return true;
}

function isTrustedSender(event) {
  try {
    validateSender(event);
    return true;
  } catch (error) {
    console.warn('[CEMS] Rejected IPC from untrusted sender:', error && error.message ? error.message : error);
    return false;
  }
}

function configurePermissions() {
  const defaultSession = session.defaultSession;
  const isMainWindowContents = (webContents) =>
    Boolean(mainWindow && !mainWindow.isDestroyed() && webContents && webContents === mainWindow.webContents);

  defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(isMainWindowContents(webContents) && permission === 'notifications');
  });
  defaultSession.setPermissionCheckHandler((webContents, permission) => {
    return isMainWindowContents(webContents) && permission === 'notifications';
  });
}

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
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      sandbox: true,
      webviewTag: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      devTools: !app.isPackaged || process.env.CEMS_E2E === '1',
      // E2E only: keep timers/animations running even if the automated window is
      // occluded by the developer's terminal, so Motion route transitions settle.
      backgroundThrottling: !E2E_MODE,
      spellcheck: false,
      additionalArguments: [`--cems-app-version=${app.getVersion()}`],
    },
  });

  mainWindow.removeMenu();
  mainWindow.once('ready-to-show', () => mainWindow.show());

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    console.warn('[CEMS] Blocked window.open request:', typeof url === 'string' ? url.slice(0, 200) : '');
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isAllowedAppUrl(url)) {
      console.warn('[CEMS] Blocked navigation to:', typeof url === 'string' ? url.slice(0, 200) : '');
      event.preventDefault();
    }
  });

  mainWindow.webContents.on('will-redirect', (event, url) => {
    if (!isAllowedAppUrl(url)) {
      console.warn('[CEMS] Blocked redirect to:', typeof url === 'string' ? url.slice(0, 200) : '');
      event.preventDefault();
    }
  });

  mainWindow.webContents.on('will-attach-webview', (event) => {
    console.warn('[CEMS] Blocked webview attachment.');
    event.preventDefault();
  });

  // Fail closed if the preload bridge did not load: the renderer must never
  // silently fall back to browser storage or run without the app lock.
  mainWindow.webContents.on('did-finish-load', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    try {
      const bridgeReady = await mainWindow.webContents.executeJavaScript(
        'Boolean(window.cems && window.cems.isDesktop === true && window.cems.vault)',
        true,
      );
      if (!bridgeReady) {
        console.error('[CEMS] Secure preload bridge missing; refusing to continue.');
        try {
          dialog.showErrorBox(
            'CEMS could not start securely',
            'The secure desktop bridge failed to load, so CEMS will not read or save data. Restart CEMS; if this continues, reinstall it from the official release.',
          );
        } catch {
          // Ignore dialog failures (for example, when no interactive desktop is available).
        }
        app.quit();
      }
    } catch (error) {
      console.error('[CEMS] Preload bridge verification failed:', error);
    }
  });

  const devUrl = getDevServerUrl();
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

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
  const rawTitle = typeof payload?.title === 'string' && payload.title.trim() ? payload.title.trim() : 'CEMS';
  const title = rawTitle.slice(0, 200);
  const body = typeof payload?.body === 'string' ? payload.body.slice(0, 2000) : '';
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

// ---------------------------------------------------------------------------
// App lock state helpers
// ---------------------------------------------------------------------------

function refreshCooldown() {
  if (lockedUntil !== null && Date.now() >= lockedUntil) {
    lockedUntil = null;
    failedAttempts = 0;
  }
}

function getCooldownError() {
  refreshCooldown();
  if (lockedUntil === null) return null;
  const seconds = Math.max(1, Math.ceil((lockedUntil - Date.now()) / 1000));
  return {
    ok: false,
    error: `Too many failed PIN attempts. Try again in ${seconds} second${seconds === 1 ? '' : 's'}.`,
    remainingAttempts: 0,
    lockedUntil,
  };
}

function currentRemainingAttempts() {
  refreshCooldown();
  return Math.max(0, vault.MAX_FAILED_ATTEMPTS - failedAttempts);
}

function buildAuthSuccess() {
  failedAttempts = 0;
  lockedUntil = null;
  return { ok: true, remainingAttempts: vault.MAX_FAILED_ATTEMPTS, lockedUntil: null };
}

function registerFailedPinAttempt(message) {
  refreshCooldown();
  failedAttempts = Math.min(vault.MAX_FAILED_ATTEMPTS, failedAttempts + 1);
  const remainingAttempts = Math.max(0, vault.MAX_FAILED_ATTEMPTS - failedAttempts);
  if (failedAttempts >= vault.MAX_FAILED_ATTEMPTS) {
    lockedUntil = Date.now() + vault.LOCKOUT_MS;
    return {
      ok: false,
      error: 'Too many failed PIN attempts. Try again in 30 seconds.',
      remainingAttempts: 0,
      lockedUntil,
    };
  }
  return { ok: false, error: message, remainingAttempts, lockedUntil: null };
}

function lockGateError() {
  if (lockConfig.enabled && !sessionUnlocked) {
    return 'App is locked. Unlock with your PIN first.';
  }
  return null;
}

function ensureVaultUnlocked() {
  if (lockConfig.enabled && !sessionUnlocked) {
    throw new Error('App is locked. Unlock with your PIN to access local data.');
  }
}

function errorMessage(error, fallback) {
  if (error && typeof error.message === 'string' && error.message.trim()) return error.message.trim();
  return fallback;
}

function initializeLockState() {
  lockConfigCorrupt = false;
  try {
    const raw = vault.getInternal(vault.LOCK_KEY);
    if (raw === null) {
      lockConfig = vault.createDefaultLockConfig();
    } else {
      const parsed = vault.parseLockConfig(raw);
      if (parsed) {
        lockConfig = parsed;
      } else {
        // Fail closed: an existing lock entry that cannot be parsed must not
        // silently disable the PIN gate. The user can only recover by resetting
        // local app data (deleting the vault), matching the no-backdoor policy.
        console.error('[CEMS] Stored app lock configuration is invalid; keeping the app locked.');
        lockConfigCorrupt = true;
        lockConfig = { ...vault.createDefaultLockConfig(), enabled: true, salt: null, hash: null };
      }
    }
  } catch (error) {
    console.error('[CEMS] Unable to read app lock configuration:', errorMessage(error, 'unknown error'));
    if (vault.isEncryptionAvailable()) {
      // The vault is usable but its lock entry could not be read/decrypted.
      // Fail closed instead of exposing the app without its PIN.
      lockConfigCorrupt = true;
      lockConfig = { ...vault.createDefaultLockConfig(), enabled: true, salt: null, hash: null };
    } else {
      // No encrypted vault means no persisted data can be read in this session
      // anyway; run in memory with lock disabled.
      lockConfig = vault.createDefaultLockConfig();
    }
  }
  sessionUnlocked = !lockConfig.enabled;
  failedAttempts = 0;
  lockedUntil = null;
}

function persistLockConfig(nextConfig) {
  vault.setInternal(vault.LOCK_KEY, JSON.stringify(nextConfig));
  lockConfig = nextConfig;
}

// ---------------------------------------------------------------------------
// Storage / guide / export helpers
// ---------------------------------------------------------------------------

function encryptionBackendLabel() {
  if (process.platform === 'win32') return 'Windows DPAPI (Electron safeStorage)';
  if (process.platform === 'darwin') return 'macOS Keychain (safeStorage)';
  if (process.platform === 'linux') return 'Linux keyring (safeStorage)';
  return 'Electron safeStorage';
}

function findUserGuidePath() {
  const candidates = [];
  if (app.isPackaged) {
    candidates.push(path.join(path.dirname(app.getPath('exe')), 'README.md'));
    candidates.push(path.resolve(process.resourcesPath, '..', 'README.md'));
    candidates.push(path.join(process.resourcesPath, 'README.md'));
    if (typeof process.env.PORTABLE_EXECUTABLE_DIR === 'string' && process.env.PORTABLE_EXECUTABLE_DIR.trim()) {
      candidates.push(path.join(process.env.PORTABLE_EXECUTABLE_DIR.trim(), 'README.md'));
    }
  }
  candidates.push(path.resolve(__dirname, '..', 'docs', 'USER-GUIDE.md'));

  const seen = new Set();
  for (const candidate of candidates) {
    const resolved = path.resolve(candidate);
    const key = process.platform === 'win32' ? resolved.toLowerCase() : resolved;
    if (seen.has(key)) continue;
    seen.add(key);
    try {
      if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) return resolved;
    } catch {
      // Ignore unreadable candidate paths.
    }
  }
  return null;
}

function sanitizeExportFileName(fileName) {
  const fallback = `CEMS-Data-${new Date().toISOString().slice(0, 10)}.json`;
  if (typeof fileName !== 'string') return fallback;
  let base = fileName.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!base) return fallback;
  base = base.replace(/\\/g, '/');
  const segments = base.split('/').filter((part) => part && part !== '.' && part !== '..');
  base = segments.length > 0 ? segments[segments.length - 1] : '';
  base = base
    .replace(/[<>:"|?*]/g, '_')
    .replace(/^\.+/, '')
    .replace(/[. ]+$/g, '');
  if (!base) return fallback;
  if (!/\.json$/i.test(base)) base = `${base}.json`;
  if (base.length > 120) {
    base = `${base.slice(0, 115)}.json`;
  }
  // Windows reserves device names even when followed by a dot or extension
  // (for example CON.txt.json), so check the first dot-delimited segment.
  const firstSegment = base.split('.')[0];
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(firstSegment)) {
    base = `_${base}`;
  }
  return base;
}

// ---------------------------------------------------------------------------
// IPC handlers (all handle calls validate the sender and use async handlers)
// ---------------------------------------------------------------------------

ipcMain.on('cems:get-app-version', (event) => {
  try {
    validateSender(event);
    event.returnValue = app.getVersion();
  } catch {
    event.returnValue = '0.0.0';
  }
});

ipcMain.handle('cems:notify', async (event, payload) => {
  validateSender(event);
  return sendNotification(payload);
});

ipcMain.handle('cems:request-notification-permission', async (event) => {
  validateSender(event);
  return true;
});

ipcMain.handle('cems:get-notification-permission', async (event) => {
  validateSender(event);
  return Notification.isSupported() ? 'granted' : 'unsupported';
});

ipcMain.handle('cems:vault:get', async (event, key) => {
  validateSender(event);
  ensureVaultUnlocked();
  return vault.get(key);
});

ipcMain.handle('cems:vault:set', async (event, key, value) => {
  validateSender(event);
  ensureVaultUnlocked();
  return vault.set(key, value);
});

ipcMain.handle('cems:vault:remove', async (event, key) => {
  validateSender(event);
  ensureVaultUnlocked();
  return vault.remove(key);
});

ipcMain.handle('cems:vault:clear', async (event) => {
  validateSender(event);
  ensureVaultUnlocked();
  return vault.clear();
});

ipcMain.handle('cems:get-storage-info', async (event) => {
  validateSender(event);
  return {
    userDataPath: app.getPath('userData'),
    vaultPath: vault.getVaultPath() || path.join(app.getPath('userData'), vault.VAULT_FILE_NAME),
    encryptionAvailable: vault.isEncryptionAvailable(),
    encryptionBackend: encryptionBackendLabel(),
    appVersion: app.getVersion(),
    isPackaged: app.isPackaged,
  };
});

ipcMain.handle('cems:get-lock-status', async (event) => {
  validateSender(event);
  refreshCooldown();
  return {
    pinEnabled: Boolean(lockConfig.enabled),
    locked: Boolean(lockConfig.enabled && !sessionUnlocked),
    autoLockMinutes: lockConfig.autoLockMinutes,
    remainingAttempts: Math.max(0, vault.MAX_FAILED_ATTEMPTS - failedAttempts),
    lockedUntil: lockedUntil !== null && lockedUntil > Date.now() ? lockedUntil : null,
  };
});

ipcMain.handle('cems:configure-pin', async (event, pin) => {
  validateSender(event);
  const cooldown = getCooldownError();
  if (cooldown) return cooldown;
  if (lockConfig.enabled) {
    return { ok: false, error: 'App lock is already enabled. Use Change PIN instead.' };
  }
  if (!vault.validatePinFormat(pin)) {
    return {
      ok: false,
      error: 'PIN must be 4 to 12 digits.',
      remainingAttempts: currentRemainingAttempts(),
      lockedUntil: null,
    };
  }
  try {
    const credentials = vault.createPinCredentials(pin);
    const next = {
      version: 1,
      enabled: true,
      salt: credentials.salt,
      hash: credentials.hash,
      iterations: vault.LOCK_ITERATIONS,
      autoLockMinutes: lockConfig.autoLockMinutes,
    };
    persistLockConfig(next);
    sessionUnlocked = true;
    return buildAuthSuccess();
  } catch (error) {
    return { ok: false, error: errorMessage(error, 'Unable to configure app lock.') };
  }
});

ipcMain.handle('cems:verify-pin', async (event, pin) => {
  validateSender(event);
  if (lockConfigCorrupt) {
    return {
      ok: false,
      error: 'App lock configuration is damaged. Reset local CEMS data to continue: close CEMS and delete cems-vault.json from the CEMS app-data folder.',
      remainingAttempts: 0,
      lockedUntil: null,
    };
  }
  if (!lockConfig.enabled) {
    sessionUnlocked = true;
    return {
      ok: false,
      error: 'App lock is not enabled.',
      remainingAttempts: currentRemainingAttempts(),
      lockedUntil: null,
    };
  }
  const cooldown = getCooldownError();
  if (cooldown) return cooldown;
  if (!vault.validatePinFormat(pin)) {
    return {
      ok: false,
      error: 'PIN must be 4 to 12 digits.',
      remainingAttempts: currentRemainingAttempts(),
      lockedUntil: null,
    };
  }
  if (vault.verifyPinAgainstConfig(pin, lockConfig)) {
    sessionUnlocked = true;
    return buildAuthSuccess();
  }
  const failure = registerFailedPinAttempt('Incorrect PIN.');
  await delay(AUTH_FAILURE_DELAY_MS);
  return failure;
});

ipcMain.handle('cems:change-pin', async (event, currentPin, newPin) => {
  validateSender(event);
  if (!lockConfig.enabled) {
    return { ok: false, error: 'App lock is not enabled.' };
  }
  const gate = lockGateError();
  if (gate) return { ok: false, error: gate };
  const cooldown = getCooldownError();
  if (cooldown) return cooldown;
  if (!vault.validatePinFormat(currentPin)) {
    return {
      ok: false,
      error: 'Current PIN must be 4 to 12 digits.',
      remainingAttempts: currentRemainingAttempts(),
      lockedUntil: null,
    };
  }
  if (!vault.validatePinFormat(newPin)) {
    return {
      ok: false,
      error: 'New PIN must be 4 to 12 digits.',
      remainingAttempts: currentRemainingAttempts(),
      lockedUntil: null,
    };
  }
  if (!vault.verifyPinAgainstConfig(currentPin, lockConfig)) {
    const failure = registerFailedPinAttempt('Current PIN is incorrect.');
    await delay(AUTH_FAILURE_DELAY_MS);
    return failure;
  }
  try {
    const credentials = vault.createPinCredentials(newPin);
    const next = {
      version: 1,
      enabled: true,
      salt: credentials.salt,
      hash: credentials.hash,
      iterations: vault.LOCK_ITERATIONS,
      autoLockMinutes: lockConfig.autoLockMinutes,
    };
    persistLockConfig(next);
    sessionUnlocked = true;
    return buildAuthSuccess();
  } catch (error) {
    return { ok: false, error: errorMessage(error, 'Unable to change PIN.') };
  }
});

ipcMain.handle('cems:disable-pin', async (event, currentPin) => {
  validateSender(event);
  if (!lockConfig.enabled) {
    return { ok: false, error: 'App lock is not enabled.' };
  }
  const gate = lockGateError();
  if (gate) return { ok: false, error: gate };
  const cooldown = getCooldownError();
  if (cooldown) return cooldown;
  if (!vault.validatePinFormat(currentPin)) {
    return {
      ok: false,
      error: 'Current PIN must be 4 to 12 digits.',
      remainingAttempts: currentRemainingAttempts(),
      lockedUntil: null,
    };
  }
  if (!vault.verifyPinAgainstConfig(currentPin, lockConfig)) {
    const failure = registerFailedPinAttempt('Current PIN is incorrect.');
    await delay(AUTH_FAILURE_DELAY_MS);
    return failure;
  }
  try {
    const next = {
      version: 1,
      enabled: false,
      salt: null,
      hash: null,
      iterations: vault.LOCK_ITERATIONS,
      autoLockMinutes: lockConfig.autoLockMinutes,
    };
    persistLockConfig(next);
    sessionUnlocked = true;
    return buildAuthSuccess();
  } catch (error) {
    return { ok: false, error: errorMessage(error, 'Unable to disable app lock.') };
  }
});

ipcMain.handle('cems:set-auto-lock', async (event, minutes) => {
  validateSender(event);
  const gate = lockGateError();
  if (gate) return { ok: false, error: gate };
  const normalized = vault.normalizeAutoLockMinutes(minutes);
  if (normalized === null) {
    return { ok: false, error: 'Auto-lock timeout must be one of 0, 1, 5, 15, or 30 minutes.' };
  }
  try {
    const base = lockConfig || vault.createDefaultLockConfig();
    const next = {
      ...base,
      version: 1,
      iterations: vault.LOCK_ITERATIONS,
      autoLockMinutes: normalized,
    };
    persistLockConfig(next);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: errorMessage(error, 'Unable to update auto-lock setting.') };
  }
});

ipcMain.handle('cems:lock', async (event) => {
  validateSender(event);
  const pinEnabled = Boolean(lockConfig.enabled);
  if (pinEnabled) sessionUnlocked = false;
  return { ok: pinEnabled };
});

ipcMain.handle('cems:open-user-guide', async (event) => {
  validateSender(event);
  const guidePath = findUserGuidePath();
  if (!guidePath) return { ok: false, error: 'User guide not found' };
  if (E2E_MODE) return { ok: true, path: guidePath };
  try {
    const openError = await shell.openPath(guidePath);
    if (!openError) return { ok: true, path: guidePath };
    try {
      shell.showItemInFolder(guidePath);
    } catch (revealError) {
      console.error('[CEMS] showItemInFolder failed:', revealError);
    }
    return {
      ok: false,
      path: guidePath,
      error: 'Could not open the user guide directly; opened its folder instead.',
    };
  } catch (error) {
    console.error('[CEMS] openUserGuide failed:', error);
    try {
      shell.showItemInFolder(guidePath);
    } catch (revealError) {
      console.error('[CEMS] showItemInFolder failed:', revealError);
    }
    return {
      ok: false,
      path: guidePath,
      error: 'Could not open the user guide directly; opened its folder instead.',
    };
  }
});

ipcMain.handle('cems:export-data', async (event, fileName, content) => {
  validateSender(event);
  if (lockConfig.enabled && !sessionUnlocked) {
    return { ok: false, error: 'App is locked. Unlock with your PIN to export data.' };
  }
  if (typeof content !== 'string') {
    return { ok: false, error: 'Export content must be a string.' };
  }
  if (Buffer.byteLength(content, 'utf8') > EXPORT_MAX_BYTES) {
    return { ok: false, error: 'Export content exceeds the 128 MB limit.' };
  }
  try {
    const safeFileName = sanitizeExportFileName(fileName);
    if (E2E_EXPORT_DIR) {
      fs.mkdirSync(E2E_EXPORT_DIR, { recursive: true });
      const targetPath = path.join(E2E_EXPORT_DIR, safeFileName);
      fs.writeFileSync(targetPath, content, 'utf8');
      return { ok: true, path: targetPath };
    }
    let defaultPath = safeFileName;
    try {
      defaultPath = path.join(app.getPath('documents'), safeFileName);
    } catch {
      try {
        defaultPath = path.join(app.getPath('home'), safeFileName);
      } catch {
        defaultPath = safeFileName;
      }
    }
    const saveResult = await dialog.showSaveDialog(mainWindow, {
      title: 'Export CEMS data',
      defaultPath,
      filters: [{ name: 'JSON', extensions: ['json'] }],
      properties: ['createDirectory', 'showOverwriteConfirmation'],
    });
    if (!saveResult || saveResult.canceled || typeof saveResult.filePath !== 'string' || !saveResult.filePath) {
      return { ok: false, canceled: true };
    }
    fs.writeFileSync(saveResult.filePath, content, 'utf8');
    return { ok: true, path: saveResult.filePath };
  } catch (error) {
    console.error('[CEMS] exportData failed:', error);
    return {
      ok: false,
      error: `Failed to export data: ${errorMessage(error, 'unknown error')}`,
    };
  }
});

ipcMain.handle('cems:copy-text', async (event, text) => {
  validateSender(event);
  if (typeof text !== 'string') return false;
  if (Buffer.byteLength(text, 'utf8') > CLIPBOARD_MAX_BYTES) return false;
  try {
    clipboard.writeText(text);
    return true;
  } catch (error) {
    console.error('[CEMS] copyText failed:', error);
    return false;
  }
});

// Window/app control events: validate sender and ignore untrusted events.
ipcMain.on('cems:window-minimize', (event) => {
  if (!isTrustedSender(event)) return;
  mainWindow?.minimize();
});

ipcMain.on('cems:window-toggle-maximize', (event) => {
  if (!isTrustedSender(event)) return;
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});

ipcMain.on('cems:window-close', (event) => {
  if (!isTrustedSender(event)) return;
  mainWindow?.close();
});

ipcMain.on('cems:app-quit', (event) => {
  if (!isTrustedSender(event)) return;
  app.quit();
});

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
    try {
      vault.init({ userDataPath: app.getPath('userData') });
    } catch (error) {
      console.error('[CEMS] Vault initialization failed:', error);
    }
    initializeLockState();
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
