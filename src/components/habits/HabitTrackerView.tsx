import { LaunchButton, ShortcutBinding, useShortcuts } from '../shortcuts/AppShortcuts';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Plus,
  Trash2,
  Trophy,
} from 'lucide-react';
import { createEntityId } from '../../config/appInfo';
import { HABITS_COLLECTION, loadHabits, saveHabit } from '../../services/habitsService';
import { sanitizeHexColor, useApp } from '../../store/AppContext';
import type { HabitEntity } from '../../types';
import { buildMonthHeatmapDays, computeHabitStreaks } from '../../utils/habitUtils';
import { getMonthLabelPt, getTodayIso, TAG_PRESET_COLORS } from '../../utils/tableUtils';

const WEEKDAY_HEADERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

/**
 * Rastreador de hábitos com mapa de calor mensal estilo GitHub,
 * marcação diária por clique, sequência atual (streak) e recorde por hábito.
 */
export const HabitTrackerView: React.FC = () => {
  const { removeEntity, toast } = useApp();
  const todayIso = getTodayIso();

  const [habits, setHabits] = useState<HabitEntity[]>([]);
  const appShortcuts = useShortcuts();
  const [loading, setLoading] = useState(true);
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitColor, setNewHabitColor] = useState(TAG_PRESET_COLORS[3]);

  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  useEffect(() => {
    let active = true;
    loadHabits()
      .then((list) => {
        if (active) setHabits(list);
      })
      .catch((err) => console.error('Erro ao carregar hábitos:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(()=>{
    const refresh=(e:Event)=>{
      const habit=(e as CustomEvent<HabitEntity>).detail;
      setHabits(list=>list.map(h=>h.id===habit.id?habit:h));
    };
    window.addEventListener('rottontina-habit',refresh);
    return ()=>window.removeEventListener('rottontina-habit',refresh);
  },[]);

  const monthCells = useMemo(
    () => buildMonthHeatmapDays(monthCursor.year, monthCursor.month),
    [monthCursor.year, monthCursor.month]
  );

  const monthPrefix = `${monthCursor.year}-${String(monthCursor.month + 1).padStart(2, '0')}`;

  // Mapa consolidado de intensidade (quantos hábitos foram feitos em cada dia do mês)
  const consolidatedCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const h of habits) {
      for (const iso of h.completedDates) {
        if (iso.startsWith(monthPrefix)) {
          map.set(iso, (map.get(iso) || 0) + 1);
        }
      }
    }
    return map;
  }, [habits, monthPrefix]);

  const shiftMonth = (delta: number) => {
    setMonthCursor((prev) => {
      const dt = new Date(prev.year, prev.month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });
  };

  const handleAddHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newHabitName.trim();
    if (!trimmed) return;
    const now = new Date().toISOString();
    const created = await saveHabit({
      id: createEntityId('hab'),
      name: trimmed,
      color: newHabitColor,
      completedDates: [],
      createdAt: now,
      updatedAt: now,
    });
    setHabits((prev) => [...prev, created]);
    setNewHabitName('');
    toast(`Hábito "${created.name}" adicionado.`, 'success');
  };

  const handleUpdateHabit = (habit: HabitEntity, patch: Partial<HabitEntity>) => {
    const updated: HabitEntity = {
      ...habit,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    setHabits((prev) => prev.map((h) => (h.id === habit.id ? updated : h)));
    saveHabit(updated).catch((err) => console.error('Erro ao salvar hábito:', err));
  };

  const handleToggleDate = (habit: HabitEntity, isoDate: string) => {
    const exists = habit.completedDates.includes(isoDate);
    const nextDates = exists
      ? habit.completedDates.filter((d) => d !== isoDate)
      : [...habit.completedDates, isoDate].sort();
    handleUpdateHabit(habit, { completedDates: nextDates });
  };

  const handleDeleteHabit = async (habit: HabitEntity) => {
    await removeEntity<HabitEntity>({
      collection: HABITS_COLLECTION,
      id: habit.id,
      label: habit.name,
      description: 'Todo o histórico e a sequência (streak) deste hábito serão removidos.',
      onDeleted: () => {
        setHabits((prev) => prev.filter((h) => h.id !== habit.id));
      },
    });
  };

  const getIntensityLevel = (count: number, totalHabits: number): number => {
    if (count <= 0 || totalHabits <= 0) return 0;
    const ratio = count / totalHabits;
    if (ratio >= 0.99) return 4;
    if (ratio >= 0.66) return 3;
    if (ratio >= 0.34) return 2;
    return 1;
  };

  if (loading) {
    return (
      <div className="placeholder-box" style={{ padding: 32 }}>
        <span className="muted">Carregando rastreador de hábitos...</span>
      </div>
    );
  }

  return (
    <div className="stack-lg">
      {/* Cabeçalho mensal + Mapa de calor consolidado (estilo GitHub) */}
      <div className="card stack-md">
        <div className="flex-between flex-wrap">
          <div>
            <h2 style={{ margin: 0, fontSize: '1.12rem' }}>
              Mapa de calor mensal — {getMonthLabelPt(monthCursor.month)} de {monthCursor.year}
            </h2>
            <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.84rem' }}>
              Intensidade diária considerando todos os {habits.length}{' '}
              {habits.length === 1 ? 'hábito ativo' : 'hábitos ativos'}.
            </p>
          </div>

          <div className="flex-row">
            <button
              type="button"
              className="btn btn-icon btn-sm"
              aria-label="Mês anterior"
              onClick={() => shiftMonth(-1)}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                const now = new Date();
                setMonthCursor({ year: now.getFullYear(), month: now.getMonth() });
              }}
            >
              Mês atual
            </button>
            <button
              type="button"
              className="btn btn-icon btn-sm"
              aria-label="Próximo mês"
              onClick={() => shiftMonth(1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="heatmap-consolidated-wrap">
          <div className="heatmap-weekdays">
            {WEEKDAY_HEADERS.map((lbl, idx) => (
              <span key={idx}>{lbl}</span>
            ))}
          </div>
          <div className="heatmap-grid-lg">
            {monthCells.map((cell, idx) => {
              if (!cell.iso || !cell.day) {
                return <div key={`empty_${idx}`} className="heatmap-cell-empty" />;
              }
              const count = consolidatedCounts.get(cell.iso) || 0;
              const level = getIntensityLevel(count, habits.length);
              const isToday = cell.iso === todayIso;
              return (
                <div
                  key={cell.iso}
                  className={`heatmap-cell level-${level} ${isToday ? 'is-today' : ''}`}
                  title={`${cell.day}/${monthCursor.month + 1}/${monthCursor.year}: ${count} de ${habits.length} hábitos concluídos`}
                >
                  <span>{cell.day}</span>
                </div>
              );
            })}
          </div>

          <div className="heatmap-legend">
            <span className="muted">Menos</span>
            {[0, 1, 2, 3, 4].map((lvl) => (
              <span key={lvl} className={`heatmap-legend-box level-${lvl}`} />
            ))}
            <span className="muted">Mais</span>
          </div>
        </div>
      </div>

      {/* Formulário para adicionar novo hábito */}
      <form onSubmit={handleAddHabit} className="card flex-row flex-wrap">
        <input
          type="color"
          className="color-swatch-input"
          value={sanitizeHexColor(newHabitColor, '#10b981')}
          onChange={(e) => setNewHabitColor(e.target.value)}
          title="Cor do hábito"
        />
        <input
          className="input"
          style={{ flex: 1, minWidth: 210 }}
          placeholder="Novo hábito (ex.: Beber 2L de água, Ler 20 min, Treinar...)"
          value={newHabitName}
          onChange={(e) => setNewHabitName(e.target.value)}
        />
        <button type="submit" className="btn btn-primary">
          <Plus size={15} /> Adicionar hábito
        </button>
      </form>

      {/* Cards individuais de cada hábito com heatmap mensal + streak + recorde */}
      {habits.length === 0 ? (
        <div className="placeholder-box">
          <span className="muted">
            Nenhum hábito cadastrado ainda. Adicione seu primeiro hábito acima!
          </span>
        </div>
      ) : (
        <div className="habits-cards-grid">
          {habits.map((habit) => {
            const stats = computeHabitStreaks(habit.completedDates, todayIso);
            const completedSet = new Set(habit.completedDates);
            const monthDoneCount = habit.completedDates.filter((d) =>
              d.startsWith(monthPrefix)
            ).length;

            return (
              <div key={habit.id} className="card stack-md">
                {/* Cabeçalho do hábito */}
                <div className="flex-between" style={{ gap: 8 }}>
                  <div className="flex-row" style={{ flex: 1, minWidth: 0 }}>
                    <input
                      type="color"
                      className="color-swatch-input"
                      style={{ width: 28, height: 28 }}
                      value={sanitizeHexColor(habit.color, '#10b981')}
                      onChange={(e) => handleUpdateHabit(habit, { color: e.target.value })}
                      title="Alterar cor"
                    />
                    <input
                      className="table-cell-input"
                      style={{ fontWeight: 700, fontSize: '1rem' }}
                      value={habit.name}
                      onChange={(e) => handleUpdateHabit(habit, { name: e.target.value })}
                    />
                  </div>

                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    title="Excluir hábito"
                    onClick={() => handleDeleteHabit(habit)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {/* Streak atual, Recorde e botão rápido de Hoje */}
                <div className="flex-between flex-wrap" style={{ gap: 8 }}>
                  <div className="flex-row flex-wrap" style={{ gap: 6 }}>
                    <span className="streak-pill" title="Sequência atual de dias consecutivos">
                      <Flame size={13} style={{ color: '#f97316' }} />
                      Sequência: <strong>{stats.currentStreak}</strong>{' '}
                      {stats.currentStreak === 1 ? 'dia' : 'dias'}
                    </span>
                    <span className="streak-pill" title="Maior sequência já alcançada">
                      <Trophy size={13} style={{ color: '#f59e0b' }} />
                      Recorde: <strong>{stats.bestStreak}</strong>{' '}
                      {stats.bestStreak === 1 ? 'dia' : 'dias'}
                    </span>
                  </div>

                  <button
                    type="button"
                    className={`btn btn-sm ${stats.completedToday ? 'btn-primary' : ''}`}
                    style={
                      stats.completedToday
                        ? { backgroundColor: habit.color, borderColor: habit.color }
                        : undefined
                    }
                    onClick={() => handleToggleDate(habit, todayIso)}
                  >
                    <Check size={14} />
                    {stats.completedToday ? 'Feito hoje' : 'Marcar hoje'}
                  </button>
                </div>

                <div className="flex-row flex-wrap">
                  <ShortcutBinding items={appShortcuts} id={habit.shortcutId}
                    change={shortcutId => handleUpdateHabit(habit, {shortcutId})} />
                  <LaunchButton item={appShortcuts.find(s => s.id === habit.shortcutId)} />
                </div>
                {/* Grade mensal clicável estilo mapa de calor */}
                <div>
                  <div className="flex-between muted" style={{ fontSize: '0.76rem', marginBottom: 6 }}>
                    <span>
                      {getMonthLabelPt(monthCursor.month)} {monthCursor.year}
                    </span>
                    <span>{monthDoneCount} dias concluídos no mês</span>
                  </div>

                  <div className="heatmap-weekdays compact">
                    {WEEKDAY_HEADERS.map((lbl, idx) => (
                      <span key={idx}>{lbl}</span>
                    ))}
                  </div>

                  <div className="heatmap-grid-compact">
                    {monthCells.map((cell, idx) => {
                      if (!cell.iso || !cell.day) {
                        return <div key={`e_${idx}`} className="heatmap-cell-empty" />;
                      }
                      const done = completedSet.has(cell.iso);
                      const isToday = cell.iso === todayIso;
                      return (
                        <button
                          key={cell.iso}
                          type="button"
                          className={`heatmap-day-btn ${done ? 'done' : ''} ${
                            isToday ? 'is-today' : ''
                          }`}
                          style={
                            done
                              ? {
                                  backgroundColor: habit.color,
                                  borderColor: habit.color,
                                  color: '#ffffff',
                                }
                              : undefined
                          }
                          title={`${cell.day}/${monthCursor.month + 1}/${monthCursor.year} — clique para ${
                            done ? 'desmarcar' : 'marcar'
                          }`}
                          onClick={() => handleToggleDate(habit, cell.iso!)}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
