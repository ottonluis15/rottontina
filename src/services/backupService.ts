import { notifyCollections } from '../db/changes';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { APP_VERSION, SCHEMA_VERSION } from '../config/appInfo';
import { getDatabase, type KeyValueRecord, type MediaAssetRecord } from '../db/database';
import { getSettingValue, setSettingValue } from '../db/repository';
import { revokeAllMediaUrls } from './mediaService';
import type {
  BackupReminderConfig,
  BackupZipPreview,
  StoredEntityRecord,
  TrashRecord,
} from '../types';
import { getTodayIso } from '../utils/tableUtils';

const BACKUP_REMINDER_KV_KEY = 'backup_reminder_config_v1';

export const DEFAULT_BACKUP_REMINDER_CONFIG: BackupReminderConfig = {
  reminderDays: 15,
  lastBackupAt: null,
};

interface BackupMediaManifestEntry {
  id: string;
  name: string;
  mimeType: string;
  createdAt: string;
  zipPath: string;
}

export interface BackupJsonPayload {
  format: 'rottontina-backup';
  backupVersion: number;
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  entities: StoredEntityRecord[];
  kv: KeyValueRecord[];
  trash: TrashRecord[];
  mediaIndex: BackupMediaManifestEntry[];
}

export interface InspectedBackupZip {
  preview: BackupZipPreview;
  payload: BackupJsonPayload;
  zipFiles: Record<string, Uint8Array>;
}

function extensionFromMime(mimeType: string, fallbackName: string): string {
  const fromName = fallbackName.match(/\.([a-zA-Z0-9]{2,5})$/)?.[1]?.toLowerCase();
  if (fromName) return fromName;
  const map: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/svg+xml': 'svg',
    'image/avif': 'avif',
  };
  return map[mimeType.toLowerCase()] || 'bin';
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function loadBackupReminderConfig(): Promise<BackupReminderConfig> {
  const saved = await getSettingValue<Partial<BackupReminderConfig>>(
    BACKUP_REMINDER_KV_KEY,
    DEFAULT_BACKUP_REMINDER_CONFIG
  );
  const days =
    saved?.reminderDays === 0 || saved?.reminderDays === 15 || saved?.reminderDays === 30
      ? saved.reminderDays
      : DEFAULT_BACKUP_REMINDER_CONFIG.reminderDays;
  return {
    reminderDays: days,
    lastBackupAt: typeof saved?.lastBackupAt === 'string' ? saved.lastBackupAt : null,
  };
}

export async function saveBackupReminderConfig(
  config: BackupReminderConfig
): Promise<BackupReminderConfig> {
  await setSettingValue(BACKUP_REMINDER_KV_KEY, config);
  return config;
}

export async function getBackupReminderStatus(): Promise<{
  overdue: boolean;
  daysSince: number | null;
  reminderDays: 0 | 15 | 30;
  lastBackupAt: string | null;
}> {
  const cfg = await loadBackupReminderConfig();
  if (cfg.reminderDays === 0) {
    return { overdue: false, daysSince: null, reminderDays: 0, lastBackupAt: cfg.lastBackupAt };
  }

  const nowMs = Date.now();
  if (cfg.lastBackupAt) {
    const lastMs = Date.parse(cfg.lastBackupAt);
    if (Number.isFinite(lastMs)) {
      const daysSince = Math.floor((nowMs - lastMs) / (24 * 60 * 60 * 1000));
      return {
        overdue: daysSince >= cfg.reminderDays,
        daysSince,
        reminderDays: cfg.reminderDays,
        lastBackupAt: cfg.lastBackupAt,
      };
    }
  }

  // Sem backup ainda: compara com a data de criação do banco local
  const db = await getDatabase();
  const meta = await db.get('meta', 'schema');
  const createdMs = meta?.createdAt ? Date.parse(meta.createdAt) : NaN;
  if (Number.isFinite(createdMs)) {
    const daysSince = Math.floor((nowMs - createdMs) / (24 * 60 * 60 * 1000));
    return {
      overdue: daysSince >= cfg.reminderDays,
      daysSince,
      reminderDays: cfg.reminderDays,
      lastBackupAt: null,
    };
  }

  return { overdue: false, daysSince: null, reminderDays: cfg.reminderDays, lastBackupAt: null };
}

