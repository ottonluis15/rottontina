const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { pathToFileURL } = require('node:url');

// Protocolos completos, sem parâmetros ou ações adicionais.
const protocols = new Set(['spotify:', 'steam://']);

function validExecutable(file) {
  if (!path.isAbsolute(file) || !fs.existsSync(file) || fs.realpathSync(file) !== file) return false;
  const stat = fs.statSync(file);
  if (process.platform === 'darwin' && file.endsWith('.app')) return stat.isDirectory();
  if (!stat.isFile()) return false;
  if (process.platform === 'win32') return path.extname(file).toLowerCase() === '.exe';
  fs.accessSync(file, fs.constants.X_OK);
  const fd = fs.openSync(file, 'r');
  try {
    const header = Buffer.alloc(4);
    fs.readSync(fd, header, 0, 4, 0);
    return header.equals(Buffer.from([127,69,76,70])) ||
      (process.platform === 'darwin' && ['cffaedfe','feedfacf','cafebabe','cafebabf'].includes(header.toString('hex')));
  } finally { fs.closeSync(fd); }
}

function registerShortcuts({ app, dialog, ipcMain, shell }, getWindow, isDev) {
  const listFile = path.join(app.getPath('userData'), 'atalhos-permitidos.json');
  const localPage = pathToFileURL(path.join(__dirname, '../dist/index.html')).href;
  function trusted(event) {
    const win = getWindow();
    if (!win || event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame) return false;
    const page = new URL(event.senderFrame.url);
    return isDev ? page.origin === 'http://localhost:5173' : page.href.split('#')[0] === localPage;
  }
  function approved() {
    if (!fs.existsSync(listFile)) return [];
    const list = JSON.parse(fs.readFileSync(listFile, 'utf8'));
    return Array.isArray(list) ? list.filter(v => typeof v === 'string') : [];
  }
  function permit(value) {
    const list = new Set(approved());
    list.add(value);
    fs.writeFileSync(listFile + '.tmp', JSON.stringify([...list]), { mode: 0o600 });
    fs.renameSync(listFile + '.tmp', listFile);
  }
  ipcMain.handle('shortcuts:pick', async event => {
    if (!trusted(event)) throw new Error('Janela inválida.');
    const result = await dialog.showOpenDialog(getWindow(), {
      title: 'Permitir aplicativo nos atalhos do Rottontina',
      properties: ['openFile'],
      ...(process.platform === 'win32' ? { filters: [{ name: 'Aplicativos', extensions: ['exe'] }] } : {}),
    });
    if (result.canceled) return null;
    const file = fs.realpathSync(result.filePaths[0]);
    if (!validExecutable(file)) throw new Error('Selecione um aplicativo executável.');
    permit(file);
    return file;
  });
  ipcMain.handle('shortcuts:open', async (event, target) => {
    if (!trusted(event) || typeof target !== 'string') return false;
    try {
      // Aceita apenas a raiz do protocolo. Outros apps registrados exigem aprovação local.
      if (/^[a-z][a-z0-9+.-]{1,62}:(?:\/\/)?$/i.test(target)) {
        const scheme = target.split(':')[0].toLowerCase();
        if (['file','http','https','data','javascript','shell','blob','about','intent'].includes(scheme)) return false;
        const handler = app.getApplicationNameForProtocol(scheme + '://');
        if (!handler) return false;
        if (!protocols.has(target) && !approved().includes(target)) {
          const choice = await dialog.showMessageBox(getWindow(), {
            type: 'question', title: 'Permitir aplicativo neste PC?',
            message: 'Abrir ' + handler + ' pelo protocolo ' + target + '?',
            detail: 'Essa permissão ficará salva neste computador.',
            buttons: ['Cancelar', 'Permitir'], defaultId: 0, cancelId: 0,
          });
          if (choice.response !== 1) return false;
          permit(target);
        }
        await shell.openExternal(target);
        return true;
      }
      if (!approved().includes(target) || !validExecutable(target)) return false;
      if (process.platform === 'darwin' && target.endsWith('.app')) return !(await shell.openPath(target));
      return await new Promise(resolve => {
        const child = spawn(target, [], { shell: false, detached: true, stdio: 'ignore' });
        child.once('error', () => resolve(false));
        child.once('spawn', () => { child.unref(); resolve(true); });
      });
    } catch { return false; }
  });
  ipcMain.handle('shortcuts:web', async (event, value) => {
    if (!trusted(event) || typeof value !== 'string') return false;
    try {
      const url = new URL(value);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return false;
      await shell.openExternal(url.href);
      return true;
    } catch { return false; }
  });
}
module.exports = { registerShortcuts };
