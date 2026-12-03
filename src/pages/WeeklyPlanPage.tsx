import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCheck, Clock, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { createId, DAYS_OF_WEEK } from '../data/defaults';
import { getTodayWeekdayKey } from '../utils/format';
import type { DayOfWeekKey } from '../types';
import { RoutinePage } from './RoutinePage';

interface WeeklyPlanPageProps {
  initialTab?: 'planejamento' | 'rotina';
}

export const WeeklyPlanPage: React.FC<WeeklyPlanPageProps> = ({ initialTab = 'planejamento' }) => {
  const { data, updateData, confirm, toast } = useApp();
  const [activeTab, setActiveTab] = useState<'planejamento' | 'rotina'>(initialTab);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const todayKey = getTodayWeekdayKey();

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const weekStats = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const d of DAYS_OF_WEEK) {
      const list = data.weeklyPlan.days[d.key] || [];
      total += list.length;
      done += list.filter((t) => t.done).length;
    }
    return { total, done, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
  }, [data.weeklyPlan.days]);

  const addTask = (day: DayOfWeekKey) => {
    const text = (drafts[day] || '').trim();
    if (!text) return;
    updateData((prev) => ({
      ...prev,
      weeklyPlan: {
        days: {
          ...prev.weeklyPlan.days,
          [day]: [...prev.weeklyPlan.days[day], { id: createId('wt'), text, done: false }],
        },
      },
    }));
    setDrafts((prev) => ({ ...prev, [day]: '' }));
  };

  const toggleTask = (day: DayOfWeekKey, id: string) => {
    updateData((prev) => ({
      ...prev,
      weeklyPlan: {
        days: {
          ...prev.weeklyPlan.days,
          [day]: prev.weeklyPlan.days[day].map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
        },
      },
    }));
  };

  const editTaskText = (day: DayOfWeekKey, id: string, text: string) => {
    updateData((prev) => ({
      ...prev,
      weeklyPlan: {
        days: {
          ...prev.weeklyPlan.days,
          [day]: prev.weeklyPlan.days[day].map((t) => (t.id === id ? { ...t, text } : t)),
        },
      },
    }));
  };

  const deleteTask = async (day: DayOfWeekKey, id: string) => {
    const ok = await confirm({
      title: 'Remover tarefa',
      description: 'Deseja remover esta tarefa do planejamento semanal?',
      confirmLabel: 'Remover',
      danger: true,
    });
    if (!ok) return;
    updateData((prev) => ({
      ...prev,
      weeklyPlan: {
        days: {
          ...prev.weeklyPlan.days,
          [day]: prev.weeklyPlan.days[day].filter((t) => t.id !== id),
        },
      },
    }));
  };

  const clearCompletedWeek = async () => {
    if (weekStats.done === 0) {
      toast('Não há tarefas concluídas para limpar.', 'info');
      return;
    }
    const ok = await confirm({
      title: 'Limpar tarefas concluídas',
      description: `Remover ${weekStats.done} ${weekStats.done === 1 ? 'tarefa concluída' : 'tarefas concluídas'} dos 7 dias?`,
      confirmLabel: 'Limpar concluídas',
      danger: true,
    });
    if (!ok) return;
    updateData((prev) => {
      const nextDays = { ...prev.weeklyPlan.days };
      for (const d of DAYS_OF_WEEK) {
        nextDays[d.key] = nextDays[d.key].filter((t) => !t.done);
      }
      return { ...prev, weeklyPlan: { days: nextDays } };
    });
    toast('Tarefas concluídas removidas.', 'info');
  };

  return (
    <div className="page-container wide page-enter">
      <div className="page-header">
        <div>
          <h1 className="page-title">Planejamento semanal</h1>
          <p className="page-subtitle">
            Organize as tarefas dos 7 dias da semana e alterne rapidamente para sua Rotina diária.
          </p>
        </div>

        <div className="flex-row flex-wrap">
          <div className="segmented-control">
            <button
              type="button"
              className={`segmented-btn ${activeTab === 'planejamento' ? 'active' : ''}`}
              onClick={() => setActiveTab('planejamento')}
            >
              <CalendarDays size={14} /> Planejamento
            </button>
            <button
              type="button"
              className={`segmented-btn ${activeTab === 'rotina' ? 'active' : ''}`}
              onClick={() => setActiveTab('rotina')}
            >
              <Clock size={14} /> Rotina
            </button>
          </div>

          {activeTab === 'planejamento' && (
            <button type="button" className="btn btn-sm" onClick={clearCompletedWeek}>
              <CheckCheck size={14} /> Limpar concluídas
            </button>
          )}
        </div>
      </div>

      {activeTab === 'rotina' ? (
        <RoutinePage embedded />
      ) : (
        <div className="stack-md">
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

          <div className="weekly-board">
            {[DAYS_OF_WEEK.slice(0, 4), DAYS_OF_WEEK.slice(4)].map((rowDays, rowIdx) => (
              <div
                key={rowIdx}
                className={rowIdx === 0 ? 'weekly-row weekly-row-top' : 'weekly-row weekly-row-bottom'}
              >
                {rowDays.map((day) => {
                  const tasks = data.weeklyPlan.days[day.key] || [];
                  const doneCount = tasks.filter((t) => t.done).length;
                  const isToday = day.key === todayKey;

                  return (
                    <div
                      key={day.key}
                      className={`weekly-column ${isToday ? 'weekly-today' : ''}`}
                    >
                      <div className="weekly-column-header">
                        <span className="flex-row" style={{ gap: 8 }}>
                          <span>{day.label}</span>
                          {isToday && <span className="today-badge">Hoje</span>}
                        </span>
                        <span className="muted" style={{ fontSize: '0.82rem' }}>
                          {doneCount}/{tasks.length}
                        </span>
                      </div>

                      <div className="weekly-tasks">
                        {tasks.map((task) => (
                          <div key={task.id} className={`weekly-task-item ${task.done ? 'done' : ''}`}>
                            <input
                              type="checkbox"
                              checked={task.done}
                              onChange={() => toggleTask(day.key, task.id)}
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
                              onChange={(e) => editTaskText(day.key, task.id, e.target.value)}
                            />
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon"
                              style={{ width: 26, height: 26, padding: 3 }}
                              onClick={() => deleteTask(day.key, task.id)}
                              title="Remover tarefa"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        ))}

                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            addTask(day.key);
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
                            type="submit"
                            className="btn btn-icon btn-primary"
                            aria-label="Adicionar"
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
        </div>
      )}
    </div>
  );
};
