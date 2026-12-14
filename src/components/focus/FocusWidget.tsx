import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Coffee,
  Link2,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Unlink,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { computeFocusStats, listFocusSessions } from '../../services/focusStatsService';
import { loadRoutineState } from '../../services/habitsService';
import { loadWeekTasksWithRecurring } from '../../services/weeklyService';
import { formatTimerClock, useFocus } from '../../store/FocusContext';
import type { FocusLinkedTarget, FocusSessionEntity } from '../../types';
import { getTodayDayOfWeekKey } from '../../utils/habitUtils';
import { playCycleCompleteSound } from '../../utils/sound';
import { getCurrentWeekKey, WEEK_DAYS } from '../../utils/weekUtils';

/** Indicador discreto do Modo Foco / Pomodoro na barra superior */
export const FocusTopbarButton: React.FC = () => {
  const { phase, secondsLeft, running, linkedTarget, panelOpen, setPanelOpen, toggleRunning } =
    useFocus();

  return (
    <div className={`focus-topbar-pill ${running ? 'is-running' : ''} ${phase === 'break' ? 'is-break' : ''}`}>
      <button
        type="button"
        className="focus-topbar-trigger"
        onClick={() => setPanelOpen(!panelOpen)}
        title="Abrir card flutuante do Modo Foco / Pomodoro"
      >
        {phase === 'focus' ? <Timer size={14} /> : <Coffee size={14} />}
        <span className="focus-clock-mono">{formatTimerClock(secondsLeft)}</span>
        {linkedTarget && (
          <span className="focus-topbar-label hide-xs">{linkedTarget.label}</span>
        )}
      </button>

      <button
        type="button"
        className="focus-topbar-play"
        onClick={(e) => {
          e.stopPropagation();
          toggleRunning();
        }}
        title={running ? 'Pausar temporizador' : 'Iniciar temporizador'}
        aria-label={running ? 'Pausar' : 'Iniciar'}
      >
        {running ? <Pause size={13} /> : <Play size={13} />}
      </button>
    </div>
  );
};

