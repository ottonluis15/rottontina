import type { EntityBase } from './index';
import type { DayOfWeekKey } from './weekly';

// Tipos da seção Dia a Dia > Hábitos (Rotina diária + Rastreador de hábitos) - Etapa 4 (v1.4.0)

export interface RoutineCategoryEntity extends EntityBase {
  name: string;
  color: string;
}

export interface RoutineCell {
  shortcutId?: string | null;
  text: string;
  categoryId: string | null;
}

export interface RoutineRow {
  id: string;
  timeLabel: string;
  cells: Record<DayOfWeekKey, RoutineCell>;
}

export interface RoutineTableEntity extends EntityBase {
  name: string;
  rows: RoutineRow[];
}

export interface HabitEntity extends EntityBase {
  shortcutId?: string | null;
  name: string;
  color: string;
  /** Lista de datas concluídas no formato ISO `YYYY-MM-DD` */
  completedDates: string[];
}
