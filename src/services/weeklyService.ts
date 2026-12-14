import { createEntityId } from '../config/appInfo';
import { createRepository, getSettingValue, setSettingValue } from '../db/repository';
import type {
  DayOfWeekKey,
  RecurringWeeklyRule,
  WeeklyArchiveEntity,
  WeeklyTaskEntity,
  WeeklyTemplateEntity,
} from '../types';
import { formatWeekRangeLabel } from '../utils/weekUtils';

export const WEEKLY_TASKS_COLLECTION = 'weekly_tasks';
export const WEEKLY_RECURRING_COLLECTION = 'weekly_recurring';
export const WEEKLY_ARCHIVES_COLLECTION = 'weekly_archives';
export const WEEKLY_TEMPLATES_COLLECTION = 'weekly_templates';

const MATERIALIZED_KV_KEY = 'weekly_recurring_materialized_v1';

export const weeklyTasksRepository = createRepository<WeeklyTaskEntity>(WEEKLY_TASKS_COLLECTION);
export const weeklyRecurringRepository =
  createRepository<RecurringWeeklyRule>(WEEKLY_RECURRING_COLLECTION);
export const weeklyArchivesRepository =
  createRepository<WeeklyArchiveEntity>(WEEKLY_ARCHIVES_COLLECTION);
export const weeklyTemplatesRepository =
  createRepository<WeeklyTemplateEntity>(WEEKLY_TEMPLATES_COLLECTION);

function buildOccurrenceKey(weekKey: string, day: DayOfWeekKey, ruleId: string): string {
  return `${weekKey}:${day}:${ruleId}`;
}

/**
 * Carrega as tarefas da semana informada e gera automaticamente qualquer tarefa
 * recorrente ativa cuja regra tenha `startWeekKey <= weekKey` e ainda não tenha sido
 * materializada naquela semana/dia (evita recriar ocorrências já removidas ou arquivadas).
 */
export async function loadWeekTasksWithRecurring(weekKey: string): Promise<{
  tasks: WeeklyTaskEntity[];
  rules: RecurringWeeklyRule[];
}> {
  const [allTasks, allRules, materializedList] = await Promise.all([
    weeklyTasksRepository.list(),
    weeklyRecurringRepository.list(),
    getSettingValue<string[]>(MATERIALIZED_KV_KEY, []),
  ]);

  const materializedSet = new Set(materializedList);
  const weekTasks = allTasks.filter((t) => t.weekKey === weekKey);
  const existingOccurrences = new Set(
    weekTasks
      .filter((t) => t.recurringRuleId)
      .map((t) => buildOccurrenceKey(t.weekKey, t.day, t.recurringRuleId!))
  );

  let changedMaterialized = false;
  const createdNow: WeeklyTaskEntity[] = [];
  const now = new Date().toISOString();

  for (const rule of allRules) {
    if (!rule.active) continue;
    // Gera para a semana inicial da regra e para todas as semanas seguintes
    if (weekKey < rule.startWeekKey) continue;

    for (const day of rule.days) {
      const occKey = buildOccurrenceKey(weekKey, day, rule.id);
      if (materializedSet.has(occKey) || existingOccurrences.has(occKey)) {
        continue;
      }

      const generated = await weeklyTasksRepository.save({
        id: createEntityId('wtask'),
        weekKey,
        day,
        text: rule.text,
        done: false,
        recurringRuleId: rule.id,
        createdAt: now,
        updatedAt: now,
      });

      createdNow.push(generated);
      materializedSet.add(occKey);
      changedMaterialized = true;
    }
  }

  if (changedMaterialized) {
    await setSettingValue(MATERIALIZED_KV_KEY, Array.from(materializedSet));
  }

  const combined = [...weekTasks, ...createdNow].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt)
  );
  const sortedRules = [...allRules].sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  return { tasks: combined, rules: sortedRules };
}

export async function saveWeeklyTask(task: WeeklyTaskEntity): Promise<WeeklyTaskEntity> {
  return weeklyTasksRepository.save(task);
}

/**
 * Cria uma regra de tarefa recorrente e materializa imediatamente as ocorrências
 * na semana atual (`startWeekKey`) para que apareçam na hora no quadro.
 */
