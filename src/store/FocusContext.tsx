import { widget, type WidgetTimer } from '../services/widget';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getSettingValue, setSettingValue } from '../db/repository';
import { recordFocusSession } from '../services/focusStatsService';
import { notifyPomodoroCycleComplete } from '../services/notificationService';
import { useApp } from './AppContext';
import type { FocusConfig, FocusLinkedTarget, FocusPhase } from '../types';
import { playCycleCompleteSound } from '../utils/sound';

const FOCUS_CONFIG_KV_KEY = 'focus_pomodoro_config_v1';

const DEFAULT_FOCUS_CONFIG: FocusConfig = {
  focusMinutes: 25,
  breakMinutes: 5,
  soundEnabled: true,
  dailyGoalMinutes: 60,
};

interface CycleCompleteAlert {
  endedPhase: FocusPhase;
  nextPhase: FocusPhase;
  targetLabel: string | null;
}

interface FocusContextValue {
  config: FocusConfig;
  phase: FocusPhase;
  secondsLeft: number;
  running: boolean;
  completedCycles: number;
  statsRevision: number;
  linkedTarget: FocusLinkedTarget | null;
  panelOpen: boolean;
  setPanelOpen: (open: boolean) => void;
  cycleAlert: CycleCompleteAlert | null;
  dismissCycleAlert: () => void;
  startOrResume: () => void;
  pause: () => void;
  toggleRunning: () => void;
  resetTimer: () => void;
  switchPhase: (nextPhase: FocusPhase, autoStart?: boolean) => void;
  updateConfig: (patch: Partial<FocusConfig>) => void;
  setLinkedTarget: (target: FocusLinkedTarget | null) => void;
  startFocusOnTarget: (target: FocusLinkedTarget) => void;
}

const FocusContext = createContext<FocusContextValue | null>(null);

