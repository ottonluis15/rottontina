import { LaunchButton, ShortcutBinding, useShortcuts } from '../shortcuts/AppShortcuts';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowRightToLine,
  ClipboardCopy,
  ClipboardPaste,
  Clock,
  Copy,
  Eraser,
  Paintbrush,
  Pencil,
  Plus,
  Settings2,
  Sparkles,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { createEntityId } from '../../config/appInfo';
import {
  createEmptyRoutineRow,
  loadRoutineState,
  ROUTINE_CATEGORIES_COLLECTION,
  ROUTINE_TABLES_COLLECTION,
  saveRoutineCategory,
  saveRoutineTable,
  setActiveRoutineTableId,
} from '../../services/habitsService';
import { sanitizeHexColor, useApp } from '../../store/AppContext';
import { useFocus } from '../../store/FocusContext';
import type {
  DayOfWeekKey,
  RoutineCategoryEntity,
  RoutineCell,
  RoutineTableEntity,
} from '../../types';
import { computeCurrentRoutineStatus } from '../../utils/habitUtils';
import { getContrastColor, TAG_PRESET_COLORS } from '../../utils/tableUtils';
import { WEEK_DAYS } from '../../utils/weekUtils';

interface CellCoord {
  rowIndex: number;
  colIndex: number;
}

/**
 * Tabela "Rotina diária" fiel à referência visual escura (estilo Notion):
 * horas na vertical, Segunda a Domingo na horizontal, cores suaves por categoria,
 * múltiplas tabelas, preenchimento rápido e destaque automático da hora atual.
 */
