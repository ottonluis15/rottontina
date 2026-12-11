import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { APP_VERSION, SCHEMA_VERSION } from '../config/appInfo';
import type { DatabaseMeta, StoredEntityRecord, TrashRecord } from '../types';

export interface MediaAssetRecord {
  id: string;
  name: string;
  mimeType: string;
  blob: Blob;
  createdAt: string;
}

export interface KeyValueRecord {
  key: string;
  value: unknown;
  updatedAt: string;
}

interface RottontinaSchema extends DBSchema {
  sync: {key:string;value:unknown};
  meta: {
    key: string;
    value: DatabaseMeta;
  };
  kv: {
    key: string;
    value: KeyValueRecord;
  };
  entities: {
    key: string;
    value: StoredEntityRecord;
    indexes: { 'by-collection': string };
  };
  trash: {
    key: string;
    value: TrashRecord;
    indexes: { 'by-collection': string };
  };
  media: {
    key: string;
    value: MediaAssetRecord;
  };
}

const DB_NAME = 'rottontina_local_db';
const IDB_VERSION = 2;

let dbInstancePromise: Promise<IDBPDatabase<RottontinaSchema>> | null = null;

/** Abre (ou inicializa) o banco IndexedDB local com suporte a migrações futuras via schemaVersion */
export function getDatabase(): Promise<IDBPDatabase<RottontinaSchema>> {
  if (!dbInstancePromise) {
    dbInstancePromise = openDB<RottontinaSchema>(DB_NAME, IDB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('sync')) db.createObjectStore('sync');
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('kv')) {
          db.createObjectStore('kv', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('entities')) {
          const entitiesStore = db.createObjectStore('entities', { keyPath: 'key' });
          entitiesStore.createIndex('by-collection', 'collection');
        }
        if (!db.objectStoreNames.contains('trash')) {
          const trashStore = db.createObjectStore('trash', { keyPath: 'id' });
          trashStore.createIndex('by-collection', 'collection');
        }
        if (!db.objectStoreNames.contains('media')) {
          db.createObjectStore('media', { keyPath: 'id' });
        }
      },
    });
  }
  return dbInstancePromise;
}

/**
 * Garante o registro de metadados do esquema e executa migrações de dados
 * quando `schemaVersion` salvo for menor que `SCHEMA_VERSION`.
 */
export async function initializeDatabase(): Promise<DatabaseMeta> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const existing = await db.get('meta', 'schema');

  if (!existing) {
    const initialMeta: DatabaseMeta = {
      key: 'schema',
      schemaVersion: SCHEMA_VERSION,
      appVersion: APP_VERSION,
      createdAt: now,
      updatedAt: now,
    };
    await db.put('meta', initialMeta);
    return initialMeta;
  }

  // Ponto de extensão para migrações futuras de esquema
  let currentSchemaVersion = existing.schemaVersion;
  if (currentSchemaVersion < SCHEMA_VERSION) {
    // Migrações incrementais (v1 -> v2 -> ...) entrarão aqui nas próximas etapas
    currentSchemaVersion = SCHEMA_VERSION;
  }

  const updatedMeta: DatabaseMeta = {
    ...existing,
    schemaVersion: currentSchemaVersion,
    appVersion: APP_VERSION,
    updatedAt: now,
  };
  await db.put('meta', updatedMeta);
  return updatedMeta;
}
