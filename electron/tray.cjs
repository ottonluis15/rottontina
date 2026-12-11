const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { writeAtomic } = require('./exchange.cjs');

// O menu recebe só a atividade, os hábitos e o estado do temporizador.
function menuItems(state, show, send, quit) {
  const items = [{ label: 'Abrir Rottontina', click: show }, { type: 'separator' }];
  if (state && !state.locked) {
    const habits = state.habits.map((h) => ({
      label: h.name.replaceAll('&', '&&'),
      type: 'checkbox',
      checked: h.done,
      click: () => send({ kind: 'habit', id: h.id, date: state.date, done: !h.done }),
    }));
    items.push(
      { label: 'Agora · ' + state.current.replaceAll('&', '&&'), enabled: false },
      habits.length
        ? { label: 'Hábitos de hoje', submenu: habits }
        : { label: 'Nenhum hábito cadastrado', enabled: false },
      {
        label:
          (state.running ? 'Pausar' : 'Iniciar') +
          ' Pomodoro · ' +
          (state.phase === 'break' ? 'Pausa' : 'Foco'),
        click: () => send({ kind: 'timer', running: !state.running }),
      },
      {
        label: 'Diário de hoje',
        click: () => {
          show();
          send({ kind: 'diary' });
        },
      },
    );
  } else {
    items.push({ label: state ? 'Desbloqueie o Rottontina' : 'Carregando…', enabled: false });
  }
  return [...items, { type: 'separator' }, { label: 'Sair', click: quit }];
}

function installTray({ app, Tray, Menu, nativeImage, ipcMain }, getWindow, dev, recreate) {
  const dir = app.getPath('userData');
  const file = 'bandeja.json';
  let minimized = false;
  try {
    minimized = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')).minimized === true;
  } catch {
    /* Primeira abertura ou preferência inválida. */
  }
  let tray,
    state,
    quitting = false;
  function show() {
    if (quitting) return;
    if (getWindow()?.isDestroyed()) recreate();
    const win = getWindow();
    if (!win || win.isDestroyed()) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  }
  function send(action) {
    const win = getWindow();
    if (win && !win.isDestroyed()) win.webContents.send('tray:action', action);
  }
  function refresh() {
    if (!tray) return;
    tray.setContextMenu(Menu.buildFromTemplate(menuItems(state, show, send, () => app.quit())));
    tray.setToolTip(state && !state.locked ? 'Rottontina · ' + state.current : 'Rottontina');
  }
  try {
    const image = nativeImage.createFromPath(path.join(__dirname, '../dist/icon-512.png'));
    if (image.isEmpty()) throw Error('Ícone indisponível.');
    tray = new Tray(image.resize({ width: process.platform === 'darwin' ? 18 : 24 }));
    if (process.platform !== 'darwin') tray.on('click', show);
    refresh();
  } catch (error) {
    tray?.destroy();
    tray = null;
    console.warn('Bandeja do sistema indisponível', error);
  }
  app.on('before-quit', () => {
    quitting = true;
  });
  app.on('will-quit', () => tray?.destroy());
  function check(event) {
    const win = getWindow(),
      frame = event.senderFrame;
    if (
      !win ||
      win.isDestroyed() ||
      event.sender !== win.webContents ||
      frame !== win.webContents.mainFrame ||
      (dev
        ? new URL(frame.url).origin !== 'http://localhost:5173'
        : frame.url.split('#')[0] !== pathToFileURL(path.join(__dirname, '../dist/index.html')).href)
    )
      throw Error('Janela inválida.');
  }
  ipcMain.handle('tray:settings', async (event, value) => {
    check(event);
    if (typeof value === 'boolean' && tray) {
      await writeAtomic(dir, file, JSON.stringify({ minimized: value }));
      minimized = value;
    }
    return { available: !!tray, minimized };
  });
  ipcMain.handle('tray:update', (event, next) => {
    check(event);
    if (
      !next.locked &&
      (typeof next.current !== 'string' ||
        !Array.isArray(next.habits) ||
        next.habits.some(
          (h) => typeof h.name !== 'string' || typeof h.id !== 'string' || typeof h.done !== 'boolean',
        ))
    )
      throw Error('Dados inválidos para a bandeja.');
    if (JSON.stringify(next) !== JSON.stringify(state)) {
      state = next;
      refresh();
    }
  });
  return {
    show,
    startHidden: () => !!tray && minimized,
    attach(win) {
      if (!tray) return;
      win.on('minimize', () => {
        if (!quitting) win.hide();
      });
      win.on('close', (event) => {
        if (!quitting && minimized) {
          event.preventDefault();
          win.hide();
        }
      });
      win.on('closed', () => {
        state = undefined;
        refresh();
        if (quitting && process.platform === 'darwin') app.quit();
      });
      win.webContents.on('render-process-gone', () => {
        state = undefined;
        refresh();
        show();
      });
    },
  };
}
module.exports = { installTray, menuItems };
