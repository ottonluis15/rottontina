import type { EntityBase } from './index';

// Tipos genéricos e reutilizáveis para tabelas personalizáveis ("O que vem por aí" e Hobbies)

export type FieldType =
  | 'text'
  | 'number'
  | 'date'
  | 'select'
  | 'tags'
  | 'checkbox'
  | 'link'
  | 'rating'
  | 'progress';

export interface ProgressCellValue {
  current: number;
  total: number;
}

export interface SelectOption {
  id: string;
  label: string;
  color: string;
}

export interface FieldDefinition {
  id: string;
  name: string;
  type: FieldType;
  /** Campos padrão bloqueados não podem ser excluídos, mas opções de tags continuam editáveis */
  locked?: boolean;
  options?: SelectOption[];
}

export type CellValue = string | number | boolean | string[] | ProgressCellValue | null;

/** Esquema de uma tabela personalizável (salvo na coleção `tables`) */
export interface TableSchemaRecord extends EntityBase {
  name: string;
  description?: string;
  /** Identificador do dono da tabela (ex.: 'upcoming' ou `hobby:${hobbyId}`) */
  scope: string;
  fields: FieldDefinition[];
}

/** Linha individual de uma tabela (salva na coleção `table_rows` para passar por `deleteItem`) */
export interface TableRowEntity extends EntityBase {
  tableId: string;
  values: Record<string, CellValue>;
  /** Data e hora opcional de lembrete em formato ISO local (`YYYY-MM-DDTHH:mm`) */
  reminderAt: string | null;
  /** Imagem ou GIF de capa opcional do item (usado na Galeria e no Kanban dos Hobbies) */
  coverMediaId?: string | null;
}

export type TableViewMode = 'table' | 'calendar' | 'gallery' | 'kanban';

export type SortDirection = 'asc' | 'desc';

export interface SortConfig {
  fieldId: string;
  direction: SortDirection;
}
