import React, { useRef } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { saveMediaFile } from '../db/storage';
import { useMediaUrl } from '../hooks/useMediaUrl';

interface CoverBannerProps {
  mediaId: string | null;
  onChangeMedia: (nextMediaId: string | null) => void;
  addLabel?: string;
}

/** Banner de capa opcional (aceita imagens estáticas e GIFs animados salvos localmente) */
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
    const savedId = await saveMediaFile(file);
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
          <img src={imageUrl} alt="Capa da página" />
          <div className="page-cover-actions">
            <button
              type="button"
              className="btn btn-sm"
              style={{ background: 'rgba(20,20,20,0.82)', color: '#fff' }}
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlus size={14} /> Trocar capa
            </button>
            <button
              type="button"
              className="btn btn-sm btn-danger"
              style={{ background: 'rgba(20,20,20,0.82)' }}
              onClick={() => onChangeMedia(null)}
            >
              <Trash2 size={14} /> Remover
            </button>
          </div>
        </div>
      ) : (
        <div style={{ marginBottom: 12 }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm muted"
            onClick={() => fileRef.current?.click()}
          >
            <ImagePlus size={15} /> {addLabel}
          </button>
        </div>
      )}
    </div>
  );
};
