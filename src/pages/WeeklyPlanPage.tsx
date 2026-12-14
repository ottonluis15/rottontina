import { useSearchAnchor } from '../search/useSearchAnchor';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  History,
  LayoutTemplate,
  Plus,
  Repeat,
  Timer,
  Trash2,
} from 'lucide-react';
import { createEntityId } from '../config/appInfo';
import { RoutineWorkspace } from '../components/habits/RoutineWorkspace';
import { RecurringTasksModal } from '../components/weekly/RecurringTasksModal';
import { WeeklyTemplatesModal } from '../components/weekly/WeeklyTemplatesModal';
import { WeeklyHistoryView } from '../components/weekly/WeeklyHistoryView';
import {
  applyWeeklyTemplate,
  archiveWeekSnapshot,
  createRecurringRuleAndMaterialize,
  listArchivedWeeks,
  listWeeklyTemplates,
  loadWeekTasksWithRecurring,
  saveRecurringRule,
  saveWeekAsTemplate,
  saveWeeklyTask,
  WEEKLY_ARCHIVES_COLLECTION,
  WEEKLY_RECURRING_COLLECTION,
  WEEKLY_TASKS_COLLECTION,
  WEEKLY_TEMPLATES_COLLECTION,
} from '../services/weeklyService';
import { useApp } from '../store/AppContext';
import { useFocus } from '../store/FocusContext';
import type {
  DayOfWeekKey,
  RecurringWeeklyRule,
  WeeklyArchiveEntity,
  WeeklyTaskEntity,
  WeeklyTemplateEntity,
} from '../types';
import { getTodayIso } from '../utils/tableUtils';
import {
  formatWeekRangeLabel,
  getCurrentWeekKey,
  getDateForWeekDay,
  shiftWeekKey,
  WEEK_DAYS,
} from '../utils/weekUtils';

type WeeklyTab = 'planejamento' | 'historico' | 'rotina';

