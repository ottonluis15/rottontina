import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-14T10:05:00-03:00'));
});

test('bandeja atualiza hábitos, controla o relógio e abre o Diário de hoje', async ({ page: p }) => {
  await p.addInitScript(() => {
    const w = window as any;
    w.rottontinaDesktop = {
      tray: {
        update: async (state) => {
          w.trayState = state;
        },
        subscribe: (fn) => {
          w.trayAction = fn;
          return () => {
            delete w.trayAction;
          };
        },
        settings: async (value) => ({ available: true, minimized: !!value }),
      },
    };
  });
  const state = () => p.evaluate(() => (window as any).trayState);
  const send = (action: object) => p.evaluate((a) => (window as any).trayAction(a), action);
  await p.goto('/');
  await expect.poll(state).toMatchObject({ current: 'Escola', date: '2026-12-14', running: false });
  const { habits, date } = await state();
  expect(habits).toHaveLength(3);
  await send({ kind: 'habit', id: habits[0].id, date, done: true });
  await expect
    .poll(async () => (await state()).habits.find((h) => h.id === habits[0].id).done)
    .toBe(true);
  await p.reload();
  await expect
    .poll(state)
    .toMatchObject({
      habits: expect.arrayContaining([expect.objectContaining({ id: habits[0].id, done: true })]),
    });
  await send({ kind: 'timer', running: true });
  await expect(p).toHaveTitle(/25:00 • Foco/);
  await expect.poll(state).toMatchObject({ running: true });
  await send({ kind: 'timer', running: false });
  await expect(p).toHaveTitle('Rottontina');
  await send({ kind: 'diary' });
  const title = p.getByPlaceholder('Título do dia (opcional)...');
  await title.fill('Segunda');
  await p.getByTitle('Abrir Configurações').click();
  const check = p.getByLabel('Iniciar minimizado na bandeja');
  await check.check();
  await expect(check).toBeChecked();
  await send({ kind: 'diary' });
  await expect(title).toHaveValue('Segunda');
});

test('ponte do widget publica a rotina, confirma marcações e recupera o prazo nativo', async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    const w = window as any;
    w.androidBridge = {};
    w.marks = [];
    w.Capacitor = {
      PluginHeaders: [
        {
          name: 'RoutineWidget',
          methods: ['read', 'timer', 'publish'].map((name) => ({ name, rtype: 'promise' })),
        },
      ],
      nativePromise: async (_plugin: string, op: string, v: any) => {
        if (op === 'read') return { marks: w.marks, timer: w.timer };
        if (op === 'timer') w.timer = v;
        if (op === 'publish') {
          w.snapshot = v;
          if (v.ack.length) {
            w.ack = v.ack;
            w.marks = [];
          }
        }
      },
    };
  });
  await p.goto('/');
  await p.waitForFunction(() => (window as any).snapshot?.habits?.length && (window as any).timer);
  const rows = await p.evaluate(() => (window as any).snapshot.rows);
  expect(rows.find((row) => row.minutes === 600).days.seg).toBe('Escola');
  await p.evaluate(() => {
    const w = window as any;
    w.marks = [{ receipt: 'a', id: w.snapshot.habits[0].id, date: w.snapshot.date, done: true }];
    w.timer = { ...w.timer, end: Date.now() + 120000, changed: w.timer.changed + 1 };
    window.dispatchEvent(new Event('rottontina-widget'));
  });
  await expect(p).toHaveTitle(/02:00 • Foco/);
  await expect.poll(() => p.evaluate(() => (window as any).ack)).toEqual(['a']);
  await p.reload();
  await expect
    .poll(() => p.evaluate(() => (window as any).snapshot?.habits.some((h) => h.done)))
    .toBe(true);
});
