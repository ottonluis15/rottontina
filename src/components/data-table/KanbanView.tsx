import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Columns3, Plus, Trash2 } from 'lucide-react';
import { LazyMediaImage } from '../media/LazyMediaImage';
import type { FieldDefinition, SelectOption, TableRowEntity } from '../../types';
import {
  computeProgressPercent,
  getContrastColor,
  normalizeProgressValue,
} from '../../utils/tableUtils';

interface KanbanViewProps {
  fields: FieldDefinition[];
  rows: TableRowEntity[];
  onSelectRow: (rowId: string) => void;
  onDeleteRow: (row: TableRowEntity) => void;
  onMoveRowStatus: (rowId: string, statusFieldId: string, nextOptionId: string) => void;
  onCreateRowWithStatus: (statusFieldId: string, optionId: string) => void;
  onCreateDefaultStatusField: () => void;
}

const KanbanThumb: React.FC<{ mediaId: string | null | undefined }> = ({ mediaId }) => {
  if (!mediaId) return null;
  return <LazyMediaImage mediaId={mediaId} alt="Capa do card" className="kanban-card-cover" />;
};

/**
 * Visualização genérica em Kanban agrupada por um campo `select` (ex.: Status).
 * Suporta arrastar e soltar no PC e botões rápidos `< / >` para mover colunas no celular.
 */
