import React, { useEffect, useState } from 'react';
import { CalendarDays, CheckCheck, Clock, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { createId, DAYS_OF_WEEK } from '../data/defaults';
import type { DayOfWeekKey } from '../types';
import { RoutinePage } from './RoutinePage';

interface WeeklyPlanPageProps {
  initialTab?: 'planejamento' | 'rotina';
}

export const WeeklyPlanPage: React.FC<WeeklyPlanPageProps> = ({ initialTab = 'planejamento' }) => {
  const { data, updateData, confirm, toast } = useApp();
  const [activeTab, setActiveTab] = useState<'planejamento' | 'rotina'>(initialTab);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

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
    const ok = await confirm({
      title: 'Limpar tarefas concluídas',
      description: 'Todas as tarefas marcadas como concluídas nos 7 dias serão removidas.',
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
    <div className="page-container wide">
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
        <div className="weekly-board">
          {DAYS_OF_WEEK.map((day) => {
            const tasks = data.weeklyPlan.days[day.key] || [];
            const doneCount = tasks.filter((t) => t.done).length;
            return (
              <div key={day.key} className="weekly-column">
                <div className="weekly-column-header">
                  <span>{day.label}</span>
                  <span className="muted" style={{ fontSize: '0.78rem' }}>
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
                        style={{ marginTop: 3, accentColor: 'var(--accent)', cursor: 'pointer' }}
                      />
                      <input
                        className="table-cell-input task-text"
                        style={{ padding: '1px 4px', fontSize: '0.88rem' }}
                        value={task.text}
                        onChange={(e) => editTaskText(day.key, task.id, e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        style={{ width: 22, height: 22, padding: 2 }}
                        onClick={() => deleteTask(day.key, task.id)}
                        title="Remover tarefa"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      addTask(day.key);
                    }}
                    className="flex-row"
                    style={{ marginTop: 'auto', paddingTop: 6 }}
                  >
                    <input
                      className="input"
                      style={{ padding: '6px 8px', fontSize: '0.84rem' }}
                      placeholder="+ Nova tarefa..."
                      value={drafts[day.key] || ''}
                      onChange={(e) => setDrafts((prev) => ({ ...prev, [day.key]: e.target.value }))}
                    />
                    <button type="submit" className="btn btn-icon btn-sm btn-primary" aria-label="Adicionar">
                      <Plus size={14} />
                    </button>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
