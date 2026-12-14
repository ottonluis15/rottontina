import { notifyCollections } from '../db/changes';
import { getDatabase } from '../db/database';
import {
  createRepository,
  getSettingValue,
  listAllTrashItems,
  setSettingValue,
} from '../db/repository';
import type { TrashConfig, TrashRecord } from '../types';

const TRASH_CONFIG_KV_KEY = 'trash_config_v1';

export const DEFAULT_TRASH_CONFIG: TrashConfig = {
  enabled: true,
  retentionDays: 30,
};

/** Rótulos amigáveis das coleções exibidos na tela da Lixeira */
export const COLLECTION_LABELS: Record<string, string> = {
  table_rows: 'Item de tabela / O que vem por aí',
  tables: 'Tabela personalizável',
  weekly_tasks: 'Planejamento semanal',
  weekly_archives: 'Semana arquivada',
  weekly_recurring: 'Tarefa recorrente',
  weekly_templates: 'Template semanal',
  routine_tables: 'Rotina diária',
  routine_categories: 'Categoria da rotina',
  habits: 'Hábito',
  diary_entries: 'Diário',
  goal_fields: 'Objetivos para o ano',
  monthly_reflections: 'Reflexão mensal',
  bucket_list: 'Antes de morrer',
  time_capsules: 'Cápsula do tempo',
  hobbies: 'Hobby',
  app_shortcuts: 'Atalho de aplicativo',
  quick_notes: 'Nota rápida (Inbox)',
  focus_sessions: 'Sessão de foco (Pomodoro)',
  shopping_items: 'Lista de compras',
  finance_entries: 'Calculadora mensal',
  chaos_snapshots: 'Resumo Chaos Control',
};

export function getCollectionLabel(collection: string): string {
  return COLLECTION_LABELS[collection] || collection;
}

export function clampRetentionDays(days: number): number {
  if (!Number.isFinite(days)) return DEFAULT_TRASH_CONFIG.retentionDays;
  return Math.max(7, Math.min(30, Math.round(days)));
}

export async function loadTrashConfig(): Promise<TrashConfig> {
  const saved = await getSettingValue<Partial<TrashConfig>>(
    TRASH_CONFIG_KV_KEY,
    DEFAULT_TRASH_CONFIG
  );
  return {
    enabled: typeof saved?.enabled === 'boolean' ? saved.enabled : true,
    retentionDays: clampRetentionDays(saved?.retentionDays ?? DEFAULT_TRASH_CONFIG.retentionDays),
  };
}

export async function saveTrashConfig(config: TrashConfig): Promise<TrashConfig> {
  const normalized: TrashConfig = {
    enabled: config.enabled,
    retentionDays: clampRetentionDays(config.retentionDays),
  };
  await setSettingValue(TRASH_CONFIG_KV_KEY, normalized);
  notifyCollections('trash');
  return normalized;
}

/** Remove automaticamente da Lixeira os registros que ultrapassaram o prazo configurado (7–30 dias) */
export async function purgeExpiredTrashItems(): Promise<number> {
  const cfg = await loadTrashConfig();
  const db = await getDatabase();
  const all = await db.getAll('trash');
  const cutoffMs = Date.now() - cfg.retentionDays * 24 * 60 * 60 * 1000;

  let removed = 0;
  const tx = db.transaction('trash', 'readwrite');
  for (const item of all) {
    const deletedMs = Date.parse(item.deletedAt);
    if (Number.isFinite(deletedMs) && deletedMs < cutoffMs) {
      await tx.store.delete(item.id);
      removed++;
    }
  }
  await tx.done;
  if (removed) notifyCollections('trash');
  return removed;
}

export async function listActiveTrashItems(): Promise<{
  items: TrashRecord[];
  config: TrashConfig;
  purgedCount: number;
}> {
  const purgedCount = await purgeExpiredTrashItems();
  const [items, config] = await Promise.all([listAllTrashItems(), loadTrashConfig()]);
  return { items, config, purgedCount };
}

export async function restoreTrashEntry(entry: TrashRecord): Promise<boolean> {
  const repo = createRepository(entry.collection);
  const restored = await repo.restoreFromTrash(entry.id);
  return Boolean(restored);
}

export async function permanentlyDeleteTrashEntry(trashId: string): Promise<void> {
  const db = await getDatabase();
  await db.delete('trash', trashId);
  notifyCollections('trash');
}

export async function emptyAllTrash(): Promise<number> {
  const db = await getDatabase();
  const count = await db.count('trash');
  await db.clear('trash');
  notifyCollections('trash');
  return count;
}

export function computeDaysRemaining(deletedAt: string, retentionDays: number): number {
  const deletedMs = Date.parse(deletedAt);
  if (!Number.isFinite(deletedMs)) return retentionDays;
  const expiresMs = deletedMs + retentionDays * 24 * 60 * 60 * 1000;
  const diffDays = Math.ceil((expiresMs - Date.now()) / (24 * 60 * 60 * 1000));
  return Math.max(0, diffDays);
}
