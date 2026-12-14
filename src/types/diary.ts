import type { EntityBase } from './index';

// Tipos de conteúdo rico, Diário e Modo Foco / Pomodoro (Etapa 5 - v1.5.0)

export type ContentBlockType =
  | 'paragraph'
  | 'heading1'
  | 'heading2'
  | 'heading3'
  | 'bullet'
  | 'todo'
  | 'quote'
  | 'divider'
  | 'image';

/** Bloco reutilizável para páginas ricas (Diário, Hobbies e VIDA EM RESUMO) */
export interface ContentBlock {
  id: string;
  type: ContentBlockType;
  html: string;
  checked?: boolean;
  mediaId?: string;
  caption?: string;
  widthPercent?: number;
}

export type Rating1To5 = 1 | 2 | 3 | 4 | 5;

/** Entrada de um dia no Diário (coleção `diary_entries`, id = `YYYY-MM-DD`) */
export interface DiaryEntryEntity extends EntityBase {
  date: string; // YYYY-MM-DD
  title: string;
  coverImageId: string | null;
  mood: Rating1To5 | null;
  energy: Rating1To5 | null;
  /** Tags livres da página (Etapa 21 - v1.21.0) */
  tags?: string[];
  /** Check-in opcional de horas dormidas (0..24) */
  sleepHours?: number | null;
  /** Check-in opcional de água ingerida em litros (0..15) */
  waterLiters?: number | null;
  blocks: ContentBlock[];
}

export type FocusPhase = 'focus' | 'break';

export interface FocusLinkedTarget {
  kind: 'routine' | 'weekly' | 'custom';
  id: string;
  label: string;
  detail?: string;
}

export interface FocusConfig {
  focusMinutes: number;
  breakMinutes: number;
  soundEnabled: boolean;
  dailyGoalMinutes?: number;
}
