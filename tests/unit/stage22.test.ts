import { describe, expect, it } from 'vitest';
import {
  computeProgressPercent,
  normalizeProgressValue,
  sortTableRows,
} from '../../src/utils/tableUtils';
import { buildTableCsv, parseCsvIntoTableRows } from '../../src/utils/tableCsv';
import {
  loadPiggyBankGoal,
  loadPiggyBankGoals,
  savePiggyBankGoals,
} from '../../src/services/financeService';
import {
  applyWeeklyTemplate,
  listWeeklyTemplates,
  saveWeekAsTemplate,
} from '../../src/services/weeklyService';
import { buildRoutineIcs, buildUpcomingIcs } from '../../src/utils/icsExport';
import type {
  RoutineTableEntity,
  TableRowEntity,
  TableSchemaRecord,
  WeeklyTaskEntity,
} from '../../src/types';

function makeTable(): TableSchemaRecord {
  const now = '2026-12-14T12:00:00.000Z';
  return {
    id: 'tbl_books',
    scope: 'hobby:livros',
    name: 'Minha Estante',
    fields: [
      { id: 'titulo', name: 'Título', type: 'text' },
      { id: 'nota', name: 'Avaliação', type: 'rating' },
      { id: 'prog', name: 'Páginas', type: 'progress' },
      { id: 'concluido', name: 'Lido', type: 'checkbox' },
      {
        id: 'status',
        name: 'Status',
        type: 'select',
        options: [
          { id: 'st_quero', label: 'Quero ler', color: '#64748b' },
          { id: 'st_lendo', label: 'Lendo', color: '#3b82f6' },
          { id: 'st_lido', label: 'Concluído', color: '#10b981' },
        ],
      },
      {
        id: 'tags',
        name: 'Gênero',
        type: 'tags',
        options: [
          { id: 'g_ficcao', label: 'Ficção', color: '#7c6af7' },
          { id: 'g_dev', label: 'Desenvolvimento', color: '#f59e0b' },
        ],
      },
      { id: 'data', name: 'Data', type: 'date' },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

function makeRow(id: string, values: TableRowEntity['values'], reminderAt: string | null = null): TableRowEntity {
  const now = '2026-12-14T12:00:00.000Z';
  return {
    id,
    tableId: 'tbl_books',
    values,
    reminderAt,
    createdAt: now,
    updatedAt: now,
  };
}

describe('Etapa 22 (v1.22.0) — Hobbies, Finanças, Templates Semanais e .ics', () => {
  it('normaliza progresso e ordena linhas por rating e progress', () => {
    expect(normalizeProgressValue('45/100')).toEqual({ current: 45, total: 100 });
    expect(computeProgressPercent({ current: 45, total: 100 })).toBe(45);
    expect(computeProgressPercent({ current: 120, total: 100 })).toBe(100);
    expect(computeProgressPercent({ current: 0, total: 0 })).toBe(0);

    const table = makeTable();
    const rows = [
      makeRow('r1', { titulo: 'Livro A', nota: 3, prog: { current: 80, total: 100 } }),
      makeRow('r2', { titulo: 'Livro B', nota: 5, prog: { current: 20, total: 100 } }),
      makeRow('r3', { titulo: 'Livro C', nota: 1, prog: { current: 50, total: 100 } }),
    ];

    const byRatingDesc = sortTableRows(rows, table.fields, { fieldId: 'nota', direction: 'desc' });
    expect(byRatingDesc.map((r) => r.id)).toEqual(['r2', 'r1', 'r3']);

    const byProgressAsc = sortTableRows(rows, table.fields, { fieldId: 'prog', direction: 'asc' });
    expect(byProgressAsc.map((r) => r.id)).toEqual(['r2', 'r3', 'r1']);
  });

  it('exporta e reimporta CSV preservando rating, progress, select, tags, checkbox, data e lembrete', () => {
    const table = makeTable();
    const rows = [
      makeRow(
        'r1',
        {
          titulo: 'Hábitos Atômicos',
          nota: 5,
          prog: { current: 150, total: 300 },
          concluido: false,
          status: 'st_lendo',
          tags: ['g_dev', 'g_ficcao'],
          data: '2026-12-20',
        },
        '2026-12-20T18:00'
      ),
    ];

    const csv = buildTableCsv(table, rows, true);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Hábitos Atômicos');
    expect(csv).toContain('5/5');
    expect(csv).toContain('150/300');

    const imported = parseCsvIntoTableRows(csv, table);
    expect(imported.matchedFields).toBe(table.fields.length);
    expect(imported.rows).toHaveLength(1);
    expect(imported.rows[0].values).toEqual({
      titulo: 'Hábitos Atômicos',
      nota: 5,
      prog: { current: 150, total: 300 },
      concluido: false,
      status: 'st_lendo',
      tags: ['g_dev', 'g_ficcao'],
      data: '2026-12-20',
    });
    expect(imported.rows[0].reminderAt).toBe('2026-12-20T18:00');
  });

  it('persiste múltiplas metas no Cofrinho mantendo a meta principal sincronizada', async () => {
    await savePiggyBankGoals([
      { id: 'g1', name: 'Reserva de emergência', targetAmount: 8000, color: '#f59e0b' },
      { id: 'g2', name: 'Viagem de férias', targetAmount: 3500, color: '#3b82f6' },
    ]);

    const goals = await loadPiggyBankGoals();
    expect(goals).toHaveLength(2);
    expect(goals[0].name).toBe('Reserva de emergência');
    expect(goals[1].targetAmount).toBe(3500);

    const legacyPrimary = await loadPiggyBankGoal();
    expect(legacyPrimary).toEqual({
      name: 'Reserva de emergência',
      targetAmount: 8000,
    });
  });

  it('salva e aplica template semanal pulando tarefas duplicadas no mesmo dia', async () => {
    const now = '2026-12-14T12:00:00.000Z';
    const baseTasks: WeeklyTaskEntity[] = [
      {
        id: 't1',
        weekKey: '2026-12-14',
        day: 'seg',
        text: 'Planejar sprint',
        done: false,
        recurringRuleId: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 't2',
        weekKey: '2026-12-14',
        day: 'qua',
        text: 'Treino de corrida',
        done: true,
        recurringRuleId: null,
        createdAt: now,
        updatedAt: now,
      },
    ];

    const tpl = await saveWeekAsTemplate('Semana padrão', baseTasks);
    const list = await listWeeklyTemplates();
    expect(list.some((item) => item.id === tpl.id)).toBe(true);

    const alreadyInTarget: WeeklyTaskEntity[] = [
      {
        id: 'existing_1',
        weekKey: '2026-12-21',
        day: 'seg',
        text: 'planejar sprint',
        done: false,
        recurringRuleId: null,
        createdAt: now,
        updatedAt: now,
      },
    ];

    const created = await applyWeeklyTemplate(tpl, '2026-12-21', alreadyInTarget);
    expect(created).toHaveLength(1);
    expect(created[0].day).toBe('qua');
    expect(created[0].text).toBe('Treino de corrida');
    expect(created[0].done).toBe(false);
  });

  it('gera arquivos .ics RFC 5545 válidos para O que vem por aí e Rotina diária', () => {
    const fixedNow = new Date('2026-12-14T10:00:00.000Z');
    const upcomingRows = [
      makeRow('u1', { name: 'Entrega do projeto', date: '2026-12-20' }, null),
      makeRow('u2', { name: 'Consulta médica', date: '2026-12-22' }, '2026-12-22T14:30'),
      makeRow('u3', { name: 'Sem data', date: '' }, null),
    ];

    const upcoming = buildUpcomingIcs(upcomingRows, fixedNow);
    expect(upcoming.eventCount).toBe(2);
    expect(upcoming.ics).toContain('BEGIN:VCALENDAR');
    expect(upcoming.ics).toContain('DTSTART;VALUE=DATE:20261220');
    expect(upcoming.ics).toContain('DTEND;VALUE=DATE:20261221');
    expect(upcoming.ics).toContain('DTSTART:20261222T143000');
    expect(upcoming.ics).toContain('BEGIN:VALARM');
    expect(upcoming.ics).toContain('END:VCALENDAR');

    const routineTable: RoutineTableEntity = {
      id: 'rt_1',
      name: 'Rotina Principal',
      rows: [
        {
          id: 'r1',
          timeLabel: '08:00',
          cells: {
            seg: { text: 'Estudo profundo', categoryId: null },
            ter: { text: '', categoryId: null },
            qua: { text: 'Treino', categoryId: null },
            qui: { text: '', categoryId: null },
            sex: { text: '', categoryId: null },
            sab: { text: '', categoryId: null },
            dom: { text: '', categoryId: null },
          },
        },
        {
          id: 'r2',
          timeLabel: '09:30',
          cells: {
            seg: { text: '', categoryId: null },
            ter: { text: '', categoryId: null },
            qua: { text: '', categoryId: null },
            qui: { text: '', categoryId: null },
            sex: { text: '', categoryId: null },
            sab: { text: '', categoryId: null },
            dom: { text: '', categoryId: null },
          },
        },
      ],
      createdAt: fixedNow.toISOString(),
      updatedAt: fixedNow.toISOString(),
    };

    const routine = buildRoutineIcs(routineTable, fixedNow);
    expect(routine.eventCount).toBe(2);
    expect(routine.ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO');
    expect(routine.ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=WE');
    expect(routine.ics).toContain('SUMMARY:Estudo profundo');
  });
});
