import type { CellValue, FieldDefinition, TableRowEntity, TableSchemaRecord } from '../types';
import { getDefaultValueForField, normalizeProgressValue } from './tableUtils';

// Exportação e importação CSV para o motor genérico de tabelas (Etapa 22 - v1.22.0)

function normalizeHeader(text: string): string {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function quoteCsvCell(value: string): string {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

function formatFieldForCsv(field: FieldDefinition, value: CellValue | undefined): string {
  if (value === null || value === undefined) return '';
  switch (field.type) {
    case 'checkbox':
      return value ? 'Sim' : 'Não';
    case 'select': {
      const opt = field.options?.find((o) => o.id === String(value));
      return opt ? opt.label : String(value);
    }
    case 'tags': {
      if (!Array.isArray(value)) return '';
      return value
        .map((id) => field.options?.find((o) => o.id === id)?.label || id)
        .filter(Boolean)
        .join(', ');
    }
    case 'rating': {
      const num = Number(value);
      return Number.isFinite(num) && num > 0 ? `${num}/5` : '';
    }
    case 'progress': {
      const p = normalizeProgressValue(value);
      return p.total > 0 || p.current > 0 ? `${p.current}/${p.total}` : '';
    }
    default:
      return String(value);
  }
}

/** Gera CSV UTF-8 com BOM e separador ponto-e-vírgula (compatível com Excel pt-BR) */
export function buildTableCsv(
  table: TableSchemaRecord,
  rows: TableRowEntity[],
  includeReminders = false
): string {
  const headers = table.fields.map((f) => f.name);
  if (includeReminders) headers.push('Lembrete');

  const csvLines = [headers.map(quoteCsvCell).join(';')];
  for (const row of rows) {
    const cells = table.fields.map((f) => formatFieldForCsv(f, row.values[f.id]));
    if (includeReminders) cells.push(row.reminderAt || '');
    csvLines.push(cells.map(quoteCsvCell).join(';'));
  }

  return `\uFEFF${csvLines.join('\r\n')}`;
}

/** Faz parsing RFC-4180 de CSV com detecção automática de separador (; , ou tab) */
export function parseRawCsvMatrix(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const firstLine = cleaned.split(/\r?\n/, 1)[0] || '';
  const sep = firstLine.includes(';') ? ';' : firstLine.includes('\t') ? '\t' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === '"' && (inQuotes || cell.length === 0)) {
      if (inQuotes && cleaned[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && ch === sep) {
      row.push(cell.trim());
      cell = '';
    } else if (!inQuotes && (ch === '\n' || ch === '\r')) {
      if (ch === '\r' && cleaned[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((v) => v !== '')) rows.push(row);
  }

  return rows;
}

function parseDateCell(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const br = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (br) {
    return `${br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}`;
  }
  return trimmed;
}

function parseCellValueForField(field: FieldDefinition, raw: string): CellValue {
  const trimmed = raw.trim();
  if (!trimmed) return getDefaultValueForField(field);

  switch (field.type) {
    case 'number': {
      const normalized = trimmed.replace(/\./g, '').replace(',', '.');
      const num = Number(normalized);
      return Number.isFinite(num) ? num : '';
    }
    case 'date':
      return parseDateCell(trimmed);
    case 'checkbox':
      return /^(sim|yes|true|1|x|ok|concluido|concluído)$/i.test(trimmed);
    case 'rating': {
      const match = trimmed.match(/^(\d+(?:[.,]\d+)?)/);
      const val = match ? Math.round(Number(match[1].replace(',', '.'))) : 0;
      return Math.max(0, Math.min(5, Number.isFinite(val) ? val : 0));
    }
    case 'progress':
      return normalizeProgressValue(trimmed);
    case 'select': {
      const target = normalizeHeader(trimmed);
      const found = (field.options || []).find(
        (o) => normalizeHeader(o.label) === target || o.id === trimmed
      );
      return found ? found.id : '';
    }
    case 'tags': {
      const parts = trimmed
        .split(/[,|]/)
        .map((p) => normalizeHeader(p))
        .filter(Boolean);
      const matchedIds: string[] = [];
      for (const part of parts) {
        const found = (field.options || []).find(
          (o) => normalizeHeader(o.label) === part || o.id === part
        );
        if (found && !matchedIds.includes(found.id)) {
          matchedIds.push(found.id);
        }
      }
      return matchedIds;
    }
    default:
      return trimmed;
  }
}

export interface CsvImportPreviewResult {
  rows: Array<{ values: Record<string, CellValue>; reminderAt: string | null }>;
  matchedFields: number;
}

/** Converte um texto CSV em linhas compatíveis com o esquema da tabela informada */
export function parseCsvIntoTableRows(
  csvText: string,
  table: TableSchemaRecord
): CsvImportPreviewResult {
  const matrix = parseRawCsvMatrix(csvText);
  if (matrix.length < 2) {
    return { rows: [], matchedFields: 0 };
  }

  const headerRow = matrix[0].map(normalizeHeader);
  const fieldByCol = new Map<number, FieldDefinition>();
  let reminderCol = -1;

  for (let colIdx = 0; colIdx < headerRow.length; colIdx++) {
    const h = headerRow[colIdx];
    if (!h) continue;
    if (h === 'lembrete' || h === 'reminder' || h === 'reminderat') {
      reminderCol = colIdx;
      continue;
    }
    const matched = table.fields.find(
      (f) => normalizeHeader(f.name) === h || normalizeHeader(f.id) === h
    );
    if (matched) {
      fieldByCol.set(colIdx, matched);
    }
  }

  // Fallback amigável: se nenhum cabeçalho bateu pelo nome, mapeia por ordem posicional
  if (fieldByCol.size === 0) {
    for (let i = 0; i < Math.min(headerRow.length, table.fields.length); i++) {
      fieldByCol.set(i, table.fields[i]);
    }
  }

  const rows: Array<{ values: Record<string, CellValue>; reminderAt: string | null }> = [];
  for (let r = 1; r < matrix.length; r++) {
    const rawRow = matrix[r];
    if (!rawRow.some((c) => c.trim() !== '')) continue;

    const values: Record<string, CellValue> = {};
    for (const f of table.fields) {
      values[f.id] = getDefaultValueForField(f);
    }

    for (const [colIdx, field] of fieldByCol.entries()) {
      const cellStr = rawRow[colIdx] ?? '';
      values[field.id] = parseCellValueForField(field, cellStr);
    }

    const reminderRaw = reminderCol >= 0 ? (rawRow[reminderCol] || '').trim() : '';
    rows.push({
      values,
      reminderAt: reminderRaw || null,
    });
  }

  return { rows, matchedFields: fieldByCol.size };
}