export const KanbanView: React.FC<KanbanViewProps> = ({
  fields,
  rows,
  onSelectRow,
  onDeleteRow,
  onMoveRowStatus,
  onCreateRowWithStatus,
  onCreateDefaultStatusField,
}) => {
  const [draggingRowId, setDraggingRowId] = useState<string | null>(null);
  const [dragOverColId, setDragOverColId] = useState<string | null>(null);

  const statusField = useMemo(
    () => fields.find((f) => f.type === 'select') || null,
    [fields]
  );
  const titleField = useMemo(
    () => fields.find((f) => f.type === 'text') || fields[0] || null,
    [fields]
  );
  const extraFields = useMemo(
    () =>
      fields
        .filter((f) => f.id !== titleField?.id && f.id !== statusField?.id)
        .slice(0, 3),
    [fields, titleField, statusField]
  );

  // Se o usuário excluiu o campo `select`, oferece criação em 1 clique
  if (!statusField) {
    return (
      <div className="placeholder-box stack-md" style={{ alignItems: 'center', padding: 36 }}>
        <Columns3 size={28} className="muted" />
        <div>
          <strong>Nenhum campo de Seleção (Status) encontrado nesta tabela</strong>
          <p className="muted" style={{ margin: '6px 0 0', fontSize: '0.86rem' }}>
            O Kanban agrupa os cards pelas opções de um campo de Seleção (ex.: Quero fazer → Fazendo → Concluído).
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onCreateDefaultStatusField}
        >
          <Plus size={14} /> Criar campo Status padrão
        </button>
      </div>
    );
  }

  const statusOptions: SelectOption[] = statusField.options || [];
  const optionIds = new Set(statusOptions.map((o) => o.id));
  const unassignedRows = rows.filter((r) => !optionIds.has(String(r.values[statusField.id] || '')));

  const columns: Array<{ id: string; label: string; color: string; items: TableRowEntity[] }> = [
    ...statusOptions.map((opt) => ({
      id: opt.id,
      label: opt.label,
      color: opt.color,
      items: rows.filter((r) => String(r.values[statusField.id] || '') === opt.id),
    })),
    ...(unassignedRows.length > 0
      ? [{ id: '', label: 'Sem status', color: '#475569', items: unassignedRows }]
      : []),
  ];

  return (
    <div className="kanban-board">
      {columns.map((col, colIdx) => {
        const isOver = dragOverColId === col.id;
        return (
          <div
            key={col.id || '__none'}
            className={`kanban-column ${isOver ? 'drag-over' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverColId(col.id);
            }}
            onDragLeave={() => {
              if (dragOverColId === col.id) setDragOverColId(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              const rowId = e.dataTransfer.getData('text/plain') || draggingRowId;
              if (rowId) {
                onMoveRowStatus(rowId, statusField.id, col.id);
              }
              setDraggingRowId(null);
              setDragOverColId(null);
            }}
          >
            <div className="kanban-column-header">
              <div className="flex-row" style={{ gap: 7 }}>
                <span
                  className="tag-pill"
                  style={{ backgroundColor: col.color, color: getContrastColor(col.color) }}
                >
                  {col.label}
                </span>
                <span className="muted" style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                  {col.items.length}
                </span>
              </div>
              {col.id && (
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  style={{ width: 26, height: 26 }}
                  title={`Adicionar em "${col.label}"`}
                  onClick={() => onCreateRowWithStatus(statusField.id, col.id)}
                >
                  <Plus size={14} />
                </button>
              )}
            </div>

            <div className="kanban-cards">
              {col.items.map((row) => {
                const title = String((titleField && row.values[titleField.id]) || 'Sem título');
                const prevCol = colIdx > 0 ? columns[colIdx - 1] : null;
                const nextCol = colIdx < columns.length - 1 ? columns[colIdx + 1] : null;

                return (
                  <div
                    key={row.id}
                    className={`kanban-card ${draggingRowId === row.id ? 'dragging' : ''}`}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', row.id);
                      setDraggingRowId(row.id);
                    }}
                    onDragEnd={() => {
                      setDraggingRowId(null);
                      setDragOverColId(null);
                    }}
                    onClick={() => onSelectRow(row.id)}
                  >
                    <KanbanThumb mediaId={row.coverMediaId} />

                    <div className="flex-between" style={{ gap: 6 }}>
                      <strong style={{ fontSize: '0.91rem', lineHeight: 1.35 }}>{title}</strong>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        style={{ width: 24, height: 24, flexShrink: 0 }}
                        title="Excluir item"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteRow(row);
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>

                    {extraFields.map((f) => {
                      const val = row.values[f.id];
                      if (val === null || val === undefined || val === '') return null;
                      if (Array.isArray(val) && val.length === 0) return null;

                      if (f.type === 'tags' && Array.isArray(val)) {
                        return (
                          <div key={f.id} className="flex-row flex-wrap" style={{ gap: 4 }}>
                            {val.map((id) => {
                              const opt = f.options?.find((o) => o.id === id);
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

                      if (f.type === 'rating') {
                        const score = Math.max(0, Math.min(5, Math.round(Number(val) || 0)));
                        if (score === 0) return null;
                        return (
                          <div key={f.id} className="muted" style={{ fontSize: '0.76rem' }}>
                            {f.name}:{' '}
                            <span style={{ color: '#fbbf24' }}>
                              {'★'.repeat(score)}
                              {'☆'.repeat(5 - score)}
                            </span>
                          </div>
                        );
                      }

                      if (f.type === 'progress') {
                        const p = normalizeProgressValue(val);
                        const pct = computeProgressPercent(p);
                        return (
                          <div key={f.id} style={{ fontSize: '0.75rem' }}>
                            <div className="flex-between muted" style={{ marginBottom: 2 }}>
                              <span>{f.name}</span>
                              <span>
                                {p.current}/{p.total} ({pct}%)
                              </span>
                            </div>
                            <div className="progress-track" style={{ height: 4 }}>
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
                        <div key={f.id} className="muted" style={{ fontSize: '0.78rem' }}>
                          {f.name}:{' '}
                          <strong style={{ color: 'var(--text-base)', fontWeight: 500 }}>
                            {f.type === 'checkbox' ? (val ? 'Sim' : 'Não') : String(val)}
                          </strong>
                        </div>
                      );
                    })}

                    {/* Controles rápidos de mover coluna (ótimo para toque no Android) */}
                    <div
                      className="flex-between"
                      style={{ marginTop: 4, paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        style={{ width: 24, height: 24 }}
                        disabled={!prevCol}
                        title={prevCol ? `Mover para "${prevCol.label}"` : undefined}
                        onClick={() => prevCol && onMoveRowStatus(row.id, statusField.id, prevCol.id)}
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <span className="muted" style={{ fontSize: '0.7rem' }}>
                        Mover status
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        style={{ width: 24, height: 24 }}
                        disabled={!nextCol}
                        title={nextCol ? `Mover para "${nextCol.label}"` : undefined}
                        onClick={() => nextCol && onMoveRowStatus(row.id, statusField.id, nextCol.id)}
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}

              {col.id && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm muted"
                  style={{ width: '100%', justifyContent: 'flex-start' }}
                  onClick={() => onCreateRowWithStatus(statusField.id, col.id)}
                >
                  <Plus size={14} /> Adicionar item
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