/**
 * Exporta todo o banco local do Rottontina em um arquivo `.zip`:
 * - `backup.json` (JSON versionado com entities, kv e trash)
 * - `media/<id>.<ext>` (imagens e GIFs armazenados como arquivos separados)
 */
export async function exportFullBackupZip(): Promise<{
  fileName: string;
  entitiesCount: number;
  mediaCount: number;
}> {
  const db = await getDatabase();
  const [entities, kv, trash, mediaList] = await Promise.all([
    db.getAll('entities'),
    db.getAll('kv'),
    db.getAll('trash'),
    db.getAll('media'),
  ]);

  const exportedAt = new Date().toISOString();
  const zipEntries: Record<string, Uint8Array | [Uint8Array, { level: 0 }]> = {};
  const mediaIndex: BackupMediaManifestEntry[] = [];

  for (const asset of mediaList) {
    const ext = extensionFromMime(asset.mimeType, asset.name);
    const zipPath = `media/${asset.id}.${ext}`;
    const bytes = new Uint8Array(await asset.blob.arrayBuffer());
    // Imagens e GIFs já são comprimidos: nível 0 evita perda de desempenho
    zipEntries[zipPath] = [bytes, { level: 0 }];
    mediaIndex.push({
      id: asset.id,
      name: asset.name,
      mimeType: asset.mimeType,
      createdAt: asset.createdAt,
      zipPath,
    });
  }

  const payload: BackupJsonPayload = {
    format: 'rottontina-backup',
    backupVersion: 1,
    schemaVersion: SCHEMA_VERSION,
    appVersion: APP_VERSION,
    exportedAt,
    entities,
    kv,
    trash,
    mediaIndex,
  };

  zipEntries['backup.json'] = strToU8(JSON.stringify(payload, null, 2));

  const zipped = zipSync(zipEntries, { level: 6 });
  const zipBlob = new Blob([zipped.buffer as ArrayBuffer], { type: 'application/zip' });
  const fileName = `Rottontina-Backup-${getTodayIso()}.zip`;
  triggerBlobDownload(zipBlob, fileName);

  // Atualiza data do último backup para o lembrete periódico
  const currentReminder = await loadBackupReminderConfig();
  await saveBackupReminderConfig({
    ...currentReminder,
    lastBackupAt: exportedAt,
  });

  return {
    fileName,
    entitiesCount: entities.length,
    mediaCount: mediaIndex.length,
  };
}

