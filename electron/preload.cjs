// Ponte segura entre o renderer (React) e o processo principal do Electron
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rottontinaDesktop', {
  isElectron: true,
  tray: {
    settings: value => ipcRenderer.invoke('tray:settings',value),
    update: state => ipcRenderer.invoke('tray:update',state),
    subscribe: callback => {
      const receive = (_event,action) => callback(action);
      ipcRenderer.on('tray:action',receive);
      return () => ipcRenderer.removeListener('tray:action',receive);
    },
  },
  syncFiles:{
    pick:()=>ipcRenderer.invoke('sync:pick'),
    list:a=>ipcRenderer.invoke('sync:list',a),
    read:a=>ipcRenderer.invoke('sync:read',a),
    write:a=>ipcRenderer.invoke('sync:write',a),
    onClose:fn=>{const cb=async()=>{try{await fn()}finally{ipcRenderer.send('sync:closed')}};ipcRenderer.on('sync:closing',cb);ipcRenderer.send('sync:listen',true);return ()=>{ipcRenderer.removeListener('sync:closing',cb);ipcRenderer.send('sync:listen',false)}}
  },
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
