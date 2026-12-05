import type { ContentBlock } from './diary';
import type { EntityBase } from './index';

// Tipos da seção Hobbies (Etapa 7 - v1.7.0)

export type HobbyTemplateKey = 'livros' | 'filmes' | 'jogos' | 'treino' | 'estudos' | 'em-branco';

/** Página individual de Hobby (coleção `hobbies`) */
export interface HobbyEntity extends EntityBase {
  name: string;
  icon: string;
  coverImageId: string | null;
  template: HobbyTemplateKey;
  notesBlocks: ContentBlock[];
}
