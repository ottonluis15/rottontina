import { createEntityId } from '../config/appInfo';
import { createRepository, getSettingValue, setSettingValue } from '../db/repository';
import type { DiaryEntryEntity } from '../types';

export const DIARY_COLLECTION = 'diary_entries';
const DIARY_PROMPTS_KV_KEY = 'diary_guided_prompts_v1';

export const diaryRepository = createRepository<DiaryEntryEntity>(DIARY_COLLECTION);

export const DEFAULT_DIARY_PROMPTS: string[] = [
  'Pelo que sou grato hoje?',
  'Qual foi o melhor momento do meu dia?',
  'O que eu aprendi hoje que quero lembrar?',
  'O que drenou minha energia hoje e como lidar melhor com isso?',
  'Qual pequena vitória eu tive hoje?',
  'Que pensamento ocupou mais a minha mente hoje?',
  'O que posso fazer amanhã para ter um dia mais leve e produtivo?',
  'Com quem tive uma boa conversa ou conexão hoje?',
  'Que hábito ou escolha de hoje me deixou orgulhoso(a)?',
  'Se eu resumisse o dia de hoje em uma frase, qual seria?',
];

export async function listDiaryEntries(): Promise<DiaryEntryEntity[]> {
  const all = await diaryRepository.list();
  return all.sort((a, b) => b.date.localeCompare(a.date));
}

export async function saveDiaryEntry(entry: DiaryEntryEntity): Promise<DiaryEntryEntity> {
  return diaryRepository.save(entry);
}

export function createBlankDiaryEntry(isoDate: string): DiaryEntryEntity {
  const now = new Date().toISOString();
  return {
    id: isoDate,
    date: isoDate,
    title: '',
    coverImageId: null,
    mood: null,
    energy: null,
    tags: [],
    sleepHours: null,
    waterLiters: null,
    blocks: [{ id: createEntityId('blk'), type: 'paragraph', html: '' }],
    createdAt: now,
    updatedAt: now,
  };
}

export async function loadDiaryPrompts(): Promise<string[]> {
  const saved = await getSettingValue<string[]>(DIARY_PROMPTS_KV_KEY, DEFAULT_DIARY_PROMPTS);
  return Array.isArray(saved) && saved.length > 0 ? saved : [...DEFAULT_DIARY_PROMPTS];
}

export async function saveDiaryPrompts(prompts: string[]): Promise<void> {
  await setSettingValue(DIARY_PROMPTS_KV_KEY, prompts);
}
