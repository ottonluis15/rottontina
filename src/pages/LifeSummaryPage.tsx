import React, { useMemo } from 'react';
import { useApp } from '../store/AppContext';
import { CoverBanner } from '../components/CoverBanner';
import { RichBlockEditor } from '../components/RichBlockEditor';
import { formatCurrencyBRL } from '../utils/format';

export const LifeSummaryPage: React.FC = () => {
  const { data, updateData, setRoute } = useApp();
  const summary = data.lifeSummary;

  const dashboard = useMemo(() => {
    let goalsTotal = 0;
    let goalsDone = 0;
    const perField = data.goalFields.map((field) => {
      const done = field.items.filter((i) => i.done).length;
      const total = field.items.length;
      goalsTotal += total;
      goalsDone += done;
      return {
        id: field.id,
        name: field.name,
        color: field.color,
        done,
        total,
        pct: total > 0 ? Math.round((done / total) * 100) : 0,
      };
    });

    const bucketDone = data.bucketList.filter((b) => b.done).length;
    const diaryCount = Object.keys(data.diary).length;
    const cofrinhoTotal = data.financeEntries
      .filter((e) => e.type === 'cofrinho')
      .reduce((acc, e) => acc + e.amount, 0);

    return {
      goalsTotal,
      goalsDone,
      goalsPct: goalsTotal > 0 ? Math.round((goalsDone / goalsTotal) * 100) : 0,
      perField,
      bucketDone,
      bucketTotal: data.bucketList.length,
      diaryCount,
      cofrinhoTotal,
    };
  }, [data.goalFields, data.bucketList, data.diary, data.financeEntries]);

  return (
    <div className="page-container narrow">
      <CoverBanner
        mediaId={summary.coverImageId}
        onChangeMedia={(nextId) =>
          updateData((prev) => ({
            ...prev,
            lifeSummary: { ...prev.lifeSummary, coverImageId: nextId },
          }))
        }
      />

      <div style={{ marginBottom: 22 }}>
        <input
          className="table-cell-input"
          style={{ fontSize: '1.85rem', fontWeight: 800, letterSpacing: '-0.02em' }}
          value={summary.title}
          onChange={(e) =>
            updateData((prev) => ({
              ...prev,
              lifeSummary: { ...prev.lifeSummary, title: e.target.value },
            }))
          }
        />
        <input
          className="table-cell-input muted"
          style={{ fontSize: '0.96rem', marginTop: 4 }}
          value={summary.subtitle}
          onChange={(e) =>
            updateData((prev) => ({
              ...prev,
              lifeSummary: { ...prev.lifeSummary, subtitle: e.target.value },
            }))
          }
        />
      </div>

      {/* Painel automático de progresso da vida */}
      <div className="stats-grid">
        <div
          className="stat-card"
          style={{ cursor: 'pointer' }}
          onClick={() => setRoute({ section: 'goals' })}
        >
          <div className="stat-label">Objetivos {data.goalsYear}</div>
          <div className="stat-value" style={{ color: 'var(--accent)' }}>
            {dashboard.goalsPct}%
          </div>
          <div className="muted" style={{ fontSize: '0.8rem' }}>
            {dashboard.goalsDone}/{dashboard.goalsTotal} concluídos
          </div>
        </div>

        <div
          className="stat-card"
          style={{ cursor: 'pointer' }}
          onClick={() => setRoute({ section: 'bucket' })}
        >
          <div className="stat-label">Antes de morrer</div>
          <div className="stat-value">
            {dashboard.bucketDone}/{dashboard.bucketTotal}
          </div>
          <div className="muted" style={{ fontSize: '0.8rem' }}>
            Experiências vividas
          </div>
        </div>

        <div
          className="stat-card"
          style={{ cursor: 'pointer' }}
          onClick={() => setRoute({ section: 'diary' })}
        >
          <div className="stat-label">Diário</div>
          <div className="stat-value">{dashboard.diaryCount}</div>
          <div className="muted" style={{ fontSize: '0.8rem' }}>
            Dias registrados
          </div>
        </div>

        <div
          className="stat-card"
          style={{ cursor: 'pointer' }}
          onClick={() => setRoute({ section: 'calculator' })}
        >
          <div className="stat-label">Cofrinho acumulado</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>
            {formatCurrencyBRL(dashboard.cofrinhoTotal)}
          </div>
          <div className="muted" style={{ fontSize: '0.8rem' }}>
            Total guardado
          </div>
        </div>
      </div>

      {/* Barras de progresso por campo de objetivo anual */}
      {dashboard.perField.length > 0 && (
        <div className="card stack-md" style={{ marginBottom: 22 }}>
          <div className="flex-between">
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
              Progresso dos objetivos de {data.goalsYear} por área
            </h2>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => setRoute({ section: 'goals' })}
            >
              Abrir objetivos
            </button>
          </div>
          <div className="stack-sm">
            {dashboard.perField.map((f) => (
              <div key={f.id}>
                <div className="flex-between" style={{ fontSize: '0.84rem', marginBottom: 4 }}>
                  <span>{f.name}</span>
                  <span className="muted">
                    {f.done}/{f.total} ({f.pct}%)
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${f.pct}%`, backgroundColor: f.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Editor de texto livre em blocos com imagens e GIFs */}
      <div className="card stack-md">
        <h2 style={{ margin: 0, fontSize: '1.08rem' }}>Bloco livre — Minha história e visão</h2>
        <RichBlockEditor
          blocks={summary.blocks}
          onChange={(nextBlocks) =>
            updateData((prev) => ({
              ...prev,
              lifeSummary: { ...prev.lifeSummary, blocks: nextBlocks },
            }))
          }
          placeholder="Escreva seu resumo de vida, valores, metas de longo prazo e adicione imagens ou GIFs..."
        />
      </div>
    </div>
  );
};
