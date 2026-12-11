import type { DayOfWeekKey, RoutineRow } from '../types';
import { getTodayIso } from './tableUtils';

/** Converte rótulos como "6:00", "07:30", "19:00" em minutos desde 00:00 (ou null se inválido) */
export function parseTimeLabelToMinutes(label: string): number | null {
  const match = (label || '').trim().match(/^(\d{1,2})\s*[:hH]\s*(\d{2})?$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2] ?? '0');
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/** Retorna a chave do dia da semana atual (`seg`..`dom`) */
export function getTodayDayOfWeekKey(now: Date = new Date()): DayOfWeekKey {
  const map: DayOfWeekKey[] = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
  return map[now.getDay()];
}

export interface CurrentRoutineStatus {
  todayKey: DayOfWeekKey;
  currentRowIndex: number;
  currentTimeLabel: string | null;
  currentActivity: string | null;
  nextRowIndex: number;
  nextTimeLabel: string | null;
  nextActivity: string | null;
}

/**
 * Identifica o bloco correspondente à hora atual de hoje e a próxima atividade preenchida do dia.
 */
export function computeCurrentRoutineStatus(
  rows: RoutineRow[],
  now: Date = new Date()
): CurrentRoutineStatus {
  const todayKey = getTodayDayOfWeekKey(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const parsedRows = rows.map((row, idx) => ({
    idx,
    row,
    minutes: parseTimeLabelToMinutes(row.timeLabel),
  }));

  // Encontra o bloco cuja hora de início é <= agora e mais próxima do momento atual
  let currentRowIndex = -1;
  for (let i = 0; i < parsedRows.length; i++) {
    const slot = parsedRows[i];
    if (slot.minutes === null) continue;
    const nextSlot = parsedRows.slice(i + 1).find((s) => s.minutes !== null);
    const endMinutes = nextSlot?.minutes ?? slot.minutes + 60;

    if (nowMinutes >= slot.minutes && nowMinutes < endMinutes) {
      currentRowIndex = slot.idx;
      break;
    }
  }

  // Encontra a próxima atividade preenchida depois da hora atual
  let nextRowIndex = -1;
  for (let i = 0; i < parsedRows.length; i++) {
    const slot = parsedRows[i];
    if (slot.minutes === null) continue;
    if (slot.idx === currentRowIndex) continue;
    if (slot.minutes > nowMinutes && slot.row.cells[todayKey]?.text.trim()) {
      nextRowIndex = slot.idx;
      break;
    }
  }

  return {
    todayKey,
    currentRowIndex,
    currentTimeLabel: currentRowIndex >= 0 ? rows[currentRowIndex].timeLabel : null,
    currentActivity:
      currentRowIndex >= 0 ? rows[currentRowIndex].cells[todayKey]?.text.trim() || null : null,
    nextRowIndex,
    nextTimeLabel: nextRowIndex >= 0 ? rows[nextRowIndex].timeLabel : null,
    nextActivity:
      nextRowIndex >= 0 ? rows[nextRowIndex].cells[todayKey]?.text.trim() || null : null,
  };
}

// ---------- Cálculos do Rastreador de Hábitos (Streak atual, Recorde e Grade Mensal) ----------

function shiftIsoDate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export interface HabitStreakStats {
  currentStreak: number;
  bestStreak: number;
  completedToday: boolean;
  totalCompleted: number;
}

/** Calcula sequência atual (streak) e recorde histórico de dias consecutivos */
export function computeHabitStreaks(
  completedDates: string[],
  todayIso: string = getTodayIso()
): HabitStreakStats {
  const uniqueSorted = Array.from(new Set(completedDates)).sort();
  const dateSet = new Set(uniqueSorted);
  const completedToday = dateSet.has(todayIso);

  // Sequência atual: começa de hoje (se feito hoje) ou de ontem (se ainda dá tempo de manter hoje)
  let currentStreak = 0;
  let cursor = completedToday ? todayIso : shiftIsoDate(todayIso, -1);
  while (dateSet.has(cursor)) {
    currentStreak++;
    cursor = shiftIsoDate(cursor, -1);
  }

  // Recorde histórico (maior cadeia consecutiva)
  let bestStreak = 0;
  let running = 0;
  let prev: string | null = null;
  for (const iso of uniqueSorted) {
    if (prev && shiftIsoDate(prev, 1) === iso) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > bestStreak) bestStreak = running;
    prev = iso;
  }

  return {
    currentStreak,
    bestStreak,
    completedToday,
    totalCompleted: uniqueSorted.length,
  };
}

/** Gera todas as datas de um mês com deslocamento inicial para alinhamento estilo GitHub (Dom–Sáb) */
export function buildMonthHeatmapDays(year: number, monthIndexZeroBased: number): Array<{
  iso: string | null;
  day: number | null;
}> {
  const firstWeekday = new Date(year, monthIndexZeroBased, 1).getDay();
  const daysInMonth = new Date(year, monthIndexZeroBased + 1, 0).getDate();

  const cells: Array<{ iso: string | null; day: number | null }> = [];
  for (let i = 0; i < firstWeekday; i++) {
    cells.push({ iso: null, day: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      iso: `${year}-${String(monthIndexZeroBased + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      day: d,
    });
  }
  return cells;
}
