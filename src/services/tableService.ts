import { createEntityId } from '../config/appInfo';
import { createRepository } from '../db/repository';
import type { TableRowEntity, TableSchemaRecord } from '../types';
import { getTodayIso } from '../utils/tableUtils';

export const TABLES_COLLECTION = 'tables';
export const TABLE_ROWS_COLLECTION = 'table_rows';
export const UPCOMING_TABLE_ID = 'upcoming_default';

export const tablesRepository = createRepository<TableSchemaRecord>(TABLES_COLLECTION);
export const tableRowsRepository = createRepository<TableRowEntity>(TABLE_ROWS_COLLECTION);

/** Garante a criação inicial da tabela "O que vem por aí" com campos padrão (Name, Date, Tags) */
export async function ensureUpcomingTable(): Promise<{
  table: TableSchemaRecord;
  rows: TableRowEntity[];
}> {
  let table = await tablesRepository.getById(UPCOMING_TABLE_ID);
  const now = new Date().toISOString();

  if (!table) {
    table = await tablesRepository.save({
      id: UPCOMING_TABLE_ID,
      name: 'O que vem por aí',
      description: 'Compromissos, entregas e eventos sincronizados entre Tabela e Calendário mensal.',
      scope: 'upcoming',
      fields: [
        { id: 'name', name: 'Name', type: 'text', locked: true },
        { id: 'date', name: 'Date', type: 'date', locked: true },
        {
          id: 'tags',
          name: 'Tags',
          type: 'tags',
          locked: true,
          options: [
            { id: 'tag_pessoal', label: 'Pessoal', color: '#7c6af7' },
            { id: 'tag_estudo', label: 'Estudo', color: '#3b82f6' },
            { id: 'tag_saude', label: 'Saúde', color: '#10b981' },
            { id: 'tag_financas', label: 'Finanças', color: '#f59e0b' },
            { id: 'tag_urgente', label: 'Importante', color: '#ef4444' },
            { id: 'tag_lazer', label: 'Lazer', color: '#ec4899' },
          ],
        },
      ],
      createdAt: now,
      updatedAt: now,
    });

    // Item de exemplo inicial apenas na primeira abertura
    await tableRowsRepository.save({
      id: createEntityId('row'),
      tableId: UPCOMING_TABLE_ID,
      values: {
        name: 'Organizar compromissos do mês',
        date: getTodayIso(),
        tags: ['tag_pessoal'],
      },
      reminderAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  const allRows = await tableRowsRepository.list();
  const rows = allRows
    .filter((row) => row.tableId === UPCOMING_TABLE_ID)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  return { table, rows };
}

export async function saveTableSchema(table: TableSchemaRecord): Promise<TableSchemaRecord> {
  return tablesRepository.save(table);
}

export async function saveTableRow(row: TableRowEntity): Promise<TableRowEntity> {
  return tableRowsRepository.save(row);
}
