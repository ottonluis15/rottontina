import React, { useEffect, useRef } from 'react';
import { Bell, ImagePlus, Trash2, X } from 'lucide-react';
import { useMediaUrl } from '../../hooks/useMediaUrl';
import { saveLocalMedia } from '../../services/mediaService';
import type { CellValue, FieldDefinition, TableRowEntity } from '../../types';
import { CellEditor } from './CellEditor';

interface RowEditModalProps {
  row: TableRowEntity | null;
  fields: FieldDefinition[];
  enableReminders?: boolean;
  enableItemCover?: boolean;
  onClose: () => void;
  onUpdateCell: (rowId: string, fieldId: string, value: CellValue) => void;
  onToggleTag: (rowId: string, fieldId: string, optionId: string) => void;
  onUpdateReminder: (rowId: string, reminderAt: string | null) => void;
  onUpdateCover?: (rowId: string, coverMediaId: string | null) => void;
  onDeleteRow: (row: TableRowEntity) => void;
}

const RowCoverPreview: React.FC<{ mediaId: string | null | undefined }> = ({ mediaId }) => {
  const url = useMediaUrl(mediaId);
  if (!url) return null;
  return (
    <img
      src={url}
      alt="Capa do item"
      style={{
        width: '100%',
        maxHeight: 190,
        objectFit: 'cover',
        borderRadius: 10,
        border: '1px solid var(--border-subtle)',
      }}
    />
  );
};

/** Modal reutilizável de edição completa de um item (campos dinâmicos + capa + lembrete opcional) */
export const RowEditModal: React.FC<RowEditModalProps> = ({
  row,
  fields,
  enableReminders = true,
  enableItemCover = false,
  onClose,
  onUpdateCell,
  onToggleTag,
  onUpdateReminder,
  onUpdateCover,
  onDeleteRow,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!row) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [row, onClose]);

  if (!row) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="flex-between" style={{ marginBottom: 14 }}>
          <h3 className="modal-title" style={{ margin: 0 }}>
            Editar item
          </h3>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            aria-label="Fechar"
            autoFocus
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="stack-md">
          {enableItemCover && onUpdateCover && (
            <div className="stack-sm">
              <label className="field-label">Imagem ou GIF de capa do card (Galeria / Kanban)</label>
              <input
                ref={fileRef}
                type="file"
                accept="image/*,.gif"
                style={{ display: 'none' }}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const id = await saveLocalMedia(file);
                  onUpdateCover(row.id, id);
                  e.target.value = '';
                }}
              />
              <RowCoverPreview mediaId={row.coverMediaId} />
              <div className="flex-row flex-wrap">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => fileRef.current?.click()}
                >
                  <ImagePlus size={14} />{' '}
                  {row.coverMediaId ? 'Trocar capa' : 'Adicionar capa (imagem ou GIF)'}
                </button>
                {row.coverMediaId && (
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => onUpdateCover(row.id, null)}
                  >
                    Remover capa
                  </button>
                )}
              </div>
            </div>
          )}

          {fields.map((field) => (
            <div key={field.id}>
              <label className="field-label">{field.name}</label>
              <div className="card" style={{ padding: 6 }}>
                <CellEditor
                  field={field}
                  value={row.values[field.id] ?? null}
                  inlineTags
                  onChange={(val) => onUpdateCell(row.id, field.id, val)}
                  onToggleTag={(optId) => onToggleTag(row.id, field.id, optId)}
                />
              </div>
            </div>
          ))}

          {enableReminders && (
            <div>
              <label className="field-label flex-row" style={{ gap: 5 }}>
                <Bell size={13} /> Lembrete opcional (data e hora)
              </label>
              <div className="flex-row">
                <input
                  type="datetime-local"
                  className="input"
                  value={row.reminderAt || ''}
                  onChange={(e) => onUpdateReminder(row.id, e.target.value || null)}
                />
                {row.reminderAt && (
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => onUpdateReminder(row.id, null)}
                  >
                    Limpar
                  </button>
                )}
              </div>
              <span className="muted" style={{ fontSize: '0.76rem' }}>
                Salvo localmente no item (as notificações automáticas serão ativadas em uma etapa futura).
              </span>
            </div>
          )}

          <div className="flex-between" style={{ marginTop: 6 }}>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => onDeleteRow(row)}
            >
              <Trash2 size={14} /> Excluir item
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
              Concluir
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
