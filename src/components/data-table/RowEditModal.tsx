import React, { useEffect } from 'react';
import { Bell, Trash2, X } from 'lucide-react';
import type { CellValue, FieldDefinition, TableRowEntity } from '../../types';
import { CellEditor } from './CellEditor';

interface RowEditModalProps {
  row: TableRowEntity | null;
  fields: FieldDefinition[];
  enableReminders?: boolean;
  onClose: () => void;
  onUpdateCell: (rowId: string, fieldId: string, value: CellValue) => void;
  onToggleTag: (rowId: string, fieldId: string, optionId: string) => void;
  onUpdateReminder: (rowId: string, reminderAt: string | null) => void;
  onDeleteRow: (row: TableRowEntity) => void;
}

/** Modal reutilizável de edição completa de um item (campos dinâmicos + lembrete opcional) */
export const RowEditModal: React.FC<RowEditModalProps> = ({
  row,
  fields,
  enableReminders = true,
  onClose,
  onUpdateCell,
  onToggleTag,
  onUpdateReminder,
  onDeleteRow,
}) => {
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
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="stack-md">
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
