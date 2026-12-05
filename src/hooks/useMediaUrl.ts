import { useEffect, useState } from 'react';
import { getLocalMediaUrl } from '../services/mediaService';

/** Hook reutilizável para exibir imagens e GIFs salvos localmente no IndexedDB */
export function useMediaUrl(mediaId: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!mediaId) {
      setUrl(null);
      return;
    }
    getLocalMediaUrl(mediaId).then((resolved) => {
      if (active) setUrl(resolved);
    });
    return () => {
      active = false;
    };
  }, [mediaId]);

  return url;
}
