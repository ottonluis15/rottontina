import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownUp,
  Calendar as CalendarIcon,
  Columns3,
  Download,
  LayoutGrid,
  Plus,
  Search,
  Settings2,
  Table2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { createEntityId } from '../../config/appInfo';
import { sanitizeHexColor, useApp } from '../../store/AppContext';
import {
  saveTableRow,
  saveTableSchema,
  TABLE_ROWS_COLLECTION,
} from '../../services/tableService';
import type {
  CellValue,
  FieldDefinition,
  FieldType,
  SelectOption,
  SortConfig,
  TableRowEntity,
  TableSchemaRecord,
  TableViewMode,
} from '../../types';
import {
  FIELD_TYPE_LABELS,
  filterTableRows,
  getContrastColor,
  getDefaultValueForField,
  sortTableRows,
  TAG_PRESET_COLORS,
} from '../../utils/tableUtils';
import { buildTableCsv, parseCsvIntoTableRows } from '../../utils/tableCsv';
import { CalendarView } from './CalendarView';
import { GalleryView } from './GalleryView';
import { KanbanView } from './KanbanView';
import { RowEditModal } from './RowEditModal';
import { TableView } from './TableView';

interface DataTableWorkspaceProps {
  table: TableSchemaRecord;
  rows: TableRowEntity[];
  onTableChange: (nextTable: TableSchemaRecord) => void;
  onRowsChange: (nextRows: TableRowEntity[]) => void;
  /** Lista de visualizações habilitadas (ex.: ['table','calendar'] ou ['table','gallery','kanban']) */
  enabledViews?: TableViewMode[];
  enableCalendar?: boolean;
  enableReminders?: boolean;
  enableItemCover?: boolean;
  emptyMessage?: string;
}

const VIEW_META: Record<TableViewMode, { label: string; icon: React.ReactNode }> = {
  table: { label: 'Tabela', icon: <Table2 size={14} /> },
  calendar: { label: 'Calendário', icon: <CalendarIcon size={14} /> },
  gallery: { label: 'Galeria', icon: <LayoutGrid size={14} /> },
  kanban: { label: 'Kanban', icon: <Columns3 size={14} /> },
};

/**
 * Componente genérico e reutilizável de tabela com campos personalizáveis,
 * busca, filtro por tag/status, ordenação, lembrete opcional, capa por card
 * e visualizações compartilhadas (Tabela, Calendário, Galeria e Kanban).
 */
