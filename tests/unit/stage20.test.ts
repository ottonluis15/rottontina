import { afterEach, describe, expect, it } from 'vitest';
import {
  formatCompactBRL,
  formatCurrencyBRL,
  isCurrencyPrivacyMode,
  setCurrencyPrivacyMode,
} from '../../src/utils/currency';
import {
  computeFocusStats,
  listFocusSessions,
  recordFocusSession,
} from '../../src/services/focusStatsService';
import {
  addQuickNote,
  convertNoteToDiaryBlock,
  convertNoteToShoppingItem,
  convertNoteToUpcomingItem,
  convertNoteToWeeklyTask,
  listQuickNotes,
  QUICK_NOTES_COLLECTION,
  togglePinQuickNote,
} from '../../src/services/quickNotesService';
import { deleteItem } from '../../src/services/deleteService';
import { restoreTrashEntry } from '../../src/services/trashService';
import { listShoppingItems } from '../../src/services/financeService';
import { weeklyTasksRepository } from '../../src/services/weeklyService';
import { tableRowsRepository } from '../../src/services/tableService';
import { diaryRepository } from '../../src/services/diaryService';
import { getTodayIso } from '../../src/utils/tableUtils';

describe('Etapa 20 (v1.20.0) — Privacidade, Pomodoro, Inbox e Desfazer', () => {
  afterEach(() => {
    setCurrencyPrivacyMode(false);
  });

  it('oculta valores monetários quando o Modo Privacidade está ativo', () => {
    expect(isCurrencyPrivacyMode()).toBe(false);
    expect(formatCurrencyBRL(1250.5)).toContain('1.250,50');
    expect(formatCompactBRL(2500)).toBe('R$ 2,5 mil');

    setCurrencyPrivacyMode(true);
    expect(isCurrencyPrivacyMode()).toBe(true);
    expect(formatCurrencyBRL(1250.5)).toBe('R$ •••••');
    expect(formatCompactBRL(2500)).toBe('R$ •••');
    expect(formatCurrencyBRL(1250.5, { ignorePrivacy: true })).toContain('1.250,50');
  });

  it('registra sessões do Pomodoro e calcula estatísticas de hoje e 7 dias', async () => {
    const today = '2026-12-14';
    await recordFocusSession(
      25,
      { kind: 'routine', id: 'r1', label: '15:00 — Estudo' },
      today
    );
    await recordFocusSession(
      30,
      { kind: 'weekly', id: 'w1', label: 'Revisar prova' },
      '2026-12-13'
    );
    await recordFocusSession(20, null, today);

    const sessions = await listFocusSessions();
    const stats = computeFocusStats(sessions, 60, today);

    expect(stats.todayMinutes).toBe(45);
    expect(stats.todayCycles).toBe(2);
    expect(stats.goalPct).toBe(75);
    expect(stats.weekMinutes).toBe(75);
    expect(stats.byKind.routine).toBe(25);
    expect(stats.byKind.weekly).toBe(30);
    expect(stats.byKind.free).toBe(20);
    expect(stats.last7Days).toHaveLength(7);
    expect(stats.last7Days[6].label).toBe('Hoje');
    expect(stats.last7Days[6].minutes).toBe(45);
  });

  it('captura, fixa, converte notas da Inbox e permite desfazer exclusão via Lixeira', async () => {
    const n1 = await addQuickNote('Comprar café');
    const n2 = await addQuickNote('Estudar matemática hoje');
    const n3 = await addQuickNote('Consulta dentista');
    const n4 = await addQuickNote('Ideia para o diário');
    const n5 = await addQuickNote('Nota para desfazer');

    await togglePinQuickNote(n2);
    const listed = await listQuickNotes();
    expect(listed[0].id).toBe(n2.id);

    await convertNoteToShoppingItem(n1);
    const shopping = await listShoppingItems();
    expect(shopping.some((s) => s.name === 'Comprar café')).toBe(true);

    await convertNoteToWeeklyTask(n2);
    const weekly = await weeklyTasksRepository.list();
    expect(weekly.some((t) => t.text === 'Estudar matemática hoje')).toBe(true);

    await convertNoteToUpcomingItem(n3);
    const rows = await tableRowsRepository.list();
    expect(rows.some((r) => r.values?.name === 'Consulta dentista')).toBe(true);

    await convertNoteToDiaryBlock(n4);
    const todayDiary = await diaryRepository.getById(getTodayIso());
    expect(todayDiary?.blocks.some((b) => b.html.includes('Ideia para o diário'))).toBe(true);

    // Testa exclusão via deleteItem + restauração imediata (Desfazer)
    const del = await deleteItem({
      collection: QUICK_NOTES_COLLECTION,
      id: n5.id,
      label: n5.text,
      confirm: async () => true,
    });
    expect(del.deleted).toBe(true);
    expect(del.movedToTrash).toBe(true);
    expect(del.trashRecord).toBeDefined();

    const restored = await restoreTrashEntry(del.trashRecord!);
    expect(restored).toBe(true);

    const afterUndo = await listQuickNotes();
    expect(afterUndo.some((n) => n.id === n5.id)).toBe(true);
  });
});
