// Ponte segura entre o processo renderer (React) e o processo principal do Electron
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rottontinaDesktop', {
  isElectron: true,
  platform: process.platform,
  launchChaosControl: (target, preferInternalWindow = false) =>
    ipcRenderer.invoke('chaos:launch', { target, preferInternalWindow }),
  pickChaosControlFile: () => ipcRenderer.invoke('chaos:pick-file'),
});
