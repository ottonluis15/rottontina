import { useExchange } from '../../services/exchange';
import React, { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import type { FinanceEntryEntity } from '../../types';
import { formatCompactBRL, formatCurrencyBRL } from '../../utils/currency';
import { getMonthLabelPt } from '../../utils/tableUtils';

interface FinanceEvolutionChartProps {
  entries: FinanceEntryEntity[];
  endMonthKey: string;
  onSelectMonth?: (monthKey: string) => void;
}

interface MonthBucket {
  monthKey: string;
  shortLabel: string;
  fullLabel: string;
  renda: number;
  despesa: number;
  cofrinho: number;
}

function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

function formatShortMonth(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const label = getMonthLabelPt((m || 1) - 1).slice(0, 3);
  const shortYear = String(y).slice(-2);
  return `${label}/${shortYear}`;
}

function formatFullMonth(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  return `${getMonthLabelPt((m || 1) - 1)} de ${y}`;
}

const COLOR_RENDA = '#10b981';
const COLOR_DESPESA = '#ef4444';
const COLOR_COFRINHO = '#f59e0b';

/**
 * Gráfico de barras agrupadas em SVG comparando Renda × Despesa × Cofrinho
 * nos últimos 6 ou 12 meses até o mês selecionado.
 */
export const FinanceEvolutionChart: React.FC<FinanceEvolutionChartProps> = ({
  entries,
  endMonthKey,
  onSelectMonth,
}) => {
  const exchange = useExchange();
  const [monthsCount, setMonthsCount] = useState<6 | 12>(6);

  const buckets = useMemo<MonthBucket[]>(() => {
    const totalsByMonth = new Map<string, { renda: number; despesa: number; cofrinho: number }>();

    for (const entry of entries) {
      const current = totalsByMonth.get(entry.monthKey) || {
        renda: 0,
        despesa: 0,
        cofrinho: 0,
      };
      current[entry.type] += entry.amount;
      totalsByMonth.set(entry.monthKey, current);
    }

    const list: MonthBucket[] = [];
    for (let offset = -(monthsCount - 1); offset <= 0; offset++) {
      const key = shiftMonthKey(endMonthKey, offset);
      const fromPeer = Boolean(exchange.folder) && exchange.months.includes(key);
      const row = exchange.peer?.months.find(m => m.month === key);
      if (fromPeer && !row) continue;
      const totals = fromPeer && row ? { renda:row.income, despesa:row.expense, cofrinho:row.savings } : totalsByMonth.get(key) || { renda: 0, despesa: 0, cofrinho: 0 };
      list.push({
        monthKey: key,
        shortLabel: formatShortMonth(key),
        fullLabel: formatFullMonth(key) + (fromPeer ? ' · Chaos Control' : ''),
        renda: totals.renda,
        despesa: totals.despesa,
        cofrinho: totals.cofrinho,
      });
    }
    return list;
  }, [entries, endMonthKey, monthsCount,exchange.folder,exchange.months,exchange.peer]);

  const periodTotals = useMemo(() => {
    return buckets.reduce(
      (acc, b) => {
        acc.renda += b.renda;
        acc.despesa += b.despesa;
        acc.cofrinho += b.cofrinho;
        return acc;
      },
      { renda: 0, despesa: 0, cofrinho: 0 }
    );
  }, [buckets]);

  const maxValue = useMemo(() => {
    let peak = 0;
    for (const b of buckets) {
      if (b.renda > peak) peak = b.renda;
      if (b.despesa > peak) peak = b.despesa;
      peak = Math.max(peak,Math.abs(b.cofrinho));
    }
    return peak;
  }, [buckets]);

  const hasData = maxValue > 0;

  // Geometria responsiva do SVG
  const width = 760;
  const height = 250;
  const padL = 74;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const yMax = hasData ? maxValue * 1.12 : 1000;
  const yMin = Math.min(0,...buckets.map(b=>b.cofrinho * 1.12));
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => yMin + (yMax-yMin) * ratio);

  const yForValue = (val: number) => padT + innerH - ((val-yMin) / (yMax-yMin)) * innerH;
  const barHeight = (val: number) => Math.abs(yForValue(val)-yForValue(0));

  const slotW = innerW / Math.max(1,buckets.length);
  const barW = monthsCount === 6 ? Math.min(20, slotW * 0.22) : Math.min(12, slotW * 0.24);
  const barGap = monthsCount === 6 ? 4 : 2;
  const groupW = barW * 3 + barGap * 2;

  return (
    <section className="card stack-md" aria-label="Gráfico de evolução financeira">
      <div className="flex-between flex-wrap">
        <div className="flex-row" style={{ gap: 8 }}>
          <BarChart3 size={18} style={{ color: 'var(--accent)' }} />
          <div>
            <h2 style={{ margin: 0, fontSize: '1.06rem' }}>
              Evolução financeira ({monthsCount} meses)
            </h2>
            <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.8rem' }}>
              Comparativo mensal de Renda × Despesa × Cofrinho até {formatFullMonth(endMonthKey)}.
            </p>
          </div>
        </div>

        <div className="segmented-control" role="group" aria-label="Período do gráfico">
          <button
            type="button"
            className={`segmented-btn ${monthsCount === 6 ? 'active' : ''}`}
            onClick={() => setMonthsCount(6)}
          >
            6 meses
          </button>
          <button
            type="button"
            className={`segmented-btn ${monthsCount === 12 ? 'active' : ''}`}
            onClick={() => setMonthsCount(12)}
          >
            12 meses
          </button>
        </div>
      </div>

      {/* Resumo acumulado no período do gráfico */}
      <div className="flex-row flex-wrap" style={{ gap: 10 }}>
        <span className="finance-legend-pill">
          <span className="finance-legend-dot" style={{ background: COLOR_RENDA }} />
          Renda: <strong>{formatCurrencyBRL(periodTotals.renda)}</strong>
        </span>
        <span className="finance-legend-pill">
          <span className="finance-legend-dot" style={{ background: COLOR_DESPESA }} />
          Despesa: <strong>{formatCurrencyBRL(periodTotals.despesa)}</strong>
        </span>
        <span className="finance-legend-pill">
          <span className="finance-legend-dot" style={{ background: COLOR_COFRINHO }} />
          Cofrinho: <strong>{formatCurrencyBRL(periodTotals.cofrinho)}</strong>
        </span>
      </div>

      {!hasData ? (
        <div className="placeholder-box" style={{ padding: 26 }}>
          <span className="muted" style={{ fontSize: '0.86rem' }}>
            Adicione lançamentos de Renda, Despesa ou Cofrinho nos meses para visualizar o gráfico
            de evolução.
          </span>
        </div>
      ) : (
        <div className="finance-chart-wrap">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="finance-chart-svg"
            role="img"
            aria-label={`Gráfico de barras comparando Renda, Despesa e Cofrinho nos últimos ${monthsCount} meses`}
          >
            {/* Linhas de grade horizontais + eixo Y em R$ */}
            {yTicks.map((tickVal, idx) => {
              const y = yForValue(tickVal);
              return (
                <g key={idx}>
                  <line
                    x1={padL}
                    x2={width - padR}
                    y1={y}
                    y2={y}
                    stroke="rgba(255,255,255,0.08)"
                    strokeDasharray={idx === 0 ? undefined : '4 4'}
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10.5"
                    fill="rgba(240,239,237,0.58)"
                  >
                    {formatCompactBRL(tickVal)}
                  </text>
                </g>
              );
            })}

            {/* Barras agrupadas por mês */}
            {buckets.map((bucket, idx) => {
              const slotX = padL + idx * slotW;
              const startX = slotX + (slotW - groupW) / 2;
              const isSelected = bucket.monthKey === endMonthKey;

              const hRenda = barHeight(bucket.renda);
              const hDespesa = barHeight(bucket.despesa);
              const hCofrinho = barHeight(bucket.cofrinho);

              const baseY = yForValue(0);

              return (
                <g
                  key={bucket.monthKey}
                  className={onSelectMonth ? 'finance-chart-month-group clickable' : 'finance-chart-month-group'}
                  onClick={() => onSelectMonth?.(bucket.monthKey)}
                >
                  {/* Destaque sutil no mês selecionado */}
                  {isSelected && (
                    <rect
                      x={slotX + 3}
                      y={padT - 4}
                      width={slotW - 6}
                      height={innerH + 8}
                      rx={6}
                      fill="rgba(124, 106, 247, 0.1)"
                    />
                  )}

                  {/* Barra de Renda */}
                  <rect
                    x={startX}
                    y={baseY - hRenda}
                    width={barW}
                    height={hRenda}
                    rx={3}
                    fill={COLOR_RENDA}
                    className="finance-chart-bar"
                  >
                    <title>{`${bucket.fullLabel} — Renda: ${formatCurrencyBRL(bucket.renda)}`}</title>
                  </rect>

                  {/* Barra de Despesa */}
                  <rect
                    x={startX + barW + barGap}
                    y={baseY - hDespesa}
                    width={barW}
                    height={hDespesa}
                    rx={3}
                    fill={COLOR_DESPESA}
                    className="finance-chart-bar"
                  >
                    <title>{`${bucket.fullLabel} — Despesa: ${formatCurrencyBRL(bucket.despesa)}`}</title>
                  </rect>

                  {/* Barra de Cofrinho */}
                  <rect
                    x={startX + (barW + barGap) * 2}
                    y={bucket.cofrinho < 0 ? baseY : baseY - hCofrinho}
                    width={barW}
                    height={hCofrinho}
                    rx={3}
                    fill={COLOR_COFRINHO}
                    className="finance-chart-bar"
                  >
                    <title>{`${bucket.fullLabel} — Cofrinho: ${formatCurrencyBRL(bucket.cofrinho)}`}</title>
                  </rect>

                  {/* Rótulo do mês no eixo X */}
                  <text
                    x={slotX + slotW / 2}
                    y={height - 10}
                    textAnchor="middle"
                    fontSize={monthsCount === 12 ? '9.5' : '11'}
                    fontWeight={isSelected ? '700' : '400'}
                    fill={isSelected ? '#f0efed' : 'rgba(240,239,237,0.6)'}
                  >
                    {bucket.shortLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
};