export const WeeklyPlanPage: React.FC = () => {
  const { removeEntity, toast, searchTarget } = useApp();
  const anchor = useSearchAnchor();
  const { startFocusOnTarget } = useFocus();

  const currentWeekKey = getCurrentWeekKey();
  const todayIso = getTodayIso();

  const [activeTab, setActiveTab] = useState<WeeklyTab>(searchTarget?.archiveId ? 'historico' : 'planejamento');
  const [weekKey, setWeekKey] = useState<string>(searchTarget?.weekKey ?? currentWeekKey);
  const [tasks, setTasks] = useState<WeeklyTaskEntity[]>([]);
  const [rules, setRules] = useState<RecurringWeeklyRule[]>([]);
  const [archives, setArchives] = useState<WeeklyArchiveEntity[]>([]);
  const [templates, setTemplates] = useState<WeeklyTemplateEntity[]>([]);
  const [loading, setLoading] = useState(true);

  const [drafts, setDrafts] = useState<Partial<Record<DayOfWeekKey, string>>>({});
  const [templatesModalOpen, setTemplatesModalOpen] = useState(false);
  const [recurringModal, setRecurringModal] = useState<{
    open: boolean;
    initialText?: string;
    initialDay?: DayOfWeekKey;
  }>({ open: false });

  const reloadWeek = useCallback(async (targetWeek: string) => {
    setLoading(true);
    try {
      const [{ tasks: loadedTasks, rules: loadedRules }, loadedArchives, loadedTemplates] =
        await Promise.all([
          loadWeekTasksWithRecurring(targetWeek),
          listArchivedWeeks(),
          listWeeklyTemplates(),
        ]);
      setTasks(loadedTasks);
      setRules(loadedRules);
      setArchives(loadedArchives);
      setTemplates(loadedTemplates);
    } catch (err) {
      console.error('Erro ao carregar planejamento semanal:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reloadWeek(weekKey);
  }, [weekKey, reloadWeek]);

  const weekStats = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.done).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, pct };
  }, [tasks]);

  const activeRulesCount = useMemo(() => rules.filter((r) => r.active).length, [rules]);

  // ---------- Operações nas tarefas do dia ----------

  const handleAddTask = async (day: DayOfWeekKey) => {
    const text = (drafts[day] || '').trim();
    if (!text) return;
    const now = new Date().toISOString();
    const created = await saveWeeklyTask({
      id: createEntityId('wtask'),
      weekKey,
      day,
      text,
      done: false,
      recurringRuleId: null,
      createdAt: now,
      updatedAt: now,
    });
    setTasks((prev) => [...prev, created]);
    setDrafts((prev) => ({ ...prev, [day]: '' }));
  };

  const handleToggleTask = (task: WeeklyTaskEntity) => {
    const updated: WeeklyTaskEntity = {
      ...task,
      done: !task.done,
      updatedAt: new Date().toISOString(),
    };
    setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
    saveWeeklyTask(updated).catch((err) => console.error('Erro ao concluir tarefa:', err));
  };

  const handleEditTaskText = (task: WeeklyTaskEntity, text: string) => {
    const updated: WeeklyTaskEntity = {
      ...task,
      text,
      updatedAt: new Date().toISOString(),
    };
    setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
    saveWeeklyTask(updated).catch((err) => console.error('Erro ao editar tarefa:', err));
  };

  const handleDeleteTask = async (task: WeeklyTaskEntity) => {
    await removeEntity<WeeklyTaskEntity>({
      collection: WEEKLY_TASKS_COLLECTION,
      id: task.id,
      label: task.text || 'Tarefa sem título',
      onDeleted: () => {
        setTasks((prev) => prev.filter((t) => t.id !== task.id));
      },
    });
  };

  // ---------- Arquivar semana em 1 clique + Histórico ----------

  const handleArchiveWeekOneClick = async () => {
    if (tasks.length === 0) {
      toast('Adicione ao menos uma tarefa antes de arquivar esta semana.', 'warning');
      return;
    }
    const archived = await archiveWeekSnapshot(weekKey, tasks);
    setArchives((prev) => [archived, ...prev]);
    setTasks([]);
    toast(`Semana ${archived.rangeLabel} arquivada no histórico!`, 'success');
  };

  const handleDeleteArchive = async (archive: WeeklyArchiveEntity) => {
    await removeEntity<WeeklyArchiveEntity>({
      collection: WEEKLY_ARCHIVES_COLLECTION,
      id: archive.id,
      label: `Semana ${archive.rangeLabel}`,
      description: 'Este registro será removido permanentemente do histórico de semanas.',
      onDeleted: () => {
        setArchives((prev) => prev.filter((a) => a.id !== archive.id));
      },
    });
  };

  // ---------- Tarefas recorrentes ----------

  const handleCreateRule = async (text: string, days: DayOfWeekKey[]) => {
    const { rule, generatedTasks } = await createRecurringRuleAndMaterialize({
      text,
      days,
      startWeekKey: weekKey,
    });
    setRules((prev) => [...prev, rule]);
    setTasks((prev) => [...prev, ...generatedTasks]);
    toast(`Recorrência "${rule.text}" criada e aplicada aos dias selecionados.`, 'success');
  };

  const handleUpdateRule = async (nextRule: RecurringWeeklyRule) => {
    const saved = await saveRecurringRule(nextRule);
    setRules((prev) => prev.map((r) => (r.id === saved.id ? saved : r)));
  };

  const handleDeleteRule = async (rule: RecurringWeeklyRule) => {
    await removeEntity<RecurringWeeklyRule>({
      collection: WEEKLY_RECURRING_COLLECTION,
      id: rule.id,
      label: rule.text,
      description:
        'A regra recorrente deixará de gerar novas tarefas nas próximas semanas (tarefas já criadas na semana atual serão mantidas).',
      onDeleted: () => {
        setRules((prev) => prev.filter((r) => r.id !== rule.id));
      },
    });
  };

  // ---------- Templates de Planejamento semanal ----------

  const handleSaveCurrentAsTemplate = async (name: string) => {
    const saved = await saveWeekAsTemplate(name, tasks);
    setTemplates((prev) =>
      [...prev, saved].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    );
    toast(`Template "${saved.name}" salvo com ${saved.tasks.length} tarefa(s).`, 'success');
  };

  const handleApplyTemplate = async (template: WeeklyTemplateEntity) => {
    const created = await applyWeeklyTemplate(template, weekKey, tasks);
    if (created.length > 0) {
      setTasks((prev) => [...prev, ...created]);
      toast(
        `Template "${template.name}" aplicado (${created.length} tarefa${
          created.length === 1 ? '' : 's'
        } adicionada${created.length === 1 ? '' : 's'}).`,
        'success'
      );
    } else {
      toast('Todas as tarefas deste template já existem nesta semana.', 'info');
    }
    setTemplatesModalOpen(false);
  };

  const handleDeleteTemplate = async (template: WeeklyTemplateEntity) => {
    await removeEntity<WeeklyTemplateEntity>({
      collection: WEEKLY_TEMPLATES_COLLECTION,
      id: template.id,
      label: template.name,
      onDeleted: () => {
        setTemplates((prev) => prev.filter((t) => t.id !== template.id));
      },
    });
  };

  const isCurrentWeek = weekKey === currentWeekKey;
  const weekRangeLabel = formatWeekRangeLabel(weekKey);

  return (
    <div className="page-container wide page-enter stack-md">
      {/* Cabeçalho e abas principais da seção */}
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Planejamento semanal</h1>
          <p className="page-subtitle">
            Organize as tarefas dos 7 dias da semana, configure recorrências e acompanhe o histórico.
          </p>
        </div>

        <div className="segmented-control" role="tablist" aria-label="Abas do planejamento semanal">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'planejamento'}
            className={`segmented-btn ${activeTab === 'planejamento' ? 'active' : ''}`}
            onClick={() => setActiveTab('planejamento')}
          >
            <CalendarDays size={14} /> Planejamento
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'historico'}
            className={`segmented-btn ${activeTab === 'historico' ? 'active' : ''}`}
            onClick={() => setActiveTab('historico')}
          >
            <History size={14} /> Histórico ({archives.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rotina'}
            className={`segmented-btn ${activeTab === 'rotina' ? 'active' : ''}`}
            onClick={() => setActiveTab('rotina')}
          >
            <Clock size={14} /> Rotina
          </button>
        </div>
      </div>

      {/* ABA 1: PLANEJAMENTO SEMANAL */}
      {activeTab === 'planejamento' && (
        <div className="stack-md">
          {/* Navegação entre semanas + Recorrentes + Arquivar semana em 1 clique */}
          <div className="card flex-between flex-wrap" style={{ padding: '12px 16px' }}>
            <div className="flex-row flex-wrap">
              <button
                type="button"
                className="btn btn-icon btn-sm"
                title="Semana anterior"
                aria-label="Semana anterior"
                onClick={() => setWeekKey((w) => shiftWeekKey(w, -1))}
              >
                <ChevronLeft size={16} />
              </button>

              <div className="flex-row" style={{ gap: 8 }}>
                <strong style={{ fontSize: '0.96rem' }}>{weekRangeLabel}</strong>
                {isCurrentWeek && <span className="today-badge">Semana atual</span>}
              </div>

              <button
                type="button"
                className="btn btn-icon btn-sm"
                title="Próxima semana"
                aria-label="Próxima semana"
                onClick={() => setWeekKey((w) => shiftWeekKey(w, 1))}
              >
                <ChevronRight size={16} />
              </button>

              {!isCurrentWeek && (
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => setWeekKey(currentWeekKey)}
                >
                  Semana atual
                </button>
              )}
            </div>

            <div className="flex-row flex-wrap">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setTemplatesModalOpen(true)}
                title="Salvar semana atual como modelo ou aplicar um template salvo"
              >
                <LayoutTemplate size={14} /> Templates ({templates.length})
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setRecurringModal({ open: true })}
              >
                <Repeat size={14} /> Recorrentes ({activeRulesCount})
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={handleArchiveWeekOneClick}
                title="Salva o snapshot desta semana no histórico em um clique"
              >
                <Archive size={14} /> Arquivar semana
              </button>
            </div>
          </div>

          {/* Barra de progresso semanal */}
          <div className="card" style={{ padding: '12px 16px' }}>
            <div className="flex-between" style={{ fontSize: '0.84rem', marginBottom: 6 }}>
              <span>
                Progresso da semana: <strong>{weekStats.done}</strong> de{' '}
                <strong>{weekStats.total}</strong> tarefas concluídas
              </span>
              <strong style={{ color: 'var(--accent)' }}>{weekStats.pct}%</strong>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${weekStats.pct}%` }} />
            </div>
          </div>

          {/* Quadro dos 7 dias em duas linhas com cards amplos (Seg-Qui / Sex-Dom) */}
          {loading ? (
            <div className="placeholder-box" style={{ padding: 32 }}>
              <span className="muted">Carregando tarefas da semana...</span>
            </div>
          ) : (
            <div className="weekly-board">
              {[WEEK_DAYS.slice(0, 4), WEEK_DAYS.slice(4)].map((rowDays, rowIdx) => (
                <div
                  key={rowIdx}
                  className={
                    rowIdx === 0 ? 'weekly-row weekly-row-top' : 'weekly-row weekly-row-bottom'
                  }
                >
                  {rowDays.map((day) => {
                    const dayTasks = tasks.filter((t) => t.day === day.key);
                    const doneCount = dayTasks.filter((t) => t.done).length;
                    const { iso, shortBr } = getDateForWeekDay(weekKey, day.offsetFromMonday);
                    const isToday = iso === todayIso;

                    return (
                      <div
                        key={day.key}
                        className={`weekly-column ${isToday ? 'weekly-today' : ''}`}
                      >
                        <div className="weekly-column-header">
                          <div className="flex-row" style={{ gap: 8 }}>
                            <span>{day.label}</span>
                            <span className="muted" style={{ fontSize: '0.78rem', fontWeight: 500 }}>
                              {shortBr}
                            </span>
                            {isToday && <span className="today-badge">Hoje</span>}
                          </div>
                          <span className="muted" style={{ fontSize: '0.8rem' }}>
                            {doneCount}/{dayTasks.length}
                          </span>
                        </div>

                        <div className="weekly-tasks">
                          {dayTasks.map((task) => (
                            <div
                              key={task.id}
                              {...anchor(task.id)}
                              className={`weekly-task-item ${task.done ? 'done' : ''}`}
                            >
                              <input
                                type="checkbox"
                                checked={task.done}
                                onChange={() => handleToggleTask(task)}
                                style={{
                                  marginTop: 4,
                                  width: 16,
                                  height: 16,
                                  accentColor: 'var(--accent)',
                                  cursor: 'pointer',
                                  flexShrink: 0,
                                }}
                              />
                              <input
                                className="table-cell-input task-text"
                                style={{ padding: '2px 5px', fontSize: '0.92rem' }}
                                value={task.text}
                                onChange={(e) => handleEditTaskText(task, e.target.value)}
                              />
                              {task.recurringRuleId && (
                                <span
                                  title="Tarefa recorrente (repete toda semana)"
                                  style={{ marginTop: 4, color: 'var(--accent)', flexShrink: 0 }}
                                >
                                  <Repeat size={13} />
                                </span>
                              )}
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon"
                                style={{ width: 26, height: 26, padding: 3 }}
                                onClick={() =>
                                  startFocusOnTarget({
                                    kind: 'weekly',
                                    id: task.id,
                                    label: task.text || 'Tarefa semanal',
                                    detail: `Planejamento (${day.short})`,
                                  })
                                }
                                title="Iniciar Modo Foco nesta tarefa"
                              >
                                <Timer size={13} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon"
                                style={{ width: 26, height: 26, padding: 3 }}
                                onClick={() => handleDeleteTask(task)}
                                title="Remover tarefa"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          ))}

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              handleAddTask(day.key);
                            }}
                            className="flex-row"
                            style={{ marginTop: 'auto', paddingTop: 10 }}
                          >
                            <input
                              className="input"
                              style={{ padding: '8px 10px', fontSize: '0.88rem' }}
                              placeholder="+ Nova tarefa..."
                              value={drafts[day.key] || ''}
                              onChange={(e) =>
                                setDrafts((prev) => ({ ...prev, [day.key]: e.target.value }))
                              }
                            />
                            <button
                              type="button"
                              className="btn btn-icon"
                              title="Repetir esta tarefa toda semana"
                              onClick={() =>
                                setRecurringModal({
                                  open: true,
                                  initialText: (drafts[day.key] || '').trim(),
                                  initialDay: day.key,
                                })
                              }
                            >
                              <Repeat size={14} />
                            </button>
                            <button
                              type="submit"
                              className="btn btn-icon btn-primary"
                              aria-label="Adicionar tarefa"
                              title="Adicionar tarefa"
                            >
                              <Plus size={15} />
                            </button>
                          </form>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ABA 2: HISTÓRICO DE SEMANAS ARQUIVADAS */}
      {activeTab === 'historico' && (
        <WeeklyHistoryView archives={archives} onDeleteArchive={handleDeleteArchive} />
      )}

      {/* ABA 3: ROTINA (conectada diretamente à Rotina diária da Etapa 4) */}
      {activeTab === 'rotina' && <RoutineWorkspace />}

      {/* Modal de Templates de Semana */}
      <WeeklyTemplatesModal
        open={templatesModalOpen}
        weekRangeLabel={weekRangeLabel}
        currentTasks={tasks}
        templates={templates}
        onClose={() => setTemplatesModalOpen(false)}
        onSaveCurrentAsTemplate={handleSaveCurrentAsTemplate}
        onApplyTemplate={handleApplyTemplate}
        onDeleteTemplate={handleDeleteTemplate}
      />

      {/* Modal de Tarefas Recorrentes */}
      <RecurringTasksModal
        open={recurringModal.open}
        initialText={recurringModal.initialText}
        initialDay={recurringModal.initialDay}
        rules={rules}
        onClose={() => setRecurringModal({ open: false })}
        onCreateRule={handleCreateRule}
        onUpdateRule={handleUpdateRule}
        onDeleteRule={handleDeleteRule}
      />
    </div>
  );
};
