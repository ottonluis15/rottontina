import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowRightToLine,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  Eraser,
  Paintbrush,
  Pencil,
  Plus,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { createEmptyRoutineRow, createId, DAYS_OF_WEEK } from '../data/defaults';
import type { DayOfWeekKey, RoutineCategory, RoutineCell, RoutineTable } from '../types';
import {
  getContrastTextColor,
  getTodayWeekdayKey,
  PRESET_COLORS,
  sanitizeHexColor,
} from '../utils/format';

interface CellCoord {
  rowIndex: number;
  colIndex: number;
}

interface RoutinePageProps {
  embedded?: boolean;
}

/**
 * Tabela "Rotina diária" em tema escuro com horas na vertical,
 * dias da semana na horizontal, células coloridas por categoria,
 * múltiplas tabelas de rotina e preenchimento rápido (copiar/colar, pincel,
 * botões de propagação e arrastar para preencher).
 */
export const RoutinePage: React.FC<RoutinePageProps> = ({ embedded = false }) => {
  const { data, updateData, confirm, toast } = useApp();
  const { categories, tables, activeTableId } = data.routine;
  const todayDayKey = getTodayWeekdayKey();

  const activeTable = useMemo<RoutineTable>(
    () => tables.find((t) => t.id === activeTableId) || tables[0],
    [tables, activeTableId]
  );

  const [selected, setSelected] = useState<CellCoord | null>(null);
  const [clipboardCell, setClipboardCell] = useState<RoutineCell | null>(null);
  const [brushCategoryId, setBrushCategoryId] = useState<string | null>(null);

  // Estado para arrastar e preencher (drag-to-fill estilo planilha)
  const [dragOrigin, setDragOrigin] = useState<CellCoord | null>(null);
  const [dragCurrent, setDragCurrent] = useState<CellCoord | null>(null);

  // Modais de gerenciamento de categorias e renomear rotina
  const [showCatModal, setShowCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(PRESET_COLORS[4]);
  const [editingTableName, setEditingTableName] = useState(false);
  const [tableNameDraft, setTableNameDraft] = useState('');

  const cellTextInputRef = useRef<HTMLInputElement>(null);

  const categoryMap = useMemo(() => {
    const map = new Map<string, RoutineCategory>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const updateActiveTable = useCallback(
    (updater: (table: RoutineTable) => RoutineTable) => {
      updateData((prev) => ({
        ...prev,
        routine: {
          ...prev.routine,
          tables: prev.routine.tables.map((t) => (t.id === activeTable.id ? updater(t) : t)),
        },
      }));
    },
    [activeTable.id, updateData]
  );

  const getCellAt = useCallback(
    (coord: CellCoord): RoutineCell | null => {
      const row = activeTable.rows[coord.rowIndex];
      const dayKey = DAYS_OF_WEEK[coord.colIndex]?.key;
      if (!row || !dayKey) return null;
      return row.cells[dayKey];
    },
    [activeTable.rows]
  );

  const setCellAt = useCallback(
    (coord: CellCoord, nextCell: RoutineCell) => {
      const dayKey = DAYS_OF_WEEK[coord.colIndex]?.key;
      if (!dayKey) return;
      updateActiveTable((table) => ({
        ...table,
        rows: table.rows.map((row, idx) =>
          idx === coord.rowIndex
            ? { ...row, cells: { ...row.cells, [dayKey]: nextCell } }
            : row
        ),
      }));
    },
    [updateActiveTable]
  );

  // Finaliza arrasto para preencher ao soltar o ponteiro em qualquer lugar da janela
  useEffect(() => {
    if (!dragOrigin) return;
    const handlePointerUp = () => {
      if (dragOrigin && dragCurrent) {
        const sourceCell = getCellAt(dragOrigin);
        if (sourceCell) {
          const minR = Math.min(dragOrigin.rowIndex, dragCurrent.rowIndex);
          const maxR = Math.max(dragOrigin.rowIndex, dragCurrent.rowIndex);
          const minC = Math.min(dragOrigin.colIndex, dragCurrent.colIndex);
          const maxC = Math.max(dragOrigin.colIndex, dragCurrent.colIndex);

          updateActiveTable((table) => ({
            ...table,
            rows: table.rows.map((row, rIdx) => {
              if (rIdx < minR || rIdx > maxR) return row;
              const nextCells = { ...row.cells };
              for (let cIdx = minC; cIdx <= maxC; cIdx++) {
                const key = DAYS_OF_WEEK[cIdx].key;
                nextCells[key] = { ...sourceCell };
              }
              return { ...row, cells: nextCells };
            }),
          }));
        }
      }
      setDragOrigin(null);
      setDragCurrent(null);
    };
    window.addEventListener('mouseup', handlePointerUp);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('mouseup', handlePointerUp);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [dragOrigin, dragCurrent, getCellAt, updateActiveTable]);

  // Atalhos Ctrl+C / Ctrl+V / Delete / Enter / Setas na célula selecionada
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showCatModal && e.key === 'Escape') {
        setShowCatModal(false);
        return;
      }
      if (!selected) return;
      const targetTag = (e.target as HTMLElement)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        const cell = getCellAt(selected);
        if (cell) {
          e.preventDefault();
          setClipboardCell({ ...cell });
          toast('Célula copiada. Selecione outra célula e aperte Ctrl+V.', 'info');
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        if (clipboardCell) {
          e.preventDefault();
          setCellAt(selected, { ...clipboardCell });
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        setCellAt(selected, { text: '', categoryId: null });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        cellTextInputRef.current?.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelected((s) =>
          s ? { ...s, rowIndex: Math.min(activeTable.rows.length - 1, s.rowIndex + 1) } : null
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelected((s) => (s ? { ...s, rowIndex: Math.max(0, s.rowIndex - 1) } : null));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSelected((s) =>
          s ? { ...s, colIndex: Math.min(DAYS_OF_WEEK.length - 1, s.colIndex + 1) } : null
        );
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSelected((s) => (s ? { ...s, colIndex: Math.max(0, s.colIndex - 1) } : null));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected, clipboardCell, activeTable.rows.length, showCatModal, getCellAt, setCellAt, toast]);

  const isInDragRange = (r: number, c: number): boolean => {
    if (!dragOrigin || !dragCurrent) return false;
    const minR = Math.min(dragOrigin.rowIndex, dragCurrent.rowIndex);
    const maxR = Math.max(dragOrigin.rowIndex, dragCurrent.rowIndex);
    const minC = Math.min(dragOrigin.colIndex, dragCurrent.colIndex);
    const maxC = Math.max(dragOrigin.colIndex, dragCurrent.colIndex);
    return r >= minR && r <= maxR && c >= minC && c <= maxC;
  };

  // ---------- Operações de Tabelas de Rotina ----------

  const handleAddRoutineTable = () => {
    const id = createId('rotina');
    const newTable: RoutineTable = {
      id,
      name: `Nova rotina ${tables.length + 1}`,
      rows: [
        createEmptyRoutineRow('07:00'),
        createEmptyRoutineRow('08:00'),
        createEmptyRoutineRow('09:00'),
        createEmptyRoutineRow('12:00'),
        createEmptyRoutineRow('14:00'),
        createEmptyRoutineRow('16:00'),
        createEmptyRoutineRow('18:00'),
        createEmptyRoutineRow('20:00'),
        createEmptyRoutineRow('22:00'),
      ],
    };
    updateData((prev) => ({
      ...prev,
      routine: {
        ...prev.routine,
        tables: [...prev.routine.tables, newTable],
        activeTableId: id,
      },
    }));
    setSelected(null);
    toast('Nova tabela de rotina criada.', 'success');
  };

  const handleDuplicateRoutineTable = () => {
    const id = createId('rotina');
    const clone: RoutineTable = {
      id,
      name: `${activeTable.name} (cópia)`,
      rows: activeTable.rows.map((r) => ({
        id: createId('row'),
        timeLabel: r.timeLabel,
        cells: {
          seg: { ...r.cells.seg },
          ter: { ...r.cells.ter },
          qua: { ...r.cells.qua },
          qui: { ...r.cells.qui },
          sex: { ...r.cells.sex },
          sab: { ...r.cells.sab },
          dom: { ...r.cells.dom },
        },
      })),
    };
    updateData((prev) => ({
      ...prev,
      routine: {
        ...prev.routine,
        tables: [...prev.routine.tables, clone],
        activeTableId: id,
      },
    }));
    toast('Tabela de rotina duplicada.', 'success');
  };

  const handleDeleteRoutineTable = async () => {
    if (tables.length <= 1) {
      toast('É necessário manter pelo menos uma tabela de rotina.', 'warning');
      return;
    }
    const ok = await confirm({
      title: `Excluir "${activeTable.name}"`,
      description: 'Todos os horários preenchidos nesta rotina serão apagados.',
      confirmLabel: 'Excluir rotina',
      danger: true,
    });
    if (!ok) return;
    const remaining = tables.filter((t) => t.id !== activeTable.id);
    updateData((prev) => ({
      ...prev,
      routine: {
        ...prev.routine,
        tables: remaining,
        activeTableId: remaining[0].id,
      },
    }));
    setSelected(null);
    toast('Tabela de rotina excluída.', 'info');
  };

  // ---------- Preenchimento rápido amigável ao toque (Mobile + PC) ----------

  const fillNextRowDown = () => {
    if (!selected) return;
    const cell = getCellAt(selected);
    const nextRow = selected.rowIndex + 1;
    if (!cell || nextRow >= activeTable.rows.length) return;
    setCellAt({ rowIndex: nextRow, colIndex: selected.colIndex }, { ...cell });
    setSelected({ rowIndex: nextRow, colIndex: selected.colIndex });
  };

  const fillAcrossWeekdays = () => {
    if (!selected) return;
    const cell = getCellAt(selected);
    if (!cell) return;
    updateActiveTable((table) => ({
      ...table,
      rows: table.rows.map((row, idx) => {
        if (idx !== selected.rowIndex) return row;
        return {
          ...row,
          cells: {
            ...row.cells,
            seg: { ...cell },
            ter: { ...cell },
            qua: { ...cell },
            qui: { ...cell },
            sex: { ...cell },
          },
        };
      }),
    }));
    toast('Célula replicada de Segunda a Sexta neste horário.', 'success');
  };

  // ---------- Linhas de Hora ----------

  const handleAddHourRow = () => {
    const lastLabel = activeTable.rows[activeTable.rows.length - 1]?.timeLabel || '22:00';
    const match = lastLabel.match(/^(\d{1,2}):(\d{2})/);
    let nextLabel = '23:00';
    if (match) {
      const nextHour = (Number(match[1]) + 1) % 24;
      nextLabel = `${String(nextHour).padStart(2, '0')}:${match[2]}`;
    }
    updateActiveTable((table) => ({
      ...table,
      rows: [...table.rows, createEmptyRoutineRow(nextLabel)],
    }));
  };

  const handleDeleteHourRow = async (rowId: string, label: string) => {
    if (activeTable.rows.length <= 1) return;
    const ok = await confirm({
      title: `Remover horário ${label}`,
      description: 'Deseja remover esta linha de horário da rotina?',
      confirmLabel: 'Remover',
      danger: true,
    });
    if (!ok) return;
    updateActiveTable((table) => ({
      ...table,
      rows: table.rows.filter((r) => r.id !== rowId),
    }));
    setSelected(null);
  };

  // ---------- Categorias ----------

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    updateData((prev) => ({
      ...prev,
      routine: {
        ...prev.routine,
        categories: [...prev.routine.categories, { id: createId('cat'), name: trimmed, color: newCatColor }],
      },
    }));
    setNewCatName('');
  };

  const handleDeleteCategory = async (cat: RoutineCategory) => {
    const ok = await confirm({
      title: `Excluir categoria "${cat.name}"`,
      description: 'As células que usam essa categoria perderão a cor associada, mas manterão o texto.',
      confirmLabel: 'Excluir',
      danger: true,
    });
    if (!ok) return;
    if (brushCategoryId === cat.id) setBrushCategoryId(null);
    updateData((prev) => ({
      ...prev,
      routine: {
        ...prev.routine,
        categories: prev.routine.categories.filter((c) => c.id !== cat.id),
        tables: prev.routine.tables.map((t) => ({
          ...t,
          rows: t.rows.map((r) => {
            const nextCells = { ...r.cells };
            for (const d of DAYS_OF_WEEK) {
              if (nextCells[d.key].categoryId === cat.id) {
                nextCells[d.key] = { ...nextCells[d.key], categoryId: null };
              }
            }
            return { ...r, cells: nextCells };
          }),
        })),
      },
    }));
  };

  const selectedCell = selected ? getCellAt(selected) : null;
  const selectedDayLabel = selected ? DAYS_OF_WEEK[selected.colIndex]?.label : '';
  const selectedTimeLabel = selected ? activeTable.rows[selected.rowIndex]?.timeLabel : '';

  return (
    <div className={embedded ? '' : 'page-container wide'}>
      {!embedded && (
        <div className="page-header">
          <div>
            <h1 className="page-title">Hábitos — Rotina diária</h1>
            <p className="page-subtitle">
              Organize seus horários por categoria. Arraste o canto da célula, use as setas ou ative o pincel para preencher rapidamente.
            </p>
          </div>
        </div>
      )}

      {/* Barra de seleção e gerenciamento de tabelas de rotina */}
      <div className="card stack-md" style={{ marginBottom: 14 }}>
        <div className="flex-between flex-wrap">
          <div className="flex-row flex-wrap">
            {tables.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`btn btn-sm ${t.id === activeTable.id ? 'btn-primary' : ''}`}
                onClick={() => {
                  updateData((prev) => ({
                    ...prev,
                    routine: { ...prev.routine, activeTableId: t.id },
                  }));
                  setSelected(null);
                }}
              >
                {t.name}
              </button>
            ))}
            <button type="button" className="btn btn-sm btn-ghost" onClick={handleAddRoutineTable}>
              <Plus size={14} /> Nova rotina
            </button>
          </div>

          <div className="flex-row flex-wrap">
            {editingTableName ? (
              <form
                className="flex-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = tableNameDraft.trim();
                  if (trimmed) {
                    updateActiveTable((t) => ({ ...t, name: trimmed }));
                  }
                  setEditingTableName(false);
                }}
              >
                <input
                  className="input"
                  style={{ width: 190, padding: '4px 8px' }}
                  autoFocus
                  value={tableNameDraft}
                  onChange={(e) => setTableNameDraft(e.target.value)}
                />
                <button type="submit" className="btn btn-sm btn-primary">
                  Salvar
                </button>
              </form>
            ) : (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setTableNameDraft(activeTable.name);
                  setEditingTableName(true);
                }}
              >
                <Pencil size={13} /> Renomear
              </button>
            )}
            <button type="button" className="btn btn-sm" onClick={handleDuplicateRoutineTable}>
              <Copy size={13} /> Duplicar
            </button>
            <button type="button" className="btn btn-sm btn-danger" onClick={handleDeleteRoutineTable}>
              <Trash2 size={13} /> Excluir
            </button>
          </div>
        </div>

        {/* Legenda de categorias + Modo Pincel */}
        <div className="flex-between flex-wrap" style={{ gap: 10 }}>
          <div className="routine-legend">
            <span className="muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
              <Paintbrush size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Pincel rápido:
            </span>
            {categories.map((cat) => {
              const active = brushCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  className={`category-chip ${active ? 'active-brush' : ''}`}
                  style={{
                    background: cat.color,
                    color: getContrastTextColor(cat.color),
                  }}
                  onClick={() => setBrushCategoryId(active ? null : cat.id)}
                  title="Clique para ativar o pincel desta categoria e pintar células ao tocar/clicar"
                >
                  {cat.name}
                </button>
              );
            })}
            {brushCategoryId && (
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setBrushCategoryId(null)}
              >
                <X size={13} /> Desativar pincel
              </button>
            )}
          </div>

          <button type="button" className="btn btn-sm" onClick={() => setShowCatModal(true)}>
            <Settings2 size={14} /> Editar categorias e cores
          </button>
        </div>

        {/* Barra de edição da célula selecionada */}
        {selected && selectedCell && (
          <div className="routine-editor-bar flex-row flex-wrap">
            <span className="routine-editor-badge">
              {selectedDayLabel} • {selectedTimeLabel}
            </span>
            <input
              ref={cellTextInputRef}
              className="input"
              style={{ flex: 1, minWidth: 180, padding: '6px 10px' }}
              placeholder="Atividade neste horário..."
              value={selectedCell.text}
              onChange={(e) => setCellAt(selected, { ...selectedCell, text: e.target.value })}
            />
            <select
              className="select"
              style={{ width: 185, padding: '6px 10px' }}
              value={selectedCell.categoryId || ''}
              onChange={(e) =>
                setCellAt(selected, { ...selectedCell, categoryId: e.target.value || null })
              }
            >
              <option value="">Sem categoria</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-sm"
              title="Replicar para a hora abaixo"
              onClick={fillNextRowDown}
            >
              <ArrowDownToLine size={14} /> Abaixo
            </button>
            <button
              type="button"
              className="btn btn-sm"
              title="Replicar de Segunda a Sexta neste horário"
              onClick={fillAcrossWeekdays}
            >
              <ArrowRightToLine size={14} /> Seg–Sex
            </button>
            <button
              type="button"
              className="btn btn-sm"
              title="Copiar célula (Ctrl+C)"
              onClick={() => {
                setClipboardCell({ ...selectedCell });
                toast('Célula copiada.', 'info');
              }}
            >
              <ClipboardCopy size={14} /> Copiar
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!clipboardCell}
              title="Colar célula (Ctrl+V)"
              onClick={() => {
                if (clipboardCell) setCellAt(selected, { ...clipboardCell });
              }}
            >
              <ClipboardPaste size={14} /> Colar
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              title="Limpar célula (Delete)"
              onClick={() => setCellAt(selected, { text: '', categoryId: null })}
            >
              <Eraser size={14} />
            </button>
          </div>
        )}
      </div>

      {/* Grade principal da Rotina Diária */}
      <div className="routine-table-wrap">
        <table className="routine-table">
          <thead>
            <tr>
              <th>Horário</th>
              {DAYS_OF_WEEK.map((day) => (
                <th
                  key={day.key}
                  className={day.key === todayDayKey ? 'routine-today-col' : undefined}
                >
                  <span>{day.label}</span>
                  {day.key === todayDayKey && <span className="today-dot" title="Hoje" />}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {activeTable.rows.map((row, rowIndex) => (
              <tr key={row.id}>
                <td className="routine-time-cell">
                  <div className="routine-time-cell-inner">
                    <input
                      className="routine-time-input"
                      value={row.timeLabel}
                      aria-label="Horário"
                      onChange={(e) =>
                        updateActiveTable((table) => ({
                          ...table,
                          rows: table.rows.map((r) =>
                            r.id === row.id ? { ...r, timeLabel: e.target.value } : r
                          ),
                        }))
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon routine-row-remove"
                      title="Remover linha de hora"
                      onClick={() => handleDeleteHourRow(row.id, row.timeLabel)}
                    >
                      <X size={11} />
                    </button>
                  </div>
                </td>
                {DAYS_OF_WEEK.map((day, colIndex) => {
                  const cell = row.cells[day.key as DayOfWeekKey];
                  const cat = cell.categoryId ? categoryMap.get(cell.categoryId) : null;
                  const isSelected =
                    selected?.rowIndex === rowIndex && selected?.colIndex === colIndex;
                  const preview = isInDragRange(rowIndex, colIndex);

                  return (
                    <td
                      key={day.key}
                      className={day.key === todayDayKey ? 'routine-today-cell' : undefined}
                    >
                      <div
                        className={`routine-slot ${isSelected ? 'selected' : ''} ${
                          preview ? 'fill-preview' : ''
                        } ${cat ? 'has-category' : ''}`}
                        style={
                          cat
                            ? {
                                backgroundColor: cat.color,
                                color: getContrastTextColor(cat.color),
                              }
                            : undefined
                        }
                        onClick={() => {
                          if (brushCategoryId) {
                            const brushCat = categoryMap.get(brushCategoryId);
                            setCellAt(
                              { rowIndex, colIndex },
                              {
                                text: cell.text || brushCat?.name || '',
                                categoryId: brushCategoryId,
                              }
                            );
                          }
                          setSelected({ rowIndex, colIndex });
                        }}
                        onDoubleClick={() => {
                          setSelected({ rowIndex, colIndex });
                          window.setTimeout(() => cellTextInputRef.current?.focus(), 10);
                        }}
                        onMouseEnter={() => {
                          if (dragOrigin) {
                            setDragCurrent({ rowIndex, colIndex });
                          }
                        }}
                      >
                        <span className="routine-slot-text">{cell.text}</span>
                        {isSelected && (
                          <span
                            className="routine-fill-handle"
                            title="Arraste para preencher células vizinhas"
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              setDragOrigin({ rowIndex, colIndex });
                              setDragCurrent({ rowIndex, colIndex });
                            }}
                          />
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex-between flex-wrap" style={{ marginTop: 12 }}>
        <button type="button" className="btn btn-sm" onClick={handleAddHourRow}>
          <Plus size={14} /> Adicionar linha de horário
        </button>
        <span className="muted" style={{ fontSize: '0.8rem' }}>
          Dica: clique duplo para digitar rápido, ou arraste o quadradinho branco no canto da célula selecionada para preencher várias horas/dias.
        </span>
      </div>

      {/* Modal de gerenciamento de categorias e cores */}
      {showCatModal && (
        <div className="modal-backdrop" onClick={() => setShowCatModal(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="flex-between" style={{ marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Categorias e cores da rotina</h3>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setShowCatModal(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="stack-sm" style={{ marginBottom: 16 }}>
              {categories.map((cat) => (
                <div key={cat.id} className="flex-row">
                  <input
                    type="color"
                    value={sanitizeHexColor(cat.color, '#6366f1')}
                    onChange={(e) =>
                      updateData((prev) => ({
                        ...prev,
                        routine: {
                          ...prev.routine,
                          categories: prev.routine.categories.map((c) =>
                            c.id === cat.id ? { ...c, color: e.target.value } : c
                          ),
                        },
                      }))
                    }
                    className="color-swatch-input"
                  />
                  <input
                    className="input"
                    value={cat.name}
                    onChange={(e) =>
                      updateData((prev) => ({
                        ...prev,
                        routine: {
                          ...prev.routine,
                          categories: prev.routine.categories.map((c) =>
                            c.id === cat.id ? { ...c, name: e.target.value } : c
                          ),
                        },
                      }))
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-icon btn-danger"
                    onClick={() => handleDeleteCategory(cat)}
                    title="Excluir categoria"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddCategory} className="flex-row">
              <input
                type="color"
                value={sanitizeHexColor(newCatColor, '#10b981')}
                onChange={(e) => setNewCatColor(e.target.value)}
                className="color-swatch-input"
              />
              <input
                className="input"
                placeholder="Nova categoria (ex.: Trabalho, Inglês...)"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
              />
              <button type="submit" className="btn btn-primary">
                <Plus size={14} />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
