import type {
  ChaosCustomFieldMapping,
  ChaosPocketSummary,
  ChaosSnapshotEntity,
} from '../types';
import { parseCurrencyInput } from './currency';
import { getTodayIso } from './tableUtils';

export const DEFAULT_CHAOS_MAPPING: ChaosCustomFieldMapping = {
  mode: 'movements',
  valueUnit: 'centavos',
  totalBalancePath: 'total',
  reservedBalancePath: 'reserved',
  availableBalancePath: 'available',
  monthIncomePath: 'income',
  monthExpensePath: 'expense',
  movementsArrayPath: 'Movements',
  amountField: 'Cents',
  dateField: 'Date',
  pendingField: 'Pending',
};

export interface ChaosParseResult {
  ok: boolean;
  needsCustomMapping?: boolean;
  snapshot?: ChaosSnapshotEntity;
  error?: string;
  availablePaths?: string[];
  rawData?: unknown;
}

interface RawChaosMovement {
  Id?: string;
  Date?: string;
  Cents?: number;
  Reason?: string;
  Account?: string;
  Category?: string;
  Pending?: boolean;
}

interface RawChaosPocket {
  Id?: string;
  Name?: string;
  Color?: string;
  Goal?: number | null;
}

interface RawChaosTransfer {
  Id?: string;
  PocketId?: string;
  Date?: string;
  Cents?: number;
}

interface RawChaosBackup {
  Version: number;
  Theme?: string;
  Movements: RawChaosMovement[];
  Pockets: RawChaosPocket[];
  Transfers: RawChaosTransfer[];
  Cards?: string[];
  Bank?: {
    Primary?: string;
    Transfers?: unknown[];
  };
}

/** Verifica se o JSON corresponde ao formato nativo do Chaos Control 2.0.0 (`Version: 1`) */
export function isNativeChaosBackup(raw: unknown): raw is RawChaosBackup {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  return (
    obj.Version === 1 &&
    Array.isArray(obj.Movements) &&
    Array.isArray(obj.Pockets) &&
    Array.isArray(obj.Transfers)
  );
}

/** Lista caminhos (notação de ponto) presentes em um objeto JSON para auxiliar no mapeamento manual */
export function extractJsonPaths(raw: unknown, maxDepth = 3): string[] {
  const paths: string[] = [];

  function walk(node: unknown, prefix: string, depth: number) {
    if (depth > maxDepth || !node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      if (prefix) paths.push(prefix);
      if (node.length > 0 && node[0] && typeof node[0] === 'object' && !Array.isArray(node[0])) {
        const first = node[0] as Record<string, unknown>;
        for (const key of Object.keys(first)) {
          paths.push(`${prefix}[].${key}`);
        }
      }
      return;
    }
    const obj = node as Record<string, unknown>;
    for (const key of Object.keys(obj)) {
      const next = prefix ? `${prefix}.${key}` : key;
      const value = obj[key];
      if (value && typeof value === 'object') {
        if (Array.isArray(value)) {
          paths.push(next);
          walk(value, next, depth + 1);
        } else {
          walk(value, next, depth + 1);
        }
      } else {
        paths.push(next);
      }
    }
  }

  walk(raw, '', 0);
  return Array.from(new Set(paths)).slice(0, 60);
}

function getByPath(obj: unknown, dotPath: string): unknown {
  const trimmed = (dotPath || '').trim();
  if (!trimmed) return undefined;
  const parts = trimmed.split('.').filter(Boolean);
  let cursor: unknown = obj;
  for (const part of parts) {
    if (!cursor || typeof cursor !== 'object') return undefined;
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return cursor;
}

function toNumericValue(raw: unknown, unit: 'centavos' | 'reais'): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return unit === 'centavos' ? raw / 100 : raw;
  }
  if (typeof raw === 'string' && raw.trim()) {
    const parsed = parseCurrencyInput(raw);
    if (Number.isFinite(parsed)) {
      return unit === 'centavos' ? parsed / 100 : parsed;
    }
  }
  return 0;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Parser somente leitura baseado fielmente em `app/finance.js` do Chaos Control 2.0.0:
 * - Valores em centavos inteiros (`Cents`)
 * - Saldo total = soma de Movements onde `!Pending && Date <= hoje`
 * - Reservado = soma de Transfers (caixinhas) onde `Date <= hoje`
 * - Disponível = total - reservado
 */
