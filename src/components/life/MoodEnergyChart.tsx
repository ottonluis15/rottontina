import React, { useMemo } from 'react';
import { Smile, Zap } from 'lucide-react';
import type { DiaryEntryEntity } from '../../types';

interface MoodEnergyChartProps {
  entries: DiaryEntryEntity[];
  title?: string;
  emptyMessage?: string;
}

/**
 * Gráfico SVG leve e reutilizável de Humor (1–5) e Energia (1–5) alimentado pelo Diário.
 * Utilizado em Reflexão mensal e em VIDA EM RESUMO.
 */
export const MoodEnergyChart: React.FC<MoodEnergyChartProps> = ({
  entries,
  title = 'Humor e Energia',
  emptyMessage = 'Registre humor e energia nas páginas do Diário para visualizar o gráfico automaticamente.',
}) => {
  const points = useMemo(() => {
    return entries
      .filter((e) => e.mood !== null || e.energy !== null)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => {
        const [, m, d] = e.date.split('-');
        return {
          date: e.date,
          label: m && d ? `${d}/${m}` : e.date,
          mood: e.mood,
          energy: e.energy,
        };
      });
  }, [entries]);

  const averages = useMemo(() => {
    const moodVals = points.map((p) => p.mood).filter((v): v is 1 | 2 | 3 | 4 | 5 => v !== null);
    const energyVals = points
      .map((p) => p.energy)
      .filter((v): v is 1 | 2 | 3 | 4 | 5 => v !== null);

    const avg = (arr: number[]) =>
      arr.length > 0 ? (arr.reduce((s, n) => s + n, 0) / arr.length).toFixed(1).replace('.', ',') : '—';

    return {
      mood: avg(moodVals),
      energy: avg(energyVals),
      daysCount: points.length,
    };
  }, [points]);

  // Geometria responsiva do SVG
  const width = 640;
  const height = 195;
  const padL = 34;
  const padR = 18;
  const padT = 16;
  const padB = 30;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const xForIndex = (idx: number) => {
    if (points.length <= 1) return padL + innerW / 2;
    return padL + (idx / (points.length - 1)) * innerW;
  };

  const yForValue = (val: number) => padT + ((5 - val) / 4) * innerH;

  const buildPath = (key: 'mood' | 'energy') => {
    let d = '';
    points.forEach((p, idx) => {
      const val = p[key];
      if (val === null) return;
      const x = xForIndex(idx).toFixed(1);
      const y = yForValue(val).toFixed(1);
      d += d === '' ? `M ${x} ${y}` : ` L ${x} ${y}`;
    });
    return d;
  };

  return (
    <div className="card stack-sm">
      <div className="flex-between flex-wrap">
        <div>
          <strong style={{ fontSize: '0.98rem' }}>{title}</strong>
          <div className="muted" style={{ fontSize: '0.78rem' }}>
            {averages.daysCount}{' '}
            {averages.daysCount === 1 ? 'dia registrado no Diário' : 'dias registrados no Diário'}
          </div>
        </div>

        <div className="flex-row flex-wrap" style={{ gap: 10 }}>
          <span className="streak-pill">
            <Smile size={13} style={{ color: 'var(--accent)' }} />
            Humor médio: <strong>{averages.mood}</strong>/5
          </span>
          <span className="streak-pill">
            <Zap size={13} style={{ color: '#f59e0b' }} />
            Energia média: <strong>{averages.energy}</strong>/5
          </span>
        </div>
      </div>

      {points.length === 0 ? (
        <div className="placeholder-box" style={{ padding: 22 }}>
          <span className="muted" style={{ fontSize: '0.84rem' }}>
            {emptyMessage}
          </span>
        </div>
      ) : (
        <div className="mood-chart-wrap">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="mood-chart-svg"
            role="img"
            aria-label={title}
          >
            {/* Linhas horizontais da escala 1..5 */}
            {[1, 2, 3, 4, 5].map((lvl) => {
              const y = yForValue(lvl);
              return (
                <g key={lvl}>
                  <line
                    x1={padL}
                    x2={width - padR}
                    y1={y}
                    y2={y}
                    stroke="rgba(255,255,255,0.08)"
                    strokeDasharray={lvl === 3 ? '4 4' : undefined}
                  />
                  <text
                    x={padL - 10}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="rgba(240,239,237,0.5)"
                  >
                    {lvl}
                  </text>
                </g>
              );
            })}

            {/* Linha de Humor */}
            <path
              d={buildPath('mood')}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Linha de Energia */}
            <path
              d={buildPath('energy')}
              fill="none"
              stroke="#f59e0b"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="5 3"
            />

            {/* Pontos e datas */}
            {points.map((p, idx) => {
              const x = xForIndex(idx);
              const showLabel =
                points.length <= 10 ||
                idx === 0 ||
                idx === points.length - 1 ||
                idx % Math.ceil(points.length / 8) === 0;
              return (
                <g key={p.date}>
                  {p.mood !== null && (
                    <circle cx={x} cy={yForValue(p.mood)} r="4.5" fill="var(--accent)">
                      <title>{`${p.label} — Humor: ${p.mood}/5`}</title>
                    </circle>
                  )}
                  {p.energy !== null && (
                    <circle cx={x} cy={yForValue(p.energy)} r="4" fill="#f59e0b">
                      <title>{`${p.label} — Energia: ${p.energy}/5`}</title>
                    </circle>
                  )}
                  {showLabel && (
                    <text
                      x={x}
                      y={height - 8}
                      textAnchor="middle"
                      fontSize="10.5"
                      fill="rgba(240,239,237,0.55)"
                    >
                      {p.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          <div className="flex-row muted" style={{ fontSize: '0.76rem', gap: 14 }}>
            <span className="flex-row" style={{ gap: 5 }}>
              <span
                style={{
                  width: 12,
                  height: 3,
                  background: 'var(--accent)',
                  display: 'inline-block',
                  borderRadius: 2,
                }}
              />
              Humor
            </span>
            <span className="flex-row" style={{ gap: 5 }}>
              <span
                style={{
                  width: 12,
                  height: 3,
                  background: '#f59e0b',
                  display: 'inline-block',
                  borderRadius: 2,
                }}
              />
              Energia
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
