import { createEntityId } from '../config/appInfo';
import { notifyCollections } from '../db/changes';
import { createRepository, getSettingValue, setSettingValue } from '../db/repository';
import type {
  FinanceEntryEntity,
  PiggyBankGoalConfig,
  PiggyBankGoalItem,
  ShoppingItemEntity,
} from '../types';

export const SHOPPING_ITEMS_COLLECTION = 'shopping_items';
export const FINANCE_ENTRIES_COLLECTION = 'finance_entries';

const PIGGY_GOAL_KV_KEY = 'finance_piggy_goal_v1';
const PIGGY_GOALS_LIST_KV_KEY = 'finance_piggy_goals_v2';

export const shoppingItemsRepo = createRepository<ShoppingItemEntity>(SHOPPING_ITEMS_COLLECTION);
export const financeEntriesRepo = createRepository<FinanceEntryEntity>(FINANCE_ENTRIES_COLLECTION);

const DEFAULT_PIGGY_GOAL: PiggyBankGoalConfig = {
  name: 'Reserva pessoal',
  targetAmount: 5000,
};

// ---------- Lista de compras ----------

export async function listShoppingItems(): Promise<ShoppingItemEntity[]> {
  const list = await shoppingItemsRepo.list();
  return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function saveShoppingItem(item: ShoppingItemEntity): Promise<ShoppingItemEntity> {
  return shoppingItemsRepo.save(item);
}

// ---------- Calculadora mensal e Cofrinho ----------

export async function listFinanceEntries(): Promise<FinanceEntryEntity[]> {
  const list = await financeEntriesRepo.list();
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveFinanceEntry(entry: FinanceEntryEntity): Promise<FinanceEntryEntity> {
  return financeEntriesRepo.save(entry);
}

export async function loadPiggyBankGoal(): Promise<PiggyBankGoalConfig> {
  const saved = await getSettingValue<PiggyBankGoalConfig>(PIGGY_GOAL_KV_KEY, DEFAULT_PIGGY_GOAL);
  return {
    name: saved?.name ?? DEFAULT_PIGGY_GOAL.name,
    targetAmount:
      typeof saved?.targetAmount === 'number' && Number.isFinite(saved.targetAmount)
        ? saved.targetAmount
        : DEFAULT_PIGGY_GOAL.targetAmount,
  };
}

export async function savePiggyBankGoal(goal: PiggyBankGoalConfig): Promise<void> {
  await setSettingValue(PIGGY_GOAL_KV_KEY, goal);
  const list = await getSettingValue<PiggyBankGoalItem[] | null>(PIGGY_GOALS_LIST_KV_KEY, null);
  if (Array.isArray(list) && list.length > 0) {
    const updated = [{ ...list[0], name: goal.name, targetAmount: goal.targetAmount }, ...list.slice(1)];
    await setSettingValue(PIGGY_GOALS_LIST_KV_KEY, updated);
  }
  notifyCollections('finance_goal');
}

/** Carrega todas as metas do Cofrinho (sempre inclui a meta principal em primeiro lugar) */
export async function loadPiggyBankGoals(): Promise<PiggyBankGoalItem[]> {
  const [savedList, primary] = await Promise.all([
    getSettingValue<PiggyBankGoalItem[] | null>(PIGGY_GOALS_LIST_KV_KEY, null),
    loadPiggyBankGoal(),
  ]);

  if (Array.isArray(savedList) && savedList.length > 0) {
    return savedList.map((g, idx) => ({
      id: g.id || createEntityId('pgoal'),
      name: idx === 0 ? primary.name : g.name || 'Meta',
      targetAmount:
        idx === 0
          ? primary.targetAmount
          : typeof g.targetAmount === 'number' && Number.isFinite(g.targetAmount)
          ? g.targetAmount
          : 1000,
      color: g.color || '#f59e0b',
    }));
  }

  return [
    {
      id: 'pgoal_primary',
      name: primary.name,
      targetAmount: primary.targetAmount,
      color: '#f59e0b',
    },
  ];
}

/** Salva a lista de metas do Cofrinho e sincroniza a meta principal (`goals[0]`) */
export async function savePiggyBankGoals(goals: PiggyBankGoalItem[]): Promise<PiggyBankGoalItem[]> {
  const normalized =
    goals.length > 0
      ? goals
      : [
          {
            id: 'pgoal_primary',
            name: DEFAULT_PIGGY_GOAL.name,
            targetAmount: DEFAULT_PIGGY_GOAL.targetAmount,
            color: '#f59e0b',
          },
        ];

  await setSettingValue(PIGGY_GOALS_LIST_KV_KEY, normalized);
  await setSettingValue(PIGGY_GOAL_KV_KEY, {
    name: normalized[0].name,
    targetAmount: normalized[0].targetAmount,
  });
  notifyCollections('finance_goal');
  return normalized;
}
