import type { DiaryEntryEntity, Rating1To5 } from '../types';

// Utilitários do Diário: tags, filtros por humor/energia, "Neste dia" e saúde (Etapa 21 - v1.21.0)

export interface DiaryFilterOptions {
  query?: string;
  tag?: string | null;
  mood?: Rating1To5 | null;
  energy?: Rating1To5 | null;
}

export interface OnThisDayMemory {
  entry: DiaryEntryEntity;
  yearsAgo: number;
}

/** Normaliza uma tag digitada pelo usuário (remove #, espaços extras e converte para minúsculas) */
export function normalizeDiaryTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '')
    .replace(/\s+/g, '-')
    .toLowerCase()
    .slice(0, 32);
}

/** Agrega todas as tags existentes no Diário ordenadas por frequência e ordem alfabética */
export function collectAllDiaryTags(
  entries: DiaryEntryEntity[]
): Array<{ tag: string; count: number }> {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    const uniqueInEntry = new Set((entry.tags || []).map(normalizeDiaryTag).filter(Boolean));
    for (const tag of uniqueInEntry) {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'pt-BR'));
}

function formatBrShort(iso: string): string {
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

/** Filtra páginas do Diário por texto, tag, humor (1–5) e energia (1–5) */
export function filterDiaryEntries(
  entries: DiaryEntryEntity[],
  filters: DiaryFilterOptions
): DiaryEntryEntity[] {
  const q = (filters.query || '').trim().toLowerCase();
  const targetTag = filters.tag ? normalizeDiaryTag(filters.tag) : null;

  return entries.filter((entry) => {
    if (filters.mood !== undefined && filters.mood !== null && entry.mood !== filters.mood) {
      return false;
    }
    if (filters.energy !== undefined && filters.energy !== null && entry.energy !== filters.energy) {
      return false;
    }
    if (targetTag) {
      const normalizedTags = (entry.tags || []).map(normalizeDiaryTag);
      if (!normalizedTags.includes(targetTag)) return false;
    }
    if (q) {
      const bodyText = entry.blocks
        .map((b) => b.html.replace(/<[^>]+>/g, ' '))
        .join(' ')
        .toLowerCase();
      const tagsText = (entry.tags || []).join(' ').toLowerCase();
      const matches =
        entry.date.includes(q) ||
        formatBrShort(entry.date).includes(q) ||
        entry.title.toLowerCase().includes(q) ||
        tagsText.includes(q) ||
        bodyText.includes(q);
      if (!matches) return false;
    }
    return true;
  });
}

/** Encontra páginas escritas na mesma data (mês e dia) em anos anteriores ("Neste dia há X anos") */
export function findOnThisDayEntries(
  entries: DiaryEntryEntity[],
  referenceDateIso: string
): OnThisDayMemory[] {
  const [refYearStr, refMonth, refDay] = referenceDateIso.split('-');
  const refYear = Number(refYearStr);
  if (!refYear || !refMonth || !refDay) return [];
  const suffix = `-${refMonth}-${refDay}`;

  const matches: OnThisDayMemory[] = [];
  for (const entry of entries) {
    if (!entry.date.endsWith(suffix)) continue;
    const entryYear = Number(entry.date.slice(0, 4));
    if (!entryYear || entryYear >= refYear) continue;
    matches.push({
      entry,
      yearsAgo: refYear - entryYear,
    });
  }

  return matches.sort((a, b) => a.yearsAgo - b.yearsAgo);
}

/** Extrai um trecho limpo de texto para prévia da memória */
export function extractDiaryExcerpt(entry: DiaryEntryEntity, maxLength = 150): string {
  const raw = entry.blocks
    .map((b) => b.html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' '))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!raw) return 'Sem texto registrado nesta página.';
  if (raw.length <= maxLength) return raw;
  return `${raw.slice(0, maxLength).trimEnd()}…`;
}

export function formatSleepHours(hours: number | null | undefined): string {
  if (hours === null || hours === undefined || !Number.isFinite(hours)) return '—';
  const formatted = Number.isInteger(hours) ? String(hours) : hours.toFixed(1).replace('.', ',');
  return `${formatted}h`;
}

export function formatWaterLiters(liters: number | null | undefined): string {
  if (liters === null || liters === undefined || !Number.isFinite(liters)) return '—';
  return `${liters.toFixed(1).replace('.', ',')}L`;
}
