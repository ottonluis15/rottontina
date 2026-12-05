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
  GoalFieldEntity,
  HabitEntity,
  LifeSummaryConfig,
  TimeCapsuleEntity,
} from '../types';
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
    ])
      .then(([sum, goals, diary, habs, bucket, caps]) => {
        if (!active) return;
        setSummary(sum);
        setGoalsYear(goals.year);
        setGoalFields(goals.fields);
        setDiaryEntries(diary);
        setHabits(habs);
        setBucketList(bucket);
        setCapsules(caps);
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

      {/* Espaço reservado para o resumo financeiro (etapa futura de Finanças) */}
      <section className="finance-reserved-card flex-between flex-wrap">
        <div className="flex-row" style={{ gap: 12 }}>
          <span
            className="section-hub-icon"
            style={{ background: 'rgba(245, 158, 11, 0.16)', color: '#fbbf24' }}
          >
            <Wallet size={18} />
          </span>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>Resumo financeiro</div>
            <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.84rem' }}>
              Espaço reservado para o saldo mensal, progresso do Cofrinho e integração com o Chaos
              Control (próxima etapa de Finanças).
            </p>
          </div>
        </div>
        <span className="stage-badge">Em breve • Finanças</span>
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
