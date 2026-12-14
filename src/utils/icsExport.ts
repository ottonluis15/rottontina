import { loadRoutineState } from '../services/habitsService';
import { ensureUpcomingTable } from '../services/tableService';
import type { DayOfWeekKey, RoutineTableEntity, TableRowEntity } from '../types';
import { parseTimeLabelToMinutes } from './habitUtils';
import { getTodayIso } from './tableUtils';

// Exportação de calendário RFC 5545 (.ics) compatível com Google Calendar, Apple Calendar e Thunderbird (Etapa 22 - v1.22.0)

const ICS_DAY_MAP: Record<DayOfWeekKey, { byDay: string; jsDay: number }> = {
  dom: { byDay: 'SU', jsDay: 0 },
  seg: { byDay: 'MO', jsDay: 1 },
  ter: { byDay: 'TU', jsDay: 2 },
  qua: { byDay: 'WE', jsDay: 3 },
  qui: { byDay: 'TH', jsDay: 4 },
  sex: { byDay: 'FR', jsDay: 5 },
  sab: { byDay: 'SA', jsDay: 6 },
};

const ALL_DAY_KEYS: DayOfWeekKey[] = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];

function escapeIcsText(text: string): string {
  return String(text ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function formatUtcStamp(date: Date = new Date()): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function addOneDayIso(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + 1);
  return `${dt.getFullYear()}${pad2(dt.getMonth() + 1)}${pad2(dt.getDate())}`;
}

function nextDateForJsDay(targetJsDay: number, refDate: Date = new Date()): Date {
  const dt = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  const delta = (targetJsDay - dt.getDay() + 7) % 7;
  dt.setDate(dt.getDate() + delta);
  return dt;
}

function formatLocalDateTime(dt: Date, totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${dt.getFullYear()}${pad2(dt.getMonth() + 1)}${pad2(dt.getDate())}T${pad2(h)}${pad2(m)}00`;
}

function downloadIcsFile(content: string, fileName: string): void {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Constrói arquivo `.ics` a partir dos itens datados de "O que vem por aí" */
export function buildUpcomingIcs(rows: TableRowEntity[], now: Date = new Date()): {
  ics: string;
  eventCount: number;
} {
  const stamp = formatUtcStamp(now);
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Rottontina//O que vem por ai//PT-BR',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:Rottontina — O que vem por ai',
  ];

  let eventCount = 0;

  for (const row of rows) {
    const rawDate = String(row.values?.date || '').trim();
    const reminder = row.reminderAt?.trim() || '';
    const hasIsoDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate);
    const hasReminder = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(reminder);
    if (!hasIsoDate && !hasReminder) continue;

    const summary = escapeIcsText(String(row.values?.name || 'Compromisso — Rottontina'));
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:upcoming-${row.id}@rottontina.local`);
    lines.push(`DTSTAMP:${stamp}`);

    if (hasReminder) {
      const startLocal = `${reminder.slice(0, 10).replace(/-/g, '')}T${reminder
        .slice(11, 16)
        .replace(':', '')}00`;
      const [h, m] = reminder.slice(11, 16).split(':').map(Number);
      const endMin = Math.min(23 * 60 + 59, (h || 0) * 60 + (m || 0) + 60);
      const endLocal = `${reminder.slice(0, 10).replace(/-/g, '')}T${pad2(
        Math.floor(endMin / 60)
      )}${pad2(endMin % 60)}00`;
      lines.push(`DTSTART:${startLocal}`);
      lines.push(`DTEND:${endLocal}`);
      lines.push('BEGIN:VALARM');
      lines.push('ACTION:DISPLAY');
      lines.push(`DESCRIPTION:${summary}`);
      lines.push('TRIGGER:-PT15M');
      lines.push('END:VALARM');
    } else {
      lines.push(`DTSTART;VALUE=DATE:${rawDate.replace(/-/g, '')}`);
      lines.push(`DTEND;VALUE=DATE:${addOneDayIso(rawDate)}`);
    }

    lines.push(`SUMMARY:${summary}`);
    lines.push('END:VEVENT');
    eventCount++;
  }

  lines.push('END:VCALENDAR');
  return { ics: `${lines.join('\r\n')}\r\n`, eventCount };
}

