import { createEntityId } from '../config/appInfo';
import { createRepository } from '../db/repository';
import {
  saveTableRow,
  saveTableSchema,
  tableRowsRepository,
  tablesRepository,
} from './tableService';
import type {
  CellValue,
  FieldDefinition,
  HobbyEntity,
  HobbyTemplateKey,
  TableRowEntity,
  TableSchemaRecord,
} from '../types';

export const HOBBIES_COLLECTION = 'hobbies';
export const hobbiesRepo = createRepository<HobbyEntity>(HOBBIES_COLLECTION);

export interface HobbyTemplateSpec {
  key: HobbyTemplateKey;
  title: string;
  icon: string;
  description: string;
  defaultTableName: string;
  buildFields: () => FieldDefinition[];
  sampleRow?: (fields: FieldDefinition[]) => Record<string, CellValue>;
}

/** Templates prontos de Hobbies com campos e colunas de status para Tabela, Galeria e Kanban */
export const HOBBY_TEMPLATES: HobbyTemplateSpec[] = [
  {
    key: 'livros',
    title: 'Livros',
    icon: '📚',
    description: 'Controle livros por status de leitura, autor, páginas, nota e capas.',
    defaultTableName: 'Minha Estante',
    buildFields: () => [
      { id: 'titulo', name: 'Título', type: 'text' },
      { id: 'autor', name: 'Autor', type: 'text' },
      {
        id: 'status',
        name: 'Status',
        type: 'select',
        options: [
          { id: 'st_quero', label: 'Quero ler', color: '#64748b' },
          { id: 'st_lendo', label: 'Lendo', color: '#3b82f6' },
          { id: 'st_lido', label: 'Concluído', color: '#10b981' },
        ],
      },
      { id: 'nota', name: 'Nota (0-10)', type: 'number' },
      {
        id: 'tags',
        name: 'Gênero',
        type: 'tags',
        options: [
          { id: 'g_ficcao', label: 'Ficção', color: '#7c6af7' },
          { id: 'g_naoficcao', label: 'Não-ficção', color: '#06b6d4' },
          { id: 'g_dev', label: 'Desenvolvimento', color: '#f59e0b' },
        ],
      },
    ],
    sampleRow: () => ({
      titulo: 'Hábitos Atômicos',
      autor: 'James Clear',
      status: 'st_quero',
      nota: '',
      tags: ['g_dev'],
    }),
  },
  {
    key: 'filmes',
    title: 'Filmes e Séries',
    icon: '🎬',
    description: 'Watchlist com capa, status, tipo, avaliação e link da plataforma.',
    defaultTableName: 'Watchlist',
    buildFields: () => [
      { id: 'titulo', name: 'Título', type: 'text' },
      {
        id: 'status',
        name: 'Status',
        type: 'select',
        options: [
          { id: 'st_quero', label: 'Quero assistir', color: '#64748b' },
          { id: 'st_vendo', label: 'Assistindo', color: '#3b82f6' },
          { id: 'st_visto', label: 'Concluído', color: '#10b981' },
        ],
      },
      {
        id: 'formato',
        name: 'Formato',
        type: 'tags',
        options: [
          { id: 'f_filme', label: 'Filme', color: '#ec4899' },
          { id: 'f_serie', label: 'Série', color: '#7c6af7' },
          { id: 'f_anime', label: 'Anime', color: '#f97316' },
        ],
      },
      { id: 'nota', name: 'Nota (0-10)', type: 'number' },
      { id: 'link', name: 'Onde assistir', type: 'link' },
    ],
  },
  {
    key: 'jogos',
    title: 'Jogos',
    icon: '🎮',
    description: 'Organize seu backlog, jogos em andamento, zerados, plataforma e horas.',
    defaultTableName: 'Biblioteca de Jogos',
    buildFields: () => [
      { id: 'nome', name: 'Jogo', type: 'text' },
      {
        id: 'status',
        name: 'Status',
        type: 'select',
        options: [
          { id: 'st_backlog', label: 'Quero jogar', color: '#64748b' },
          { id: 'st_jogando', label: 'Jogando', color: '#3b82f6' },
          { id: 'st_zerado', label: 'Zerado', color: '#10b981' },
        ],
      },
      { id: 'plataforma', name: 'Plataforma', type: 'text' },
      { id: 'horas', name: 'Horas', type: 'number' },
      { id: 'nota', name: 'Nota (0-10)', type: 'number' },
    ],
  },
  {
    key: 'treino',
    title: 'Treino',
    icon: '💪',
    description: 'Fichas de treino, exercícios, cargas, repetições e evolução.',
    defaultTableName: 'Exercícios e Cargas',
    buildFields: () => [
      { id: 'exercicio', name: 'Exercício', type: 'text' },
      {
        id: 'status',
        name: 'Status',
        type: 'select',
        options: [
          { id: 'st_planejado', label: 'Quero fazer', color: '#64748b' },
          { id: 'st_ativo', label: 'Na ficha atual', color: '#3b82f6' },
          { id: 'st_meta', label: 'Meta batida', color: '#10b981' },
        ],
      },
      { id: 'grupo', name: 'Grupo muscular', type: 'text' },
      { id: 'series', name: 'Séries x Reps', type: 'text' },
      { id: 'carga', name: 'Carga (kg)', type: 'number' },
    ],
  },
  {
    key: 'estudos',
    title: 'Estudos',
    icon: '📖',
    description: 'Trilhas de cursos, assuntos, prazos, links e revisões.',
    defaultTableName: 'Trilha de Estudos',
    buildFields: () => [
      { id: 'tema', name: 'Assunto / Curso', type: 'text' },
      {
        id: 'status',
        name: 'Status',
        type: 'select',
        options: [
          { id: 'st_todo', label: 'Quero estudar', color: '#64748b' },
          { id: 'st_doing', label: 'Estudando', color: '#3b82f6' },
          { id: 'st_done', label: 'Concluído', color: '#10b981' },
        ],
      },
      { id: 'prazo', name: 'Prazo', type: 'date' },
      { id: 'material', name: 'Link do material', type: 'link' },
      { id: 'revisado', name: 'Revisado', type: 'checkbox' },
    ],
  },
  {
    key: 'em-branco',
    title: 'Em branco',
    icon: '✨',
    description: 'Comece do zero com uma tabela limpa pronta para personalizar como quiser.',
    defaultTableName: 'Tabela principal',
    buildFields: () => [
      { id: 'nome', name: 'Item', type: 'text' },
      {
        id: 'status',
        name: 'Status',
        type: 'select',
        options: [
          { id: 'st_quero', label: 'Quero fazer', color: '#64748b' },
          { id: 'st_fazendo', label: 'Fazendo', color: '#3b82f6' },
          { id: 'st_feito', label: 'Concluído', color: '#10b981' },
        ],
      },
    ],
  },
];

