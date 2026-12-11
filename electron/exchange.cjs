const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { pathToFileURL } = require('node:url');

async function writeAtomic(dir, name, text) {
  const tmp = path.join(dir, '.' + name + '.' + randomUUID() + '.tmp');
  const handle = await fs.open(tmp, 'wx', 0o600);
  try {
    try { await handle.writeFile(text, 'utf8'); await handle.sync(); }
    finally { await handle.close(); }
    await fs.rename(tmp, path.join(dir, name));
  } finally { await fs.rm(tmp, { force: true }); }
}

function registerExchange({app, dialog, ipcMain}, windowFor, dev) {
  const configDir = app.getPath('userData');
  const configName = 'pasta-integracao.json';
  async function folder() {
    try { return JSON.parse(await fs.readFile(path.join(configDir, configName), 'utf8')); }
    catch (e) { if (e.code === 'ENOENT') return ''; throw e; }
  }
  const handlers = {
    folder: async () => ({folder:await folder()}),
    disconnect: async () => { await writeAtomic(configDir, configName, JSON.stringify('')); },
    pick: async () => {
      const choice = await dialog.showOpenDialog(windowFor(), {title:'Pasta compartilhada com o Chaos Control', properties:['openDirectory','createDirectory']});
      if (!choice.canceled) await writeAtomic(configDir, configName, JSON.stringify(await fs.realpath(choice.filePaths[0])));
      return {folder:await folder()};
    },
    read: async () => {
      const dir = await folder();
      if (!dir) return {text:null};
      const file = path.join(dir,'chaoscontrol-export.json');
      try {
        const stat = await fs.lstat(file);
        if (!stat.isFile() || stat.size > 2097152) throw Error('Arquivo inválido ou acima de 2 MiB.');
        return {text:await fs.readFile(file,'utf8')};
      } catch (e) { if (e.code === 'ENOENT') return {text:null}; throw e; }
    },
    write: async ({text,folder:expected}) => {
      const dir = await folder();
      if (!dir || expected !== dir || typeof text !== 'string' || text.length > 8192) throw Error('Exportação inválida.');
      const data = JSON.parse(text);
      if (data.app !== 'rottontina' || data.contractVersion !== 1) throw Error('Contrato inválido.');
      await writeAtomic(dir,'rottontina-export.json',text);
    }
  };
  for (const [name,handler] of Object.entries(handlers)) ipcMain.handle('exchange:'+name,(event,arg)=>{
    const win = windowFor();
    const url = new URL(event.senderFrame.url);
    if (!win || event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame ||
      !(dev ? url.origin === 'http://localhost:5173' : url.href.split('#')[0] === pathToFileURL(path.join(__dirname,'../dist/index.html')).href))
      throw Error('Janela inválida.');
    return handler(arg);
  });
}
module.exports = { registerExchange, writeAtomic };