/** Constrói arquivo `.ics` semanal recorrente (RRULE:FREQ=WEEKLY) para uma tabela de Rotina diária */
export function buildRoutineIcs(table: RoutineTableEntity, now: Date = new Date()): {
  ics: string;
  eventCount: number;
} {
  const stamp = formatUtcStamp(now);
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Rottontina//Rotina diaria//PT-BR',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeIcsText(`Rottontina — ${table.name}`)}`,
  ];

  let eventCount = 0;

  for (let i = 0; i < table.rows.length; i++) {
    const row = table.rows[i];
    const startMin = parseTimeLabelToMinutes(row.timeLabel);
    if (startMin === null) continue;

    const nextRow = table.rows.slice(i + 1).find((r) => parseTimeLabelToMinutes(r.timeLabel) !== null);
    const nextMin = nextRow ? parseTimeLabelToMinutes(nextRow.timeLabel) : null;
    const endMin = nextMin !== null && nextMin > startMin ? nextMin : Math.min(23 * 60 + 59, startMin + 60);

    for (const dayKey of ALL_DAY_KEYS) {
      const text = row.cells[dayKey]?.text?.trim();
      if (!text) continue;
      const dayInfo = ICS_DAY_MAP[dayKey];
      const baseDate = nextDateForJsDay(dayInfo.jsDay, now);

      lines.push('BEGIN:VEVENT');
      lines.push(`UID:routine-${table.id}-${row.id}-${dayKey}@rottontina.local`);
      lines.push(`DTSTAMP:${stamp}`);
      lines.push(`DTSTART:${formatLocalDateTime(baseDate, startMin)}`);
      lines.push(`DTEND:${formatLocalDateTime(baseDate, endMin)}`);
      lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${dayInfo.byDay}`);
      lines.push(`SUMMARY:${escapeIcsText(text)}`);
      lines.push(`DESCRIPTION:${escapeIcsText(`Rotina: ${table.name}`)}`);
      lines.push('END:VEVENT');
      eventCount++;
    }
  }

  lines.push('END:VCALENDAR');
  return { ics: `${lines.join('\r\n')}\r\n`, eventCount };
}

export async function exportUpcomingIcsFile(): Promise<{ ok: boolean; message: string }> {
  const { rows } = await ensureUpcomingTable();
  const { ics, eventCount } = buildUpcomingIcs(rows);
  if (eventCount === 0) {
    return {
      ok: false,
      message: 'Nenhum item com data ou lembrete em "O que vem por aí" para exportar.',
    };
  }
  const fileName = `Rottontina-OQueVemPorAi-${getTodayIso()}.ics`;
  downloadIcsFile(ics, fileName);
  return {
    ok: true,
    message: `Calendário .ics exportado (${eventCount} evento${eventCount === 1 ? '' : 's'}) em ${fileName}.`,
  };
}

export async function exportRoutineIcsFile(): Promise<{ ok: boolean; message: string }> {
  const { tables, activeTableId } = await loadRoutineState();
  const activeTable = tables.find((t) => t.id === activeTableId) || tables[0];
  if (!activeTable) {
    return { ok: false, message: 'Nenhuma tabela de Rotina diária encontrada.' };
  }
  const { ics, eventCount } = buildRoutineIcs(activeTable);
  if (eventCount === 0) {
    return { ok: false, message: 'A tabela de Rotina ativa não possui atividades preenchidas.' };
  }
  const fileName = `Rottontina-Rotina-${getTodayIso()}.ics`;
  downloadIcsFile(ics, fileName);
  return {
    ok: true,
    message: `Rotina "${activeTable.name}" exportada em .ics (${eventCount} blocos recorrentes).`,
  };
}
