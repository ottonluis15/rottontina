import type { EntityBase } from './index';

// Tipos da Inbox / Notas Rápidas (Etapa 20 - v1.20.0)

/** Nota rápida capturada na Inbox (coleção `quick_notes`) */
export interface QuickNoteEntity extends EntityBase {
  text: string;
  pinned?: boolean;
}
