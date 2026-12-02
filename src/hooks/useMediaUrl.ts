import { useEffect, useState } from 'react';
import { getMediaObjectUrl } from '../db/storage';

/** Hook para resolver um mediaId salvo no IndexedDB em URL local (suporta PNG, JPG, WEBP e GIF animado) */
export function useMediaUrl(mediaId: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!mediaId) {
      setUrl(null);
      return;
    }
    getMediaObjectUrl(mediaId).then((resolved) => {
      if (active) setUrl(resolved);
    });
    return () => {
      active = false;
    };
  }, [mediaId]);

  return url;
}
