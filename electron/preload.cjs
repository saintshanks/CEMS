'use strict';

const { contextBridge, ipcRenderer } = require('electron');

function readArg(prefix) {
  try {
    if (!Array.isArray(process.argv)) return null;
    for (const arg of process.argv) {
      if (typeof arg === 'string' && arg.startsWith(prefix)) {
        return arg.slice(prefix.length);
      }
    }
  } catch {
    // Ignore and fall back to IPC.
  }
  return null;
}

function resolveAppVersion() {
  const fromArg = readArg('--cems-app-version=');
  if (typeof fromArg === 'string' && /^[0-9A-Za-z][0-9A-Za-z.+-]{0,39}$/.test(fromArg)) {
    return fromArg;
  }
  try {
    const fromIpc = ipcRenderer.sendSync('cems:get-app-version');
    if (typeof fromIpc === 'string' && fromIpc.length > 0 && fromIpc.length <= 64) {
      return fromIpc;
    }
  } catch {
    // Ignore and use safe placeholder.
  }
  return '0.0.0';
}

const appVersion = resolveAppVersion();

contextBridge.exposeInMainWorld('cems', {
  isDesktop: true,
  platform: process.platform,
  version: appVersion,
  minimize: () => ipcRenderer.send('cems:window-minimize'),
  toggleMaximize: () => ipcRenderer.send('cems:window-toggle-maximize'),
  close: () => ipcRenderer.send('cems:window-close'),
  quit: () => ipcRenderer.send('cems:app-quit'),
  notify: (payload) => ipcRenderer.invoke('cems:notify', payload),
  requestNotificationPermission: () => ipcRenderer.invoke('cems:request-notification-permission'),
  getNotificationPermission: () => ipcRenderer.invoke('cems:get-notification-permission'),
  vault: {
    get: (key) => ipcRenderer.invoke('cems:vault:get', key),
    set: (key, value) => ipcRenderer.invoke('cems:vault:set', key, value),
    remove: (key) => ipcRenderer.invoke('cems:vault:remove', key),
    clear: () => ipcRenderer.invoke('cems:vault:clear'),
  },
  getStorageInfo: () => ipcRenderer.invoke('cems:get-storage-info'),
  getLockStatus: () => ipcRenderer.invoke('cems:get-lock-status'),
  configurePin: (pin) => ipcRenderer.invoke('cems:configure-pin', pin),
  verifyPin: (pin) => ipcRenderer.invoke('cems:verify-pin', pin),
  changePin: (currentPin, newPin) => ipcRenderer.invoke('cems:change-pin', currentPin, newPin),
  disablePin: (currentPin) => ipcRenderer.invoke('cems:disable-pin', currentPin),
  setAutoLock: (minutes) => ipcRenderer.invoke('cems:set-auto-lock', minutes),
  lock: () => ipcRenderer.invoke('cems:lock'),
  openUserGuide: () => ipcRenderer.invoke('cems:open-user-guide'),
  exportData: (fileName, content) => ipcRenderer.invoke('cems:export-data', fileName, content),
  copyText: (text) => ipcRenderer.invoke('cems:copy-text', text),
});