/** Card flutuante expansível do Pomodoro + alerta visual de conclusão de ciclo */
export const FocusFloatingOverlays: React.FC = () => {
  const {
    config,
    phase,
    secondsLeft,
    running,
    completedCycles,
    statsRevision,
    linkedTarget,
    panelOpen,
    setPanelOpen,
    cycleAlert,
    dismissCycleAlert,
    toggleRunning,
    resetTimer,
    switchPhase,
    updateConfig,
    setLinkedTarget,
  } = useFocus();

  const [routineOptions, setRoutineOptions] = useState<FocusLinkedTarget[]>([]);
  const [weeklyOptions, setWeeklyOptions] = useState<FocusLinkedTarget[]>([]);
  const [loadingTargets, setLoadingTargets] = useState(false);
  const [activeTab, setActiveTab] = useState<'timer' | 'stats'>('timer');
  const [sessions, setSessions] = useState<FocusSessionEntity[]>([]);

  // Carrega histórico de sessões do Pomodoro para a aba Estatísticas
  useEffect(() => {
    if (!panelOpen) return;
    let active = true;
    listFocusSessions()
      .then((list) => {
        if (active) setSessions(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [panelOpen, statsRevision]);

  const stats = useMemo(
    () => computeFocusStats(sessions, config.dailyGoalMinutes ?? 60),
    [sessions, config.dailyGoalMinutes]
  );

  // Carrega blocos da Rotina de hoje e tarefas pendentes da semana ao abrir o card flutuante
  useEffect(() => {
    if (!panelOpen) return;
    let active = true;
    setLoadingTargets(true);

    (async () => {
      try {
        const [routineState, weekState] = await Promise.all([
          loadRoutineState(),
          loadWeekTasksWithRecurring(getCurrentWeekKey()),
        ]);
        if (!active) return;

        const todayKey = getTodayDayOfWeekKey();
        const activeTable =
          routineState.tables.find((t) => t.id === routineState.activeTableId) ||
          routineState.tables[0];

        const rOpts: FocusLinkedTarget[] = [];
        if (activeTable) {
          for (const row of activeTable.rows) {
            const text = row.cells[todayKey]?.text.trim();
            if (!text) continue;
            rOpts.push({
              kind: 'routine',
              id: `${activeTable.id}:${row.id}:${todayKey}`,
              label: `${row.timeLabel} — ${text}`,
              detail: activeTable.name,
            });
          }
        }

        const wOpts: FocusLinkedTarget[] = weekState.tasks
          .filter((t) => !t.done)
          .map((t) => {
            const dayLabel = WEEK_DAYS.find((d) => d.key === t.day)?.short || t.day;
            return {
              kind: 'weekly',
              id: t.id,
              label: t.text,
              detail: `Planejamento (${dayLabel})`,
            };
          });

        setRoutineOptions(rOpts);
        setWeeklyOptions(wOpts);
      } catch (err) {
        console.error('Erro ao carregar alvos de foco:', err);
      } finally {
        if (active) setLoadingTargets(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [panelOpen]);

  const totalDuration = (phase === 'focus' ? config.focusMinutes : config.breakMinutes) * 60;
  const progressPct =
    totalDuration > 0 ? Math.min(100, Math.max(0, ((totalDuration - secondsLeft) / totalDuration) * 100)) : 0;

  const allTargets = [...routineOptions, ...weeklyOptions];

  return (
    <>
      {/* Card flutuante do Modo Foco / Pomodoro */}
      {panelOpen && (
        <aside className="focus-floating-card" aria-label="Modo Foco Pomodoro">
          <div className="flex-between" style={{ marginBottom: 10 }}>
            <div className="flex-row" style={{ gap: 7 }}>
              <Timer size={16} style={{ color: 'var(--accent)' }} />
              <strong>Modo Foco</strong>
              <span className="version-pill">{completedCycles} ciclos</span>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              aria-label="Minimizar Modo Foco"
              onClick={() => setPanelOpen(false)}
            >
              <X size={15} />
            </button>
          </div>

          {/* Abas do card: Temporizador vs Estatísticas */}
          <div className="segmented-control" style={{ width: '100%', marginBottom: 10 }}>
            <button
              type="button"
              className={`segmented-btn ${activeTab === 'timer' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setActiveTab('timer')}
            >
              <Timer size={13} /> Temporizador
            </button>
            <button
              type="button"
              className={`segmented-btn ${activeTab === 'stats' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setActiveTab('stats')}
            >
              <BarChart3 size={13} /> Estatísticas ({stats.todayMinutes}m)
            </button>
          </div>

          {activeTab === 'stats' ? (
            <div className="stack-sm">
              {/* Meta diária de foco */}
              <div className="focus-stats-goal-box">
                <div className="flex-between" style={{ fontSize: '0.82rem', marginBottom: 5 }}>
                  <span>Hoje: <strong>{stats.todayMinutes} min</strong> ({stats.todayCycles} ciclo{stats.todayCycles === 1 ? '' : 's'})</span>
                  <span style={{ color: 'var(--accent)', fontWeight: 700 }}>{stats.goalPct}%</span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${stats.goalPct}%`,
                      background: stats.goalPct >= 100 ? '#10b981' : undefined,
                    }}
                  />
                </div>
                <div className="flex-between" style={{ marginTop: 8, gap: 8 }}>
                  <label className="muted" style={{ fontSize: '0.75rem' }} htmlFor="focus-daily-goal">
                    Meta diária (min):
                  </label>
                  <input
                    id="focus-daily-goal"
                    type="number"
                    min={10}
                    max={600}
                    step={5}
                    className="input"
                    style={{ width: 78, padding: '3px 7px', fontSize: '0.8rem' }}
                    value={config.dailyGoalMinutes ?? 60}
                    onChange={(e) =>
                      updateConfig({ dailyGoalMinutes: Number(e.target.value) || 60 })
                    }
                  />
                </div>
              </div>

              {/* Mini gráfico de barras dos últimos 7 dias */}
              <div>
                <div className="flex-between muted" style={{ fontSize: '0.75rem', marginBottom: 4 }}>
                  <span>Últimos 7 dias</span>
                  <strong>{stats.weekMinutes} min</strong>
                </div>
                <div className="focus-stats-bars" role="img" aria-label="Minutos focados nos últimos 7 dias">
                  {(() => {
                    const maxVal = Math.max(
                      stats.dailyGoalMinutes,
                      ...stats.last7Days.map((d) => d.minutes),
                      1
                    );
                    return stats.last7Days.map((dayBar) => {
                      const heightPct = Math.max(
                        dayBar.minutes > 0 ? 12 : 4,
                        Math.round((dayBar.minutes / maxVal) * 100)
                      );
                      return (
                        <div
                          key={dayBar.date}
                          className="focus-stats-bar-col"
                          title={`${dayBar.date}: ${dayBar.minutes} min`}
                        >
                          <div className="focus-stats-bar-track">
                            <div
                              className={`focus-stats-bar-fill ${dayBar.minutes > 0 ? 'has-val' : ''}`}
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                          <span className="focus-stats-bar-label">{dayBar.label}</span>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>

              {/* Resumo acumulado e distribuição por vínculo */}
              <div className="focus-stats-summary-row">
                <div>
                  <span className="muted" style={{ fontSize: '0.72rem' }}>Total acumulado</span>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                    {stats.totalMinutes} min ({stats.totalCycles})
                  </div>
                </div>
                <div style={{ textAlign: 'right', fontSize: '0.74rem' }} className="muted">
                  <div>Rotina: <strong>{stats.byKind.routine}m</strong></div>
                  <div>Semanal: <strong>{stats.byKind.weekly}m</strong> • Livre: <strong>{stats.byKind.free}m</strong></div>
                </div>
              </div>
            </div>
          ) : (
          <>
          {/* Alternar Foco / Pausa */}
          <div className="segmented-control" style={{ width: '100%', marginBottom: 12 }}>
            <button
              type="button"
              className={`segmented-btn ${phase === 'focus' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => switchPhase('focus', false)}
            >
              <Timer size={13} /> Foco ({config.focusMinutes}m)
            </button>
            <button
              type="button"
              className={`segmented-btn ${phase === 'break' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => switchPhase('break', false)}
            >
              <Coffee size={13} /> Pausa ({config.breakMinutes}m)
            </button>
          </div>

          {/* Relógio e barra de progresso */}
          <div className="focus-clock-display">
            <div className="focus-clock-big">{formatTimerClock(secondsLeft)}</div>
            <div className="progress-track" style={{ marginTop: 8 }}>
              <div
                className="progress-fill"
                style={{
                  width: `${progressPct}%`,
                  background: phase === 'break' ? '#10b981' : undefined,
                }}
              />
            </div>
          </div>

          {/* Controles principais */}
          <div className="flex-row" style={{ justifyContent: 'center', margin: '12px 0' }}>
            <button type="button" className="btn btn-primary" onClick={toggleRunning}>
              {running ? (
                <>
                  <Pause size={15} /> Pausar
                </>
              ) : (
                <>
                  <Play size={15} /> Iniciar
                </>
              )}
            </button>
            <button type="button" className="btn btn-icon" title="Reiniciar ciclo" onClick={resetTimer}>
              <RotateCcw size={15} />
            </button>
            <button
              type="button"
              className="btn btn-icon"
              title={config.soundEnabled ? 'Desativar som' : 'Ativar som'}
              onClick={() => {
                const nextSound = !config.soundEnabled;
                updateConfig({ soundEnabled: nextSound });
                if (nextSound) playCycleCompleteSound('focus');
              }}
            >
              {config.soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>
          </div>

          {/* Vinculação a bloco da Rotina ou tarefa do Planejamento semanal */}
          <div className="stack-sm" style={{ paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}>
            <label className="field-label flex-row" style={{ margin: 0, gap: 5 }}>
              <Link2 size={13} /> Vincular à Rotina ou Planejamento semanal
            </label>

            {linkedTarget && (
              <div className="focus-linked-banner">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="nav-truncate" style={{ fontWeight: 600, fontSize: '0.84rem' }}>
                    {linkedTarget.label}
                  </div>
                  {linkedTarget.detail && (
                    <div className="muted" style={{ fontSize: '0.73rem' }}>
                      {linkedTarget.detail}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  style={{ width: 24, height: 24 }}
                  title="Desvincular"
                  onClick={() => setLinkedTarget(null)}
                >
                  <Unlink size={13} />
                </button>
              </div>
            )}

            <select
              className="select"
              style={{ fontSize: '0.82rem', padding: '6px 9px' }}
              value={linkedTarget?.id || ''}
              disabled={loadingTargets}
              onChange={(e) => {
                const chosen = allTargets.find((t) => t.id === e.target.value) || null;
                setLinkedTarget(chosen);
              }}
            >
              <option value="">
                {loadingTargets ? 'Carregando opções...' : 'Selecionar bloco ou tarefa...'}
              </option>
              {routineOptions.length > 0 && (
                <optgroup label="Rotina diária (hoje)">
                  {routineOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </optgroup>
              )}
              {weeklyOptions.length > 0 && (
                <optgroup label="Planejamento semanal (pendentes)">
                  {weeklyOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label} — {opt.detail}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          {/* Configuração rápida de minutos */}
          <div
            className="flex-row"
            style={{
              marginTop: 12,
              paddingTop: 10,
              borderTop: '1px solid var(--border-subtle)',
              gap: 10,
            }}
          >
            <div style={{ flex: 1 }}>
              <label className="field-label" style={{ fontSize: '0.73rem' }}>
                Foco (min)
              </label>
              <input
                type="number"
                min={1}
                max={180}
                className="input"
                style={{ padding: '5px 8px', fontSize: '0.84rem' }}
                value={config.focusMinutes}
                onChange={(e) => updateConfig({ focusMinutes: Number(e.target.value) || 1 })}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label className="field-label" style={{ fontSize: '0.73rem' }}>
                Pausa (min)
              </label>
              <input
                type="number"
                min={1}
                max={60}
                className="input"
                style={{ padding: '5px 8px', fontSize: '0.84rem' }}
                value={config.breakMinutes}
                onChange={(e) => updateConfig({ breakMinutes: Number(e.target.value) || 1 })}
              />
            </div>
          </div>
          </>
          )}
        </aside>
      )}

      {/* Alerta visual na tela ao fim de cada ciclo */}
      {cycleAlert && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={dismissCycleAlert}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="flex-row" style={{ gap: 10, marginBottom: 10 }}>
              <span
                className="section-hub-icon"
                style={{
                  background:
                    cycleAlert.endedPhase === 'focus'
                      ? 'rgba(16, 185, 129, 0.2)'
                      : 'rgba(124, 106, 247, 0.2)',
                  color: cycleAlert.endedPhase === 'focus' ? '#34d399' : '#a78bfa',
                }}
              >
                <Bell size={18} />
              </span>
              <div>
                <h3 className="modal-title" style={{ margin: 0 }}>
                  {cycleAlert.endedPhase === 'focus'
                    ? 'Ciclo de foco concluído!'
                    : 'Pausa finalizada!'}
                </h3>
                {cycleAlert.targetLabel && (
                  <div className="muted" style={{ fontSize: '0.83rem' }}>
                    Vinculado a: {cycleAlert.targetLabel}
                  </div>
                )}
              </div>
            </div>

            <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>
              {cycleAlert.endedPhase === 'focus'
                ? `Excelente trabalho! Deseja iniciar sua pausa de ${config.breakMinutes} minutos agora?`
                : `Hora de voltar ao ritmo. Deseja iniciar um novo ciclo de foco de ${config.focusMinutes} minutos?`}
            </p>

            <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={dismissCycleAlert}>
                Agora não
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => switchPhase(cycleAlert.nextPhase, true)}
              >
                <Play size={14} />
                {cycleAlert.nextPhase === 'break' ? 'Iniciar pausa' : 'Iniciar foco'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
