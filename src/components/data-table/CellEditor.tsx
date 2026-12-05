import React from 'react';
import { ExternalLink } from 'lucide-react';
import type { CellValue, FieldDefinition } from '../../types';
import { getContrastColor } from '../../utils/tableUtils';

interface CellEditorProps {
  field: FieldDefinition;
  value: CellValue;
  onChange: (nextValue: CellValue) => void;
  /** Em modais de edição, renderiza todas as tags diretamente clicáveis sem abrir segundo modal */
  inlineTags?: boolean;
  onOpenTagPicker?: () => void;
  onToggleTag?: (optionId: string) => void;
}

/** Editor reutilizável de célula compatível com todos os tipos de campo dinâmico */
export const CellEditor: React.FC<CellEditorProps> = ({
  field,
  value,
  onChange,
  inlineTags = false,
  onOpenTagPicker,
  onToggleTag,
}) => {
  switch (field.type) {
    case 'text':
      return (
        <input
          className="table-cell-input"
          value={String(value ?? '')}
          placeholder="Digite..."
          onChange={(e) => onChange(e.target.value)}
        />
      );

    case 'number':
      return (
        <input
          type="number"
          className="table-cell-input"
          value={value === null || value === undefined ? '' : String(value)}
          placeholder="0"
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
        />
      );

    case 'date':
      return (
        <input
          type="date"
          className="table-cell-input"
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
        />
      );

    case 'checkbox':
      return (
        <div style={{ display: 'flex', justifyContent: inlineTags ? 'flex-start' : 'center' }}>
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(e) => onChange(e.target.checked)}
            style={{ width: 17, height: 17, accentColor: 'var(--accent)', cursor: 'pointer' }}
          />
        </div>
      );

    case 'link': {
      const href = String(value ?? '').trim();
      return (
        <div className="flex-row" style={{ gap: 4 }}>
          <input
            type="url"
            className="table-cell-input"
            value={href}
            placeholder="https://..."
            onChange={(e) => onChange(e.target.value)}
          />
          {href && /^https?:\/\//i.test(href) && (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost btn-icon"
              title="Abrir link"
            >
              <ExternalLink size={14} />
            </a>
          )}
        </div>
      );
    }

    case 'select': {
      const options = field.options || [];
      const selected = options.find((o) => o.id === String(value ?? ''));
      return (
        <select
          className="table-cell-input select"
          value={String(value ?? '')}
          style={
            selected
              ? {
                  backgroundColor: selected.color,
                  color: getContrastColor(selected.color),
                  fontWeight: 600,
                  borderRadius: 6,
                  borderColor: 'transparent',
                }
              : { border: 'none', background: 'transparent' }
          }
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">Selecionar...</option>
          {options.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
      );
    }

    case 'tags': {
      const options = field.options || [];
      const selectedIds = Array.isArray(value) ? (value as string[]) : [];

      if (inlineTags) {
        return (
          <div className="flex-row flex-wrap" style={{ padding: 4 }}>
            {options.length === 0 ? (
              <span className="muted" style={{ fontSize: '0.82rem' }}>
                Nenhuma tag configurada ainda.
              </span>
            ) : (
              options.map((opt) => {
                const active = selectedIds.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className="tag-filter-chip"
                    style={{
                      backgroundColor: opt.color,
                      color: getContrastColor(opt.color),
                      opacity: active ? 1 : 0.35,
                      borderColor: active ? '#ffffff' : 'transparent',
                    }}
                    onClick={() => onToggleTag?.(opt.id)}
                  >
                    {active ? '✓ ' : ''}
                    {opt.label}
                  </button>
                );
              })
            )}
          </div>
        );
      }

      return (
        <div
          className="tags-cell"
          onClick={onOpenTagPicker}
          title="Clique para selecionar tags"
        >
          {selectedIds.length === 0 ? (
            <span className="muted" style={{ fontSize: '0.8rem' }}>
              + Tag
            </span>
          ) : (
            selectedIds.map((id) => {
              const opt = options.find((o) => o.id === id);
              if (!opt) return null;
              return (
                <span
                  key={opt.id}
                  className="tag-pill"
                  style={{ backgroundColor: opt.color, color: getContrastColor(opt.color) }}
                >
                  {opt.label}
                </span>
              );
            })
          )}
        </div>
      );
    }
  }
};
