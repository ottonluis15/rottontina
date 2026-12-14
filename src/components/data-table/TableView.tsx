import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Pencil,
  Settings2,
  Trash2,
} from 'lucide-react';
import type {
  CellValue,
  FieldDefinition,
  SortConfig,
  TableRowEntity,
} from '../../types';
import { CellEditor } from './CellEditor';

const TABLE_PAGE_SIZE = 50;

interface TableViewProps {
  fields: FieldDefinition[];
  rows: TableRowEntity[];
  sort: SortConfig | null;
  enableReminders?: boolean;
  emptyMessage: string;
  onToggleSort: (fieldId: string) => void;
  onRenameField: (fieldId: string, name: string) => void;
  onDeleteField: (field: FieldDefinition) => void;
  onManageFieldOptions: (fieldId: string) => void;
  onUpdateCell: (rowId: string, fieldId: string, value: CellValue) => void;
  onUpdateReminder: (rowId: string, reminderAt: string | null) => void;
  onOpenTagPicker: (rowId: string, fieldId: string) => void;
  onEditRow: (rowId: string) => void;
  onDeleteRow: (row: TableRowEntity) => void;
}

/** Visualização em Tabela editável genérica com cabeçalhos interativos e lembrete opcional */
export const TableView: React.FC<TableViewProps> = ({
  fields,
  rows,
  sort,
  enableReminders = true,
  emptyMessage,
  onToggleSort,
  onRenameField,
  onDeleteField,
  onManageFieldOptions,
  onUpdateCell,
  onUpdateReminder,
  onOpenTagPicker,
  onEditRow,
  onDeleteRow,
}) => {
  const [visibleCount, setVisibleCount] = useState(TABLE_PAGE_SIZE);

  useEffect(() => {
    setVisibleCount(TABLE_PAGE_SIZE);
  }, [rows.length]);

  const displayedRows = rows.slice(0, visibleCount);
  const remaining = rows.length - displayedRows.length;

  return (
    <div className="stack-sm">
      <div className="data-table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            {fields.map((field) => {
              const isSorted = sort?.fieldId === field.id;
              const isSortable =
                field.type === 'text' ||
                field.type === 'number' ||
                field.type === 'date' ||
                field.type === 'checkbox' ||
                field.type === 'rating' ||
                field.type === 'progress';

              return (
                <th key={field.id}>
                  <div className="flex-between" style={{ gap: 6 }}>
                    <div className="flex-row" style={{ gap: 4, minWidth: 0 }}>
                      {field.locked ? (
                        <button
                          type="button"
                          className="table-sort-trigger"
                          disabled={!isSortable}
                          onClick={() => isSortable && onToggleSort(field.id)}
                          title={isSortable ? 'Clique para ordenar por este campo' : undefined}
                        >
                          <span>{field.name}</span>
                          {isSorted &&
                            (sort.direction === 'asc' ? (
                              <ArrowUp size={12} />
                            ) : (
                              <ArrowDown size={12} />
                            ))}
                        </button>
                      ) : (
                        <>
                          <input
                            className="table-header-input"
                            value={field.name}
                            aria-label="Renomear campo"
                            onChange={(e) => onRenameField(field.id, e.target.value)}
                          />
                          {isSortable && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon"
                              style={{ width: 20, height: 20, padding: 2 }}
                              title="Ordenar por este campo"
                              onClick={() => onToggleSort(field.id)}
                            >
                              {isSorted && sort.direction === 'desc' ? (
                                <ArrowDown size={11} />
                              ) : (
                                <ArrowUp
                                  size={11}
                                  style={{ opacity: isSorted ? 1 : 0.45 }}
                                />
                              )}
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    <div className="flex-row" style={{ gap: 2 }}>
                      {(field.type === 'tags' || field.type === 'select') && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          style={{ width: 22, height: 22, padding: 2 }}
                          title="Gerenciar opções coloridas"
                          onClick={() => onManageFieldOptions(field.id)}
                        >
                          <Settings2 size={12} />
                        </button>
                      )}
                      {!field.locked && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          style={{ width: 22, height: 22, padding: 2 }}
                          title="Excluir campo"
                          onClick={() => onDeleteField(field)}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                </th>
              );
            })}

            {enableReminders && (
              <th style={{ minWidth: 185 }}>
                <span className="flex-row" style={{ gap: 5 }}>
                  <Bell size={12} /> Lembrete
                </span>
              </th>
            )}

            <th style={{ width: 78, textAlign: 'center' }}>Ações</th>
          </tr>
        </thead>

        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={fields.length + (enableReminders ? 2 : 1)}
                style={{ textAlign: 'center', padding: 28 }}
              >
                <span className="muted">{emptyMessage}</span>
              </td>
            </tr>
          ) : (
            displayedRows.map((row) => (
              <tr key={row.id}>
                {fields.map((field) => (
                  <td key={field.id}>
                    <CellEditor
                      field={field}
                      value={row.values[field.id] ?? null}
                      onChange={(val) => onUpdateCell(row.id, field.id, val)}
                      onOpenTagPicker={() => onOpenTagPicker(row.id, field.id)}
                    />
                  </td>
                ))}

                {enableReminders && (
                  <td>
                    <div className="flex-row" style={{ gap: 4 }}>
                      <input
                        type="datetime-local"
                        className="table-cell-input"
                        style={{ fontSize: '0.82rem' }}
                        value={row.reminderAt || ''}
                        onChange={(e) => onUpdateReminder(row.id, e.target.value || null)}
                        title="Data e hora opcional de lembrete"
                      />
                    </div>
                  </td>
                )}

                <td style={{ textAlign: 'center' }}>
                  <div className="flex-row" style={{ justifyContent: 'center', gap: 2 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      style={{ width: 28, height: 28 }}
                      title="Editar detalhes"
                      onClick={() => onEditRow(row.id)}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      style={{ width: 28, height: 28 }}
                      title="Excluir item"
                      onClick={() => onDeleteRow(row)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      </div>
      {remaining > 0 && (
        <div className="flex-row" style={{ justifyContent: 'center' }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setVisibleCount((c) => c + TABLE_PAGE_SIZE)}
          >
            Carregar mais linhas ({remaining} restante{remaining === 1 ? '' : 's'})
          </button>
        </div>
      )}
    </div>
  );
};
