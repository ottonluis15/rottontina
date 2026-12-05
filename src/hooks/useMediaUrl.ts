import { useEffect, useState } from 'react';
import { getLocalMediaUrl } from '../services/mediaService';

/**
 * Hook reutilizável para exibir imagens e GIFs salvos localmente no IndexedDB.
 * Suporta carregamento sob demanda (`enabled = false` até entrar na viewport).
 */
export function useMediaUrl(
  mediaId: string | null | undefined,
  enabled = true
): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!mediaId || !enabled) {
      if (!mediaId) setUrl(null);
      return;
    }
    getLocalMediaUrl(mediaId).then((resolved) => {
      if (active) setUrl(resolved);
    });
    return () => {
      active = false;
    };
  }, [mediaId, enabled]);

  return url;
}
