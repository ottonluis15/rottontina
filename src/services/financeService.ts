import { notifyCollections } from '../db/changes';
import { createRepository, getSettingValue, setSettingValue } from '../db/repository';
import type {
  FinanceEntryEntity,
  PiggyBankGoalConfig,
  ShoppingItemEntity,
} from '../types';

export const SHOPPING_ITEMS_COLLECTION = 'shopping_items';
export const FINANCE_ENTRIES_COLLECTION = 'finance_entries';

const PIGGY_GOAL_KV_KEY = 'finance_piggy_goal_v1';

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
  notifyCollections(PIGGY_GOAL_KV_KEY);
}