export const RoutineWorkspace: React.FC = () => {
  const { confirm, removeEntity, toast } = useApp();
  const { startFocusOnTarget } = useFocus();

  const appShortcuts = useShortcuts();
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<RoutineCategoryEntity[]>([]);
  const [tables, setTables] = useState<RoutineTableEntity[]>([]);
  const [activeTableId, setActiveTableId] = useState<string>('');
  const [now, setNow] = useState<Date>(() => new Date());

  // Seleção, área de transferência, pincel e arrasto para preencher
  const [selected, setSelected] = useState<CellCoord | null>(null);
  const [clipboardCell, setClipboardCell] = useState<RoutineCell | null>(null);
  const [brushCategoryId, setBrushCategoryId] = useState<string | null>(null);
  const [dragOrigin, setDragOrigin] = useState<CellCoord | null>(null);
  const [dragCurrent, setDragCurrent] = useState<CellCoord | null>(null);

  // Modais e edição de nome da tabela
  const [showCatModal, setShowCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(TAG_PRESET_COLORS[3]);
  const [renamingTable, setRenamingTable] = useState(false);
  const [tableNameDraft, setTableNameDraft] = useState('');

  const cellInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    loadRoutineState()
      .then((state) => {
        if (!active) return;
        setCategories(state.categories);
        setTables(state.tables);
        setActiveTableId(state.activeTableId);
      })
      .catch((err) => console.error('Erro ao carregar rotina diária:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Atualiza o relógio a cada 30 segundos para manter o destaque da hora atual sempre preciso
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const activeTable = useMemo<RoutineTableEntity | null>(
    () => tables.find((t) => t.id === activeTableId) || tables[0] || null,
    [tables, activeTableId]
  );

  const categoryMap = useMemo(() => {
    const map = new Map<string, RoutineCategoryEntity>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const liveStatus = useMemo(
    () => (activeTable ? computeCurrentRoutineStatus(activeTable.rows, now) : null),
    [activeTable, now]
  );

  const updateActiveTable = useCallback(
    (updater: (table: RoutineTableEntity) => RoutineTableEntity) => {
      if (!activeTable) return;
      const next = { ...updater(activeTable), updatedAt: new Date().toISOString() };
      setTables((prev) => prev.map((t) => (t.id === next.id ? next : t)));
      saveRoutineTable(next).catch((err) => console.error('Erro ao salvar rotina:', err));
    },
    [activeTable]
  );

  const getCellAt = useCallback(
    (coord: CellCoord): RoutineCell | null => {
      if (!activeTable) return null;
      const row = activeTable.rows[coord.rowIndex];
      const day = WEEK_DAYS[coord.colIndex]?.key;
      if (!row || !day) return null;
      return row.cells[day];
    },
    [activeTable]
  );

  const setCellAt = useCallback(
    (coord: CellCoord, nextCell: RoutineCell) => {
      const day = WEEK_DAYS[coord.colIndex]?.key;
      if (!day) return;
      updateActiveTable((table) => ({
        ...table,
        rows: table.rows.map((row, idx) =>
          idx === coord.rowIndex
            ? { ...row, cells: { ...row.cells, [day]: nextCell } }
            : row
        ),
      }));
    },
    [updateActiveTable]
  );

  // Finaliza arrasto para preencher
  useEffect(() => {
    if (!dragOrigin) return;
    const handlePointerUp = () => {
      if (dragOrigin && dragCurrent) {
        const source = getCellAt(dragOrigin);
        if (source) {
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
                const key = WEEK_DAYS[cIdx].key;
                nextCells[key] = { ...source };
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

  // Atalhos de teclado: Ctrl+C, Ctrl+V, Delete, Enter, Setas e Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('dialog[open], button')) return;
      if (showCatModal && e.key === 'Escape') {
        setShowCatModal(false);
        return;
      }
      if (!selected || !activeTable) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        const cell = getCellAt(selected);
        if (cell) {
          e.preventDefault();
          setClipboardCell({ ...cell });
          toast('Célula copiada. Selecione outra e pressione Ctrl+V.', 'info');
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
        cellInputRef.current?.focus();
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
          s ? { ...s, colIndex: Math.min(WEEK_DAYS.length - 1, s.colIndex + 1) } : null
        );
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSelected((s) => (s ? { ...s, colIndex: Math.max(0, s.colIndex - 1) } : null));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected, clipboardCell, activeTable, showCatModal, getCellAt, setCellAt, toast]);

  const isInDragRange = (r: number, c: number): boolean => {
    if (!dragOrigin || !dragCurrent) return false;
    const minR = Math.min(dragOrigin.rowIndex, dragCurrent.rowIndex);
    const maxR = Math.max(dragOrigin.rowIndex, dragCurrent.rowIndex);
    const minC = Math.min(dragOrigin.colIndex, dragCurrent.colIndex);
    const maxC = Math.max(dragOrigin.colIndex, dragCurrent.colIndex);
    return r >= minR && r <= maxR && c >= minC && c <= maxC;
  };

  // ---------- Operações de tabelas de rotina ----------

  const handleSelectTable = (id: string) => {
    setActiveTableId(id);
    setSelected(null);
    setActiveRoutineTableId(id).catch(() => {});
  };

  const handleAddTable = async () => {
    const nowIso = new Date().toISOString();
    const created = await saveRoutineTable({
      id: createEntityId('rotina'),
      name: `Nova rotina ${tables.length + 1}`,
      rows: [
        createEmptyRoutineRow('7:00'),
        createEmptyRoutineRow('8:00'),
        createEmptyRoutineRow('9:00'),
        createEmptyRoutineRow('12:00'),
        createEmptyRoutineRow('14:00'),
        createEmptyRoutineRow('16:00'),
        createEmptyRoutineRow('18:00'),
        createEmptyRoutineRow('20:00'),
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    setTables((prev) => [...prev, created]);
    handleSelectTable(created.id);
    toast('Nova tabela de rotina criada.', 'success');
  };

  const handleDuplicateTable = async () => {
    if (!activeTable) return;
    const nowIso = new Date().toISOString();
    const cloned = await saveRoutineTable({
      id: createEntityId('rotina'),
      name: `${activeTable.name} (cópia)`,
      rows: activeTable.rows.map((r) => ({
        id: createEntityId('rrow'),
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
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    setTables((prev) => [...prev, cloned]);
    handleSelectTable(cloned.id);
    toast('Tabela de rotina duplicada.', 'success');
  };

  const handleDeleteTable = async () => {
    if (!activeTable) return;
    if (tables.length <= 1) {
      toast('Mantenha pelo menos uma tabela de rotina cadastrada.', 'warning');
      return;
    }
    await removeEntity<RoutineTableEntity>({
      collection: ROUTINE_TABLES_COLLECTION,
      id: activeTable.id,
      label: activeTable.name,
      description: 'Todos os horários preenchidos nesta rotina serão removidos.',
      onDeleted: () => {
        const remaining = tables.filter((t) => t.id !== activeTable.id);
        setTables(remaining);
        if (remaining[0]) handleSelectTable(remaining[0].id);
      },
    });
  };

  // ---------- Linhas de hora ----------

  const handleAddHourRow = () => {
    if (!activeTable) return;
    const lastLabel = activeTable.rows[activeTable.rows.length - 1]?.timeLabel || '19:00';
    const match = lastLabel.match(/^(\d{1,2}):(\d{2})/);
    let nextLabel = '20:00';
    if (match) {
      const nextHour = (Number(match[1]) + 1) % 24;
      nextLabel = `${nextHour}:${match[2]}`;
    }
    updateActiveTable((table) => ({
      ...table,
      rows: [...table.rows, createEmptyRoutineRow(nextLabel)],
    }));
  };

  const handleRemoveHourRow = async (rowId: string, label: string) => {
    if (!activeTable || activeTable.rows.length <= 1) return;
    const ok = await confirm({
      title: `Remover horário ${label}?`,
      description: 'Esta linha será removida da rotina atual.',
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

  // ---------- Preenchimento rápido amigável ao toque ----------

  const fillNextRowDown = () => {
    if (!selected || !activeTable) return;
    const cell = getCellAt(selected);
    const nextRow = selected.rowIndex + 1;
    if (!cell || nextRow >= activeTable.rows.length) return;
    setCellAt({ rowIndex: nextRow, colIndex: selected.colIndex }, { ...cell });
    setSelected({ rowIndex: nextRow, colIndex: selected.colIndex });
  };

  const fillWeekdays = () => {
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
    toast('Célula replicada de Segunda a Sexta.', 'success');
  };

  // ---------- Categorias e cores (exclusão via `deleteItem`) ----------

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    const nowIso = new Date().toISOString();
    const created = await saveRoutineCategory({
      id: createEntityId('cat'),
      name: trimmed,
      color: newCatColor,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    setCategories((prev) => [...prev, created]);
    setNewCatName('');
  };

  const handleUpdateCategory = (cat: RoutineCategoryEntity, patch: Partial<RoutineCategoryEntity>) => {
    const updated: RoutineCategoryEntity = {
      ...cat,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    setCategories((prev) => prev.map((c) => (c.id === cat.id ? updated : c)));
    saveRoutineCategory(updated).catch(() => {});
  };

  const handleDeleteCategory = async (cat: RoutineCategoryEntity) => {
    await removeEntity<RoutineCategoryEntity>({
      collection: ROUTINE_CATEGORIES_COLLECTION,
      id: cat.id,
      label: cat.name,
      description:
        'As células associadas a esta categoria perderão a cor, mas manterão o texto preenchido.',
      onDeleted: () => {
        if (brushCategoryId === cat.id) setBrushCategoryId(null);
        setCategories((prev) => prev.filter((c) => c.id !== cat.id));
        const cleanedTables = tables.map((t) => {
          const nextTable: RoutineTableEntity = {
            ...t,
            rows: t.rows.map((r) => {
              const nextCells = { ...r.cells };
              for (const d of WEEK_DAYS) {
                if (nextCells[d.key].categoryId === cat.id) {
                  nextCells[d.key] = { ...nextCells[d.key], categoryId: null };
                }
              }
              return { ...r, cells: nextCells };
            }),
            updatedAt: new Date().toISOString(),
          };
          saveRoutineTable(nextTable).catch(() => {});
          return nextTable;
        });
        setTables(cleanedTables);
      },
    });
  };

  if (loading || !activeTable) {
    return (
      <div className="placeholder-box" style={{ padding: 32 }}>
        <span className="muted">Carregando rotina diária...</span>
      </div>
    );
  }

  const selectedCell = selected ? getCellAt(selected) : null;
  const selectedDayLabel = selected ? WEEK_DAYS[selected.colIndex]?.label : '';
  const selectedTimeLabel = selected ? activeTable.rows[selected.rowIndex]?.timeLabel : '';
  const formattedClock = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const todayLabel = WEEK_DAYS.find((d) => d.key === liveStatus?.todayKey)?.label || '';

  return (
    <div className="stack-md">
      {/* Faixa ao vivo: Bloco da hora atual e Próxima atividade do dia */}
      {liveStatus && (
        <div className="routine-live-banner">
          <div className="routine-live-item">
            <span className="live-pulse-dot" />
            <Clock size={15} style={{ color: 'var(--accent)', flexShrink: 0 }} />
            <div>
              <span className="muted" style={{ fontSize: '0.78rem' }}>
                Agora ({todayLabel}, {formattedClock})
                {liveStatus.currentTimeLabel ? ` • Bloco ${liveStatus.currentTimeLabel}` : ''}
              </span>
              <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                {liveStatus.currentActivity || 'Livre / sem atividade registrada neste horário'}
              </div>
            </div>
          </div>

          <LaunchButton item={appShortcuts.find(s => s.id === activeTable.rows[liveStatus.currentRowIndex]?.cells[liveStatus.todayKey]?.shortcutId)} />
          <div className="routine-live-divider" />

          <div className="routine-live-item">
            <Sparkles size={15} style={{ color: '#10b981', flexShrink: 0 }} />
            <div>
              <span className="muted" style={{ fontSize: '0.78rem' }}>
                Próxima atividade de hoje
              </span>
              <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                {liveStatus.nextActivity && liveStatus.nextTimeLabel
                  ? `${liveStatus.nextTimeLabel} — ${liveStatus.nextActivity}`
                  : 'Nenhuma outra atividade agendada para hoje'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Barra de múltiplas tabelas de rotina + categorias/pincel + editor da célula */}
      <div className="card stack-md">
        <div className="flex-between flex-wrap">
          <div className="flex-row flex-wrap">
            {tables.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`btn btn-sm ${t.id === activeTable.id ? 'btn-primary' : ''}`}
                onClick={() => handleSelectTable(t.id)}
              >
                {t.name}
              </button>
            ))}
            <button type="button" className="btn btn-sm btn-ghost" onClick={handleAddTable}>
              <Plus size={14} /> Nova rotina
            </button>
          </div>

          <div className="flex-row flex-wrap">
            {renamingTable ? (
              <form
                className="flex-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = tableNameDraft.trim();
                  if (trimmed) updateActiveTable((t) => ({ ...t, name: trimmed }));
                  setRenamingTable(false);
                }}
              >
                <input
                  className="input"
                  style={{ width: 185, padding: '4px 8px' }}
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
                  setRenamingTable(true);
                }}
              >
                <Pencil size={13} /> Renomear
              </button>
            )}
            <button type="button" className="btn btn-sm" onClick={handleDuplicateTable}>
              <Copy size={13} /> Duplicar
            </button>
            <button type="button" className="btn btn-sm btn-danger" onClick={handleDeleteTable}>
              <Trash2 size={13} /> Excluir
            </button>
          </div>
        </div>

        {/* Categorias e Pincel rápido */}
        <div className="flex-between flex-wrap" style={{ gap: 10 }}>
          <div className="flex-row flex-wrap" style={{ gap: 6 }}>
            <span className="muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
              <Paintbrush size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Pincel:
            </span>
            {categories.map((cat) => {
              const active = brushCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  className={`tag-filter-chip ${active ? 'active-brush' : ''}`}
                  style={{
                    backgroundColor: cat.color,
                    color: getContrastColor(cat.color),
                    borderColor: active ? '#ffffff' : 'rgba(255,255,255,0.12)',
                  }}
                  onClick={() => setBrushCategoryId(active ? null : cat.id)}
                  title="Ativar pincel desta categoria para pintar células ao clicar"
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
                <X size={13} /> Desativar
              </button>
            )}
          </div>

          <button type="button" className="btn btn-sm" onClick={() => setShowCatModal(true)}>
            <Settings2 size={14} /> Categorias e cores
          </button>
        </div>

        {/* Editor da célula selecionada */}
        {selected && selectedCell && (
          <div className="routine-editor-bar flex-row flex-wrap">
            <span className="stage-badge">
              {selectedDayLabel} • {selectedTimeLabel}
            </span>
            <input
              ref={cellInputRef}
              className="input"
              style={{ flex: 1, minWidth: 180, padding: '6px 10px' }}
              placeholder="Atividade neste horário..."
              value={selectedCell.text}
              onChange={(e) => setCellAt(selected, { ...selectedCell, text: e.target.value })}
            />
            <ShortcutBinding quick items={appShortcuts} id={selectedCell.shortcutId}
              change={shortcutId => setCellAt(selected, { ...selectedCell, shortcutId })} />
            <select
              className="select"
              style={{ width: 190, padding: '6px 10px' }}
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
              className="btn btn-sm btn-primary"
              title="Iniciar Modo Foco vinculado a este bloco da rotina"
              onClick={() => {
                const row = activeTable.rows[selected.rowIndex];
                const day = WEEK_DAYS[selected.colIndex];
                startFocusOnTarget({
                  kind: 'routine',
                  id: `${activeTable.id}:${row.id}:${day.key}`,
                  label: `${row.timeLabel} — ${selectedCell.text.trim() || day.label}`,
                  detail: `${activeTable.name} (${day.label})`,
                });
              }}
            >
              <Timer size={14} /> Focar
            </button>
            <button type="button" className="btn btn-sm" title="Preencher hora abaixo" onClick={fillNextRowDown}>
              <ArrowDownToLine size={14} /> Abaixo
            </button>
            <button type="button" className="btn btn-sm" title="Replicar Segunda a Sexta" onClick={fillWeekdays}>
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

      {/* Tabela principal estilo Notion dark (fiel à imagem anexa) */}
      <div className="routine-notion-wrap">
        <table className="routine-notion-table">
          <thead>
            <tr>
              <th className="routine-head-weekday">Hora</th>
              {WEEK_DAYS.map((day) => {
                const isWeekend = day.key === 'sab' || day.key === 'dom';
                const isToday = liveStatus?.todayKey === day.key;
                return (
                  <th
                    key={day.key}
                    className={`${isWeekend ? 'routine-head-weekend' : 'routine-head-weekday'} ${
                      isToday ? 'routine-head-today' : ''
                    }`}
                  >
                    <span>{day.label}</span>
                    {isToday && <span className="today-dot" title="Hoje" />}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {activeTable.rows.map((row, rowIndex) => {
              const isCurrentHourRow = liveStatus?.currentRowIndex === rowIndex;
              // Cor da coluna Hora acompanha a cor da segunda-feira (igual à imagem de referência)
              const leadCatId =
                row.cells.seg.categoryId ||
                row.cells.ter.categoryId ||
                row.cells.qua.categoryId ||
                null;
              const leadCat = leadCatId ? categoryMap.get(leadCatId) : null;

              return (
                <tr
                  key={row.id}
                  className={isCurrentHourRow ? 'routine-current-hour-row' : undefined}
                >
                  <td
                    className="routine-notion-time"
                    style={
                      leadCat
                        ? {
                            backgroundColor: leadCat.color,
                            color: getContrastColor(leadCat.color),
                          }
                        : undefined
                    }
                  >
                    <div className="routine-time-inner">
                      <input
                        className="routine-time-input"
                        value={row.timeLabel}
                        aria-label="Hora"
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
                        onClick={() => handleRemoveHourRow(row.id, row.timeLabel)}
                      >
                        <X size={11} />
                      </button>
                    </div>
                  </td>

                  {WEEK_DAYS.map((day, colIndex) => {
                    const cell = row.cells[day.key as DayOfWeekKey];
                    const cat = cell.categoryId ? categoryMap.get(cell.categoryId) : null;
                    const isSelected =
                      selected?.rowIndex === rowIndex && selected?.colIndex === colIndex;
                    const preview = isInDragRange(rowIndex, colIndex);
                    const isNowCell =
                      isCurrentHourRow && liveStatus?.todayKey === day.key;
                    const isNextCell =
                      liveStatus?.nextRowIndex === rowIndex && liveStatus?.todayKey === day.key;

                    return (
                      <td
                        key={day.key}
                        className={`routine-notion-cell ${isSelected ? 'selected' : ''} ${
                          preview ? 'fill-preview' : ''
                        } ${isNowCell ? 'routine-now-cell' : ''} ${
                          isNextCell ? 'routine-next-cell' : ''
                        }`}
                        style={
                          cat
                            ? {
                                backgroundColor: cat.color,
                                color: getContrastColor(cat.color),
                              }
                            : undefined
                        }
                        onClick={() => {
                          if (brushCategoryId) {
                            const brushCat = categoryMap.get(brushCategoryId);
                            setCellAt(
                              { rowIndex, colIndex },
                              {
                                ...cell,
                                text: cell.text || brushCat?.name || '',
                                categoryId: brushCategoryId,
                              }
                            );
                          }
                          setSelected({ rowIndex, colIndex });
                        }}
                        onDoubleClick={() => {
                          setSelected({ rowIndex, colIndex });
                          window.setTimeout(() => cellInputRef.current?.focus(), 10);
                        }}
                        onMouseEnter={() => {
                          if (dragOrigin) setDragCurrent({ rowIndex, colIndex });
                        }}
                      >
                        <div className="routine-cell-content">
                          <span>{cell.text}</span>
                          {isNowCell && <span className="routine-now-tag">Agora</span>}
                          {isNowCell && cell.shortcutId &&
                            <LaunchButton item={appShortcuts.find(s => s.id === cell.shortcutId)} />}
                        </div>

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
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex-between flex-wrap">
        <button type="button" className="btn btn-sm" onClick={handleAddHourRow}>
          <Plus size={14} /> Adicionar linha de hora
        </button>
        <span className="muted" style={{ fontSize: '0.8rem' }}>
          Dica: clique duplo para editar rápido, use Ctrl+C / Ctrl+V ou arraste o quadradinho no canto da célula selecionada para preencher.
        </span>
      </div>

      {/* Modal de gerenciar categorias e cores */}
      {showCatModal && (
        <div className="modal-backdrop" onClick={() => setShowCatModal(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="flex-between" style={{ marginBottom: 14 }}>
              <h3 className="modal-title" style={{ margin: 0 }}>
                Categorias e cores da rotina
              </h3>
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
                    className="color-swatch-input"
                    value={sanitizeHexColor(cat.color, '#3b352d')}
                    onChange={(e) => handleUpdateCategory(cat, { color: e.target.value })}
                  />
                  <input
                    className="input"
                    value={cat.name}
                    onChange={(e) => handleUpdateCategory(cat, { name: e.target.value })}
                  />
                  <button
                    type="button"
                    className="btn btn-icon btn-danger"
                    title="Excluir categoria"
                    onClick={() => handleDeleteCategory(cat)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddCategory} className="flex-row">
              <input
                type="color"
                className="color-swatch-input"
                value={sanitizeHexColor(newCatColor, '#10b981')}
                onChange={(e) => setNewCatColor(e.target.value)}
              />
              <input
                className="input"
                placeholder="Nova categoria (ex.: Trabalho, Inglês...)"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
              />
              <button type="submit" className="btn btn-primary" aria-label="Adicionar categoria">
                <Plus size={14} />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
