// Ponte segura entre o renderer (React) e o processo principal do Electron
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('rottontinaDesktop', {
  isElectron: true,
  platform: process.platform,
});