/** Inspeciona um arquivo `.zip` de backup do Rottontina antes de confirmar a importação */
export async function inspectBackupZip(file: File): Promise<InspectedBackupZip> {
  if (file.size > 256 * 1024 * 1024) {
    throw new Error('Arquivo de backup acima do limite suportado (256 MB).');
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  let zipFiles: Record<string, Uint8Array>;
  try {
    zipFiles = unzipSync(bytes);
  } catch {
    throw new Error('O arquivo selecionado não é um .zip válido.');
  }

  const jsonBytes = zipFiles['backup.json'];
  if (!jsonBytes) {
    throw new Error('Arquivo "backup.json" não encontrado dentro do .zip.');
  }

  let parsed: BackupJsonPayload;
  try {
    parsed = JSON.parse(strFromU8(jsonBytes).replace(/^\uFEFF/, '')) as BackupJsonPayload;
  } catch {
    throw new Error('O arquivo "backup.json" dentro do backup está corrompido.');
  }

  if (
    parsed?.format !== 'rottontina-backup' ||
    !Array.isArray(parsed.entities) ||
    !Array.isArray(parsed.kv)
  ) {
    throw new Error('Este arquivo .zip não corresponde a um backup válido do Rottontina.');
  }

  const trashList = Array.isArray(parsed.trash) ? parsed.trash : [];
  const mediaIndex = Array.isArray(parsed.mediaIndex) ? parsed.mediaIndex : [];

  return {
    preview: {
      fileName: file.name,
      schemaVersion: Number(parsed.schemaVersion) || 1,
      appVersion: String(parsed.appVersion || 'desconhecida'),
      exportedAt: String(parsed.exportedAt || ''),
      entitiesCount: parsed.entities.length,
      kvCount: parsed.kv.length,
      trashCount: trashList.length,
      mediaCount: mediaIndex.length,
    },
    payload: {
      ...parsed,
      trash: trashList,
      mediaIndex,
    },
    zipFiles,
  };
}

/**
 * Aplica um backup `.zip` inspecionado no IndexedDB local:
 * - `replace`: limpa dados atuais e restaura integralmente o backup;
 * - `merge`: preserva dados atuais e mescla registros/mídias do backup (mantendo o mais recente em conflito).
 */
export async function applyBackupZip(
  inspected: InspectedBackupZip,
  mode: 'replace' | 'merge'
): Promise<{ entitiesApplied: number; mediaApplied: number }> {
  const db = await getDatabase();
  const { payload, zipFiles } = inspected;

  const tx = db.transaction(['entities', 'kv', 'trash', 'media'], 'readwrite');
  const entitiesStore = tx.objectStore('entities');
  const kvStore = tx.objectStore('kv');
  const trashStore = tx.objectStore('trash');
  const mediaStore = tx.objectStore('media');

  if (mode === 'replace') {
    await Promise.all([
      entitiesStore.clear(),
      kvStore.clear(),
      trashStore.clear(),
      mediaStore.clear(),
    ]);
  }

  let entitiesApplied = 0;
  for (const rec of payload.entities) {
    if (!rec?.key || !rec?.collection || !rec?.id) continue;
    if (mode === 'merge') {
      const existing = await entitiesStore.get(rec.key);
      if (existing && existing.updatedAt && rec.updatedAt && existing.updatedAt > rec.updatedAt) {
        continue;
      }
    }
    await entitiesStore.put(rec);
    entitiesApplied++;
  }

  for (const kvRec of payload.kv) {
    if (!kvRec?.key) continue;
    if (mode === 'merge') {
      const existing = await kvStore.get(kvRec.key);
      if (existing) continue;
    }
    await kvStore.put(kvRec);
  }

  for (const trashRec of payload.trash) {
    if (!trashRec?.id) continue;
    if (mode === 'merge') {
      const existing = await trashStore.get(trashRec.id);
      if (existing) continue;
    }
    await trashStore.put(trashRec);
  }

  let mediaApplied = 0;
  for (const entry of payload.mediaIndex) {
    const rawBytes = zipFiles[entry.zipPath];
    if (!rawBytes) continue;
    if (mode === 'merge') {
      const existing = await mediaStore.get(entry.id);
      if (existing) continue;
    }
    const copy = new Uint8Array(rawBytes.byteLength);
    copy.set(rawBytes);
    const record: MediaAssetRecord = {
      id: entry.id,
      name: entry.name,
      mimeType: entry.mimeType || 'image/png',
      blob: new Blob([copy.buffer], { type: entry.mimeType || 'image/png' }),
      createdAt: entry.createdAt || new Date().toISOString(),
    };
    await mediaStore.put(record);
    mediaApplied++;
  }

  await tx.done;
  notifyCollections('*');

  // Limpa URLs em memória para que mídias restauradas sejam lidas do novo estado
  revokeAllMediaUrls();

  return { entitiesApplied, mediaApplied };
}
