import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Play,
  Plus,
  StickyNote,
  Sun,
  Timer,
} from 'lucide-react';
import { createEntityId } from '../../config/appInfo';
import { subscribeCollections } from '../../db/changes';
import { diaryRepository } from '../../services/diaryService';
import { computeFocusStats, listFocusSessions } from '../../services/focusStatsService';
import { loadHabits, loadRoutineState, saveHabit } from '../../services/habitsService';
import { listQuickNotes } from '../../services/quickNotesService';
import {
  loadWeekTasksWithRecurring,
  weeklyTasksRepository,
} from '../../services/weeklyService';
import { useApp } from '../../store/AppContext';
import { useFocus } from '../../store/FocusContext';
import type {
  HabitEntity,
  RoutineRow,
  TableRowEntity,
  WeeklyTaskEntity,
} from '../../types';
import {
  computeCurrentRoutineStatus,
  getTodayDayOfWeekKey,
} from '../../utils/habitUtils';
import { getTodayIso } from '../../utils/tableUtils';
import { getCurrentWeekKey } from '../../utils/weekUtils';

interface MyDayCardProps {
  upcomingRows: TableRowEntity[];
}

function formatTodayHeadingPt(): string {
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

/**
 * Painel "Meu Dia" na Página Inicial:
 * reúne em um único lugar tudo de hoje — Rotina atual/próxima, tarefas de hoje,
 * hábitos de hoje, compromissos de "O que vem por aí", foco do dia, Inbox e Diário.
 */
export const MyDayCard: React.FC<MyDayCardProps> = ({ upcomingRows }) => {
  const { setRoute, setQuickNotesOpen, toast } = useApp();
  const { config: focusConfig, statsRevision, setPanelOpen, startFocusOnTarget } = useFocus();

  const todayIso = getTodayIso();
  const todayWeekKey = getCurrentWeekKey();
  const todayDayKey = getTodayDayOfWeekKey();

  const [collapsed, setCollapsed] = useState(false);
  const [todayTasks, setTodayTasks] = useState<WeeklyTaskEntity[]>([]);
  const [habits, setHabits] = useState<HabitEntity[]>([]);
  const [routineRows, setRoutineRows] = useState<RoutineRow[]>([]);
  const [routineTableName, setRoutineTableName] = useState('Rotina diária');
  const [diaryWrittenToday, setDiaryWrittenToday] = useState(false);
  const [quickNotesCount, setQuickNotesCount] = useState(0);
  const [focusMinutesToday, setFocusMinutesToday] = useState(0);
  const [newTaskText, setNewTaskText] = useState('');
  const [clockTick, setClockTick] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadMyDayData = useCallback(async () => {
    try {
      const [weekState, habitsList, routineState, diaryToday, notesList, focusSessions] =
        await Promise.all([
          loadWeekTasksWithRecurring(todayWeekKey),
          loadHabits(),
          loadRoutineState(),
          diaryRepository.getById(todayIso),
          listQuickNotes(),
          listFocusSessions(),
        ]);

      setTodayTasks(weekState.tasks.filter((t) => t.day === todayDayKey));
      setHabits(habitsList);

      const activeTable =
        routineState.tables.find((t) => t.id === routineState.activeTableId) ||
        routineState.tables[0];
      setRoutineRows(activeTable?.rows || []);
      setRoutineTableName(activeTable?.name || 'Rotina diária');

      const hasDiaryContent = Boolean(
        diaryToday &&
          (diaryToday.mood !== null ||
            diaryToday.energy !== null ||
            diaryToday.blocks.some((b) => b.html.replace(/<[^>]+>/g, '').trim().length > 0))
      );
      setDiaryWrittenToday(hasDiaryContent);
      setQuickNotesCount(notesList.length);

      const stats = computeFocusStats(focusSessions, focusConfig.dailyGoalMinutes ?? 60, todayIso);
      setFocusMinutesToday(stats.todayMinutes);
    } catch (err) {
      console.error('Erro ao carregar Meu Dia:', err);
    } finally {
      setLoading(false);
    }
  }, [focusConfig.dailyGoalMinutes, todayDayKey, todayIso, todayWeekKey]);

  useEffect(() => {
    loadMyDayData();
  }, [loadMyDayData, statsRevision]);

  // Atualiza automaticamente quando coleções mudam (ex.: Inbox, Bandeja, Widget, outra aba)
  useEffect(() => {
    return subscribeCollections(() => {
      loadMyDayData();
    });
  }, [loadMyDayData]);

  // Atualiza o bloco atual da rotina a cada minuto
  useEffect(() => {
    const id = window.setInterval(() => setClockTick((t) => t + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const routineStatus = useMemo(
    () => computeCurrentRoutineStatus(routineRows, new Date()),
    // clockTick força recomputação a cada minuto
    [routineRows, clockTick]
  );

  const todayUpcoming = useMemo(() => {
    return upcomingRows.filter((row) => {
      const dateVal = String(row.values?.date || '');
      const reminderVal = row.reminderAt || '';
      return dateVal === todayIso || reminderVal.startsWith(todayIso);
    });
  }, [upcomingRows, todayIso]);

  const handleToggleTask = async (task: WeeklyTaskEntity) => {
    const updated: WeeklyTaskEntity = {
      ...task,
      done: !task.done,
      updatedAt: new Date().toISOString(),
    };
    const saved = await weeklyTasksRepository.save(updated);
    setTodayTasks((prev) => prev.map((t) => (t.id === saved.id ? saved : t)));
  };

  const handleQuickAddTodayTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskText.trim();
    if (!trimmed) return;
    const now = new Date().toISOString();
    const created = await weeklyTasksRepository.save({
      id: createEntityId('wtask'),
      weekKey: todayWeekKey,
      day: todayDayKey,
      text: trimmed,
      done: false,
      createdAt: now,
      updatedAt: now,
    });
    setTodayTasks((prev) => [...prev, created]);
    setNewTaskText('');
    toast('Tarefa adicionada para hoje.', 'success');
  };

  const handleToggleHabitToday = async (habit: HabitEntity) => {
    const alreadyDone = habit.completedDates.includes(todayIso);
    const nextDates = alreadyDone
      ? habit.completedDates.filter((d) => d !== todayIso)
      : [...habit.completedDates, todayIso];
    const saved = await saveHabit({
      ...habit,
      completedDates: nextDates,
      updatedAt: new Date().toISOString(),
    });
    setHabits((prev) => prev.map((h) => (h.id === saved.id ? saved : h)));
  };

  const doneTasksCount = todayTasks.filter((t) => t.done).length;
  const doneHabitsCount = habits.filter((h) => h.completedDates.includes(todayIso)).length;

  return (
    <section className="card my-day-card stack-md" aria-label="Meu Dia — resumo de hoje">
      <div className="flex-between flex-wrap">
        <div className="flex-row" style={{ gap: 10 }}>
          <span
            className="section-hub-icon"
            style={{ background: 'rgba(124, 106, 247, 0.18)', color: 'var(--accent)' }}
          >
            <Sun size={18} />
          </span>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.14rem' }}>Meu Dia</h2>
            <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.82rem' }}>
              {formatTodayHeadingPt()}
            </p>
          </div>
        </div>

        <div className="flex-row flex-wrap" style={{ gap: 6 }}>
          <button
            type="button"
            className="filter-chip"
            onClick={() => setPanelOpen(true)}
            title="Abrir Modo Foco / Estatísticas"
          >
            <Timer size={12} /> Foco hoje: {focusMinutesToday}m
          </button>
          <button
            type="button"
            className="filter-chip"
            onClick={() => setQuickNotesOpen(true)}
            title="Abrir Inbox / Notas rápidas (Ctrl+N)"
          >
            <StickyNote size={12} /> Inbox ({quickNotesCount})
          </button>
          <button
            type="button"
            className={`filter-chip ${diaryWrittenToday ? 'active' : ''}`}
            onClick={() => setRoute('diary')}
          >
            <BookOpen size={12} /> Diário: {diaryWrittenToday ? 'Registrado' : 'Escrever'}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expandir Meu Dia' : 'Recolher Meu Dia'}
            title={collapsed ? 'Expandir Meu Dia' : 'Recolher Meu Dia'}
          >
            {collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          </button>
        </div>
      </div>

      {!collapsed &&
        (loading ? (
          <div className="muted" style={{ fontSize: '0.85rem' }}>
            Preparando o resumo de hoje...
          </div>
        ) : (
          <div className="my-day-grid">
            {/* 1. Rotina agora e próxima */}
            <div className="my-day-pane stack-sm">
              <div className="flex-between">
                <span className="my-day-pane-title flex-row" style={{ gap: 5 }}>
                  <Clock size={14} style={{ color: 'var(--accent)' }} /> Agora na rotina
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ padding: '2px 6px', fontSize: '0.76rem' }}
                  onClick={() => setRoute('habits')}
                >
                  Rotina <ArrowRight size={12} />
                </button>
              </div>

              {routineStatus.currentActivity ? (
                <div className="my-day-routine-now">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="muted" style={{ fontSize: '0.73rem' }}>
                      {routineStatus.currentTimeLabel} • {routineTableName}
                    </div>
                    <strong style={{ fontSize: '0.94rem' }}>{routineStatus.currentActivity}</strong>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() =>
                      startFocusOnTarget({
                        kind: 'routine',
                        id: `myday:${routineStatus.currentTimeLabel}`,
                        label: `${routineStatus.currentTimeLabel} — ${routineStatus.currentActivity}`,
                        detail: routineTableName,
                      })
                    }
                    title="Iniciar Pomodoro para esta atividade"
                  >
                    <Play size={12} /> Focar
                  </button>
                </div>
              ) : (
                <div className="muted" style={{ fontSize: '0.82rem' }}>
                  Nenhuma atividade marcada para este horário.
                </div>
              )}

              {routineStatus.nextActivity && (
                <div className="muted" style={{ fontSize: '0.78rem' }}>
                  Próxima: <strong>{routineStatus.nextTimeLabel}</strong> —{' '}
                  {routineStatus.nextActivity}
                </div>
              )}
            </div>

            {/* 2. Tarefas de hoje (Planejamento semanal) */}
            <div className="my-day-pane stack-sm">
              <div className="flex-between">
                <span className="my-day-pane-title flex-row" style={{ gap: 5 }}>
                  <CheckSquare size={14} style={{ color: '#818cf8' }} /> Tarefas de hoje (
                  {doneTasksCount}/{todayTasks.length})
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ padding: '2px 6px', fontSize: '0.76rem' }}
                  onClick={() => setRoute('weekly')}
                >
                  Semana <ArrowRight size={12} />
                </button>
              </div>

              {todayTasks.length === 0 ? (
                <div className="muted" style={{ fontSize: '0.82rem' }}>
                  Nenhuma tarefa planejada para hoje.
                </div>
              ) : (
                <div className="stack-sm" style={{ gap: 5 }}>
                  {todayTasks.slice(0, 6).map((task) => (
                    <label
                      key={task.id}
                      className={`my-day-task-item ${task.done ? 'is-done' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={task.done}
                        onChange={() => handleToggleTask(task)}
                      />
                      <span>{task.text}</span>
                    </label>
                  ))}
                  {todayTasks.length > 6 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ alignSelf: 'flex-start', padding: '2px 6px', fontSize: '0.76rem' }}
                      onClick={() => setRoute('weekly')}
                    >
                      +{todayTasks.length - 6} tarefa(s) no Planejamento semanal
                    </button>
                  )}
                </div>
              )}

              <form className="flex-row" style={{ gap: 6, marginTop: 2 }} onSubmit={handleQuickAddTodayTask}>
                <input
                  type="text"
                  className="input"
                  style={{ padding: '5px 8px', fontSize: '0.82rem' }}
                  placeholder="+ Adicionar tarefa para hoje..."
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn btn-sm"
                  disabled={!newTaskText.trim()}
                  aria-label="Adicionar tarefa de hoje"
                >
                  <Plus size={13} />
                </button>
              </form>
            </div>

            {/* 3. Hábitos de hoje */}
            <div className="my-day-pane stack-sm">
              <div className="flex-between">
                <span className="my-day-pane-title flex-row" style={{ gap: 5 }}>
                  <Flame size={14} style={{ color: '#f97316' }} /> Hábitos ({doneHabitsCount}/
                  {habits.length})
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ padding: '2px 6px', fontSize: '0.76rem' }}
                  onClick={() => setRoute('habits')}
                >
                  Ver todos <ArrowRight size={12} />
                </button>
              </div>

              {habits.length === 0 ? (
                <div className="muted" style={{ fontSize: '0.82rem' }}>
                  Nenhum hábito criado ainda.
                </div>
              ) : (
                <div className="flex-row flex-wrap" style={{ gap: 6 }}>
                  {habits.map((habit) => {
                    const done = habit.completedDates.includes(todayIso);
                    return (
                      <button
                        key={habit.id}
                        type="button"
                        className={`my-day-habit-chip ${done ? 'is-done' : ''}`}
                        style={
                          done
                            ? {
                                borderColor: habit.color,
                                background: `${habit.color}26`,
                              }
                            : undefined
                        }
                        onClick={() => handleToggleHabitToday(habit)}
                      >
                        <span
                          className="my-day-habit-dot"
                          style={{ background: habit.color }}
                        >
                          {done && <Check size={10} color="#fff" />}
                        </span>
                        <span>{habit.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 4. Compromissos de hoje ("O que vem por aí") */}
            <div className="my-day-pane stack-sm">
              <div className="flex-between">
                <span className="my-day-pane-title flex-row" style={{ gap: 5 }}>
                  <CalendarClock size={14} style={{ color: '#fbbf24' }} /> Hoje em "O que vem por
                  aí"
                </span>
                <span className="muted" style={{ fontSize: '0.75rem' }}>
                  {todayUpcoming.length}
                </span>
              </div>

              {todayUpcoming.length === 0 ? (
                <div className="muted" style={{ fontSize: '0.82rem' }}>
                  Nenhum evento ou lembrete marcado para hoje.
                </div>
              ) : (
                <div className="stack-sm" style={{ gap: 6 }}>
                  {todayUpcoming.slice(0, 5).map((row) => (
                    <div key={row.id} className="my-day-upcoming-row">
                      <strong style={{ fontSize: '0.84rem' }}>
                        {String(row.values?.name || 'Compromisso sem título')}
                      </strong>
                      {row.reminderAt && (
                        <span className="muted" style={{ fontSize: '0.74rem' }}>
                          {row.reminderAt.slice(11, 16)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
    </section>
  );
};
