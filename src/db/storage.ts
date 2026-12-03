import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { AppData, RottontinaBackupFile, SerializedMediaAsset } from '../types';
import { createId, createInitialAppData, DEFAULT_THEME, SCHEMA_VERSION } from '../data/defaults';

interface MediaRecord {
  id: string;
  name: string;
  mimeType: string;
  blob: Blob;
  createdAt: string;
}

interface RottontinaDB extends DBSchema {
  state: {
    key: string;
    value: AppData;
  };
  media: {
    key: string;
    value: MediaRecord;
  };
}

const DB_NAME = 'rottontina_db';
const DB_VERSION = 1;
const STATE_KEY = 'app_data';

let dbPromise: Promise<IDBPDatabase<RottontinaDB>> | null = null;
const objectUrlCache = new Map<string, string>();

function getDb(): Promise<IDBPDatabase<RottontinaDB>> {
  if (!dbPromise) {
    dbPromise = openDB<RottontinaDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('state')) {
          db.createObjectStore('state');
        }
        if (!db.objectStoreNames.contains('media')) {
          db.createObjectStore('media', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

/** Garante compatibilidade caso dados antigos/importados tenham campos faltando */
export function normalizeAppData(raw: Partial<AppData> | undefined | null): AppData {
  const base = createInitialAppData();
  if (!raw || typeof raw !== 'object') return base;

  return {
    ...base,
    ...raw,
    schemaVersion: SCHEMA_VERSION,
    theme: {
      ...DEFAULT_THEME,
      ...(raw.theme ?? {}),
    },
    chaosControl: {
      ...base.chaosControl,
      ...(raw.chaosControl ?? {}),
    },
    upcoming: raw.upcoming?.columns ? raw.upcoming : base.upcoming,
    hobbies: Array.isArray(raw.hobbies) ? raw.hobbies : base.hobbies,
    weeklyPlan: raw.weeklyPlan?.days
      ? { days: { ...base.weeklyPlan.days, ...raw.weeklyPlan.days } }
      : base.weeklyPlan,
    routine: raw.routine?.tables?.length
      ? {
          ...raw.routine,
          categories: Array.isArray(raw.routine.categories)
            ? raw.routine.categories
            : base.routine.categories,
          activeTableId: raw.routine.tables.some((t) => t.id === raw.routine?.activeTableId)
            ? raw.routine.activeTableId
            : raw.routine.tables[0].id,
        }
      : base.routine,
    diary: raw.diary && typeof raw.diary === 'object' ? raw.diary : {},
    goalsYear: typeof raw.goalsYear === 'number' ? raw.goalsYear : base.goalsYear,
    goalFields: Array.isArray(raw.goalFields) ? raw.goalFields : base.goalFields,
    defaultReflectionPrompts: Array.isArray(raw.defaultReflectionPrompts)
      ? raw.defaultReflectionPrompts
      : base.defaultReflectionPrompts,
    reflections: raw.reflections && typeof raw.reflections === 'object' ? raw.reflections : {},
    bucketList: Array.isArray(raw.bucketList) ? raw.bucketList : base.bucketList,
    lifeSummary: raw.lifeSummary ? { ...base.lifeSummary, ...raw.lifeSummary } : base.lifeSummary,
    shoppingList: Array.isArray(raw.shoppingList) ? raw.shoppingList : [],
    financeEntries: Array.isArray(raw.financeEntries) ? raw.financeEntries : [],
  };
}

export async function loadAppData(): Promise<AppData> {
  const db = await getDb();
  const stored = await db.get('state', STATE_KEY);
  if (!stored) {
    const initial = createInitialAppData();
    await db.put('state', initial, STATE_KEY);
    return initial;
  }
  return normalizeAppData(stored);
}

export async function saveAppData(data: AppData): Promise<void> {
  const db = await getDb();
  await db.put('state', data, STATE_KEY);
}

// ---------- Armazenamento Local de Imagens e GIFs (Blob no IndexedDB) ----------

export async function saveMediaFile(file: File | Blob, fileName = 'imagem'): Promise<string> {
  const db = await getDb();
  const id = createId('media');
  const record: MediaRecord = {
    id,
    name: file instanceof File ? file.name : fileName,
    mimeType: file.type || 'image/png',
    blob: file,
    createdAt: new Date().toISOString(),
  };
  await db.put('media', record);
  const url = URL.createObjectURL(file);
  objectUrlCache.set(id, url);
  return id;
}

export async function getMediaObjectUrl(id: string | null | undefined): Promise<string | null> {
  if (!id) return null;
  const cached = objectUrlCache.get(id);
  if (cached) return cached;

  const db = await getDb();
  const record = await db.get('media', id);
  if (!record) return null;

  const url = URL.createObjectURL(record.blob);
  objectUrlCache.set(id, url);
  return url;
}

export async function deleteMedia(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('media', id);
  const cached = objectUrlCache.get(id);
  if (cached) {
    URL.revokeObjectURL(cached);
    objectUrlCache.delete(id);
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Erro ao ler imagem para exportação.'));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl: string, fallbackMime = 'application/octet-stream'): Blob {
  const parts = dataUrl.split(',');
  const header = parts[0] || '';
  const base64 = parts[1] || '';
  const mimeMatch = header.match(/data:([^;]+);base64/i);
  const mimeType = mimeMatch ? mimeMatch[1] : fallbackMime;
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

// ---------- Exportar e Importar Backup Completo Versionado ----------

export async function exportBackup(currentData: AppData): Promise<RottontinaBackupFile> {
  const db = await getDb();
  const allMedia = await db.getAll('media');
  const serializedMedia: SerializedMediaAsset[] = [];

  for (const item of allMedia) {
    const dataUrl = await blobToDataUrl(item.blob);
    serializedMedia.push({
      id: item.id,
      name: item.name,
      mimeType: item.mimeType,
      dataUrl,
      createdAt: item.createdAt,
    });
  }

  return {
    app: 'Rottontina',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: currentData,
    media: serializedMedia,
  };
}

export function validateBackupFile(parsed: unknown): RottontinaBackupFile {
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Arquivo JSON inválido.');
  }
  const obj = parsed as Partial<RottontinaBackupFile>;
  if (obj.app !== 'Rottontina' || !obj.data || typeof obj.schemaVersion !== 'number') {
    throw new Error('Este arquivo não parece ser um backup válido do Rottontina.');
  }
  return {
    app: 'Rottontina',
    schemaVersion: obj.schemaVersion,
    exportedAt: obj.exportedAt || new Date().toISOString(),
    data: normalizeAppData(obj.data),
    media: Array.isArray(obj.media) ? obj.media : [],
  };
}

/** Mescla duas listas evitando duplicar itens com o mesmo ID */
function mergeById<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of current) map.set(item.id, item);
  for (const item of incoming) {
    if (!map.has(item.id)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

export function mergeAppData(current: AppData, incoming: AppData): AppData {
  const mergedWeeklyDays = { ...current.weeklyPlan.days };
  for (const key of Object.keys(mergedWeeklyDays) as Array<keyof typeof mergedWeeklyDays>) {
    mergedWeeklyDays[key] = mergeById(current.weeklyPlan.days[key], incoming.weeklyPlan.days[key] || []);
  }

  return {
    ...current,
    upcoming: {
      ...current.upcoming,
      columns: mergeById(current.upcoming.columns, incoming.upcoming.columns),
      rows: mergeById(current.upcoming.rows, incoming.upcoming.rows),
    },
    hobbies: mergeById(current.hobbies, incoming.hobbies),
    weeklyPlan: { days: mergedWeeklyDays },
    routine: {
      categories: mergeById(current.routine.categories, incoming.routine.categories),
      tables: mergeById(current.routine.tables, incoming.routine.tables),
      activeTableId: current.routine.activeTableId,
    },
    diary: { ...incoming.diary, ...current.diary },
    goalFields: mergeById(current.goalFields, incoming.goalFields),
    reflections: { ...incoming.reflections, ...current.reflections },
    bucketList: mergeById(current.bucketList, incoming.bucketList),
    shoppingList: mergeById(current.shoppingList, incoming.shoppingList),
    financeEntries: mergeById(current.financeEntries, incoming.financeEntries),
  };
}

export async function importBackup(
  backup: RottontinaBackupFile,
  mode: 'replace' | 'merge',
  currentData: AppData
): Promise<AppData> {
  const db = await getDb();

  if (mode === 'replace') {
    // Limpa mídias antigas antes de restaurar
    for (const url of objectUrlCache.values()) {
      URL.revokeObjectURL(url);
    }
    objectUrlCache.clear();
    await db.clear('media');
  }

  // Restaura todas as imagens e GIFs no IndexedDB
  for (const asset of backup.media) {
    if (!asset.id || !asset.dataUrl) continue;
    const blob = dataUrlToBlob(asset.dataUrl, asset.mimeType);
    await db.put('media', {
      id: asset.id,
      name: asset.name || 'imagem',
      mimeType: asset.mimeType || blob.type || 'image/png',
      blob,
      createdAt: asset.createdAt || new Date().toISOString(),
    });
  }

  const nextData =
    mode === 'replace' ? normalizeAppData(backup.data) : mergeAppData(currentData, normalizeAppData(backup.data));

  await saveAppData(nextData);
  return nextData;
}