export function getHobbyTableScope(hobbyId: string): string {
  return `hobby:${hobbyId}`;
}

export async function listHobbies(): Promise<HobbyEntity[]> {
  const list = await hobbiesRepo.list();
  return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function saveHobby(hobby: HobbyEntity): Promise<HobbyEntity> {
  return hobbiesRepo.save(hobby);
}

/** Cria um novo hobby a partir de um template pronto, já criando sua primeira tabela no repositório `tables` */
export async function createHobbyFromTemplate(params: {
  templateKey: HobbyTemplateKey;
  customName?: string;
  customIcon?: string;
}): Promise<HobbyEntity> {
  const spec =
    HOBBY_TEMPLATES.find((t) => t.key === params.templateKey) ||
    HOBBY_TEMPLATES[HOBBY_TEMPLATES.length - 1];
  const now = new Date().toISOString();

  const hobbyId = createEntityId('hobby');
  const hobby = await hobbiesRepo.save({
    id: hobbyId,
    name: params.customName?.trim() || (spec.key === 'em-branco' ? 'Novo Hobby' : spec.title),
    icon: params.customIcon?.trim() || spec.icon,
    coverImageId: null,
    template: spec.key,
    notesBlocks: [{ id: createEntityId('blk'), type: 'paragraph', html: '' }],
    createdAt: now,
    updatedAt: now,
  });

  const fields = spec.buildFields();
  const tableId = createEntityId('tbl');
  await saveTableSchema({
    id: tableId,
    name: spec.defaultTableName,
    scope: getHobbyTableScope(hobbyId),
    fields,
    createdAt: now,
    updatedAt: now,
  });

  if (spec.sampleRow) {
    await saveTableRow({
      id: createEntityId('row'),
      tableId,
      values: spec.sampleRow(fields),
      reminderAt: null,
      coverMediaId: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  return hobby;
}

/** Carrega todas as tabelas e linhas pertencentes a um hobby específico */
export async function loadHobbyTablesAndRows(hobbyId: string): Promise<{
  tables: TableSchemaRecord[];
  rowsByTable: Record<string, TableRowEntity[]>;
}> {
  const scope = getHobbyTableScope(hobbyId);
  const [allTables, allRows] = await Promise.all([
    tablesRepository.list(),
    tableRowsRepository.list(),
  ]);

  const tables = allTables
    .filter((t) => t.scope === scope)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const tableIds = new Set(tables.map((t) => t.id));
  const rowsByTable: Record<string, TableRowEntity[]> = {};
  for (const t of tables) rowsByTable[t.id] = [];

  for (const row of allRows) {
    if (tableIds.has(row.tableId)) {
      rowsByTable[row.tableId].push(row);
    }
  }
  for (const id of Object.keys(rowsByTable)) {
    rowsByTable[id].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  return { tables, rowsByTable };
}

/** Cria uma nova tabela personalizável vinculada a um hobby */
export async function createTableForHobby(
  hobbyId: string,
  name: string
): Promise<TableSchemaRecord> {
  const now = new Date().toISOString();
  return saveTableSchema({
    id: createEntityId('tbl'),
    name: name.trim() || 'Nova tabela',
    scope: getHobbyTableScope(hobbyId),
    fields: [
      { id: 'nome', name: 'Item', type: 'text' },
      {
        id: 'status',
        name: 'Status',
        type: 'select',
        options: [
          { id: 'st_quero', label: 'Quero fazer', color: '#64748b' },
          { id: 'st_fazendo', label: 'Fazendo', color: '#3b82f6' },
          { id: 'st_concluido', label: 'Concluído', color: '#10b981' },
        ],
      },
    ],
    createdAt: now,
    updatedAt: now,
  });
}

/** Remove tabelas e linhas órfãs vinculadas a um hobby após sua exclusão */
export async function cleanupHobbyTables(hobbyId: string): Promise<void> {
  const { tables, rowsByTable } = await loadHobbyTablesAndRows(hobbyId);
  for (const table of tables) {
    for (const row of rowsByTable[table.id] || []) {
      await tableRowsRepository.hardDelete(row.id);
    }
    await tablesRepository.hardDelete(table.id);
  }
}

/** Conta quantas tabelas cada hobby possui (usado nos cards de preview da Home) */
export async function countTablesByHobby(): Promise<Record<string, number>> {
  const allTables = await tablesRepository.list();
  const counts: Record<string, number> = {};
  for (const t of allTables) {
    if (t.scope.startsWith('hobby:')) {
      const hobbyId = t.scope.slice('hobby:'.length);
      counts[hobbyId] = (counts[hobbyId] || 0) + 1;
    }
  }
  return counts;
}
