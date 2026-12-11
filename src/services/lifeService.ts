import { getDatabase } from '../db/database';
import { createEntityId } from '../config/appInfo';
import { createRepository, getSettingValue, setSettingValue } from '../db/repository';
import type {
  BucketListItemEntity,
  GoalFieldEntity,
  LifeSummaryConfig,
  MonthlyReflectionEntity,
  TimeCapsuleEntity,
} from '../types';

export const GOAL_FIELDS_COLLECTION = 'goal_fields';
export const MONTHLY_REFLECTIONS_COLLECTION = 'monthly_reflections';
export const BUCKET_LIST_COLLECTION = 'bucket_list';
export const TIME_CAPSULES_COLLECTION = 'time_capsules';

const GOALS_YEAR_KV_KEY = 'life_goals_year_v1';
const GOALS_SEEDED_KV_KEY = 'life_goals_seeded_v1';
const REFLECTION_PROMPTS_KV_KEY = 'life_reflection_prompts_v1';
const LIFE_SUMMARY_KV_KEY = 'life_summary_v1';

export const goalFieldsRepo = createRepository<GoalFieldEntity>(GOAL_FIELDS_COLLECTION);
export const reflectionsRepo = createRepository<MonthlyReflectionEntity>(
  MONTHLY_REFLECTIONS_COLLECTION
);
export const bucketListRepo = createRepository<BucketListItemEntity>(BUCKET_LIST_COLLECTION);
export const timeCapsulesRepo = createRepository<TimeCapsuleEntity>(TIME_CAPSULES_COLLECTION);

export const DEFAULT_REFLECTION_PROMPTS: string[] = [
  'O que foi bom neste mês?',
  'O que eu aprendi?',
  'O que posso melhorar?',
  'Metas para o próximo mês',
];

// ---------- Objetivos para o ano ----------

export async function loadGoalsData(): Promise<{ year: number; fields: GoalFieldEntity[] }> {
  const defaultYear = new Date().getFullYear();
  const [year, seeded, existing] = await Promise.all([
    getSettingValue<number|null>(GOALS_YEAR_KV_KEY, null),
    getSettingValue<boolean>(GOALS_SEEDED_KV_KEY, false),
    goalFieldsRepo.list(),
  ]);

  if (year === null) {
    const db = await getDatabase();
    const tx = db.transaction('kv','readwrite');
    if (!await tx.store.get(GOALS_YEAR_KV_KEY)) await tx.store.put({key:GOALS_YEAR_KV_KEY,value:defaultYear,updatedAt:new Date().toISOString()});
    await tx.done;
  }
  let fields = existing;
  if (!seeded && fields.length === 0) {
    const now = new Date().toISOString();
    const initial: GoalFieldEntity[] = [
      { id: 'gf_hobbies', name: 'Hobbies', color: '#ec4899', items: [], createdAt: now, updatedAt: now },
      { id: 'gf_viagens', name: 'Viagens', color: '#06b6d4', items: [], createdAt: now, updatedAt: now },
      {
        id: 'gf_relacionamento',
        name: 'Relacionamento',
        color: '#f43f5e',
        items: [],
        createdAt: now,
        updatedAt: now,
      },
      { id: 'gf_saude', name: 'Saúde', color: '#10b981', items: [], createdAt: now, updatedAt: now },
      {
        id: 'gf_financeiro',
        name: 'Financeiro',
        color: '#f59e0b',
        items: [],
        createdAt: now,
        updatedAt: now,
      },
    ];
    for (const f of initial) await goalFieldsRepo.save(f);
    await setSettingValue(GOALS_SEEDED_KV_KEY, true);
    fields = initial;
  }

  return {
    year: year ?? defaultYear,
    fields: fields.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  };
}

export async function saveGoalsYear(year: number): Promise<void> {
  const db = await getDatabase();
  const tx = db.transaction(['kv','entities'], 'readwrite');
  const kv = tx.objectStore('kv');
  const previous = Number((await kv.get(GOALS_YEAR_KV_KEY))?.value ?? new Date().getFullYear());
  if (previous !== year) {
    const rows = await tx.objectStore('entities').index('by-collection').getAll(GOAL_FIELDS_COLLECTION);
    const updatedAt = new Date().toISOString();
    const fields = rows.map(r => r.data as GoalFieldEntity);
    await kv.put({key: 'retrospectiva_objetivos_' + previous, value: fields, updatedAt});
    await kv.put({key: GOALS_YEAR_KV_KEY, value: year, updatedAt});
  }
  await tx.done;
}

export async function saveGoalField(field: GoalFieldEntity): Promise<GoalFieldEntity> {
  return goalFieldsRepo.save(field);
}

// ---------- Reflexão mensal ----------

export async function loadReflectionsAndPrompts(): Promise<{
  reflections: MonthlyReflectionEntity[];
  defaultPrompts: string[];
}> {
  const [reflections, prompts] = await Promise.all([
    reflectionsRepo.list(),
    getSettingValue<string[]>(REFLECTION_PROMPTS_KV_KEY, DEFAULT_REFLECTION_PROMPTS),
  ]);
  return {
    reflections: reflections.sort((a, b) => b.monthKey.localeCompare(a.monthKey)),
    defaultPrompts:
      Array.isArray(prompts) && prompts.length > 0 ? prompts : [...DEFAULT_REFLECTION_PROMPTS],
  };
}

export async function saveMonthlyReflection(
  entry: MonthlyReflectionEntity
): Promise<MonthlyReflectionEntity> {
  return reflectionsRepo.save(entry);
}

export async function saveDefaultReflectionPrompts(prompts: string[]): Promise<void> {
  await setSettingValue(REFLECTION_PROMPTS_KV_KEY, prompts);
}

// ---------- Antes de morrer ----------

export async function loadBucketList(): Promise<BucketListItemEntity[]> {
  const items = await bucketListRepo.list();
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function saveBucketListItem(
  item: BucketListItemEntity
): Promise<BucketListItemEntity> {
  return bucketListRepo.save(item);
}

// ---------- Cápsula do tempo ----------

export async function loadTimeCapsules(): Promise<TimeCapsuleEntity[]> {
  const list = await timeCapsulesRepo.list();
  return list.sort((a, b) => a.unlockDate.localeCompare(b.unlockDate));
}

export async function saveTimeCapsule(capsule: TimeCapsuleEntity): Promise<TimeCapsuleEntity> {
  return timeCapsulesRepo.save(capsule);
}

// ---------- VIDA EM RESUMO ----------

export async function loadLifeSummary(): Promise<LifeSummaryConfig> {
  const fallback: LifeSummaryConfig = {
    title: 'VIDA EM RESUMO',
    subtitle: 'Painel geral da sua jornada, metas, emoções, hábitos e visão de futuro.',
    coverImageId: null,
    blocks: [
      {
        id: createEntityId('blk'),
        type: 'heading2',
        html: 'Minha direção e valores',
      },
      {
        id: createEntityId('blk'),
        type: 'paragraph',
        html: 'Use este espaço livre para escrever sua visão de vida, colar fotos inspiradoras e GIFs marcantes.',
      },
    ],
  };
  const saved = await getSettingValue<LifeSummaryConfig>(LIFE_SUMMARY_KV_KEY, fallback);
  return { ...fallback, ...saved };
}

export async function saveLifeSummary(summary: LifeSummaryConfig): Promise<void> {
  await setSettingValue(LIFE_SUMMARY_KV_KEY, summary);
}
