import type { RouteKey } from '../types';

export const GROUP_NAMES = {
  weekly: 'Tarefas semanais',
  diary: 'Páginas do Diário',
  goals: 'Objetivos',
  upcoming: 'O que vem por aí',
  hobbies: 'Hobbies',
  hobbyItems: 'Itens de hobbies',
  bucket: 'Antes de morrer',
  capsules: 'Cápsulas do tempo',
  trash: 'Lixeira',
} as const;

export type SearchGroup = keyof typeof GROUP_NAMES;

export interface SearchTarget {
  route: RouteKey;
  id: string;
  createToday?: boolean;
  weekKey?: string;
  archiveId?: string;
  hobbyId?: string;
  tableId?: string;
}

export interface SearchHit {
  group: SearchGroup;
  title: string;
  detail: string;
  target: SearchTarget;
}

export type SearchRequest =
  | { type: 'start'; diaryLocked: boolean }
  | { type: 'refresh'; collections: string[]; revision: number }
  | { type: 'query'; query: string; limit: number };

export interface SearchReply {
  revision: number;
  query: string;
  hits: SearchHit[];
  total: number;
  status: 'ready' | 'error';
}
