import type { EntityBase } from './index';

// Tipos da seção Finanças (Etapa 8 - v1.8.0)

/** Item da Lista de compras (coleção `shopping_items`) */
export interface ShoppingItemEntity extends EntityBase {
  name: string;
  quantity: string;
  category: string;
  /** Preço estimado opcional em R$ (Etapa 22 - v1.22.0) */
  estimatedPrice?: number | null;
  done: boolean;
}

export type FinanceEntryType = 'renda' | 'despesa' | 'cofrinho';

/** Lançamento da Calculadora mensal (coleção `finance_entries`) */
export interface FinanceEntryEntity extends EntityBase {
  monthKey: string; // Formato YYYY-MM
  type: FinanceEntryType;
  description: string;
  amount: number;
}

/** Meta principal do Cofrinho salva em `kv` */
export interface PiggyBankGoalConfig {
  name: string;
  targetAmount: number;
}

/** Item de meta quando o usuário mantém múltiplas metas no Cofrinho (Etapa 22 - v1.22.0) */
export interface PiggyBankGoalItem extends PiggyBankGoalConfig {
  id: string;
  color?: string;
}