export const DataTableWorkspace: React.FC<DataTableWorkspaceProps> = ({
  table,
  rows,
  onTableChange,
  onRowsChange,
  enabledViews,
  enableCalendar = true,
  enableReminders = true,
  enableItemCover = false,
  emptyMessage = 'Nenhum item encontrado.',
}) => {
  const { confirm, removeEntity, toast, searchTarget } = useApp();

  const availableViews: TableViewMode[] = useMemo(() => {
    if (enabledViews && enabledViews.length > 0) return enabledViews;
    return enableCalendar ? ['table', 'calendar'] : ['table'];
  }, [enabledViews, enableCalendar]);

  const [viewMode, setViewMode] = useState<TableViewMode>(availableViews[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);
  const [sort, setSort] = useState<SortConfig | null>(null);

  // Modais internos
  const [showAddField, setShowAddField] = useState(false);
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldType, setNewFieldType] = useState<FieldType>('text');

  const [optionsFieldId, setOptionsFieldId] = useState<string | null>(null);
  const [newOptLabel, setNewOptLabel] = useState('');
  const [newOptColor, setNewOptColor] = useState(TAG_PRESET_COLORS[0]);

  const [tagPickerCell, setTagPickerCell] = useState<{ rowId: string; fieldId: string } | null>(
    null
  );
  const [editingRowId, setEditingRowId] = useState<string | null>(
    searchTarget?.tableId === table.id ? searchTarget.id : null
  );
  const csvInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!availableViews.includes(viewMode)) {
      setViewMode(availableViews[0]);
    }
  }, [availableViews, viewMode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (tagPickerCell) setTagPickerCell(null);
      else if (optionsFieldId) setOptionsFieldId(null);
      else if (showAddField) setShowAddField(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tagPickerCell, optionsFieldId, showAddField]);

  const dateField = useMemo(() => table.fields.find((f) => f.type === 'date') || null, [table.fields]);
  const titleField = useMemo(
    () => table.fields.find((f) => f.type === 'text') || table.fields[0] || null,
    [table.fields]
  );
  const filterChipField = useMemo(
    () =>
      table.fields.find((f) => f.type === 'tags') ||
      table.fields.find((f) => f.type === 'select') ||
      null,
    [table.fields]
  );

  useEffect(() => {
    if (!selectedTagId || !filterChipField) return;
    const stillExists = (filterChipField.options || []).some((o) => o.id === selectedTagId);
    if (!stillExists) setSelectedTagId(null);
  }, [selectedTagId, filterChipField]);

  const sortableFields = useMemo(
    () =>
      table.fields.filter(
        (f) =>
          f.type === 'date' ||
          f.type === 'text' ||
          f.type === 'number' ||
          f.type === 'checkbox' ||
          f.type === 'rating' ||
          f.type === 'progress'
      ),
    [table.fields]
  );

  const handleExportCsv = () => {
    const csv = buildTableCsv(table, visibleRows, enableReminders);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = table.name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'tabela';
    link.href = url;
    link.download = `rottontina-${safeName}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    toast(`CSV exportado (${visibleRows.length} linha${visibleRows.length === 1 ? '' : 's'}).`, 'success');
  };

  const handleImportCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseCsvIntoTableRows(text, table);
      if (parsed.rows.length === 0) {
        toast('Nenhuma linha válida encontrada no arquivo CSV.', 'warning');
        return;
      }
      const ok = await confirm({
        title: `Importar ${parsed.rows.length} linha(s) do CSV?`,
        description: `Os registros de "${file.name}" serão adicionados à tabela "${table.name}" (${parsed.matchedFields} coluna(s) mapeada(s)).`,
        confirmLabel: 'Importar CSV',
        cancelLabel: 'Cancelar',
      });
      if (!ok) return;

      const createdRows: TableRowEntity[] = [];
      const now = new Date().toISOString();
      for (const item of parsed.rows) {
        const saved = await saveTableRow({
          id: createEntityId('row'),
          tableId: table.id,
          values: item.values,
          reminderAt: item.reminderAt,
          createdAt: now,
          updatedAt: now,
        });
        createdRows.push(saved);
      }
      onRowsChange([...rows, ...createdRows]);
      toast(`${createdRows.length} item(ns) importado(s) do CSV.`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Falha ao importar arquivo CSV.', 'danger');
    }
  };

  const visibleRows = useMemo(() => {
    const filtered = filterTableRows(
      rows,
      table.fields,
      searchQuery,
      selectedTagId,
      filterChipField?.id ?? null
    );
    return sortTableRows(filtered, table.fields, sort);
  }, [rows, table.fields, searchQuery, selectedTagId, filterChipField, sort]);

  // ---------- Persistência do esquema da tabela ----------

  const persistTable = (nextTable: TableSchemaRecord) => {
    onTableChange(nextTable);
    saveTableSchema(nextTable).catch((err) =>
      console.error('Erro ao salvar esquema da tabela:', err)
    );
  };

  const handleAddField = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFieldName.trim();
    if (!trimmed) return;

    const newField: FieldDefinition = {
      id: createEntityId('fld'),
      name: trimmed,
      type: newFieldType,
      options:
        newFieldType === 'select' || newFieldType === 'tags'
          ? [
              { id: createEntityId('opt'), label: 'Opção 1', color: '#7c6af7' },
              { id: createEntityId('opt'), label: 'Opção 2', color: '#10b981' },
            ]
          : undefined,
    };

    persistTable({
      ...table,
      fields: [...table.fields, newField],
      updatedAt: new Date().toISOString(),
    });
    setNewFieldName('');
    setNewFieldType('text');
    setShowAddField(false);
    toast(`Campo "${trimmed}" criado.`, 'success');
  };

  const handleCreateDefaultStatusField = () => {
    const statusField: FieldDefinition = {
      id: createEntityId('fld'),
      name: 'Status',
      type: 'select',
      options: [
        { id: createEntityId('opt'), label: 'Quero fazer', color: '#64748b' },
        { id: createEntityId('opt'), label: 'Fazendo', color: '#3b82f6' },
        { id: createEntityId('opt'), label: 'Concluído', color: '#10b981' },
      ],
    };
    persistTable({
      ...table,
      fields: [...table.fields, statusField],
      updatedAt: new Date().toISOString(),
    });
    toast('Campo Status criado para o Kanban!', 'success');
  };

  const handleRenameField = (fieldId: string, name: string) => {
    persistTable({
      ...table,
      fields: table.fields.map((f) => (f.id === fieldId ? { ...f, name } : f)),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleDeleteField = async (field: FieldDefinition) => {
    if (field.locked) return;
    const ok = await confirm({
      title: `Excluir campo "${field.name}"?`,
      description: 'Os valores salvos nesta coluna serão removidos de todos os itens desta tabela.',
      confirmLabel: 'Excluir campo',
      danger: true,
    });
    if (!ok) return;

    if (sort?.fieldId === field.id) setSort(null);
    persistTable({
      ...table,
      fields: table.fields.filter((f) => f.id !== field.id),
      updatedAt: new Date().toISOString(),
    });

    const updatedRows = rows.map((row) => {
      const nextValues = { ...row.values };
      delete nextValues[field.id];
      const nextRow: TableRowEntity = {
        ...row,
        values: nextValues,
        updatedAt: new Date().toISOString(),
      };
      saveTableRow(nextRow).catch(() => {});
      return nextRow;
    });
    onRowsChange(updatedRows);
    toast(`Campo "${field.name}" excluído.`, 'info');
  };

  const handleUpdateFieldOptions = (fieldId: string, options: SelectOption[]) => {
    persistTable({
      ...table,
      fields: table.fields.map((f) => (f.id === fieldId ? { ...f, options } : f)),
      updatedAt: new Date().toISOString(),
    });
  };

  // ---------- Persistência de linhas (exclusões sempre via `deleteItem`) ----------

  const createRow = (prefill?: Record<string, CellValue>, openModal = false) => {
    const now = new Date().toISOString();
    const values: Record<string, CellValue> = {};
    for (const field of table.fields) {
      values[field.id] =
        prefill && field.id in prefill ? prefill[field.id] : getDefaultValueForField(field);
    }

    const nextRow: TableRowEntity = {
      id: createEntityId('row'),
      tableId: table.id,
      values,
      reminderAt: null,
      coverMediaId: null,
      createdAt: now,
      updatedAt: now,
    };

    onRowsChange([...rows, nextRow]);
    saveTableRow(nextRow).catch((err) => console.error('Erro ao salvar item:', err));
    if (openModal) setEditingRowId(nextRow.id);
  };

  const updateRowCell = (rowId: string, fieldId: string, value: CellValue) => {
    const now = new Date().toISOString();
    const nextRows = rows.map((r) => {
      if (r.id !== rowId) return r;
      const updated: TableRowEntity = {
        ...r,
        values: { ...r.values, [fieldId]: value },
        updatedAt: now,
      };
      saveTableRow(updated).catch((err) => console.error('Erro ao atualizar célula:', err));
      return updated;
    });
    onRowsChange(nextRows);
  };

  const updateRowReminder = (rowId: string, reminderAt: string | null) => {
    const now = new Date().toISOString();
    const nextRows = rows.map((r) => {
      if (r.id !== rowId) return r;
      const updated: TableRowEntity = { ...r, reminderAt, updatedAt: now };
      saveTableRow(updated).catch((err) => console.error('Erro ao salvar lembrete:', err));
      return updated;
    });
    onRowsChange(nextRows);
  };

  const updateRowCover = (rowId: string, coverMediaId: string | null) => {
    const now = new Date().toISOString();
    const nextRows = rows.map((r) => {
      if (r.id !== rowId) return r;
      const updated: TableRowEntity = { ...r, coverMediaId, updatedAt: now };
      saveTableRow(updated).catch((err) => console.error('Erro ao salvar capa do item:', err));
      return updated;
    });
    onRowsChange(nextRows);
  };

  const toggleTagInRow = (rowId: string, fieldId: string, optionId: string) => {
    const target = rows.find((r) => r.id === rowId);
    if (!target) return;
    const current = Array.isArray(target.values[fieldId])
      ? (target.values[fieldId] as string[])
      : [];
    const next = current.includes(optionId)
      ? current.filter((id) => id !== optionId)
      : [...current, optionId];
    updateRowCell(rowId, fieldId, next);
  };

  const handleDeleteRow = async (row: TableRowEntity) => {
    const label = String((titleField && row.values[titleField.id]) || 'Item sem título');
    await removeEntity<TableRowEntity>({
      collection: TABLE_ROWS_COLLECTION,
      id: row.id,
      label,
      onDeleted: () => {
        if (editingRowId === row.id) setEditingRowId(null);
        onRowsChange(rows.filter((r) => r.id !== row.id));
      },
    });
  };

  const handleToggleSort = (fieldId: string) => {
    setSort((prev) => {
      if (!prev || prev.fieldId !== fieldId) return { fieldId, direction: 'asc' };
      if (prev.direction === 'asc') return { fieldId, direction: 'desc' };
      return null;
    });
  };

  const editingRow = rows.find((r) => r.id === editingRowId) || null;
  const optionsField = table.fields.find((f) => f.id === optionsFieldId) || null;
  const effectiveEmpty =
    searchQuery || selectedTagId ? 'Nenhum item corresponde aos filtros atuais.' : emptyMessage;

  return (
    <div className="stack-md">
      {/* Barra superior: alternância de visualização, busca, ordenação e ações */}
      <div className="table-toolbar">
        <div className="flex-row flex-wrap">
          {availableViews.length > 1 && (
            <div className="segmented-control">
              {availableViews.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`segmented-btn ${viewMode === mode ? 'active' : ''}`}
                  onClick={() => setViewMode(mode)}
                >
                  {VIEW_META[mode].icon} {VIEW_META[mode].label}
                </button>
              ))}
            </div>
          )}

          <div className="search-input-wrap">
            <Search size={14} className="muted" />
            <input
              className="search-inline-input"
              placeholder="Buscar itens..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                style={{ width: 22, height: 22, padding: 2 }}
                aria-label="Limpar busca"
                onClick={() => setSearchQuery('')}
              >
                <X size={12} />
              </button>
            )}
          </div>

          <div className="flex-row" style={{ gap: 5 }}>
            <ArrowDownUp size={14} className="muted" />
            <select
              className="select"
              style={{ width: 'auto', padding: '5px 10px', fontSize: '0.83rem' }}
              aria-label="Ordenar por"
              value={sort ? `${sort.fieldId}:${sort.direction}` : ''}
              onChange={(e) => {
                const raw = e.target.value;
                if (!raw) {
                  setSort(null);
                  return;
                }
                const [fieldId, direction] = raw.split(':');
                setSort({ fieldId, direction: direction as 'asc' | 'desc' });
              }}
            >
              <option value="">Sem ordenação</option>
              {sortableFields.map((f) => (
                <React.Fragment key={f.id}>
                  <option value={`${f.id}:asc`}>{f.name} (Crescente / A–Z)</option>
                  <option value={`${f.id}:desc`}>{f.name} (Decrescente / Z–A)</option>
                </React.Fragment>
              ))}
            </select>
          </div>
        </div>

        <div className="flex-row flex-wrap">
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            style={{ display: 'none' }}
            onChange={handleImportCsvFile}
          />
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => csvInputRef.current?.click()}
            title="Importar linhas de um arquivo CSV"
          >
            <Upload size={14} /> CSV
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={handleExportCsv}
            title="Exportar itens visíveis em CSV"
          >
            <Download size={14} /> CSV
          </button>
          <button type="button" className="btn btn-sm" onClick={() => setShowAddField(true)}>
            <Plus size={14} /> Novo campo
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => createRow(undefined, viewMode !== 'table')}
          >
            <Plus size={14} /> Novo item
          </button>
        </div>
      </div>

      {/* Filtro rápido por tag ou status colorido */}
      {filterChipField && (filterChipField.options || []).length > 0 && (
        <div className="flex-row flex-wrap" style={{ gap: 6 }}>
          <span className="muted" style={{ fontSize: '0.78rem', fontWeight: 600 }}>
            Filtrar ({filterChipField.name}):
          </span>
          <button
            type="button"
            className={`tag-filter-chip ${selectedTagId === null ? 'active-all' : ''}`}
            onClick={() => setSelectedTagId(null)}
          >
            Todos ({rows.length})
          </button>
          {(filterChipField.options || []).map((opt) => {
            const active = selectedTagId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                className="tag-filter-chip"
                style={{
                  backgroundColor: opt.color,
                  color: getContrastColor(opt.color),
                  opacity: selectedTagId === null || active ? 1 : 0.42,
                  borderColor: active ? '#ffffff' : 'transparent',
                }}
                onClick={() => setSelectedTagId(active ? null : opt.id)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Visualização ativa */}
      {viewMode === 'table' && (
        <TableView
          fields={table.fields}
          rows={visibleRows}
          sort={sort}
          enableReminders={enableReminders}
          emptyMessage={effectiveEmpty}
          onToggleSort={handleToggleSort}
          onRenameField={handleRenameField}
          onDeleteField={handleDeleteField}
          onManageFieldOptions={(fieldId) => setOptionsFieldId(fieldId)}
          onUpdateCell={updateRowCell}
          onUpdateReminder={updateRowReminder}
          onOpenTagPicker={(rowId, fieldId) => setTagPickerCell({ rowId, fieldId })}
          onEditRow={(rowId) => setEditingRowId(rowId)}
          onDeleteRow={handleDeleteRow}
        />
      )}

      {viewMode === 'calendar' && (
        <CalendarView
          fields={table.fields}
          rows={visibleRows}
          onCreateForDate={(isoDate) =>
            createRow(dateField ? { [dateField.id]: isoDate } : undefined, true)
          }
          onSelectRow={(rowId) => setEditingRowId(rowId)}
        />
      )}

      {viewMode === 'gallery' && (
        <GalleryView
          fields={table.fields}
          rows={visibleRows}
          emptyMessage={effectiveEmpty}
          onSelectRow={(rowId) => setEditingRowId(rowId)}
          onDeleteRow={handleDeleteRow}
          onCreateRow={() => createRow(undefined, true)}
        />
      )}

      {viewMode === 'kanban' && (
        <KanbanView
          fields={table.fields}
          rows={visibleRows}
          onSelectRow={(rowId) => setEditingRowId(rowId)}
          onDeleteRow={handleDeleteRow}
          onMoveRowStatus={(rowId, statusFieldId, nextOptId) =>
            updateRowCell(rowId, statusFieldId, nextOptId)
          }
          onCreateRowWithStatus={(statusFieldId, optionId) =>
            createRow({ [statusFieldId]: optionId }, true)
          }
          onCreateDefaultStatusField={handleCreateDefaultStatusField}
        />
      )}

      {/* Modal: Criar novo campo */}
      {showAddField && (
        <div className="modal-backdrop" onClick={() => setShowAddField(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="flex-between" style={{ marginBottom: 14 }}>
              <h3 className="modal-title" style={{ margin: 0 }}>
                Novo campo
              </h3>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setShowAddField(false)}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleAddField} className="stack-md">
              <div>
                <label className="field-label">Nome do campo</label>
                <input
                  className="input"
                  autoFocus
                  placeholder="Ex.: Prioridade, Link, Nota, Concluído..."
                  value={newFieldName}
                  onChange={(e) => setNewFieldName(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label">Tipo do campo</label>
                <select
                  className="select"
                  value={newFieldType}
                  onChange={(e) => setNewFieldType(e.target.value as FieldType)}
                >
                  {(Object.keys(FIELD_TYPE_LABELS) as FieldType[]).map((type) => (
                    <option key={type} value={type}>
                      {FIELD_TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn" onClick={() => setShowAddField(false)}>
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

      {/* Modal: Seletor de tags de uma célula da tabela */}
      {tagPickerCell &&
        (() => {
          const field = table.fields.find((f) => f.id === tagPickerCell.fieldId);
          const row = rows.find((r) => r.id === tagPickerCell.rowId);
          if (!field || !row) return null;
          const selected = Array.isArray(row.values[field.id])
            ? (row.values[field.id] as string[])
            : [];
          return (
            <div className="modal-backdrop" onClick={() => setTagPickerCell(null)}>
              <div className="modal-box" onClick={(e) => e.stopPropagation()}>
                <div className="flex-between" style={{ marginBottom: 12 }}>
                  <h3 className="modal-title" style={{ margin: 0 }}>
                    Tags — {field.name}
                  </h3>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => setTagPickerCell(null)}
                  >
                    <X size={16} />
                  </button>
                </div>
                <div className="flex-row flex-wrap" style={{ marginBottom: 14 }}>
                  {(field.options || []).map((opt) => {
                    const active = selected.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className="tag-filter-chip"
                        style={{
                          backgroundColor: opt.color,
                          color: getContrastColor(opt.color),
                          opacity: active ? 1 : 0.38,
                          borderColor: active ? '#ffffff' : 'transparent',
                        }}
                        onClick={() => toggleTagInRow(row.id, field.id, opt.id)}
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
                      setOptionsFieldId(field.id);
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

      {/* Modal: Gerenciar opções coloridas (Tags ou Seleção) */}
      {optionsField && (
        <div className="modal-backdrop" onClick={() => setOptionsFieldId(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="flex-between" style={{ marginBottom: 14 }}>
              <h3 className="modal-title" style={{ margin: 0 }}>
                Opções de "{optionsField.name}"
              </h3>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setOptionsFieldId(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="stack-sm" style={{ marginBottom: 16 }}>
              {(optionsField.options || []).map((opt) => (
                <div key={opt.id} className="flex-row">
                  <input
                    type="color"
                    className="color-swatch-input"
                    value={sanitizeHexColor(opt.color, '#7c6af7')}
                    onChange={(e) =>
                      handleUpdateFieldOptions(
                        optionsField.id,
                        (optionsField.options || []).map((o) =>
                          o.id === opt.id ? { ...o, color: e.target.value } : o
                        )
                      )
                    }
                  />
                  <input
                    className="input"
                    value={opt.label}
                    onChange={(e) =>
                      handleUpdateFieldOptions(
                        optionsField.id,
                        (optionsField.options || []).map((o) =>
                          o.id === opt.id ? { ...o, label: e.target.value } : o
                        )
                      )
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-icon btn-danger"
                    title="Remover opção"
                    onClick={() =>
                      handleUpdateFieldOptions(
                        optionsField.id,
                        (optionsField.options || []).filter((o) => o.id !== opt.id)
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
                const label = newOptLabel.trim();
                if (!label) return;
                handleUpdateFieldOptions(optionsField.id, [
                  ...(optionsField.options || []),
                  { id: createEntityId('opt'), label, color: newOptColor },
                ]);
                setNewOptLabel('');
              }}
              className="flex-row"
            >
              <input
                type="color"
                className="color-swatch-input"
                value={sanitizeHexColor(newOptColor, '#7c6af7')}
                onChange={(e) => setNewOptColor(e.target.value)}
              />
              <input
                className="input"
                placeholder="Nova opção colorida..."
                value={newOptLabel}
                onChange={(e) => setNewOptLabel(e.target.value)}
              />
              <button type="submit" className="btn btn-primary" aria-label="Adicionar opção">
                <Plus size={14} />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edição completa de um item */}
      <RowEditModal
        row={editingRow}
        fields={table.fields}
        enableReminders={enableReminders}
        enableItemCover={enableItemCover}
        onClose={() => setEditingRowId(null)}
        onUpdateCell={updateRowCell}
        onToggleTag={toggleTagInRow}
        onUpdateReminder={updateRowReminder}
        onUpdateCover={updateRowCover}
        onDeleteRow={handleDeleteRow}
      />
    </div>
  );
};
