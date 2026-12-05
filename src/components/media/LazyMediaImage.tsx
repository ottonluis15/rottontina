import React, { useEffect, useRef, useState } from 'react';
import { useMediaUrl } from '../../hooks/useMediaUrl';

interface LazyMediaImageProps {
  mediaId: string | null | undefined;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  fallback?: React.ReactNode;
}

/**
 * Carrega imagens e GIFs do IndexedDB sob demanda somente quando o elemento
 * entra próximo à área visível (`IntersectionObserver` + `loading="lazy"`).
 */
export const LazyMediaImage: React.FC<LazyMediaImageProps> = ({
  mediaId,
  alt,
  className,
  wrapperClassName,
  fallback = null,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    if (visible || !mediaId) return;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '220px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [mediaId, visible]);

  const url = useMediaUrl(mediaId, visible);

  if (!mediaId) {
    return <>{fallback}</>;
  }

  return (
    <div ref={containerRef} className={wrapperClassName}>
      {url ? (
        <img src={url} alt={alt} className={className} loading="lazy" decoding="async" />
      ) : (
        fallback
      )}
    </div>
  );
};
