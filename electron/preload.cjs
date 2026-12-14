const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cems', {
  isDesktop: true,
  platform: process.platform,
  version: '1.0.0',
  minimize: () => ipcRenderer.send('cems:window-minimize'),
  toggleMaximize: () => ipcRenderer.send('cems:window-toggle-maximize'),
  close: () => ipcRenderer.send('cems:window-close'),
  quit: () => ipcRenderer.send('cems:app-quit'),
  notify: (payload) => ipcRenderer.invoke('cems:notify', payload),
  requestNotificationPermission: () => ipcRenderer.invoke('cems:request-notification-permission'),
  getNotificationPermission: () => ipcRenderer.invoke('cems:get-notification-permission'),
});
