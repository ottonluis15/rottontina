import type { EntityBase } from './index';

// Tipos de Estatísticas do Modo Foco / Pomodoro (Etapa 20 - v1.20.0)

/** Registro local de cada ciclo de foco concluído (coleção `focus_sessions`) */
export interface FocusSessionEntity extends EntityBase {
  date: string; // YYYY-MM-DD
  minutes: number;
  targetKind: 'routine' | 'weekly' | 'custom' | 'free';
  targetLabel: string | null;
  completedAt: string;
}

export interface FocusDailyBar {
  date: string;
  label: string;
  minutes: number;
}

export interface FocusStatsSummary {
  todayMinutes: number;
  todayCycles: number;
  dailyGoalMinutes: number;
  goalPct: number;
  weekMinutes: number;
  totalMinutes: number;
  totalCycles: number;
  last7Days: FocusDailyBar[];
  byKind: {
    routine: number;
    weekly: number;
    free: number;
  };
}
