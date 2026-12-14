import type { EntityBase } from './index';

// Tipos da seção Dia a Dia > Planejamento semanal (Etapa 3 - v1.3.0)

export type DayOfWeekKey = 'seg' | 'ter' | 'qua' | 'qui' | 'sex' | 'sab' | 'dom';

/** Tarefa vinculada a uma semana específica (`weekKey` = data ISO da segunda-feira) e a um dia */
export interface WeeklyTaskEntity extends EntityBase {
  weekKey: string;
  day: DayOfWeekKey;
  text: string;
  done: boolean;
  /** Preenchido quando a tarefa foi gerada automaticamente por uma regra recorrente */
  recurringRuleId?: string | null;
}

/** Regra de tarefa recorrente ("repetir toda semana" nos dias escolhidos) */
export interface RecurringWeeklyRule extends EntityBase {
  text: string;
  days: DayOfWeekKey[];
  /** Semana inicial (segunda-feira YYYY-MM-DD) a partir da qual gera automaticamente */
  startWeekKey: string;
  active: boolean;
}

/** Snapshot de uma tarefa dentro de uma semana arquivada */
export interface ArchivedWeeklyTaskItem {
  id: string;
  day: DayOfWeekKey;
  text: string;
  done: boolean;
  wasRecurring: boolean;
}

/** Semana arquivada salva no histórico (coleção `weekly_archives`) */
export interface WeeklyArchiveEntity extends EntityBase {
  weekKey: string;
  rangeLabel: string;
  archivedAt: string;
  totalTasks: number;
  completedTasks: number;
  tasks: ArchivedWeeklyTaskItem[];
}

/** Item de tarefa dentro de um template semanal reutilizável (Etapa 22 - v1.22.0) */
export interface WeeklyTemplateTaskItem {
  day: DayOfWeekKey;
  text: string;
}

/** Template de semana salvo para reaplicação em 1 clique (coleção `weekly_templates`) */
export interface WeeklyTemplateEntity extends EntityBase {
  name: string;
  tasks: WeeklyTemplateTaskItem[];
}
