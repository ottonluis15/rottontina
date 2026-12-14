import { createEntityId } from '../config/appInfo';
import { createRepository } from '../db/repository';
import {
  createBlankDiaryEntry,
  diaryRepository,
  saveDiaryEntry,
} from './diaryService';
import { saveShoppingItem } from './financeService';
import {
  ensureUpcomingTable,
  tableRowsRepository,
} from './tableService';
import { weeklyTasksRepository } from './weeklyService';
import type { QuickNoteEntity } from '../types';
import { getTodayDayOfWeekKey } from '../utils/habitUtils';
import { getTodayIso } from '../utils/tableUtils';
import { getCurrentWeekKey } from '../utils/weekUtils';

export const QUICK_NOTES_COLLECTION = 'quick_notes';

export const quickNotesRepository = createRepository<QuickNoteEntity>(QUICK_NOTES_COLLECTION);

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br />');
}

export async function listQuickNotes(): Promise<QuickNoteEntity[]> {
  const list = await quickNotesRepository.list();
  return list.sort((a, b) => {
    const aPin = a.pinned ? 1 : 0;
    const bPin = b.pinned ? 1 : 0;
    if (aPin !== bPin) return bPin - aPin;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export async function addQuickNote(text: string): Promise<QuickNoteEntity> {
  const trimmed = text.trim();
  const now = new Date().toISOString();
  return quickNotesRepository.save({
    id: createEntityId('qnote'),
    text: trimmed,
    pinned: false,
    createdAt: now,
    updatedAt: now,
  });
}

export async function togglePinQuickNote(note: QuickNoteEntity): Promise<QuickNoteEntity> {
  return quickNotesRepository.save({
    ...note,
    pinned: !note.pinned,
    updatedAt: new Date().toISOString(),
  });
}

/** Converte nota rápida em tarefa de hoje no Planejamento semanal */
export async function convertNoteToWeeklyTask(note: QuickNoteEntity): Promise<void> {
  const now = new Date().toISOString();
  await weeklyTasksRepository.save({
    id: createEntityId('wtask'),
    weekKey: getCurrentWeekKey(),
    day: getTodayDayOfWeekKey(),
    text: note.text,
    done: false,
    createdAt: now,
    updatedAt: now,
  });
  await quickNotesRepository.hardDelete(note.id);
}

/** Converte nota rápida em item na tabela "O que vem por aí" (com a data de hoje) */
export async function convertNoteToUpcomingItem(note: QuickNoteEntity): Promise<void> {
  const { table } = await ensureUpcomingTable();
  const now = new Date().toISOString();
  await tableRowsRepository.save({
    id: createEntityId('row'),
    tableId: table.id,
    values: {
      name: note.text,
      date: getTodayIso(),
      tags: [],
    },
    reminderAt: null,
    createdAt: now,
    updatedAt: now,
  });
  await quickNotesRepository.hardDelete(note.id);
}

/** Converte nota rápida em item pendente da Lista de compras */
export async function convertNoteToShoppingItem(note: QuickNoteEntity): Promise<void> {
  const now = new Date().toISOString();
  await saveShoppingItem({
    id: createEntityId('shop'),
    name: note.text,
    quantity: '',
    category: '',
    done: false,
    createdAt: now,
    updatedAt: now,
  });
  await quickNotesRepository.hardDelete(note.id);
}

/** Envia a nota rápida como novo parágrafo na página de hoje do Diário */
export async function convertNoteToDiaryBlock(note: QuickNoteEntity): Promise<void> {
  const today = getTodayIso();
  const existing = (await diaryRepository.getById(today)) || createBlankDiaryEntry(today);
  const hasOnlyEmptyBlock =
    existing.blocks.length === 1 &&
    existing.blocks[0].type === 'paragraph' &&
    existing.blocks[0].html.trim() === '';

  const newBlock = {
    id: createEntityId('blk'),
    type: 'paragraph' as const,
    html: escapeHtml(note.text),
  };

  await saveDiaryEntry({
    ...existing,
    blocks: hasOnlyEmptyBlock ? [newBlock] : [...existing.blocks, newBlock],
    updatedAt: new Date().toISOString(),
  });
  await quickNotesRepository.hardDelete(note.id);
}
