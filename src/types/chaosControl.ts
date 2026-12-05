import type { EntityBase } from './index';

// Tipos da integração somente leitura com o Chaos Control (Etapa 9 - v1.9.0)

export interface ChaosControlConfig {
  /** Campo único editável nas Configurações: Caminho/URL/pacote do Chaos Control */
  target: string;
  /** URL de fallback opcional para WebView interna ou navegador externo */
  fallbackUrl: string;
  /** Quando abrir uma URL via fallback, preferir a WebView interna do Rottontina */
  preferInternalWebView: boolean;
}

export interface ChaosPocketSummary {
  id: string;
  name: string;
  color: string;
  balance: number; // em Reais (R$)
  goal: number | null; // em Reais (R$) ou null
}

/** Mapeamento configurável caso o usuário importe um JSON em formato diferente do padrão v2.0.0 */
export interface ChaosCustomFieldMapping {
  mode: 'summary' | 'movements';
  valueUnit: 'centavos' | 'reais';
  // Modo resumo direto
  totalBalancePath: string;
  reservedBalancePath: string;
  availableBalancePath: string;
  monthIncomePath: string;
  monthExpensePath: string;
  // Modo lista de lançamentos
  movementsArrayPath: string;
  amountField: string;
  dateField: string;
  pendingField: string;
}

/**
 * Snapshot somente leitura importado de um JSON de backup do Chaos Control.
 * Armazenado apenas no banco do Rottontina — nunca modifica arquivos do Chaos Control.
 */
export interface ChaosSnapshotEntity extends EntityBase {
  fileName: string;
  importedAt: string;
  sourceFormat: 'chaos-v1' | 'custom-mapping';
  sourceVersion: number | null;
  referenceMonthKey: string; // YYYY-MM
  latestMovementDate: string | null; // YYYY-MM-DD
  primaryAccount: string;
  /** Saldo total confirmado em R$ (Movements !Pending e Date <= hoje) */
  totalBalance: number;
  /** Total reservado em Caixinhas em R$ (Transfers com Date <= hoje) */
  reservedBalance: number;
  /** Saldo disponível livre em R$ (totalBalance - reservedBalance) */
  availableBalance: number;
  /** Entradas confirmadas no mês de referência em R$ */
  monthIncome: number;
  /** Saídas confirmadas no mês de referência em R$ (valor positivo) */
  monthExpense: number;
  /** Resultado do mês de referência em R$ (monthIncome - monthExpense) */
  monthResult: number;
  /** Contas pendentes a pagar em R$ (valor positivo) */
  pendingPayable: number;
  /** Contas pendentes a receber em R$ (valor positivo) */
  pendingReceivable: number;
  movementsCount: number;
  pocketsCount: number;
  cardsCount: number;
  pockets: ChaosPocketSummary[];
}

export interface DesktopOpenChaosResult {
  ok: boolean;
  mode: 'executable' | 'project' | 'external' | 'none';
  message?: string;
}

export interface ChaosLaunchOutcome {
  status: 'opened-native' | 'opened-external' | 'open-webview' | 'fallback-needed';
  message: string;
  url?: string;
}
