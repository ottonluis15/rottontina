// Utilitários de moeda brasileira (R$ pt-BR) com suporte ao Modo Privacidade (Etapa 20 - v1.20.0)

let currencyPrivacyMode = false;

/** Ativa ou desativa a ocultação visual de valores monetários em todo o aplicativo */
export function setCurrencyPrivacyMode(hidden: boolean): void {
  currencyPrivacyMode = Boolean(hidden);
}

export function isCurrencyPrivacyMode(): boolean {
  return currencyPrivacyMode;
}

export function formatCurrencyBRL(
  value: number,
  options?: { ignorePrivacy?: boolean }
): string {
  if (currencyPrivacyMode && !options?.ignorePrivacy) {
    return 'R$ •••••';
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number.isFinite(value) ? value : 0);
}

/** Formatação compacta para eixos de gráfico (ex.: R$ 2,5 mil) */
export function formatCompactBRL(
  value: number,
  options?: { ignorePrivacy?: boolean }
): string {
  if (currencyPrivacyMode && !options?.ignorePrivacy) {
    return 'R$ •••';
  }
  if (!Number.isFinite(value) || value === 0) return 'R$ 0';
  if (Math.abs(value) >= 1000) {
    const k = value / 1000;
    const formatted = Number.isInteger(k) ? String(k) : k.toFixed(1).replace('.', ',');
    return `R$ ${formatted} mil`;
  }
  return `R$ ${Math.round(value)}`;
}

/**
 * Interpreta entradas em formato brasileiro ou internacional:
 * aceita "250", "250,50", "250.50", "1.250,50", "R$ 5.000,00".
 */
export function parseCurrencyInput(raw: string): number {
  const cleaned = raw.replace(/[^\d.,-]/g, '').trim();
  if (!cleaned) return NaN;

  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');

  let normalized = cleaned;
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (lastComma > -1) {
    normalized = cleaned.replace(',', '.');
  } else if (lastDot > -1) {
    const dotCount = (cleaned.match(/\./g) || []).length;
    if (dotCount > 1) {
      normalized = cleaned.replace(/\./g, '');
    }
  }

  return Number(normalized);
}
