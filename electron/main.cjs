// Processo principal do Electron (base desktop do Rottontina)
const { app, BrowserWindow, shell } = require('electron');
const path = require('node:path');

app.setName('Rottontina');

const isDev = process.argv.includes('--dev');
let mainWindow = null;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  function createMainWindow() {
    mainWindow = new BrowserWindow({
      width: 1280,
      height: 820,
      minWidth: 380,
      minHeight: 540,
      backgroundColor: '#191919',
      autoHideMenuBar: true,
      icon: path.join(__dirname, '../dist/icon-512.png'),
      title: 'Rottontina',
      webPreferences: {
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        preload: path.join(__dirname, 'preload.cjs'),
      },
    });

    // Links externos abrem no navegador padrão do sistema operacional
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https?:\/\//i.test(url)) {
        shell.openExternal(url);
      }
      return { action: 'deny' };
    });

    if (isDev) {
      mainWindow.loadURL('http://localhost:5173');
    } else {
      mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
    }
  }

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    createMainWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
