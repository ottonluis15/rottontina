import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, Plus, Trash2 } from 'lucide-react';
import { LazyMediaImage } from '../media/LazyMediaImage';
import type { FieldDefinition, TableRowEntity } from '../../types';
import {
  computeProgressPercent,
  getContrastColor,
  normalizeProgressValue,
} from '../../utils/tableUtils';

const GALLERY_PAGE_SIZE = 36;

interface GalleryViewProps {
  fields: FieldDefinition[];
  rows: TableRowEntity[];
  emptyMessage: string;
  onSelectRow: (rowId: string) => void;
  onDeleteRow: (row: TableRowEntity) => void;
  onCreateRow: () => void;
}

const GalleryCardCover: React.FC<{ mediaId: string | null | undefined; fallbackLetter: string }> = ({
  mediaId,
  fallbackLetter,
}) => {
  const placeholder = (
    <div className="gallery-card-cover placeholder">
      <span className="gallery-cover-letter">{fallbackLetter}</span>
      <span className="muted flex-row" style={{ fontSize: '0.72rem', gap: 4 }}>
        <ImageIcon size={12} /> Sem capa
      </span>
    </div>
  );

  if (!mediaId) return placeholder;

  return (
    <LazyMediaImage
      mediaId={mediaId}
      alt="Capa do item"
      wrapperClassName="gallery-card-cover"
      fallback={placeholder}
    />
  );
};

/** Visualização genérica em Galeria (cards com capa local sob demanda) para tabelas personalizáveis */
export const GalleryView: React.FC<GalleryViewProps> = ({
  fields,
  rows,
  emptyMessage,
  onSelectRow,
  onDeleteRow,
  onCreateRow,
}) => {
  const [visibleCount, setVisibleCount] = useState(GALLERY_PAGE_SIZE);

  useEffect(() => {
    setVisibleCount(GALLERY_PAGE_SIZE);
  }, [rows.length]);

  const titleField = fields.find((f) => f.type === 'text') || fields[0] || null;
  const previewFields = fields.filter((f) => f.id !== titleField?.id).slice(0, 4);
  const displayedRows = rows.slice(0, visibleCount);
  const remaining = rows.length - displayedRows.length;

  if (rows.length === 0) {
    return (
      <div className="placeholder-box stack-md" style={{ alignItems: 'center', padding: 34 }}>
        <span className="muted">{emptyMessage}</span>
        <button type="button" className="btn btn-primary btn-sm" onClick={onCreateRow}>
          <Plus size={14} /> Novo item na galeria
        </button>
      </div>
    );
  }

  return (
    <div className="stack-md">
      <div className="gallery-cards-grid">
        {displayedRows.map((row) => {
        const title = String((titleField && row.values[titleField.id]) || 'Sem título');
        const initial = (title.trim()[0] || '?').toUpperCase();

        return (
          <article
            key={row.id}
            className="gallery-item-card"
            onClick={() => onSelectRow(row.id)}
          >
            <GalleryCardCover mediaId={row.coverMediaId} fallbackLetter={initial} />

            <div className="gallery-card-body stack-sm">
              <div className="flex-between" style={{ gap: 6 }}>
                <strong className="nav-truncate" style={{ fontSize: '0.96rem' }}>
                  {title}
                </strong>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  style={{ width: 26, height: 26 }}
                  title="Excluir item"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteRow(row);
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>

              <div className="stack-sm" style={{ gap: 5 }}>
                {previewFields.map((field) => {
                  const val = row.values[field.id];
                  if (val === null || val === undefined || val === '') return null;
                  if (Array.isArray(val) && val.length === 0) return null;

                  if (field.type === 'select') {
                    const opt = field.options?.find((o) => o.id === String(val));
                    if (!opt) return null;
                    return (
                      <div key={field.id} className="flex-row" style={{ gap: 6 }}>
                        <span className="muted" style={{ fontSize: '0.74rem' }}>
                          {field.name}:
                        </span>
                        <span
                          className="tag-pill"
                          style={{
                            backgroundColor: opt.color,
                            color: getContrastColor(opt.color),
                          }}
                        >
                          {opt.label}
                        </span>
                      </div>
                    );
                  }

                  if (field.type === 'tags' && Array.isArray(val)) {
                    return (
                      <div key={field.id} className="flex-row flex-wrap" style={{ gap: 4 }}>
                        {val.map((optId) => {
                          const opt = field.options?.find((o) => o.id === optId);
                          if (!opt) return null;
                          return (
                            <span
                              key={opt.id}
                              className="tag-pill"
                              style={{
                                backgroundColor: opt.color,
                                color: getContrastColor(opt.color),
                              }}
                            >
                              {opt.label}
                            </span>
                          );
                        })}
                      </div>
                    );
                  }

                  if (field.type === 'checkbox') {
                    return (
                      <div key={field.id} className="muted" style={{ fontSize: '0.78rem' }}>
                        {field.name}: <strong>{val ? 'Sim' : 'Não'}</strong>
                      </div>
                    );
                  }

                  if (field.type === 'rating') {
                    const score = Math.max(0, Math.min(5, Math.round(Number(val) || 0)));
                    if (score === 0) return null;
                    return (
                      <div key={field.id} className="muted" style={{ fontSize: '0.78rem' }}>
                        {field.name}:{' '}
                        <span style={{ color: '#fbbf24', letterSpacing: 1 }}>
                          {'★'.repeat(score)}
                          {'☆'.repeat(5 - score)}
                        </span>
                      </div>
                    );
                  }

                  if (field.type === 'progress') {
                    const p = normalizeProgressValue(val);
                    const pct = computeProgressPercent(p);
                    return (
                      <div key={field.id} style={{ fontSize: '0.76rem' }}>
                        <div className="flex-between muted" style={{ marginBottom: 3 }}>
                          <span>{field.name}</span>
                          <span>
                            {p.current}/{p.total} ({pct}%)
                          </span>
                        </div>
                        <div className="progress-track" style={{ height: 5 }}>
                          <div
                            className="progress-fill"
                            style={{
                              width: `${pct}%`,
                              background: pct >= 100 ? '#10b981' : 'var(--accent)',
                            }}
                          />
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={field.id}
                      className="muted nav-truncate"
                      style={{ fontSize: '0.79rem' }}
                    >
                      <span>{field.name}: </span>
                      <strong style={{ color: 'var(--text-base)', fontWeight: 500 }}>
                        {String(val)}
                      </strong>
                    </div>
                  );
                })}
              </div>
            </div>
          </article>
        );
      })}

      <button type="button" className="gallery-add-card" onClick={onCreateRow}>
        <Plus size={20} />
        <span>Novo item</span>
      </button>
      </div>
      {remaining > 0 && (
        <div className="flex-row" style={{ justifyContent: 'center' }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setVisibleCount((c) => c + GALLERY_PAGE_SIZE)}
          >
            Mostrar mais ({remaining} restante{remaining === 1 ? '' : 's'})
          </button>
        </div>
      )}
    </div>
  );
};
