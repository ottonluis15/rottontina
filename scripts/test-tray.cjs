// Usa o Electron real e um perfil temporário sem acessar os dados pessoais.
const electron = require('electron');
const { app, BrowserWindow, Menu } = electron;
const { installTray } = require('../electron/tray.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { tmpdir } = require('node:os');
const { setTimeout: delay } = require('node:timers/promises');
const dir = fs.mkdtempSync(path.join(tmpdir(), 'rot-bandeja-'));
app.setPath('userData', dir);
app.disableHardwareAcceleration();

async function test() {
  let win, menu;
  electron.ipcMain.handle('exchange:take-link', () => null);
  require('../electron/exchange.cjs').registerExchange(electron, () => win, false);
  const capture = {
    buildFromTemplate(items) {
      menu = Menu.buildFromTemplate(items);
      return menu;
    },
  };
  const tray = installTray(
    {
      app,
      Menu: capture,
      Tray: electron.Tray,
      nativeImage: electron.nativeImage,
      ipcMain: electron.ipcMain,
    },
    () => win,
    false,
  );
  assert.equal(tray.startHidden(), false);
  win = new BrowserWindow({
    show: false,
    webPreferences: {
      preload: path.resolve(__dirname, '../electron/preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      backgroundThrottling: false,
    },
  });
  tray.attach(win);
  const run = (code) => win.webContents.executeJavaScript(code);
  await win.loadFile(path.resolve(__dirname, '../dist/index.html'));
  const api = 'window.rottontinaDesktop.tray';
  const settings = await run(api + '.settings(true)');
  assert.equal(settings.available, true);
  assert.equal(tray.startHidden(), true);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'bandeja.json'), 'utf8')).minimized, true);
  async function wait(fn) {
    for (let i = 0; i < 150; i++) {
      if (await fn()) return;
      await delay(80);
    }
    throw Error('Tempo esgotado para ' + fn);
  }
  const find = (label) => menu?.items.find((item) => item.label.startsWith(label));
  await wait(() => find('Hábitos de hoje'));
  const habits = () => find('Hábitos de hoje').submenu.items;
  const item = habits()[0];
  item.click();
  await wait(() => habits().some((h) => h.label === item.label && h.checked));
  find('Iniciar Pomodoro').click();
  await wait(() => find('Pausar Pomodoro'));
  find('Pausar Pomodoro').click();
  await wait(() => find('Iniciar Pomodoro'));
  win.close();
  await delay(100);
  assert.equal(win.isDestroyed(), false);
  assert.equal(win.isVisible(), false);
  await run(api + '.settings(false)');
  assert.equal(tray.startHidden(), false);
  console.log('Bandeja, menu, IPC, hábitos, Pomodoro e preferência verificados.');
}
app
  .whenReady()
  .then(test)
  .then(() => app.exit(0))
  .catch((err) => {
    console.error(err);
    app.exit(1);
  });
