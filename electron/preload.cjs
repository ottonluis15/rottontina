// Ponte segura entre o renderer (React) e o processo principal do Electron
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rottontinaDesktop', {
  isElectron: true,
  platform: process.platform,
  openChaosControl: (target) => ipcRenderer.invoke('chaos-control:open', target),
  pickChaosTarget: (kind) => ipcRenderer.invoke('chaos-control:pick-target', kind),
  showNotification: (payload) => ipcRenderer.invoke('system:notify', payload),
  exportHtmlToPdf: (payload) => ipcRenderer.invoke('export:html-to-pdf', payload),
});
