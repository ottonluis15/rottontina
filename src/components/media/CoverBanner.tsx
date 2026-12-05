import React, { useRef } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useMediaUrl } from '../../hooks/useMediaUrl';
import { saveLocalMedia } from '../../services/mediaService';

interface CoverBannerProps {
  mediaId: string | null;
  onChangeMedia: (nextMediaId: string | null) => void;
  addLabel?: string;
}

/** Capa opcional de página reutilizável (aceita imagens e GIFs salvos localmente no IndexedDB) */
export const CoverBanner: React.FC<CoverBannerProps> = ({
  mediaId,
  onChangeMedia,
  addLabel = 'Adicionar capa (imagem ou GIF)',
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const imageUrl = useMediaUrl(mediaId);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const savedId = await saveLocalMedia(file);
    onChangeMedia(savedId);
    e.target.value = '';
  };

  return (
    <div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*,.gif"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      {imageUrl ? (
        <div className="page-cover">
          <img src={imageUrl} alt="Capa da página" loading="lazy" decoding="async" />
          <div className="page-cover-actions">
            <button
              type="button"
              className="btn btn-sm"
              style={{ background: 'rgba(20, 20, 20, 0.84)', color: '#fff' }}
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlus size={14} /> Trocar capa
            </button>
            <button
              type="button"
              className="btn btn-sm btn-danger"
              style={{ background: 'rgba(20, 20, 20, 0.84)' }}
              onClick={() => onChangeMedia(null)}
            >
              <Trash2 size={14} /> Remover
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="btn btn-ghost btn-sm muted"
          onClick={() => fileRef.current?.click()}
        >
          <ImagePlus size={15} /> {addLabel}
        </button>
      )}
    </div>
  );
};
