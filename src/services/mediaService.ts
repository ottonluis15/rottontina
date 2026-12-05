import { createEntityId } from '../config/appInfo';
import { getDatabase } from '../db/database';

const objectUrlCache = new Map<string, string>();

/** Salva uma imagem ou GIF animado localmente como Blob na store `media` do IndexedDB */
export async function saveLocalMedia(file: File | Blob, fallbackName = 'imagem'): Promise<string> {
  const db = await getDatabase();
  const id = createEntityId('media');
  await db.put('media', {
    id,
    name: file instanceof File ? file.name : fallbackName,
    mimeType: file.type || 'image/png',
    blob: file,
    createdAt: new Date().toISOString(),
  });
  const url = URL.createObjectURL(file);
  objectUrlCache.set(id, url);
  return id;
}

/** Resolve um `mediaId` salvo no IndexedDB em Object URL local (preserva animações de GIF) */
export async function getLocalMediaUrl(mediaId: string | null | undefined): Promise<string | null> {
  if (!mediaId) return null;
  const cached = objectUrlCache.get(mediaId);
  if (cached) return cached;

  const db = await getDatabase();
  const record = await db.get('media', mediaId);
  if (!record) return null;

  const url = URL.createObjectURL(record.blob);
  objectUrlCache.set(mediaId, url);
  return url;
}

export async function deleteLocalMedia(mediaId: string): Promise<void> {
  const db = await getDatabase();
  await db.delete('media', mediaId);
  const cached = objectUrlCache.get(mediaId);
  if (cached) {
    URL.revokeObjectURL(cached);
    objectUrlCache.delete(mediaId);
  }
}

/** Revoga todas as Object URLs em memória (usado ao restaurar backup .zip para evitar cache antigo) */
export function revokeAllMediaUrls(): void {
  for (const url of objectUrlCache.values()) {
    URL.revokeObjectURL(url);
  }
  objectUrlCache.clear();
}
