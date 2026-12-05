import type { ContentBlock } from './diary';
import type { EntityBase } from './index';

// Tipos da seção Vida (Etapa 6 - v1.6.0)

export interface GoalItem {
  id: string;
  text: string;
  done: boolean;
}

/** Campo/área de Objetivos para o ano (coleção `goal_fields`) */
export interface GoalFieldEntity extends EntityBase {
  name: string;
  color: string;
  items: GoalItem[];
}

export interface ReflectionQuestion {
  id: string;
  prompt: string;
  answer: string;
}

/** Reflexão mensal (coleção `monthly_reflections`, id = `YYYY-MM`) */
export interface MonthlyReflectionEntity extends EntityBase {
  monthKey: string;
  questions: ReflectionQuestion[];
}

/** Item da lista "Antes de morrer" (coleção `bucket_list`) */
export interface BucketListItemEntity extends EntityBase {
  text: string;
  done: boolean;
  completedDate: string | null;
  note: string;
  /** Foto ou GIF local anexado como memória da realização */
  memoryMediaId: string | null;
}

/** Cápsula do tempo bloqueada até `unlockDate` (coleção `time_capsules`) */
export interface TimeCapsuleEntity extends EntityBase {
  title: string;
  unlockDate: string; // YYYY-MM-DD
  content: string;
  mediaId: string | null;
  openedAt: string | null;
}

/** Dados da página VIDA EM RESUMO (salvos em `kv`) */
export interface LifeSummaryConfig {
  title: string;
  subtitle: string;
  coverImageId: string | null;
  blocks: ContentBlock[];
}