export async function createRecurringRuleAndMaterialize(params: {
  text: string;
  days: DayOfWeekKey[];
  startWeekKey: string;
}): Promise<{ rule: RecurringWeeklyRule; generatedTasks: WeeklyTaskEntity[] }> {
  const now = new Date().toISOString();
  const rule = await weeklyRecurringRepository.save({
    id: createEntityId('wrec'),
    text: params.text.trim(),
    days: params.days,
    startWeekKey: params.startWeekKey,
    active: true,
    createdAt: now,
    updatedAt: now,
  });

  const materializedList = await getSettingValue<string[]>(MATERIALIZED_KV_KEY, []);
  const materializedSet = new Set(materializedList);
  const generatedTasks: WeeklyTaskEntity[] = [];

  for (const day of rule.days) {
    const occKey = buildOccurrenceKey(params.startWeekKey, day, rule.id);
    const task = await weeklyTasksRepository.save({
      id: createEntityId('wtask'),
      weekKey: params.startWeekKey,
      day,
      text: rule.text,
      done: false,
      recurringRuleId: rule.id,
      createdAt: now,
      updatedAt: now,
    });
    generatedTasks.push(task);
    materializedSet.add(occKey);
  }

  await setSettingValue(MATERIALIZED_KV_KEY, Array.from(materializedSet));
  return { rule, generatedTasks };
}

export async function saveRecurringRule(rule: RecurringWeeklyRule): Promise<RecurringWeeklyRule> {
  return weeklyRecurringRepository.save(rule);
}

/** Lista todas as semanas arquivadas ordenadas da mais recente para a mais antiga */
export async function listArchivedWeeks(): Promise<WeeklyArchiveEntity[]> {
  const list = await weeklyArchivesRepository.list();
  return list.sort((a, b) => b.archivedAt.localeCompare(a.archivedAt));
}

/**
 * Arquiva uma semana em um clique: salva snapshot completo no histórico (`weekly_archives`)
 * e remove as tarefas da semana ativa para deixá-la limpa (mantendo o registro no histórico).
 */
export async function archiveWeekSnapshot(
  weekKey: string,
  tasks: WeeklyTaskEntity[]
): Promise<WeeklyArchiveEntity> {
  const now = new Date().toISOString();
  const archive = await weeklyArchivesRepository.save({
    id: createEntityId('warch'),
    weekKey,
    rangeLabel: formatWeekRangeLabel(weekKey),
    archivedAt: now,
    totalTasks: tasks.length,
    completedTasks: tasks.filter((t) => t.done).length,
    tasks: tasks.map((t) => ({
      id: t.id,
      day: t.day,
      text: t.text,
      done: t.done,
      wasRecurring: Boolean(t.recurringRuleId),
    })),
    createdAt: now,
    updatedAt: now,
  });

  // Limpa as tarefas ativas daquela semana após o arquivamento
  for (const task of tasks) {
    await weeklyTasksRepository.hardDelete(task.id);
  }

  return archive;
}

// ---------- Templates de Planejamento semanal (Etapa 22 - v1.22.0) ----------

export async function listWeeklyTemplates(): Promise<WeeklyTemplateEntity[]> {
  const list = await weeklyTemplatesRepository.list();
  return list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export async function saveWeekAsTemplate(
  name: string,
  tasks: WeeklyTaskEntity[]
): Promise<WeeklyTemplateEntity> {
  const now = new Date().toISOString();
  return weeklyTemplatesRepository.save({
    id: createEntityId('wtpl'),
    name: name.trim(),
    tasks: tasks
      .filter((t) => t.text.trim())
      .map((t) => ({ day: t.day, text: t.text.trim() })),
    createdAt: now,
    updatedAt: now,
  });
}

/** Aplica um template semanal na semana alvo, pulando duplicatas exatas no mesmo dia */
export async function applyWeeklyTemplate(
  template: WeeklyTemplateEntity,
  targetWeekKey: string,
  existingTasks: WeeklyTaskEntity[]
): Promise<WeeklyTaskEntity[]> {
  const existingKeys = new Set(
    existingTasks.map((t) => `${t.day}::${t.text.trim().toLowerCase()}`)
  );
  const now = new Date().toISOString();
  const created: WeeklyTaskEntity[] = [];

  for (const item of template.tasks) {
    const key = `${item.day}::${item.text.trim().toLowerCase()}`;
    if (existingKeys.has(key)) continue;
    const saved = await weeklyTasksRepository.save({
      id: createEntityId('wtask'),
      weekKey: targetWeekKey,
      day: item.day,
      text: item.text.trim(),
      done: false,
      recurringRuleId: null,
      createdAt: now,
      updatedAt: now,
    });
    created.push(saved);
    existingKeys.add(key);
  }

  return created;
}