export function parseNativeChaosBackup(
  raw: RawChaosBackup,
  fileName: string,
  snapshotId: string
): ChaosSnapshotEntity {
  const today = getTodayIso();
  const currentMonthKey = today.slice(0, 7);
  const nowIso = new Date().toISOString();

  let totalCents = 0;
  let pendingPayableCents = 0;
  let pendingReceivableCents = 0;
  let latestMovementDate: string | null = null;
  let hasCurrentMonthConfirmed = false;

  const validMovements = raw.Movements.filter(
    (m) => m && typeof m.Cents === 'number' && Number.isFinite(m.Cents)
  );

  for (const m of validMovements) {
    const centsVal = m.Cents as number;
    const dateStr = typeof m.Date === 'string' ? m.Date : '';

    if (dateStr && (!latestMovementDate || dateStr > latestMovementDate)) {
      latestMovementDate = dateStr;
    }

    if (m.Pending) {
      if (centsVal < 0) pendingPayableCents += Math.abs(centsVal);
      else if (centsVal > 0) pendingReceivableCents += centsVal;
      continue;
    }

    if (!dateStr || dateStr <= today) {
      totalCents += centsVal;
      if (dateStr.startsWith(currentMonthKey)) {
        hasCurrentMonthConfirmed = true;
      }
    }
  }

  // Mês de referência: mês atual se houver lançamentos confirmados nele, senão mês do lançamento mais recente
  const referenceMonthKey = hasCurrentMonthConfirmed
    ? currentMonthKey
    : latestMovementDate
    ? latestMovementDate.slice(0, 7)
    : currentMonthKey;

  let monthIncomeCents = 0;
  let monthExpenseCents = 0;

  for (const m of validMovements) {
    if (m.Pending) continue;
    const dateStr = typeof m.Date === 'string' ? m.Date : '';
    if (!dateStr.startsWith(referenceMonthKey)) continue;
    const centsVal = m.Cents as number;
    if (centsVal > 0) monthIncomeCents += centsVal;
    else if (centsVal < 0) monthExpenseCents += Math.abs(centsVal);
  }

  // Caixinhas (Pockets) e reservas acumuladas (Transfers com Date <= hoje)
  const pocketTotals = new Map<string, number>();
  let reservedCents = 0;

  for (const t of raw.Transfers) {
    if (!t || typeof t.Cents !== 'number' || !Number.isFinite(t.Cents)) continue;
    const dateStr = typeof t.Date === 'string' ? t.Date : '';
    if (dateStr && dateStr > today) continue;
    reservedCents += t.Cents;
    if (t.PocketId) {
      pocketTotals.set(t.PocketId, (pocketTotals.get(t.PocketId) || 0) + t.Cents);
    }
  }

  const pockets: ChaosPocketSummary[] = raw.Pockets.map((p, index) => {
    const pId = p?.Id || `pocket_${index}`;
    const pCents = pocketTotals.get(pId) || 0;
    const goalReais =
      typeof p?.Goal === 'number' && Number.isFinite(p.Goal) && p.Goal > 0
        ? roundMoney(p.Goal / 100)
        : null;
    return {
      id: pId,
      name: p?.Name || `Caixinha ${index + 1}`,
      color: p?.Color || '#4967DB',
      balance: roundMoney(pCents / 100),
      goal: goalReais,
    };
  });

  const totalBalance = roundMoney(totalCents / 100);
  const reservedBalance = roundMoney(reservedCents / 100);
  const availableBalance = roundMoney((totalCents - reservedCents) / 100);
  const monthIncome = roundMoney(monthIncomeCents / 100);
  const monthExpense = roundMoney(monthExpenseCents / 100);

  return {
    id: snapshotId,
    fileName,
    importedAt: nowIso,
    sourceFormat: 'chaos-v1',
    sourceVersion: raw.Version,
    referenceMonthKey,
    latestMovementDate,
    primaryAccount: raw.Bank?.Primary || 'Conta principal',
    totalBalance,
    reservedBalance,
    availableBalance,
    monthIncome,
    monthExpense,
    monthResult: roundMoney(monthIncome - monthExpense),
    pendingPayable: roundMoney(pendingPayableCents / 100),
    pendingReceivable: roundMoney(pendingReceivableCents / 100),
    movementsCount: validMovements.length,
    pocketsCount: pockets.length,
    cardsCount: Array.isArray(raw.Cards) ? raw.Cards.length : 0,
    pockets,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

/** Parser configurável para JSONs personalizados ou de versões futuras */
export function parseCustomChaosBackup(
  raw: unknown,
  fileName: string,
  snapshotId: string,
  mapping: ChaosCustomFieldMapping
): ChaosParseResult {
  const today = getTodayIso();
  const currentMonthKey = today.slice(0, 7);
  const nowIso = new Date().toISOString();

  if (mapping.mode === 'summary') {
    const totalVal = toNumericValue(getByPath(raw, mapping.totalBalancePath), mapping.valueUnit);
    const reservedVal = toNumericValue(
      getByPath(raw, mapping.reservedBalancePath),
      mapping.valueUnit
    );
    const explicitAvailable = getByPath(raw, mapping.availableBalancePath);
    const availableVal =
      explicitAvailable !== undefined && explicitAvailable !== null && explicitAvailable !== ''
        ? toNumericValue(explicitAvailable, mapping.valueUnit)
        : totalVal - reservedVal;
    const incomeVal = toNumericValue(getByPath(raw, mapping.monthIncomePath), mapping.valueUnit);
    const expenseVal = Math.abs(
      toNumericValue(getByPath(raw, mapping.monthExpensePath), mapping.valueUnit)
    );

    return {
      ok: true,
      snapshot: {
        id: snapshotId,
        fileName,
        importedAt: nowIso,
        sourceFormat: 'custom-mapping',
        sourceVersion: null,
        referenceMonthKey: currentMonthKey,
        latestMovementDate: null,
        primaryAccount: 'Resumo importado',
        totalBalance: roundMoney(totalVal),
        reservedBalance: roundMoney(reservedVal),
        availableBalance: roundMoney(availableVal),
        monthIncome: roundMoney(incomeVal),
        monthExpense: roundMoney(expenseVal),
        monthResult: roundMoney(incomeVal - expenseVal),
        pendingPayable: 0,
        pendingReceivable: 0,
        movementsCount: 0,
        pocketsCount: 0,
        cardsCount: 0,
        pockets: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    };
  }

  // Modo lista de lançamentos (array)
  const listNode = mapping.movementsArrayPath.trim()
    ? getByPath(raw, mapping.movementsArrayPath)
    : raw;

  if (!Array.isArray(listNode)) {
    return {
      ok: false,
      needsCustomMapping: true,
      error: `O campo "${mapping.movementsArrayPath || '(raiz)'}" não é uma lista de lançamentos.`,
      availablePaths: extractJsonPaths(raw),
      rawData: raw,
    };
  }

  let total = 0;
  let monthIncome = 0;
  let monthExpense = 0;
  let pendingPayable = 0;
  let pendingReceivable = 0;
  let latestDate: string | null = null;

  for (const item of listNode) {
    if (!item || typeof item !== 'object') continue;
    const val = toNumericValue(getByPath(item, mapping.amountField), mapping.valueUnit);
    const dateRaw = getByPath(item, mapping.dateField);
    const dateStr = typeof dateRaw === 'string' ? dateRaw.slice(0, 10) : '';
    const isPending = Boolean(
      mapping.pendingField.trim() ? getByPath(item, mapping.pendingField) : false
    );

    if (dateStr && (!latestDate || dateStr > latestDate)) {
      latestDate = dateStr;
    }

    if (isPending) {
      if (val < 0) pendingPayable += Math.abs(val);
      else if (val > 0) pendingReceivable += val;
      continue;
    }

    if (!dateStr || dateStr <= today) {
      total += val;
    }
  }

  const referenceMonthKey =
    latestDate && !listNode.some((it) => String(getByPath(it, mapping.dateField) || '').startsWith(currentMonthKey))
      ? latestDate.slice(0, 7)
      : currentMonthKey;

  for (const item of listNode) {
    if (!item || typeof item !== 'object') continue;
    const isPending = Boolean(
      mapping.pendingField.trim() ? getByPath(item, mapping.pendingField) : false
    );
    if (isPending) continue;
    const dateRaw = getByPath(item, mapping.dateField);
    const dateStr = typeof dateRaw === 'string' ? dateRaw.slice(0, 10) : '';
    if (dateStr && !dateStr.startsWith(referenceMonthKey)) continue;
    const val = toNumericValue(getByPath(item, mapping.amountField), mapping.valueUnit);
    if (val > 0) monthIncome += val;
    else if (val < 0) monthExpense += Math.abs(val);
  }

  return {
    ok: true,
    snapshot: {
      id: snapshotId,
      fileName,
      importedAt: nowIso,
      sourceFormat: 'custom-mapping',
      sourceVersion: null,
      referenceMonthKey,
      latestMovementDate: latestDate,
      primaryAccount: 'Lista importada',
      totalBalance: roundMoney(total),
      reservedBalance: 0,
      availableBalance: roundMoney(total),
      monthIncome: roundMoney(monthIncome),
      monthExpense: roundMoney(monthExpense),
      monthResult: roundMoney(monthIncome - monthExpense),
      pendingPayable: roundMoney(pendingPayable),
      pendingReceivable: roundMoney(pendingReceivable),
      movementsCount: listNode.length,
      pocketsCount: 0,
      cardsCount: 0,
      pockets: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  };
}

/** Lê o texto de um arquivo JSON em modo somente leitura e converte para ChaosSnapshotEntity */
export function parseChaosBackupJsonText(
  jsonText: string,
  fileName: string,
  snapshotId: string,
  customMapping?: ChaosCustomFieldMapping
): ChaosParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText.replace(/^\uFEFF/, ''));
  } catch {
    return {
      ok: false,
      error: 'O arquivo selecionado não contém um JSON válido.',
    };
  }

  if (isNativeChaosBackup(parsed)) {
    return {
      ok: true,
      snapshot: parseNativeChaosBackup(parsed, fileName, snapshotId),
    };
  }

  if (customMapping) {
    return parseCustomChaosBackup(parsed, fileName, snapshotId, customMapping);
  }

  return {
    ok: false,
    needsCustomMapping: true,
    error:
      'Este JSON não segue o formato nativo do Chaos Control 2.0.0 (Version: 1). Use o mapeamento de campos configurável abaixo para importar em modo somente leitura.',
    availablePaths: extractJsonPaths(parsed),
    rawData: parsed,
  };
}
