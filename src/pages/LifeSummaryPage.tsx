import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Flame,
  Hourglass,
  Target,
  Trophy,
  Wallet,
} from 'lucide-react';
import { RichBlockEditor } from '../components/editor/RichBlockEditor';
import { MoodEnergyChart } from '../components/life/MoodEnergyChart';
import { CoverBanner } from '../components/media/CoverBanner';
import { listDiaryEntries } from '../services/diaryService';
import { listFinanceEntries, loadPiggyBankGoal } from '../services/financeService';
import { loadHabits } from '../services/habitsService';
import {
  loadBucketList,
  loadGoalsData,
  loadLifeSummary,
  loadTimeCapsules,
  saveLifeSummary,
} from '../services/lifeService';
import { useApp } from '../store/AppContext';
import type {
  BucketListItemEntity,
  DiaryEntryEntity,
  FinanceEntryEntity,
  GoalFieldEntity,
  HabitEntity,
  LifeSummaryConfig,
  PiggyBankGoalConfig,
  TimeCapsuleEntity,
} from '../types';
import { formatCurrencyBRL } from '../utils/currency';
import { computeHabitStreaks } from '../utils/habitUtils';
import { getTodayIso } from '../utils/tableUtils';

export const LifeSummaryPage: React.FC = () => {
  const { setRoute } = useApp();
  const todayIso = getTodayIso();

  const [summary, setSummary] = useState<LifeSummaryConfig | null>(null);
  const [goalsYear, setGoalsYear] = useState<number>(new Date().getFullYear());
  const [goalFields, setGoalFields] = useState<GoalFieldEntity[]>([]);
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntryEntity[]>([]);
  const [habits, setHabits] = useState<HabitEntity[]>([]);
  const [bucketList, setBucketList] = useState<BucketListItemEntity[]>([]);
  const [capsules, setCapsules] = useState<TimeCapsuleEntity[]>([]);
  const [financeEntries, setFinanceEntries] = useState<FinanceEntryEntity[]>([]);
  const [piggyGoal, setPiggyGoal] = useState<PiggyBankGoalConfig>({
    name: 'Reserva pessoal',
    targetAmount: 5000,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      loadLifeSummary(),
      loadGoalsData(),
      listDiaryEntries(),
      loadHabits(),
      loadBucketList(),
      loadTimeCapsules(),
      listFinanceEntries(),
      loadPiggyBankGoal(),
    ])
      .then(([sum, goals, diary, habs, bucket, caps, finEntries, finGoal]) => {
        if (!active) return;
        setSummary(sum);
        setGoalsYear(goals.year);
        setGoalFields(goals.fields);
        setDiaryEntries(diary);
        setHabits(habs);
        setBucketList(bucket);
        setCapsules(caps);
        setFinanceEntries(finEntries);
        setPiggyGoal(finGoal);
      })
      .catch((err) => console.error('Erro ao carregar VIDA EM RESUMO:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const updateSummary = (patch: Partial<LifeSummaryConfig>) => {
    setSummary((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      saveLifeSummary(next).catch((err) => console.error('Erro ao salvar VIDA EM RESUMO:', err));
      return next;
    });
  };

  const goalsStats = useMemo(() => {
    let total = 0;
    let done = 0;
    const perField = goalFields.map((f) => {
      const fTotal = f.items.length;
      const fDone = f.items.filter((i) => i.done).length;
      total += fTotal;
      done += fDone;
      return {
        id: f.id,
        name: f.name,
        color: f.color,
        done: fDone,
        total: fTotal,
        pct: fTotal > 0 ? Math.round((fDone / fTotal) * 100) : 0,
      };
    });
    return {
      total,
      done,
      pct: total > 0 ? Math.round((done / total) * 100) : 0,
      perField,
    };
  }, [goalFields]);

  const habitStats = useMemo(() => {
    let doneToday = 0;
    let bestCurrentStreak = 0;
    let bestAllTimeStreak = 0;

    for (const h of habits) {
      const st = computeHabitStreaks(h.completedDates, todayIso);
      if (st.completedToday) doneToday++;
      if (st.currentStreak > bestCurrentStreak) bestCurrentStreak = st.currentStreak;
      if (st.bestStreak > bestAllTimeStreak) bestAllTimeStreak = st.bestStreak;
    }

    return {
      total: habits.length,
      doneToday,
      bestCurrentStreak,
      bestAllTimeStreak,
    };
  }, [habits, todayIso]);

  const recentDiaryEntries = useMemo(() => diaryEntries.slice(0, 30), [diaryEntries]);

  const bucketDone = useMemo(() => bucketList.filter((b) => b.done).length, [bucketList]);
  const readyCapsules = useMemo(
    () => capsules.filter((c) => todayIso >= c.unlockDate && !c.openedAt).length,
    [capsules, todayIso]
  );

  const financeStats = useMemo(() => {
    const currentMonthKey = todayIso.slice(0, 7);
    let rendaMes = 0;
    let despesaMes = 0;
    let cofrinhoMes = 0;
    let cofrinhoTotal = 0;

    for (const e of financeEntries) {
      if (e.type === 'cofrinho') cofrinhoTotal += e.amount;
      if (e.monthKey === currentMonthKey) {
        if (e.type === 'renda') rendaMes += e.amount;
        else if (e.type === 'despesa') despesaMes += e.amount;
        else if (e.type === 'cofrinho') cofrinhoMes += e.amount;
      }
    }

    const saldoMes = rendaMes - despesaMes - cofrinhoMes;
    const goalPct =
      piggyGoal.targetAmount > 0
        ? Math.min(100, Math.max(0, Math.round((cofrinhoTotal / piggyGoal.targetAmount) * 100)))
        : 0;

    return {
      saldoMes,
      cofrinhoTotal,
      goalPct,
      hasEntries: financeEntries.length > 0,
    };
  }, [financeEntries, piggyGoal.targetAmount, todayIso]);

  if (loading || !summary) {
    return (
      <div className="page-container narrow">
        <div className="placeholder-box" style={{ padding: 32 }}>
          <span className="muted">Carregando VIDA EM RESUMO...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container narrow page-enter stack-lg">
      <div>
        <CoverBanner
          mediaId={summary.coverImageId}
          onChangeMedia={(nextId) => updateSummary({ coverImageId: nextId })}
        />

        <div style={{ marginTop: 14 }}>
          <input
            className="table-cell-input"
            style={{ fontSize: '1.85rem', fontWeight: 800, letterSpacing: '-0.02em' }}
            value={summary.title}
            onChange={(e) => updateSummary({ title: e.target.value })}
          />
          <input
            className="table-cell-input muted"
            style={{ fontSize: '0.95rem', marginTop: 4 }}
            value={summary.subtitle}
            onChange={(e) => updateSummary({ subtitle: e.target.value })}
          />
        </div>
      </div>

      {/* Painel de resumo integrado */}
      <section className="stats-grid" aria-label="Indicadores de vida">
        <div className="stat-card clickable" onClick={() => setRoute('goals')}>
          <div className="stat-label flex-row" style={{ gap: 5 }}>
            <Target size={13} style={{ color: 'var(--accent)' }} /> Objetivos {goalsYear}
          </div>
          <div className="stat-value" style={{ color: 'var(--accent)' }}>
            {goalsStats.pct}%
          </div>
          <div className="muted" style={{ fontSize: '0.8rem' }}>
            {goalsStats.done} de {goalsStats.total} concluídos
          </div>
        </div>

        <div className="stat-card clickable" onClick={() => setRoute('habits')}>
          <div className="stat-label flex-row" style={{ gap: 5 }}>
            <Flame size={13} style={{ color: '#f97316' }} /> Hábitos hoje
          </div>
          <div className="stat-value">
            {habitStats.doneToday}/{habitStats.total}
          </div>
          <div className="muted flex-row" style={{ fontSize: '0.78rem', gap: 8 }}>
            <span>🔥 {habitStats.bestCurrentStreak}d</span>
            <span>
              <Trophy size={11} style={{ verticalAlign: 'middle', color: '#f59e0b' }} />{' '}
              {habitStats.bestAllTimeStreak}d
            </span>
          </div>
        </div>

        <div className="stat-card clickable" onClick={() => setRoute('bucket')}>
          <div className="stat-label">Antes de morrer</div>
          <div className="stat-value">
            {bucketDone}/{bucketList.length}
          </div>
          <div className="muted" style={{ fontSize: '0.8rem' }}>
            Memórias realizadas
          </div>
        </div>

        <div className="stat-card clickable" onClick={() => setRoute('capsules')}>
          <div className="stat-label flex-row" style={{ gap: 5 }}>
            <Hourglass size={13} style={{ color: '#06b6d4' }} /> Cápsulas
          </div>
          <div className="stat-value">{capsules.length}</div>
          <div className="muted" style={{ fontSize: '0.8rem' }}>
            {readyCapsules > 0 ? `${readyCapsules} pronta(s) para abrir!` : 'Guardadas no tempo'}
          </div>
        </div>
      </section>

      {/* Progresso detalhado dos Objetivos do ano */}
      <section className="card stack-md">
        <div className="flex-between flex-wrap">
          <h2 style={{ margin: 0, fontSize: '1.08rem' }}>
            Progresso dos objetivos de {goalsYear}
          </h2>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setRoute('goals')}
          >
            Abrir objetivos <ArrowRight size={13} />
          </button>
        </div>

        <div className="stack-sm">
          {goalsStats.perField.map((f) => (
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
                  style={{ width: `${f.pct}%`, background: f.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Gráfico de Humor e Energia (últimos registros do Diário) */}
      <MoodEnergyChart
        entries={recentDiaryEntries}
        title="Humor e Energia (últimos registros do Diário)"
      />

      {/* Resumo financeiro integrado à Calculadora mensal e Meta do Cofrinho */}
      <section className="card stack-md" aria-label="Resumo financeiro">
        <div className="flex-between flex-wrap">
          <div className="flex-row" style={{ gap: 10 }}>
            <span
              className="section-hub-icon"
              style={{ background: 'rgba(245, 158, 11, 0.16)', color: '#fbbf24' }}
            >
              <Wallet size={18} />
            </span>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.08rem' }}>Resumo financeiro</h2>
              <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.82rem' }}>
                {financeStats.hasEntries
                  ? 'Dados ao vivo da Calculadora mensal e da Meta do Cofrinho.'
                  : 'Adicione lançamentos na Calculadora mensal para acompanhar seu resumo aqui.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setRoute('calculator')}
          >
            Abrir Finanças <ArrowRight size={13} />
          </button>
        </div>

        <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))' }}>
          <div className="stat-card clickable" onClick={() => setRoute('calculator')}>
            <div className="stat-label">Saldo do mês atual</div>
            <div
              className="stat-value finance-stat-value"
              style={{
                color:
                  financeStats.saldoMes > 0
                    ? '#10b981'
                    : financeStats.saldoMes < 0
                    ? '#ef4444'
                    : 'var(--text-base)',
              }}
            >
              {formatCurrencyBRL(financeStats.saldoMes)}
            </div>
          </div>

          <div className="stat-card clickable" onClick={() => setRoute('calculator')}>
            <div className="stat-label">Cofrinho acumulado</div>
            <div className="stat-value finance-stat-value" style={{ color: '#fbbf24' }}>
              {formatCurrencyBRL(financeStats.cofrinhoTotal)}
            </div>
          </div>

          <div className="stat-card clickable" onClick={() => setRoute('calculator')}>
            <div className="stat-label">Meta: {piggyGoal.name}</div>
            <div className="stat-value finance-stat-value">{financeStats.goalPct}%</div>
            <div className="progress-track" style={{ marginTop: 6 }}>
              <div
                className="progress-fill"
                style={{
                  width: `${financeStats.goalPct}%`,
                  background: financeStats.goalPct >= 100 ? '#10b981' : '#f59e0b',
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Editor livre em blocos com texto, imagens e GIFs */}
      <section className="card stack-md">
        <h2 style={{ margin: 0, fontSize: '1.08rem' }}>Blocos livres — História, metas e imagens</h2>
        <RichBlockEditor
          blocks={summary.blocks}
          onChange={(nextBlocks) => updateSummary({ blocks: nextBlocks })}
          placeholder="Escreva seu resumo de vida, princípios, sonhos e adicione imagens ou GIFs..."
        />
      </section>
    </div>
  );
};
