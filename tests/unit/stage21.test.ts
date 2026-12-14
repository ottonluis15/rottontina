import { describe, expect, it } from 'vitest';
import {
  collectAllDiaryTags,
  extractDiaryExcerpt,
  filterDiaryEntries,
  findOnThisDayEntries,
  formatSleepHours,
  formatWaterLiters,
  normalizeDiaryTag,
} from '../../src/utils/diaryUtils';
import { buildAnnualReport } from '../../src/services/retrospective';
import type { DiaryEntryEntity } from '../../src/types';

function makeEntry(overrides: Partial<DiaryEntryEntity>): DiaryEntryEntity {
  const date = overrides.date || '2026-12-14';
  return {
    id: date,
    date,
    title: '',
    coverImageId: null,
    mood: null,
    energy: null,
    tags: [],
    sleepHours: null,
    waterLiters: null,
    blocks: [{ id: 'b1', type: 'paragraph', html: 'Dia tranquilo' }],
    createdAt: `${date}T10:00:00.000Z`,
    updatedAt: `${date}T10:00:00.000Z`,
    ...overrides,
  };
}

describe('Etapa 21 (v1.21.0) — Diário: Tags, Filtros, Neste dia e Sono/Água', () => {
  it('normaliza e agrega tags sem duplicar dentro da mesma página', () => {
    expect(normalizeDiaryTag(' #Estudo Diário ')).toBe('estudo-diário');
    expect(normalizeDiaryTag('###trabalho')).toBe('trabalho');

    const entries = [
      makeEntry({ date: '2026-12-10', tags: ['trabalho', '#Trabalho', 'foco'] }),
      makeEntry({ date: '2026-12-11', tags: ['trabalho', 'familia'] }),
    ];

    const summary = collectAllDiaryTags(entries);
    expect(summary[0]).toEqual({ tag: 'trabalho', count: 2 });
    expect(summary).toHaveLength(3);
  });

  it('filtra páginas combinando texto, tag, humor e energia', () => {
    const entries = [
      makeEntry({
        date: '2026-12-10',
        title: 'Dia produtivo',
        mood: 5,
        energy: 4,
        tags: ['trabalho', 'estudo'],
      }),
      makeEntry({
        date: '2026-12-11',
        title: 'Descanso em casa',
        mood: 4,
        energy: 2,
        tags: ['familia'],
      }),
      makeEntry({
        date: '2026-12-12',
        title: 'Corrida no parque',
        mood: 5,
        energy: 5,
        tags: ['saude'],
      }),
    ];

    expect(filterDiaryEntries(entries, { mood: 5 })).toHaveLength(2);
    expect(filterDiaryEntries(entries, { mood: 5, energy: 4 })).toHaveLength(1);
    expect(filterDiaryEntries(entries, { tag: 'familia' }).map((e) => e.date)).toEqual([
      '2026-12-11',
    ]);
    expect(filterDiaryEntries(entries, { query: 'saude' }).map((e) => e.date)).toEqual([
      '2026-12-12',
    ]);
  });

  it('encontra memórias "Neste dia" apenas de anos anteriores e ordena por proximidade', () => {
    const entries = [
      makeEntry({ date: '2026-12-14', title: 'Hoje' }),
      makeEntry({ date: '2025-12-14', title: 'Ano passado' }),
      makeEntry({ date: '2023-12-14', title: 'Há 3 anos' }),
      makeEntry({ date: '2025-12-15', title: 'Outro dia' }),
    ];

    const memories = findOnThisDayEntries(entries, '2026-12-14');
    expect(memories).toHaveLength(2);
    expect(memories[0].yearsAgo).toBe(1);
    expect(memories[0].entry.title).toBe('Ano passado');
    expect(memories[1].yearsAgo).toBe(3);
    expect(extractDiaryExcerpt(memories[0].entry)).toBe('Dia tranquilo');
  });

  it('formata Sono/Água e inclui médias na Retrospectiva anual quando registrados', () => {
    expect(formatSleepHours(7.5)).toBe('7,5h');
    expect(formatSleepHours(8)).toBe('8h');
    expect(formatWaterLiters(2)).toBe('2,0L');

    const report = buildAnnualReport(
      2026,
      '2026-12-14',
      {
        diary: [
          makeEntry({ date: '2026-12-10', mood: 4, energy: 4, sleepHours: 7, waterLiters: 2 }),
          makeEntry({ date: '2026-12-11', mood: 5, energy: 5, sleepHours: 8, waterLiters: 2.5 }),
        ],
        habits: [],
        fields: [],
        bucket: [],
        entries: [],
        goal: { name: 'Reserva', targetAmount: 5000 },
      },
      { folder: '', peer: null, readStatus: '', writeStatus: '' } as never,
      false
    );

    const moodSection = report.sections.find((s) => s.title === 'Humor e energia');
    expect(moodSection?.notes.some((n) => n.includes('Sono médio: 7,5h'))).toBe(true);
    expect(moodSection?.notes.some((n) => n.includes('Água média: 2,25L'))).toBe(true);
  });
});
