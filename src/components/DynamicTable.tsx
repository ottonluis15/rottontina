import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Plus,
  Settings2,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CellValue,
  ColumnFieldType,
  CustomColumn,
  CustomTable,
  DynamicRow,
  TagOption,
} from '../types';
import { createId, getTodayIso } from '../data/defaults';
import { getContrastTextColor, getMonthName, PRESET_COLORS, sanitizeHexColor } from '../utils/format';
import { useApp } from '../store/AppContext';

interface DynamicTableProps {
  table: CustomTable;
  onChange: (nextTable: CustomTable) => void;
  enableCalendar?: boolean;
  emptyMessage?: string;
}

const FIELD_TYPE_LABELS: Record<ColumnFieldType, string> = {
  text: 'Texto',
  number: 'Número',
  date: 'Data',
  select: 'Seleção única',
  tags: 'Tags coloridas',
  checkbox: 'Checkbox',
  link: 'Link (URL)',
};

/**
 * Componente reutilizável de tabela personalizável com colunas dinâmicas
 * e visualização opcional em Calendário mensal sincronizado.
 */
export const DynamicTable: React.FC<DynamicTableProps> = ({
  table,
  onChange,
  enableCalendar = false,
  emptyMessage = 'Nenhum item cadastrado ainda.',
}) => {
  const { confirm } = useApp();
  const [viewMode, setViewMode] = useState<'table' | 'calendar'>('table');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  // Estado dos modais internos
  const [showAddCol, setShowAddCol] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColType, setNewColType] = useState<ColumnFieldType>('text');

  const [editingOptionsColId, setEditingOptionsColId] = useState<string | null>(null);
  const [newOptLabel, setNewOptLabel] = useState('');
  const [newOptColor, setNewOptColor] = useState(PRESET_COLORS[0]);

  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [tagPickerCell, setTagPickerCell] = useState<{ rowId: string; colId: string } | null>(null);

  // Fechar modais internos com a tecla Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (tagPickerCell) setTagPickerCell(null);
      else if (editingOptionsColId) setEditingOptionsColId(null);
      else if (showAddCol) setShowAddCol(false);
      else if (editingRowId) setEditingRowId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tagPickerCell, editingOptionsColId, showAddCol, editingRowId]);

  const dateColumn = useMemo(
    () => table.columns.find((c) => c.type === 'date') || null,
    [table.columns]
  );
  const nameColumn = useMemo(
    () => table.columns.find((c) => c.type === 'text') || table.columns[0] || null,
    [table.columns]
  );
  const tagsColumn = useMemo(
    () => table.columns.find((c) => c.type === 'tags' || c.type === 'select') || null,
    [table.columns]
  );

  const updateCell = (rowId: string, colId: string, value: CellValue) => {
    onChange({
      ...table,
      rows: table.rows.map((r) =>
        r.id === rowId ? { ...r, values: { ...r.values, [colId]: value } } : r
      ),
    });
  };

  const addRow = (prefill?: Record<string, CellValue>, openModal = false) => {
    const values: Record<string, CellValue> = {};
    for (const col of table.columns) {
      if (prefill && col.id in prefill) {
        values[col.id] = prefill[col.id];
      } else if (col.type === 'checkbox') {
        values[col.id] = false;
      } else if (col.type === 'tags') {
        values[col.id] = [];
      } else {
        values[col.id] = '';
      }
    }
    const newRow: DynamicRow = { id: createId('row'), values };
    onChange({ ...table, rows: [...table.rows, newRow] });
    if (openModal) setEditingRowId(newRow.id);
  };

  const deleteRow = async (rowId: string) => {
    const ok = await confirm({
      title: 'Excluir item',
      description: 'Tem certeza que deseja excluir esta linha da tabela?',
      confirmLabel: 'Excluir',
      danger: true,
    });
    if (!ok) return;
    if (editingRowId === rowId) setEditingRowId(null);
    onChange({ ...table, rows: table.rows.filter((r) => r.id !== rowId) });
  };

  const handleAddColumn = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newColName.trim();
    if (!trimmed) return;
    const newCol: CustomColumn = {
      id: createId('col'),
      name: trimmed,
      type: newColType,
      options:
        newColType === 'select' || newColType === 'tags'
          ? [
              { id: createId('opt'), label: 'Opção 1', color: '#7c6af7' },
              { id: createId('opt'), label: 'Opção 2', color: '#10b981' },
            ]
          : undefined,
    };
    onChange({
      ...table,
      columns: [...table.columns, newCol],
    });
    setNewColName('');
    setNewColType('text');
    setShowAddCol(false);
  };

  const renameColumn = (colId: string, name: string) => {
    onChange({
      ...table,
      columns: table.columns.map((c) => (c.id === colId ? { ...c, name } : c)),
    });
  };

  const deleteColumn = async (col: CustomColumn) => {
    if (col.locked) return;
    const ok = await confirm({
      title: `Excluir campo "${col.name}"`,
      description: 'Todos os valores preenchidos nesta coluna serão removidos. Deseja continuar?',
      confirmLabel: 'Excluir campo',
      danger: true,
    });
    if (!ok) return;
    onChange({
      ...table,
      columns: table.columns.filter((c) => c.id !== col.id),
      rows: table.rows.map((r) => {
        const nextValues = { ...r.values };
        delete nextValues[col.id];
        return { ...r, values: nextValues };
      }),
    });
  };

  const updateColumnOptions = (colId: string, options: TagOption[]) => {
    onChange({
      ...table,
      columns: table.columns.map((c) => (c.id === colId ? { ...c, options } : c)),
    });
  };

  const toggleTagInRow = (rowId: string, colId: string, optId: string) => {
    const row = table.rows.find((r) => r.id === rowId);
    if (!row) return;
    const current = Array.isArray(row.values[colId]) ? (row.values[colId] as string[]) : [];
    const next = current.includes(optId)
      ? current.filter((id) => id !== optId)
      : [...current, optId];
    updateCell(rowId, colId, next);
  };

  // Geração dos dias do calendário mensal
  const calendarDays = useMemo(() => {
    const { year, month } = calendarMonth;
    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();

    const cells: { iso: string; day: number; outside: boolean }[] = [];

    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const dt = new Date(year, month - 1, d);
      cells.push({
        iso: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        day: d,
        outside: true,
      });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        iso: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        day: d,
        outside: false,
      });
    }
    const remaining = (7 - (cells.length % 7)) % 7;
    for (let d = 1; d <= remaining; d++) {
      const dt = new Date(year, month + 1, d);
      cells.push({
        iso: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        day: d,
        outside: true,
      });
    }
    return cells;
  }, [calendarMonth]);

  const { rowsByDate, undatedRows } = useMemo(() => {
    const map = new Map<string, DynamicRow[]>();
    const undated: DynamicRow[] = [];
    if (!dateColumn) return { rowsByDate: map, undatedRows: table.rows };
    for (const row of table.rows) {
      const rawDate = String(row.values[dateColumn.id] || '').trim();
      if (!rawDate) {
        undated.push(row);
        continue;
      }
      const list = map.get(rawDate) || [];
      list.push(row);
      map.set(rawDate, list);
    }
    return { rowsByDate: map, undatedRows: undated };
  }, [table.rows, dateColumn]);

  const todayIso = getTodayIso();
  const editingOptionsCol = table.columns.find((c) => c.id === editingOptionsColId) || null;
  const editingRow = table.rows.find((r) => r.id === editingRowId) || null;

  const renderCellEditor = (row: DynamicRow, col: CustomColumn, inlineTags = false) => {
    const val = row.values[col.id];

    switch (col.type) {
      case 'text':
        return (
          <input
            className="table-cell-input"
            value={String(val ?? '')}
            placeholder="Digite..."
            onChange={(e) => updateCell(row.id, col.id, e.target.value)}
          />
        );
      case 'number':
        return (
          <input
            type="number"
            className="table-cell-input"
            value={val === null || val === undefined ? '' : String(val)}
            placeholder="0"
            onChange={(e) =>
              updateCell(row.id, col.id, e.target.value === '' ? '' : Number(e.target.value))
            }
          />
        );
      case 'date':
        return (
          <input
            type="date"
            className="table-cell-input"
            value={String(val ?? '')}
            onChange={(e) => updateCell(row.id, col.id, e.target.value)}
          />
        );
      case 'checkbox':
        return (
          <div style={{ display: 'flex', justifyContent: inlineTags ? 'flex-start' : 'center' }}>
            <input
              type="checkbox"
              checked={Boolean(val)}
              onChange={(e) => updateCell(row.id, col.id, e.target.checked)}
              style={{ width: 17, height: 17, accentColor: 'var(--accent)', cursor: 'pointer' }}
            />
          </div>
        );
      case 'link': {
        const href = String(val ?? '').trim();
        return (
          <div className="flex-row" style={{ gap: 4 }}>
            <input
              type="url"
              className="table-cell-input"
              value={href}
              placeholder="https://..."
              onChange={(e) => updateCell(row.id, col.id, e.target.value)}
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
        const options = col.options || [];
        const selected = options.find((o) => o.id === String(val ?? ''));
        return (
          <select
            className="table-cell-input select"
            value={String(val ?? '')}
            style={
              selected
                ? {
                    backgroundColor: selected.color,
                    color: getContrastTextColor(selected.color),
                    fontWeight: 600,
                    borderRadius: 6,
                    borderColor: 'transparent',
                  }
                : { border: 'none', background: 'transparent' }
            }
            onChange={(e) => updateCell(row.id, col.id, e.target.value)}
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
        const options = col.options || [];
        const selectedIds = Array.isArray(val) ? (val as string[]) : [];

        // No modal de edição, exibe os chips clicáveis diretamente sem empilhar um segundo modal
        if (inlineTags) {
          return (
            <div className="flex-row flex-wrap" style={{ padding: 4 }}>
              {options.map((opt) => {
                const active = selectedIds.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className="category-chip"
                    style={{
                      background: opt.color,
                      color: getContrastTextColor(opt.color),
                      opacity: active ? 1 : 0.35,
                      borderColor: active ? '#fff' : 'transparent',
                    }}
                    onClick={() => toggleTagInRow(row.id, col.id, opt.id)}
                  >
                    {active ? '✓ ' : ''}
                    {opt.label}
                  </button>
                );
              })}
            </div>
          );
        }

        return (
          <div
            className="tags-cell"
            onClick={() => setTagPickerCell({ rowId: row.id, colId: col.id })}
            title="Clique para escolher tags"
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
                    style={{ background: opt.color, color: getContrastTextColor(opt.color) }}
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

  return (
    <div>
      {/* Barra superior da tabela */}
      <div className="table-toolbar">
        <div className="flex-row flex-wrap">
          {enableCalendar && (
            <div className="segmented-control">
              <button
                type="button"
                className={`segmented-btn ${viewMode === 'table' ? 'active' : ''}`}
                onClick={() => setViewMode('table')}
              >
                <Table2 size={14} /> Tabela
              </button>
              <button
                type="button"
                className={`segmented-btn ${viewMode === 'calendar' ? 'active' : ''}`}
                onClick={() => setViewMode('calendar')}
              >
                <CalendarIcon size={14} /> Calendário
              </button>
            </div>
          )}
          <span className="muted" style={{ fontSize: '0.8rem' }}>
            {table.rows.length} {table.rows.length === 1 ? 'item' : 'itens'}
          </span>
        </div>

        <div className="flex-row flex-wrap">
          <button type="button" className="btn btn-sm" onClick={() => setShowAddCol(true)}>
            <Plus size={14} /> Novo campo
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => addRow(undefined, viewMode === 'calendar')}
          >
            <Plus size={14} /> Novo item
          </button>
        </div>
      </div>

      {/* Visualização em Tabela */}
      {viewMode === 'table' && (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                {table.columns.map((col) => (
                  <th key={col.id}>
                    <div className="flex-between" style={{ gap: 6 }}>
                      {col.locked ? (
                        <span>{col.name}</span>
                      ) : (
                        <input
                          className="table-header-input"
                          value={col.name}
                          aria-label="Nome da coluna"
                          onChange={(e) => renameColumn(col.id, e.target.value)}
                        />
                      )}
                      <div className="flex-row" style={{ gap: 2 }}>
                        {(col.type === 'tags' || col.type === 'select') && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            style={{ width: 22, height: 22, padding: 2 }}
                            title="Editar opções coloridas"
                            onClick={() => setEditingOptionsColId(col.id)}
                          >
                            <Settings2 size={12} />
                          </button>
                        )}
                        {!col.locked && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            style={{ width: 22, height: 22, padding: 2 }}
                            title="Excluir coluna"
                            onClick={() => deleteColumn(col)}
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </div>
                  </th>
                ))}
                <th style={{ width: 46, textAlign: 'center' }} />
              </tr>
            </thead>
            <tbody>
              {table.rows.length === 0 ? (
                <tr>
                  <td colSpan={table.columns.length + 1} style={{ textAlign: 'center', padding: 28 }}>
                    <span className="muted">{emptyMessage}</span>
                  </td>
                </tr>
              ) : (
                table.rows.map((row) => (
                  <tr key={row.id}>
                    {table.columns.map((col) => (
                      <td key={col.id}>{renderCellEditor(row, col)}</td>
                    ))}
                    <td style={{ textAlign: 'center' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        title="Excluir item"
                        onClick={() => deleteRow(row.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Visualização em Calendário Mensal */}
      {viewMode === 'calendar' && enableCalendar && (
        <div className="stack-sm">
          <div className="calendar-header">
            <div className="flex-row">
              <button
                type="button"
                className="btn btn-icon btn-sm"
                onClick={() =>
                  setCalendarMonth((prev) => {
                    const dt = new Date(prev.year, prev.month - 1, 1);
                    return { year: dt.getFullYear(), month: dt.getMonth() };
                  })
                }
                aria-label="Mês anterior"
              >
                <ChevronLeft size={16} />
              </button>
              <strong style={{ minWidth: 165, textAlign: 'center' }}>
                {getMonthName(calendarMonth.month)} de {calendarMonth.year}
              </strong>
              <button
                type="button"
                className="btn btn-icon btn-sm"
                onClick={() =>
                  setCalendarMonth((prev) => {
                    const dt = new Date(prev.year, prev.month + 1, 1);
                    return { year: dt.getFullYear(), month: dt.getMonth() };
                  })
                }
                aria-label="Próximo mês"
              >
                <ChevronRight size={16} />
              </button>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                const now = new Date();
                setCalendarMonth({ year: now.getFullYear(), month: now.getMonth() });
              }}
            >
              Hoje
            </button>
          </div>

          <div className="calendar-grid">
            {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((wd) => (
              <div key={wd} className="calendar-weekday">
                {wd}
              </div>
            ))}
            {calendarDays.map((cell) => {
              const items = rowsByDate.get(cell.iso) || [];
              return (
                <div
                  key={cell.iso}
                  className={`calendar-day ${cell.outside ? 'outside' : ''} ${
                    cell.iso === todayIso ? 'today' : ''
                  }`}
                  onClick={() => {
                    if (dateColumn) {
                      addRow({ [dateColumn.id]: cell.iso }, true);
                    } else {
                      addRow(undefined, true);
                    }
                  }}
                  title="Clique no dia para criar um item"
                >
                  <div className="flex-between">
                    <span className="calendar-day-num">{cell.day}</span>
                    <Plus size={12} className="calendar-add-hint" />
                  </div>
                  {items.map((item) => {
                    const title = String((nameColumn && item.values[nameColumn.id]) || 'Sem título');
                    let chipColor = 'var(--accent)';
                    if (tagsColumn) {
                      const rawTag = item.values[tagsColumn.id];
                      const firstId = Array.isArray(rawTag) ? rawTag[0] : String(rawTag || '');
                      const opt = tagsColumn.options?.find((o) => o.id === firstId);
                      if (opt) chipColor = opt.color;
                    }
                    return (
                      <div
                        key={item.id}
                        className="calendar-event-chip"
                        style={{
                          borderLeftColor: chipColor,
                          background: `color-mix(in srgb, ${chipColor} 20%, var(--bg-base))`,
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingRowId(item.id);
                        }}
                      >
                        {title}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {undatedRows.length > 0 && (
            <div className="card" style={{ padding: '10px 14px' }}>
              <div className="muted" style={{ fontSize: '0.8rem', fontWeight: 600, marginBottom: 8 }}>
                Itens sem data definida ({undatedRows.length}) — clique para definir data:
              </div>
              <div className="flex-row flex-wrap">
                {undatedRows.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setEditingRowId(item.id)}
                  >
                    {String((nameColumn && item.values[nameColumn.id]) || 'Sem título')}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="muted" style={{ fontSize: '0.82rem', margin: '4px 0 0' }}>
            Dica: clique em qualquer dia do calendário para criar um novo item ou clique em um item existente para editar.
          </p>
        </div>
      )}

      {/* Modal: Criar novo campo */}
      {showAddCol && (
        <div className="modal-backdrop" onClick={() => setShowAddCol(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="flex-between" style={{ marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Criar novo campo</h3>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setShowAddCol(false)}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleAddColumn} className="stack-md">
              <div>
                <label className="field-label">Nome do campo</label>
                <input
                  className="input"
                  autoFocus
                  placeholder="Ex.: Prioridade, Link, Nota, Concluído..."
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label">Tipo do campo</label>
                <select
                  className="select"
                  value={newColType}
                  onChange={(e) => setNewColType(e.target.value as ColumnFieldType)}
                >
                  {(Object.keys(FIELD_TYPE_LABELS) as ColumnFieldType[]).map((t) => (
                    <option key={t} value={t}>
                      {FIELD_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn" onClick={() => setShowAddCol(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Adicionar campo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Selecionar tags de uma célula */}
      {tagPickerCell &&
        (() => {
          const col = table.columns.find((c) => c.id === tagPickerCell.colId);
          const row = table.rows.find((r) => r.id === tagPickerCell.rowId);
          if (!col || !row) return null;
          const selected = Array.isArray(row.values[col.id]) ? (row.values[col.id] as string[]) : [];
          return (
            <div className="modal-backdrop" onClick={() => setTagPickerCell(null)}>
              <div className="modal-box" onClick={(e) => e.stopPropagation()}>
                <div className="flex-between" style={{ marginBottom: 12 }}>
                  <h3 style={{ margin: 0 }}>Tags — {col.name}</h3>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => setTagPickerCell(null)}
                  >
                    <X size={16} />
                  </button>
                </div>
                <div className="flex-row flex-wrap" style={{ marginBottom: 14 }}>
                  {(col.options || []).map((opt) => {
                    const active = selected.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className="category-chip"
                        style={{
                          background: opt.color,
                          color: getContrastTextColor(opt.color),
                          opacity: active ? 1 : 0.4,
                          borderColor: active ? '#fff' : 'transparent',
                        }}
                        onClick={() => toggleTagInRow(row.id, col.id, opt.id)}
                      >
                        {active ? '✓ ' : ''}
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex-between">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setTagPickerCell(null);
                      setEditingOptionsColId(col.id);
                    }}
                  >
                    <Settings2 size={14} /> Gerenciar opções
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => setTagPickerCell(null)}
                  >
                    Concluir
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {/* Modal: Gerenciar opções coloridas de Select ou Tags */}
      {editingOptionsCol && (
        <div className="modal-backdrop" onClick={() => setEditingOptionsColId(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="flex-between" style={{ marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Opções de "{editingOptionsCol.name}"</h3>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setEditingOptionsColId(null)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="stack-sm" style={{ marginBottom: 16 }}>
              {(editingOptionsCol.options || []).map((opt) => (
                <div key={opt.id} className="flex-row">
                  <input
                    type="color"
                    value={sanitizeHexColor(opt.color, '#7c6af7')}
                    onChange={(e) =>
                      updateColumnOptions(
                        editingOptionsCol.id,
                        (editingOptionsCol.options || []).map((o) =>
                          o.id === opt.id ? { ...o, color: e.target.value } : o
                        )
                      )
                    }
                    className="color-swatch-input"
                  />
                  <input
                    className="input"
                    value={opt.label}
                    onChange={(e) =>
                      updateColumnOptions(
                        editingOptionsCol.id,
                        (editingOptionsCol.options || []).map((o) =>
                          o.id === opt.id ? { ...o, label: e.target.value } : o
                        )
                      )
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-icon btn-danger"
                    onClick={() =>
                      updateColumnOptions(
                        editingOptionsCol.id,
                        (editingOptionsCol.options || []).filter((o) => o.id !== opt.id)
                      )
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const lbl = newOptLabel.trim();
                if (!lbl) return;
                updateColumnOptions(editingOptionsCol.id, [
                  ...(editingOptionsCol.options || []),
                  { id: createId('opt'), label: lbl, color: newOptColor },
                ]);
                setNewOptLabel('');
              }}
              className="flex-row"
            >
              <input
                type="color"
                value={sanitizeHexColor(newOptColor, '#7c6af7')}
                onChange={(e) => setNewOptColor(e.target.value)}
                className="color-swatch-input"
              />
              <input
                className="input"
                placeholder="Nova opção..."
                value={newOptLabel}
                onChange={(e) => setNewOptLabel(e.target.value)}
              />
              <button type="submit" className="btn btn-primary">
                <Plus size={14} />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edição completa de um item (usado ao clicar no Calendário) */}
      {editingRow && (
        <div className="modal-backdrop" onClick={() => setEditingRowId(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="flex-between" style={{ marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Editar item</h3>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setEditingRowId(null)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="stack-md">
              {table.columns.map((col) => (
                <div key={col.id}>
                  <label className="field-label">{col.name}</label>
                  <div className="card" style={{ padding: 6 }}>
                    {renderCellEditor(editingRow, col, true)}
                  </div>
                </div>
              ))}
              <div className="flex-between" style={{ marginTop: 6 }}>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => deleteRow(editingRow.id)}
                >
                  <Trash2 size={14} /> Excluir item
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setEditingRowId(null)}
                >
                  Salvar e fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
