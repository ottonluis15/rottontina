import { notifyCollections } from './changes';
import { getDatabase } from './database';
import type { EntityBase, StoredEntityRecord, TrashRecord } from '../types';

export interface GenericRepository<T extends EntityBase> {
  collection: string;
  list: () => Promise<T[]>;
  getById: (id: string) => Promise<T | null>;
  save: (item: T) => Promise<T>;
  update: (id: string, patch: Partial<Omit<T, 'id' | 'createdAt'>>) => Promise<T | null>;
  hardDelete: (id: string) => Promise<boolean>;
  softDelete: (id: string, label: string) => Promise<TrashRecord<T> | null>;
  restoreFromTrash: (trashId: string) => Promise<T | null>;
  clear: () => Promise<void>;
}

function buildCompositeKey(collection: string, id: string): string {
  return `${collection}:${id}`;
}

/**
 * Cria um repositório genérico tipado para qualquer coleção do aplicativo.
 * Ex.: `createRepository<WeeklyTask>('weekly_tasks')`.
 */
export function createRepository<T extends EntityBase>(collection: string): GenericRepository<T> {
  return {
    collection,

    async list(): Promise<T[]> {
      const db = await getDatabase();
      const records = await db.getAllFromIndex('entities', 'by-collection', collection);
      return records.map((rec) => rec.data as T);
    },

    async getById(id: string): Promise<T | null> {
      const db = await getDatabase();
      const record = await db.get('entities', buildCompositeKey(collection, id));
      return record ? (record.data as T) : null;
    },

    async save(item: T): Promise<T> {
      const db = await getDatabase();
      const now = new Date().toISOString();
      const normalized: T = {
        ...item,
        createdAt: item.createdAt || now,
        updatedAt: now,
      };
      const record: StoredEntityRecord<T> = {
        key: buildCompositeKey(collection, normalized.id),
        collection,
        id: normalized.id,
        data: normalized,
        updatedAt: now,
      };
      await db.put('entities', record);
      notifyCollections(collection);
      return normalized;
    },

    async update(id: string, patch: Partial<Omit<T, 'id' | 'createdAt'>>): Promise<T | null> {
      const existing = await this.getById(id);
      if (!existing) return null;
      const merged: T = {
        ...existing,
        ...patch,
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: new Date().toISOString(),
      };
      return this.save(merged);
    },

    async hardDelete(id: string): Promise<boolean> {
      const db = await getDatabase();
      const key = buildCompositeKey(collection, id);
      const existing = await db.get('entities', key);
      if (!existing) return false;
      await db.delete('entities', key);
      notifyCollections(collection);
      return true;
    },

    async softDelete(id: string, label: string): Promise<TrashRecord<T> | null> {
      const db = await getDatabase();
      const key = buildCompositeKey(collection, id);
      const existing = await db.get('entities', key);
      if (!existing) return null;

      const trashEntry: TrashRecord<T> = {
        id: `trash_${collection}_${id}_${Date.now()}`,
        collection,
        label,
        data: existing.data as T,
        deletedAt: new Date().toISOString(),
      };

      const tx = db.transaction(['entities', 'trash'], 'readwrite');
      await tx.objectStore('trash').put(trashEntry);
      await tx.objectStore('entities').delete(key);
      await tx.done;
      notifyCollections(collection, 'trash');

      return trashEntry;
    },

    async restoreFromTrash(trashId: string): Promise<T | null> {
      const db = await getDatabase();
      const trashEntry = await db.get('trash', trashId);
      if (!trashEntry || trashEntry.collection !== collection) return null;

      const restored = trashEntry.data as T;
      const now = new Date().toISOString();
      const record: StoredEntityRecord<T> = {
        key: buildCompositeKey(collection, restored.id),
        collection,
        id: restored.id,
        data: { ...restored, updatedAt: now },
        updatedAt: now,
      };

      const tx = db.transaction(['entities', 'trash'], 'readwrite');
      await tx.objectStore('entities').put(record);
      await tx.objectStore('trash').delete(trashId);
      await tx.done;
      notifyCollections(collection, 'trash');

      return record.data;
    },

    async clear(): Promise<void> {
      const db = await getDatabase();
      const tx = db.transaction('entities', 'readwrite');
      const index = tx.store.index('by-collection');
      let cursor = await index.openCursor(collection);
      while (cursor) {
        await cursor.delete();
        cursor = await cursor.continue();
      }
      await tx.done;
      notifyCollections(collection);
    },
  };
}

// ---------- Helpers de chave-valor para configurações (ex.: tema, preferências) ----------

export async function getSettingValue<T>(key: string, fallback: T): Promise<T> {
  const db = await getDatabase();
  const record = await db.get('kv', key);
  if (!record || record.value === undefined) return fallback;
  return record.value as T;
}

export async function setSettingValue<T>(key: string, value: T): Promise<void> {
  const db = await getDatabase();
  await db.put('kv', {
    key,
    value,
    updatedAt: new Date().toISOString(),
  });
}

// ---------- Leitura geral da Lixeira (pronta para etapas futuras) ----------

export async function listAllTrashItems(): Promise<TrashRecord[]> {
  const db = await getDatabase();
  const items = await db.getAll('trash');
  return items.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}