export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const FocusProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { toast } = useApp();

  const [config, setConfig] = useState<FocusConfig>(DEFAULT_FOCUS_CONFIG);
  const [phase, setPhase] = useState<FocusPhase>('focus');
  const [secondsLeft, setSecondsLeft] = useState<number>(DEFAULT_FOCUS_CONFIG.focusMinutes * 60);
  const [deadline, setDeadline] = useState(0);
  const running = deadline > 0;
  const lastChange = useRef(0);
  const remaining = useRef(secondsLeft);
  remaining.current = secondsLeft;
  const endRef = useRef(0);
  const loaded = useRef(false);
  const [completedCycles, setCompletedCycles] = useState(0);
  const [statsRevision, setStatsRevision] = useState(0);
  const [linkedTarget, setLinkedTarget] = useState<FocusLinkedTarget | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [cycleAlert, setCycleAlert] = useState<CycleCompleteAlert | null>(null);

  const configRef = useRef(config);
  const phaseRef = useRef(phase);
  const targetRef = useRef(linkedTarget);

  configRef.current = config;
  phaseRef.current = phase;
  targetRef.current = linkedTarget;

  const applyTimer = useCallback((timer: WidgetTimer) => {
    if (timer.changed <= lastChange.current) return;
    lastChange.current = timer.changed;
    phaseRef.current = timer.phase;
    endRef.current = timer.end;
    remaining.current = timer.end
      ? Math.max(0, Math.ceil((timer.end - Date.now()) / 1000))
      : timer.seconds;
    setCycleAlert(null);
    setPhase(timer.phase);
    setDeadline(timer.end);
    setSecondsLeft(remaining.current);
  }, []);

  const changeTimer = useCallback(
    (next: FocusPhase, seconds: number, start: boolean) => {
      const cfg = configRef.current;
      const timer: WidgetTimer = {
        phase: next,
        seconds,
        end: start ? Date.now() + seconds * 1000 : 0,
        changed: Math.max(Date.now(), lastChange.current + 1),
        focusSeconds: cfg.focusMinutes * 60,
        breakSeconds: cfg.breakMinutes * 60,
      };
      applyTimer(timer);
      widget?.timer(timer).catch(() => toast('Falha ao atualizar o Pomodoro do widget.', 'warning'));
    },
    [applyTimer, toast],
  );

  // Carrega tempos de foco/pausa salvos localmente
  useEffect(() => {
    let active = true;
    getSettingValue<FocusConfig>(FOCUS_CONFIG_KV_KEY, DEFAULT_FOCUS_CONFIG)
      .then(async (saved) => {
        if (!active) return;
        const merged: FocusConfig = {
          focusMinutes: Math.max(1, Math.min(180, Number(saved.focusMinutes) || 25)),
          breakMinutes: Math.max(1, Math.min(60, Number(saved.breakMinutes) || 5)),
          soundEnabled: saved.soundEnabled !== false,
          dailyGoalMinutes: Math.max(10, Math.min(600, Number(saved.dailyGoalMinutes) || 60)),
        };
        const native = await widget?.read().catch(() => undefined);
        if (!active) return;
        configRef.current = merged;
        setConfig(merged);
        loaded.current = true;
        if (native?.timer) applyTimer(native.timer);
        else if (!lastChange.current) changeTimer('focus', merged.focusMinutes * 60, false);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!widget) return;
    const restore = () => {
      if (!loaded.current) return;
      widget
        ?.read()
        .then(({ timer }) => {
          if (timer) applyTimer(timer);
        })
        .catch(() => {});
    };
    window.addEventListener('rottontina-widget', restore);
    return () => window.removeEventListener('rottontina-widget', restore);
  }, [applyTimer]);

  // Atualiza título da aba/janela enquanto o temporizador está ativo
  useEffect(() => {
    if (running) {
      const label = phase === 'focus' ? 'Foco' : 'Pausa';
      document.title = `${formatTimerClock(secondsLeft)} • ${label} — Rottontina`;
    } else {
      document.title = 'Rottontina';
    }
    return () => {
      document.title = 'Rottontina';
    };
  }, [running, secondsLeft, phase]);

  // Um prazo absoluto mantém o relógio correto mesmo após suspensão da WebView.
  useEffect(() => {
    if (!deadline) return;
    const tick = () => {
      if (endRef.current !== deadline) return;
      const seconds = Math.ceil((deadline - Date.now()) / 1000);
      if (seconds > 0) {
        setSecondsLeft(seconds);
        return;
      }
      const endedPhase = phaseRef.current;
      const nextPhase = endedPhase === 'focus' ? 'break' : 'focus';
      const cfg = configRef.current;
      changeTimer(nextPhase, (nextPhase === 'focus' ? cfg.focusMinutes : cfg.breakMinutes) * 60, false);
      if (endedPhase === 'focus') {
        setCompletedCycles((c) => c + 1);
        recordFocusSession(cfg.focusMinutes, targetRef.current)
          .then(() => setStatsRevision((r) => r + 1))
          .catch(() => {});
      }
      if (cfg.soundEnabled) playCycleCompleteSound(endedPhase);
      const targetLabel = targetRef.current?.label || null;
      setCycleAlert({ endedPhase, nextPhase, targetLabel });
      notifyPomodoroCycleComplete(endedPhase, targetLabel).catch(() => {});
      toast(
        endedPhase === 'focus'
          ? 'Ciclo de foco concluído! Hora de fazer uma pausa.'
          : 'Pausa encerrada! Pronto para o próximo ciclo de foco.',
        'success',
      );
    };
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [deadline, changeTimer, toast]);

  const startOrResume = useCallback(() => {
    if (!endRef.current) changeTimer(phaseRef.current, remaining.current, true);
  }, [changeTimer]);
  const pause = useCallback(() => {
    if (endRef.current)
      changeTimer(phaseRef.current, Math.max(1, Math.ceil((endRef.current - Date.now()) / 1000)), false);
  }, [changeTimer]);
  const toggleRunning = useCallback(() => {
    if (endRef.current) pause();
    else startOrResume();
  }, [pause, startOrResume]);
  const switchPhase = useCallback(
    (next: FocusPhase, autoStart = false) => {
      const cfg = configRef.current;
      changeTimer(next, (next === 'focus' ? cfg.focusMinutes : cfg.breakMinutes) * 60, autoStart);
    },
    [changeTimer],
  );
  const resetTimer = useCallback(() => switchPhase(phaseRef.current), [switchPhase]);
  const updateConfig = useCallback(
    (patch: Partial<FocusConfig>) => {
      const prev = configRef.current;
      const next: FocusConfig = {
        focusMinutes: Math.max(1, Math.min(180, Math.round(patch.focusMinutes ?? prev.focusMinutes))),
        breakMinutes: Math.max(1, Math.min(60, Math.round(patch.breakMinutes ?? prev.breakMinutes))),
        soundEnabled: patch.soundEnabled ?? prev.soundEnabled,
        dailyGoalMinutes: Math.max(
          10,
          Math.min(600, Math.round(patch.dailyGoalMinutes ?? prev.dailyGoalMinutes ?? 60))
        ),
      };
      configRef.current = next;
      setConfig(next);
      setSettingValue(FOCUS_CONFIG_KV_KEY, next).catch(() => {});
      if (!endRef.current) switchPhase(phaseRef.current);
    },
    [switchPhase],
  );
  const startFocusOnTarget = useCallback(
    (target: FocusLinkedTarget) => {
      setLinkedTarget(target);
      switchPhase('focus', true);
      setPanelOpen(true);
      toast(`Modo Foco iniciado para "${target.label}".`, 'info');
    },
    [switchPhase, toast],
  );

  const dismissCycleAlert = useCallback(() => setCycleAlert(null), []);

  return (
    <FocusContext.Provider
      value={{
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
        startOrResume,
        pause,
        toggleRunning,
        resetTimer,
        switchPhase,
        updateConfig,
        setLinkedTarget,
        startFocusOnTarget,
      }}
    >
      {children}
    </FocusContext.Provider>
  );
};

export function useFocus(): FocusContextValue {
  const ctx = useContext(FocusContext);
  if (!ctx) throw new Error('useFocus deve ser utilizado dentro de FocusProvider.');
  return ctx;
}
