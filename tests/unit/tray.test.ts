import { test, expect, vi } from 'vitest';
import { menuItems } from '../../electron/tray.cjs';
import { loadHabits, habitsRepo, setHabitCompletion } from '../../src/services/habitsService';

test('menu envia ações explícitas, abre a janela para o diário e oferece saída', () => {
  const send = vi.fn(),
    show = vi.fn(),
    quit = vi.fn();
  const state = {
    current: 'Ler & estudar',
    running: true,
    phase: 'focus',
    habits: [{ id: 'abc', name: 'Café', done: true }],
    date: '2026-12-11',
  };
  const items = menuItems(state, show, send, quit);
  expect(items[2].label).toBe('Agora · Ler && estudar');
  expect(items[3].submenu[0].checked).toBe(true);
  items[3].submenu[0].click();
  items[4].click();
  items[5].click();
  expect(show).toHaveBeenCalledOnce();
  expect(send.mock.calls.map(([a]) => a)).toEqual([
    { kind: 'habit', id: 'abc', date: state.date, done: false },
    { kind: 'timer', running: false },
    { kind: 'diary' },
  ]);
  items.at(-1).click();
  expect(quit).toHaveBeenCalledOnce();
  const locked = menuItems({ ...state, locked: true }, show, send, quit);
  expect(locked.filter((i) => i.label).map((i) => i.label)).toEqual([
    'Abrir Rottontina',
    'Desbloqueie o Rottontina',
    'Sair',
  ]);
});

test('inicialização concorrente, reenvio de recibo, troca de dia e hábito inexistente', async () => {
  const [[h]] = await Promise.all([loadHabits(), loadHabits()]);
  expect(await habitsRepo.list()).toHaveLength(3);
  await setHabitCompletion(h.id, '2026-12-11', true);
  await setHabitCompletion(h.id, '2026-12-11', true);
  await setHabitCompletion(h.id, '2026-12-12', true);
  expect((await habitsRepo.getById(h.id))?.completedDates).toEqual(['2026-12-11', '2026-12-12']);
  await setHabitCompletion(h.id, '2026-12-12', false);
  expect((await habitsRepo.getById(h.id))?.completedDates).toEqual(['2026-12-11']);
  await setHabitCompletion('ausente', '2026-12-12', true);
  expect(await habitsRepo.getById('ausente')).toBeNull();
});
