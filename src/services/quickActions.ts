import { useEffect, useRef } from 'react';
import { useApp } from '../store/AppContext';
import { useFocus } from '../store/FocusContext';
import { computeCurrentRoutineStatus, parseTimeLabelToMinutes } from '../utils/habitUtils';
import { getTodayIso } from '../utils/tableUtils';
import { loadHabits, loadRoutineState, setHabitCompletion } from './habitsService';
import { subscribeCollections } from '../db/changes';
import { widget } from './widget';
import type { FocusPhase } from '../types';

type Action =
  | { kind: 'diary' }
  | { kind: 'habit'; id: string; date: string; done: boolean }
  | { kind: 'timer'; running: boolean };
export interface TrayBridge {
  settings(value?: boolean): Promise<{ available: boolean; minimized: boolean }>;
  subscribe(fn: (action: Action) => void): () => void;
  update(value: {
    locked: boolean;
    date: string;
    current: string;
    running: boolean;
    phase: FocusPhase;
    habits: { name: string; id: string; done: boolean }[];
  }): Promise<void>;
}

// Mantém as ações em ordem, inclusive quando o app volta de segundo plano.
let queue = Promise.resolve();
export function useQuickActions() {
  const { ready, isAppLocked, openSearchTarget, toast } = useApp();
  const { running, phase, startOrResume, pause } = useFocus();
  const locked = useRef(isAppLocked);
  locked.current = isAppLocked;
  useEffect(() => {
    const tray = window.rottontinaDesktop?.tray;
    if (!ready || (!tray && !widget)) return;
    let disposed = false;
    function enqueue(work: () => Promise<void>) {
      queue = queue
        .then(async () => {
          if (!disposed) await work();
        })
        .catch(() => {
          if (!disposed) toast('Não foi possível atualizar os controles rápidos.', 'warning');
        });
    }
    async function publish() {
      const date = getTodayIso();
      if (locked.current) {
        await tray?.update({
          locked: true,
          date,
          current: '',
          habits: [],
          running: false,
          phase: 'focus',
        });
        await widget?.publish({ locked: true, date, rows: [], habits: [], ack: [] });
        return;
      }
      const ack: string[] = [];
      if (widget) {
        const { marks } = await widget.read();
        for (const mark of marks) {
          await setHabitCompletion(mark.id, mark.date, mark.done);
          ack.push(mark.receipt);
        }
      }
      const [list, routine] = await Promise.all([loadHabits(), loadRoutineState()]);
      if (disposed || locked.current) return;
      const habits = list.map((h) => ({
        id: h.id,
        name: h.name,
        done: h.completedDates.includes(date),
      }));
      const rows = routine.tables.find((t) => t.id === routine.activeTableId)?.rows ?? [];
      if (tray) {
        const status = computeCurrentRoutineStatus(rows);
        await tray.update({
          locked: false,
          date,
          current: status.currentActivity ?? 'Sem atividade programada',
          habits,
          running,
          phase,
        });
      }
      if (widget) {
        const schedule = rows.flatMap((row) => {
          const minutes = parseTimeLabelToMinutes(row.timeLabel);
          if (minutes === null) return [];
          const days = Object.fromEntries(
            Object.entries(row.cells).map(([day, c]) => [day, c.text.trim()]),
          );
          return [{ minutes, days }];
        });
        await widget.publish({ locked: false, date, rows: schedule, habits, ack });
      }
    }
    const refresh = () => enqueue(publish);
    const off = tray?.subscribe((action) => {
      if (locked.current) return;
      if (action.kind === 'timer') {
        if (action.running) startOrResume();
        else pause();
      }
      if (action.kind === 'diary')
        openSearchTarget({ route: 'diary', id: getTodayIso(), createToday: true });
      if (action.kind === 'habit') {
        // A ação sobrevive à troca de fase do Pomodoro durante a escrita.
        queue = queue
          .then(async () => {
            if (!locked.current && action.date === getTodayIso())
              await setHabitCompletion(action.id, action.date, action.done);
          })
          .catch(() => toast('Falha ao atualizar o hábito.', 'warning'));
        refresh();
      }
    });
    let debounce: number;
    const stop = subscribeCollections((names) => {
      if (!names.some((n) => ['*', 'routine_tables', 'habits'].includes(n))) return;
      window.clearTimeout(debounce);
      debounce = window.setTimeout(refresh, 150);
    });
    window.addEventListener('rottontina-widget', refresh);
    document.addEventListener('visibilitychange', refresh);
    let timer: number;
    function tick() {
      refresh();
      timer = window.setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
    }
    if (tray) tick();
    else refresh();
    return () => {
      disposed = true;
      off?.();
      stop();
      clearTimeout(timer);
      clearTimeout(debounce);
      window.removeEventListener('rottontina-widget', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [ready, isAppLocked, running, phase, startOrResume, pause, openSearchTarget, toast]);
}
