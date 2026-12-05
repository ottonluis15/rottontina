import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getSettingValue, setSettingValue } from '../db/repository';
import { notifyPomodoroCycleComplete } from '../services/notificationService';
import { useApp } from './AppContext';
import type { FocusConfig, FocusLinkedTarget, FocusPhase } from '../types';
import { playCycleCompleteSound } from '../utils/sound';

const FOCUS_CONFIG_KV_KEY = 'focus_pomodoro_config_v1';

const DEFAULT_FOCUS_CONFIG: FocusConfig = {
  focusMinutes: 25,
  breakMinutes: 5,
  soundEnabled: true,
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
  const [running, setRunning] = useState(false);
  const [completedCycles, setCompletedCycles] = useState(0);
  const [linkedTarget, setLinkedTarget] = useState<FocusLinkedTarget | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [cycleAlert, setCycleAlert] = useState<CycleCompleteAlert | null>(null);

  const configRef = useRef(config);
  const phaseRef = useRef(phase);
  const targetRef = useRef(linkedTarget);

  configRef.current = config;
  phaseRef.current = phase;
  targetRef.current = linkedTarget;

  // Carrega tempos de foco/pausa salvos localmente
  useEffect(() => {
    let active = true;
    getSettingValue<FocusConfig>(FOCUS_CONFIG_KV_KEY, DEFAULT_FOCUS_CONFIG)
      .then((saved) => {
        if (!active) return;
        const merged: FocusConfig = {
          focusMinutes: Math.max(1, Math.min(180, Number(saved.focusMinutes) || 25)),
          breakMinutes: Math.max(1, Math.min(60, Number(saved.breakMinutes) || 5)),
          soundEnabled: saved.soundEnabled !== false,
        };
        setConfig(merged);
        setSecondsLeft(merged.focusMinutes * 60);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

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

  // Contador por segundo com disparo de aviso sonoro + alerta visual ao fim do ciclo
  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;

        // Fim do ciclo alcançado
        window.clearInterval(interval);
        const endedPhase = phaseRef.current;
        const nextPhase: FocusPhase = endedPhase === 'focus' ? 'break' : 'focus';
        const cfg = configRef.current;

        setRunning(false);
        if (endedPhase === 'focus') {
          setCompletedCycles((c) => c + 1);
        }
        if (cfg.soundEnabled) {
          playCycleCompleteSound(endedPhase);
        }

        const targetLabel = targetRef.current?.label || null;
        setCycleAlert({ endedPhase, nextPhase, targetLabel });
        notifyPomodoroCycleComplete(endedPhase, targetLabel).catch(() => {});
        toast(
          endedPhase === 'focus'
            ? 'Ciclo de foco concluído! Hora de fazer uma pausa.'
            : 'Pausa encerrada! Pronto para o próximo ciclo de foco.',
          'success'
        );

        setPhase(nextPhase);
        return (nextPhase === 'focus' ? cfg.focusMinutes : cfg.breakMinutes) * 60;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [running, toast]);

  const startOrResume = useCallback(() => {
    setCycleAlert(null);
    setRunning(true);
  }, []);

  const pause = useCallback(() => {
    setRunning(false);
  }, []);

  const toggleRunning = useCallback(() => {
    setCycleAlert(null);
    setRunning((prev) => !prev);
  }, []);

  const resetTimer = useCallback(() => {
    setRunning(false);
    setCycleAlert(null);
    setSecondsLeft(
      (phaseRef.current === 'focus'
        ? configRef.current.focusMinutes
        : configRef.current.breakMinutes) * 60
    );
  }, []);

  const switchPhase = useCallback((nextPhase: FocusPhase, autoStart = false) => {
    setCycleAlert(null);
    setPhase(nextPhase);
    setSecondsLeft(
      (nextPhase === 'focus' ? configRef.current.focusMinutes : configRef.current.breakMinutes) * 60
    );
    setRunning(autoStart);
  }, []);

  const updateConfig = useCallback((patch: Partial<FocusConfig>) => {
    setConfig((prev) => {
      const next: FocusConfig = {
        focusMinutes: Math.max(1, Math.min(180, Math.round(patch.focusMinutes ?? prev.focusMinutes))),
        breakMinutes: Math.max(1, Math.min(60, Math.round(patch.breakMinutes ?? prev.breakMinutes))),
        soundEnabled: patch.soundEnabled ?? prev.soundEnabled,
      };
      setSettingValue(FOCUS_CONFIG_KV_KEY, next).catch(() => {});

      // Se o temporizador estiver parado, atualiza imediatamente os segundos restantes
      setRunning((isRunning) => {
        if (!isRunning) {
          setSecondsLeft(
            (phaseRef.current === 'focus' ? next.focusMinutes : next.breakMinutes) * 60
          );
        }
        return isRunning;
      });

      return next;
    });
  }, []);

  const startFocusOnTarget = useCallback(
    (target: FocusLinkedTarget) => {
      setLinkedTarget(target);
      setCycleAlert(null);
      setPhase('focus');
      setSecondsLeft(configRef.current.focusMinutes * 60);
      setPanelOpen(true);
      setRunning(true);
      toast(`Modo Foco iniciado para "${target.label}".`, 'info');
    },
    [toast]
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
