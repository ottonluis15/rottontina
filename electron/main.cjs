// Processo principal do Electron (base desktop do Rottontina)
const { app, BrowserWindow, dialog, ipcMain, Notification, shell } = require('electron');
const { spawn } = require('node:child_process');
const { existsSync, readFileSync, statSync, writeFileSync } = require('node:fs');
const path = require('node:path');

app.setName('Rottontina');

const isDev = process.argv.includes('--dev');
let mainWindow = null;

/** Caminhos comuns de instalação do Chaos Control no Windows (instalador NSIS) */
function findInstalledChaosControlWindows() {
  if (process.platform !== 'win32') return null;
  const candidates = [
    process.env.LOCALAPPDATA &&
      path.join(process.env.LOCALAPPDATA, 'Programs', 'Chaos Control', 'Chaos Control.exe'),
    process.env.LOCALAPPDATA &&
      path.join(process.env.LOCALAPPDATA, 'Programs', 'chaos-control', 'Chaos Control.exe'),
    process.env.ProgramFiles &&
      path.join(process.env.ProgramFiles, 'Chaos Control', 'Chaos Control.exe'),
    process.env['ProgramFiles(x86)'] &&
      path.join(process.env['ProgramFiles(x86)'], 'Chaos Control', 'Chaos Control.exe'),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

/** Abre o Chaos Control a partir de executável, projeto local ou URL */
async function openChaosControlTarget(rawTarget) {
  const target = String(rawTarget || '').trim();

  // 1. Sem destino informado: tenta autodetectar o executável instalado no Windows
  if (!target) {
    const autoDetected = findInstalledChaosControlWindows();
    if (autoDetected) {
      const errMsg = await shell.openPath(autoDetected);
      if (!errMsg) {
        return {
          ok: true,
          mode: 'executable',
          message: `Chaos Control aberto automaticamente (${autoDetected}).`,
        };
      }
      return { ok: false, mode: 'none', message: errMsg };
    }
    return {
      ok: false,
      mode: 'none',
      message: 'Nenhum caminho ou URL configurado para o Chaos Control.',
    };
  }

  // 2. URL web ou deep link (http://, https:// ou esquema customizado tipo chaos://)
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(target)) {
    try {
      await shell.openExternal(target);
      return { ok: true, mode: 'external', message: 'Chaos Control aberto externamente.' };
    } catch (error) {
      return {
        ok: false,
        mode: 'none',
        message: error instanceof Error ? error.message : 'Falha ao abrir URL externa.',
      };
    }
  }

  // 3. Caminho local (arquivo executável ou pasta do projeto Chaos Control)
  const resolved = path.resolve(target);
  if (!existsSync(resolved)) {
    return {
      ok: false,
      mode: 'none',
      message: `Caminho não encontrado no computador: ${resolved}`,
    };
  }

  const stat = statSync(resolved);

  if (stat.isFile()) {
    const errMsg = await shell.openPath(resolved);
    if (errMsg) {
      return { ok: false, mode: 'none', message: errMsg };
    }
    return {
      ok: true,
      mode: 'executable',
      message: 'Chaos Control iniciado a partir do executável local.',
    };
  }

  if (stat.isDirectory()) {
    // Verifica executável empacotado dentro da pasta
    const directExe = path.join(resolved, 'Chaos Control.exe');
    if (existsSync(directExe)) {
      const errMsg = await shell.openPath(directExe);
      if (!errMsg) {
        return { ok: true, mode: 'executable', message: 'Chaos Control aberto da pasta local.' };
      }
    }

    // Verifica projeto Node/Electron do Chaos Control (package.json com script "desktop")
    const pkgPath = path.join(resolved, 'package.json');
    if (existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
        const hasDesktopScript = Boolean(pkg?.scripts?.desktop);
        if (hasDesktopScript) {
          const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
          const child = spawn(npmBin, ['run', 'desktop'], {
            cwd: resolved,
            detached: true,
            stdio: 'ignore',
            windowsHide: true,
          });
          child.unref();
          return {
            ok: true,
            mode: 'project',
            message: 'Projeto local do Chaos Control iniciado (npm run desktop).',
          };
        }
      } catch (error) {
        return {
          ok: false,
          mode: 'none',
          message:
            error instanceof Error ? error.message : 'Não foi possível ler o package.json do projeto.',
        };
      }
    }

    // Último recurso local: abrir www/index.html se existir
    const wwwIndex = path.join(resolved, 'www', 'index.html');
    if (existsSync(wwwIndex)) {
      const errMsg = await shell.openPath(wwwIndex);
      if (!errMsg) {
        return {
          ok: true,
          mode: 'executable',
          message: 'Interface local do Chaos Control aberta (www/index.html).',
        };
      }
    }

    return {
      ok: false,
      mode: 'none',
      message: 'Pasta encontrada, mas não contém executável nem projeto Chaos Control reconhecido.',
    };
  }

  return { ok: false, mode: 'none', message: 'Destino local não suportado.' };
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let tray;
  function createMainWindow() {
    mainWindow = new BrowserWindow({
      show: !!pendingRoute || !tray.startHidden(),
      width: 1280,
      height: 820,
      minWidth: 380,
      minHeight: 540,
      backgroundColor: '#191919',
      autoHideMenuBar: true,
      icon: path.join(__dirname, '../dist/icon-512.png'),
      title: 'Rottontina',
      webPreferences: {
        backgroundThrottling: false,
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

    tray.attach(mainWindow);
    const windowToClose=mainWindow;
    let listening=false,waiting=false,finished=false,deadline;
    const listen=(e,enabled)=>{if(e.sender===windowToClose.webContents)listening=enabled===true;};
    const finish=()=>{if(waiting && !finished){finished=true;clearTimeout(deadline);windowToClose.close();}};
    const ack=e=>{if(e.sender===windowToClose.webContents)finish();};
    ipcMain.on('sync:listen',listen);ipcMain.on('sync:closed',ack);
    windowToClose.on('close',event=>{
      if(event.defaultPrevented||!listening||finished)return;
      event.preventDefault();
      if(waiting)return;
      waiting=true;deadline=setTimeout(finish,15000);
      windowToClose.webContents.send('sync:closing');
    });
    windowToClose.on('closed',()=>{clearTimeout(deadline);ipcMain.removeListener('sync:listen',listen);ipcMain.removeListener('sync:closed',ack);});
    if (isDev) {
      mainWindow.loadURL('http://localhost:5173');
    } else {
      mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
    }
  }

  const routeLink = url => {
    const routes = {'rottontina://sync':'gestor','rottontina://calculator':'calculator','rottontina://settings':'settings','rottontina://home':'home'};
    const route = routes[String(url).replace(/\/$/, '')];
    if (typeof route !== 'string') return;
    pendingRoute = route;
    tray?.show();
    if(mainWindow && !mainWindow.isDestroyed())mainWindow.webContents.send('exchange:link');
  };
  let pendingRoute = null;
  process.argv.forEach(routeLink);
  app.on('open-url', (event,url) => { event.preventDefault(); routeLink(url); });
  ipcMain.handle('exchange:take-link', event => {
    if (event.senderFrame !== mainWindow?.webContents.mainFrame) return null;
    const route = pendingRoute; pendingRoute = null; return route;
  });
  app.on('second-instance', (_event,argv) => {
    argv.forEach(routeLink);
    tray?.show();
  });

  app.whenReady().then(() => {
    if (app.isPackaged) app.setAsDefaultProtocolClient('rottontina');
    require('./sync.cjs').registerSync({app,dialog,ipcMain}, () => mainWindow, isDev);
    require('./exchange.cjs').registerExchange({app,dialog,ipcMain}, () => mainWindow, isDev);
    require('./shortcuts.cjs').registerShortcuts({ app, dialog, ipcMain, shell }, () => mainWindow, isDev);
    ipcMain.handle('chaos-control:open', async (_event, target) => {
      return openChaosControlTarget(target);
    });

    ipcMain.handle('chaos-control:pick-target', async (_event, kind) => {
      const properties =
        kind === 'directory' ? ['openDirectory'] : ['openFile'];
      const result = await dialog.showOpenDialog(mainWindow || undefined, {
        title:
          kind === 'directory'
            ? 'Selecionar pasta do projeto Chaos Control'
            : 'Selecionar executável do Chaos Control',
        properties,
        filters:
          kind === 'directory'
            ? undefined
            : [
                { name: 'Executáveis', extensions: ['exe', 'lnk', 'AppImage', 'app', 'bat', 'sh'] },
                { name: 'Todos os arquivos', extensions: ['*'] },
              ],
      });
      if (result.canceled || !result.filePaths.length) return null;
      return result.filePaths[0];
    });

    ipcMain.handle('system:notify', async (_event, payload) => {
      try {
        if (!Notification.isSupported()) return false;
        const notif = new Notification({
          title: String(payload?.title || 'Rottontina'),
          body: String(payload?.body || ''),
          icon: path.join(__dirname, '../dist/icon-512.png'),
        });
        notif.show();
        return true;
      } catch {
        return false;
      }
    });

    ipcMain.handle('export:html-to-pdf', async (_event, payload) => {
      const html = String(payload?.html || '');
      const defaultFileName = String(payload?.defaultFileName || 'rottontina-export.pdf');
      const saveRes = await dialog.showSaveDialog(mainWindow || undefined, {
        title: 'Salvar PDF',
        defaultPath: defaultFileName,
        filters: [{ name: 'Documento PDF', extensions: ['pdf'] }],
      });
      if (saveRes.canceled || !saveRes.filePath) {
        return { ok: false, canceled: true };
      }

      const printWin = new BrowserWindow({
        show: false,
        webPreferences: {
          sandbox: true,
          contextIsolation: true,
          nodeIntegration: false,
        },
      });
      try {
        await printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
        const pdfBuffer = await printWin.webContents.printToPDF({
          printBackground: true,
          pageSize: 'A4',
          margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 },
        });
        writeFileSync(saveRes.filePath, pdfBuffer);
        return { ok: true, filePath: saveRes.filePath };
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Falha ao gerar PDF.',
        };
      } finally {
        if (!printWin.isDestroyed()) printWin.destroy();
      }
    });

    tray=require('./tray.cjs').installTray(require('electron'),()=>mainWindow,isDev,createMainWindow);
    createMainWindow();
    app.on('activate', () => {
      if (!mainWindow || mainWindow.isDestroyed()) createMainWindow();
      tray.show();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
