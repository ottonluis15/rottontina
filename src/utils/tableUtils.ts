import type {
  CellValue,
  FieldDefinition,
  FieldType,
  ProgressCellValue,
  SortConfig,
  TableRowEntity,
} from '../types';

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: 'Texto',
  number: 'Número',
  date: 'Data',
  select: 'Seleção',
  tags: 'Tags coloridas',
  checkbox: 'Checkbox',
  link: 'Link',
  rating: 'Estrelas (1–5)',
  progress: 'Progresso (X/Y)',
};

/** Normaliza um valor de célula do tipo `progress` */
export function normalizeProgressValue(raw: CellValue | undefined): ProgressCellValue {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const cur = Number((raw as ProgressCellValue).current);
    const tot = Number((raw as ProgressCellValue).total);
    return {
      current: Number.isFinite(cur) && cur >= 0 ? cur : 0,
      total: Number.isFinite(tot) && tot >= 0 ? tot : 0,
    };
  }
  if (typeof raw === 'string') {
    const match = raw.trim().match(/^(\d+(?:[.,]\d+)?)\s*(?:\/|de)\s*(\d+(?:[.,]\d+)?)$/i);
    if (match) {
      return {
        current: Number(match[1].replace(',', '.')) || 0,
        total: Number(match[2].replace(',', '.')) || 0,
      };
    }
  }
  return { current: 0, total: 0 };
}

export function computeProgressPercent(raw: CellValue | undefined): number {
  const p = normalizeProgressValue(raw);
  if (p.total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((p.current / p.total) * 100)));
}

export const TAG_PRESET_COLORS = [
  '#7c6af7',
  '#3b82f6',
  '#06b6d4',
  '#10b981',
  '#84cc16',
  '#f59e0b',
  '#f97316',
  '#ef4444',
  '#ec4899',
  '#a855f7',
  '#64748b',
];

const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function getMonthLabelPt(monthIndexZeroBased: number): string {
  return MONTH_NAMES_PT[monthIndexZeroBased] || '';
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatReminderLabel(reminderAt: string | null | undefined): string {
  if (!reminderAt) return '';
  const [datePart, timePart] = reminderAt.split('T');
  if (!datePart) return reminderAt;
  const [y, m, d] = datePart.split('-');
  const brDate = y && m && d ? `${d}/${m}/${y}` : datePart;
  return timePart ? `${brDate} às ${timePart.slice(0, 5)}` : brDate;
}

/** Decide se o texto sobre uma cor hexadecimal deve ser claro ou escuro */
export function getContrastColor(hex: string): string {
  const clean = (hex || '#7c6af7').replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#141414' : '#f8f7f5';
}

/** Retorna valor inicial vazio adequado ao tipo do campo */
export function getDefaultValueForField(field: FieldDefinition): CellValue {
  if (field.type === 'checkbox') return false;
  if (field.type === 'tags') return [];
  if (field.type === 'rating') return 0;
  if (field.type === 'progress') return { current: 0, total: 100 };
  return '';
}

/** Constrói grade de dias (domingo a sábado) para um mês específico */
export function buildMonthlyCalendarCells(year: number, monthIndexZeroBased: number): Array<{
  iso: string;
  day: number;
  outside: boolean;
}> {
  const firstDay = new Date(year, monthIndexZeroBased, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(year, monthIndexZeroBased + 1, 0).getDate();
  const prevMonthDays = new Date(year, monthIndexZeroBased, 0).getDate();

  const cells: Array<{ iso: string; day: number; outside: boolean }> = [];

  for (let i = startWeekday - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    const dt = new Date(year, monthIndexZeroBased - 1, d);
    cells.push({
      iso: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      day: d,
      outside: true,
    });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      iso: `${year}-${String(monthIndexZeroBased + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      day: d,
      outside: false,
    });
  }

  const remaining = (7 - (cells.length % 7)) % 7;
  for (let d = 1; d <= remaining; d++) {
    const dt = new Date(year, monthIndexZeroBased + 1, d);
    cells.push({
      iso: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      day: d,
      outside: true,
    });
  }

  return cells;
}

/** Filtra linhas por busca textual em qualquer campo e por tag selecionada */
export function filterTableRows(
  rows: TableRowEntity[],
  fields: FieldDefinition[],
  searchQuery: string,
  selectedTagId: string | null,
  tagsFieldId: string | null
): TableRowEntity[] {
  const q = searchQuery.trim().toLowerCase();

  return rows.filter((row) => {
    if (selectedTagId && tagsFieldId) {
      const rawTagVal = row.values[tagsFieldId];
      if (Array.isArray(rawTagVal)) {
        if (!rawTagVal.includes(selectedTagId)) return false;
      } else if (String(rawTagVal || '') !== selectedTagId) {
        return false;
      }
    }

    if (!q) return true;

    // Pesquisa em todos os campos da linha (incluindo nomes de tags/seleções e lembrete)
    for (const field of fields) {
      const val = row.values[field.id];
      if (val === null || val === undefined) continue;

      if (field.type === 'tags' && Array.isArray(val)) {
        const labels = val
          .map((id) => field.options?.find((o) => o.id === id)?.label || '')
          .join(' ')
          .toLowerCase();
        if (labels.includes(q)) return true;
      } else if (field.type === 'select') {
        const label = field.options?.find((o) => o.id === String(val))?.label || '';
        if (label.toLowerCase().includes(q)) return true;
      } else if (field.type === 'progress') {
        const p = normalizeProgressValue(val);
        if (`${p.current}/${p.total}`.includes(q)) return true;
      } else if (String(val).toLowerCase().includes(q)) {
        return true;
      }
    }

    if (row.reminderAt && formatReminderLabel(row.reminderAt).toLowerCase().includes(q)) {
      return true;
    }

    return false;
  });
}

/** Ordena linhas por data, número, texto/nome ou checkbox mantendo itens vazios no fim */
export function sortTableRows(
  rows: TableRowEntity[],
  fields: FieldDefinition[],
  sort: SortConfig | null
): TableRowEntity[] {
  if (!sort) return rows;
  const field = fields.find((f) => f.id === sort.fieldId);
  if (!field) return rows;

  const dir = sort.direction === 'asc' ? 1 : -1;

  return [...rows].sort((a, b) => {
    const rawA = a.values[field.id];
    const rawB = b.values[field.id];

    const emptyA = rawA === null || rawA === undefined || rawA === '';
    const emptyB = rawB === null || rawB === undefined || rawB === '';
    if (emptyA && emptyB) return 0;
    if (emptyA) return 1;
    if (emptyB) return -1;

    if (field.type === 'number' || field.type === 'rating') {
      const numA = Number(rawA);
      const numB = Number(rawB);
      if (Number.isNaN(numA) && Number.isNaN(numB)) return 0;
      if (Number.isNaN(numA)) return 1;
      if (Number.isNaN(numB)) return -1;
      return (numA - numB) * dir;
    }

    if (field.type === 'progress') {
      return (computeProgressPercent(rawA) - computeProgressPercent(rawB)) * dir;
    }

    if (field.type === 'date') {
      return String(rawA).localeCompare(String(rawB)) * dir;
    }

    if (field.type === 'checkbox') {
      return ((rawA ? 1 : 0) - (rawB ? 1 : 0)) * dir;
    }

    return (
      String(rawA).localeCompare(String(rawB), 'pt-BR', { sensitivity: 'base' }) * dir
    );
  });
}
