import type { DayOfWeekKey } from '../types';

export interface WeekDayInfo {
  key: DayOfWeekKey;
  label: string;
  short: string;
  offsetFromMonday: number;
}

export const WEEK_DAYS: WeekDayInfo[] = [
  { key: 'seg', label: 'Segunda', short: 'Seg', offsetFromMonday: 0 },
  { key: 'ter', label: 'Terça', short: 'Ter', offsetFromMonday: 1 },
  { key: 'qua', label: 'Quarta', short: 'Qua', offsetFromMonday: 2 },
  { key: 'qui', label: 'Quinta', short: 'Qui', offsetFromMonday: 3 },
  { key: 'sex', label: 'Sexta', short: 'Sex', offsetFromMonday: 4 },
  { key: 'sab', label: 'Sábado', short: 'Sáb', offsetFromMonday: 5 },
  { key: 'dom', label: 'Domingo', short: 'Dom', offsetFromMonday: 6 },
];

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** Retorna a chave da semana (`YYYY-MM-DD` da segunda-feira correspondente) */
export function getWeekKeyFromDate(date: Date = new Date()): string {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay(); // 0 = Dom, 1 = Seg ... 6 = Sáb
  const diffToMonday = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diffToMonday);
  return toIsoDate(copy);
}

export function getCurrentWeekKey(): string {
  return getWeekKeyFromDate(new Date());
}

/** Avança ou retrocede `deltaWeeks` semanas a partir de uma `weekKey` */
export function shiftWeekKey(weekKey: string, deltaWeeks: number): string {
  const monday = parseIsoDate(weekKey);
  monday.setDate(monday.getDate() + deltaWeeks * 7);
  return toIsoDate(monday);
}

/** Retorna a data ISO (`YYYY-MM-DD`) e o formato curto (`dd/mm`) de um dia específico da semana */
export function getDateForWeekDay(weekKey: string, offsetFromMonday: number): {
  iso: string;
  shortBr: string;
} {
  const dt = parseIsoDate(weekKey);
  dt.setDate(dt.getDate() + offsetFromMonday);
  const iso = toIsoDate(dt);
  const shortBr = `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`;
  return { iso, shortBr };
}

/** Formata o intervalo completo da semana: ex. "01/12/2026 – 07/12/2026" */
export function formatWeekRangeLabel(weekKey: string): string {
  const start = parseIsoDate(weekKey);
  const end = parseIsoDate(weekKey);
  end.setDate(end.getDate() + 6);

  const fmt = (dt: Date) =>
    `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;

  return `${fmt(start)} – ${fmt(end)}`;
}

export function formatDateTimeBr(isoDateTime: string): string {
  const dt = new Date(isoDateTime);
  if (Number.isNaN(dt.getTime())) return isoDateTime;
  return dt.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
