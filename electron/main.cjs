// Processo principal do Electron para o aplicativo desktop Rottontina
const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const { existsSync, statSync } = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

app.setName('Rottontina');

const isDev = process.argv.includes('--dev');
let mainWindow = null;
let chaosWindow = null;

// Garante instância única do aplicativo no desktop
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

    // Links externos abrem no navegador padrão do sistema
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

  // Caminhos padrão onde o instalador NSIS do Chaos Control costuma ser instalado no Windows
  function detectDefaultChaosControlPath() {
    if (process.platform === 'win32') {
      const localAppData = process.env.LOCALAPPDATA || '';
      const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
      const candidates = [
        path.join(localAppData, 'Programs', 'Chaos Control', 'Chaos Control.exe'),
        path.join(programFiles, 'Chaos Control', 'Chaos Control.exe'),
        path.join(localAppData, 'ChaosControl', 'Chaos Control.exe'),
      ];
      return candidates.find((candidate) => candidate && existsSync(candidate)) || null;
    }
    return null;
  }

  // Abre uma janela dedicada para o Chaos Control (quando for pasta www/ ou URL interna)
  function openChaosInWindow(targetUrlOrFile, isLocalFile) {
    if (chaosWindow && !chaosWindow.isDestroyed()) {
      chaosWindow.focus();
      return;
    }
    chaosWindow = new BrowserWindow({
      width: 1180,
      height: 800,
      minWidth: 380,
      minHeight: 500,
      backgroundColor: '#191919',
      autoHideMenuBar: true,
      title: 'Chaos Control',
      webPreferences: {
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
      },
    });
    if (isLocalFile) {
      chaosWindow.loadFile(targetUrlOrFile);
    } else {
      chaosWindow.loadURL(targetUrlOrFile);
    }
    chaosWindow.on('closed', () => {
      chaosWindow = null;
    });
  }

  // IPC: abrir o Chaos Control no desktop (executável local, pasta do projeto ou URL)
  ipcMain.handle('chaos:launch', async (_event, payload) => {
    const rawTarget = String(payload?.target || '').trim();
    const preferInternalWindow = Boolean(payload?.preferInternalWindow);

    // 1. Se o alvo configurado for uma URL http/https
    if (/^https?:\/\//i.test(rawTarget)) {
      if (preferInternalWindow) {
        openChaosInWindow(rawTarget, false);
        return { ok: true, method: 'internal-window', message: 'Chaos Control aberto em janela interna.' };
      }
      await shell.openExternal(rawTarget);
      return { ok: true, method: 'external-url', message: 'URL do Chaos Control aberta no navegador.' };
    }

    // 2. Resolve caminho local (configurado ou autodetectado no Windows)
    const resolvedPath = rawTarget || detectDefaultChaosControlPath();
    if (!resolvedPath) {
      return {
        ok: false,
        reason: 'not-configured',
        message: 'Nenhum caminho ou URL configurado e o executável padrão do Chaos Control não foi encontrado.',
      };
    }

    // Se for um package name Android informado por engano no desktop, avisa para configurar o caminho PC
    if (/^[a-z0-9_]+(\.[a-z0-9_]+){2,}$/i.test(resolvedPath) && !existsSync(resolvedPath)) {
      const detected = detectDefaultChaosControlPath();
      if (detected) {
        const err = await shell.openPath(detected);
        if (!err) {
          return { ok: true, method: 'autodetect', message: `Chaos Control aberto em ${detected}.` };
        }
      }
      return {
        ok: false,
        reason: 'android-package-on-desktop',
        message: 'O valor atual parece ser um pacote Android. No PC, informe o caminho do Chaos Control.exe, a pasta www/ ou uma URL.',
      };
    }

    if (!existsSync(resolvedPath)) {
      return {
        ok: false,
        reason: 'not-found',
        message: `Caminho não encontrado: ${resolvedPath}`,
      };
    }

    try {
      const stats = statSync(resolvedPath);

      // Se o usuário apontou para a pasta do projeto Chaos Control, tenta abrir www/index.html
      if (stats.isDirectory()) {
        const wwwIndex = path.join(resolvedPath, 'www', 'index.html');
        const directIndex = path.join(resolvedPath, 'index.html');
        if (existsSync(wwwIndex)) {
          openChaosInWindow(wwwIndex, true);
          return { ok: true, method: 'project-www', message: 'Chaos Control aberto a partir da pasta www/.' };
        }
        if (existsSync(directIndex)) {
          openChaosInWindow(directIndex, true);
          return { ok: true, method: 'folder-index', message: 'Chaos Control aberto a partir do index.html.' };
        }
        await shell.openPath(resolvedPath);
        return { ok: true, method: 'open-folder', message: 'Pasta do Chaos Control aberta.' };
      }

      // Se apontou diretamente para um arquivo HTML
      if (/\.html?$/i.test(resolvedPath)) {
        openChaosInWindow(resolvedPath, true);
        return { ok: true, method: 'local-html', message: 'Chaos Control aberto em janela interna.' };
      }

      // Se apontou para um executável (.exe, .AppImage, .bat, etc.)
      if (process.platform === 'win32' && /\.exe$/i.test(resolvedPath)) {
        const child = spawn(resolvedPath, [], { detached: true, stdio: 'ignore' });
        child.unref();
        return { ok: true, method: 'spawn-exe', message: 'Chaos Control iniciado.' };
      }

      const openError = await shell.openPath(resolvedPath);
      if (openError) {
        return { ok: false, reason: 'open-error', message: openError };
      }
      return { ok: true, method: 'shell-open', message: 'Chaos Control aberto.' };
    } catch (err) {
      return {
        ok: false,
        reason: 'exception',
        message: err instanceof Error ? err.message : 'Erro ao iniciar o Chaos Control.',
      };
    }
  });

  // IPC: seletor nativo de arquivo/executável para facilitar a configuração no PC
  ipcMain.handle('chaos:pick-file', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Selecionar executável ou index.html do Chaos Control',
      properties: ['openFile'],
      filters: [
        { name: 'Aplicativos e Web', extensions: ['exe', 'lnk', 'bat', 'cmd', 'AppImage', 'app', 'html'] },
        { name: 'Todos os arquivos', extensions: ['*'] },
      ],
    });
    if (result.canceled || !result.filePaths.length) return null;
    return result.filePaths[0];
  });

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
