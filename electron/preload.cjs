// Ponte segura entre o renderer (React) e o processo principal do Electron
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rottontinaDesktop', {
  isElectron: true,
  exchange: {
    folder: () => ipcRenderer.invoke('exchange:folder'),
    pick: () => ipcRenderer.invoke('exchange:pick'),
    disconnect: () => ipcRenderer.invoke('exchange:disconnect'),
    read: () => ipcRenderer.invoke('exchange:read'),
    write: payload => ipcRenderer.invoke('exchange:write',payload),
    takeLink: () => ipcRenderer.invoke('exchange:take-link'),
    onLink: callback => { const fn=()=>callback(); ipcRenderer.on('exchange:link',fn); return ()=>ipcRenderer.removeListener('exchange:link',fn); },
  },
  platform: process.platform,
  pickShortcut: () => ipcRenderer.invoke('shortcuts:pick'),
  openShortcut: (target) => ipcRenderer.invoke('shortcuts:open', target),
  openShortcutWeb: (url) => ipcRenderer.invoke('shortcuts:web', url),
  openChaosControl: (target) => ipcRenderer.invoke('chaos-control:open', target),
  pickChaosTarget: (kind) => ipcRenderer.invoke('chaos-control:pick-target', kind),
  showNotification: (payload) => ipcRenderer.invoke('system:notify', payload),
  exportHtmlToPdf: (payload) => ipcRenderer.invoke('export:html-to-pdf', payload),
});
