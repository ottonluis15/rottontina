import React, { useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CalendarDays,
  CheckSquare,
  Clock,
  Compass,
  PenLine,
  PiggyBank,
  Plus,
  ShoppingCart,
  Sparkles,
  Sun,
  Target,
  Wallet,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { DynamicTable } from '../components/DynamicTable';
import { useMediaUrl } from '../hooks/useMediaUrl';
import { createId, DAYS_OF_WEEK, getTodayIso } from '../data/defaults';
import {
  formatCurrencyBRL,
  formatFullDiaryDate,
  getGreetingByHour,
} from '../utils/format';
import type { HobbyPage } from '../types';

const HobbyCardItem: React.FC<{ hobby: HobbyPage; onOpen: () => void }> = ({ hobby, onOpen }) => {
  const coverUrl = useMediaUrl(hobby.coverImageId);
  const totalRows = hobby.tables.reduce((acc, t) => acc + t.rows.length, 0);

  return (
    <button type="button" className="hobby-card" onClick={onOpen}>
      <div
        className="hobby-card-cover"
        style={coverUrl ? { backgroundImage: `url("${coverUrl}")` } : undefined}
      >
        {!coverUrl && <span className="hobby-card-emoji">{hobby.icon || '✨'}</span>}
      </div>
      <div className="hobby-card-body">
        <div className="hobby-card-title">
          <span>{hobby.icon || '✨'}</span>
          <span className="nav-truncate">{hobby.name}</span>
        </div>
        <div className="hobby-card-meta">
          {hobby.tables.length} {hobby.tables.length === 1 ? 'tabela' : 'tabelas'} • {totalRows}{' '}
          {totalRows === 1 ? 'item' : 'itens'}
        </div>
      </div>
    </button>
  );
};

export const HomePage: React.FC = () => {
  const { data, setRoute, updateData, handleOpenChaosControl } = useApp();
  const todayIso = getTodayIso();

  const quickStats = useMemo(() => {
    let weeklyPending = 0;
    for (const d of DAYS_OF_WEEK) {
      weeklyPending += (data.weeklyPlan.days[d.key] || []).filter((t) => !t.done).length;
    }

    let goalsTotal = 0;
    let goalsDone = 0;
    for (const f of data.goalFields) {
      goalsTotal += f.items.length;
      goalsDone += f.items.filter((i) => i.done).length;
    }
    const goalsPct = goalsTotal > 0 ? Math.round((goalsDone / goalsTotal) * 100) : 0;

    const shoppingPending = data.shoppingList.filter((i) => !i.done).length;
    const cofrinhoTotal = data.financeEntries
      .filter((e) => e.type === 'cofrinho')
      .reduce((acc, e) => acc + e.amount, 0);

    return {
      weeklyPending,
      goalsPct,
      goalsDone,
      goalsTotal,
      shoppingPending,
      cofrinhoTotal,
      diaryCount: Object.keys(data.diary).length,
      bucketDone: data.bucketList.filter((b) => b.done).length,
      bucketTotal: data.bucketList.length,
    };
  }, [data]);

  const handleAddHobby = () => {
    const id = createId('hobby');
    const now = new Date().toISOString();
    const newHobby: HobbyPage = {
      id,
      name: 'Novo Hobby',
      icon: '🎨',
      coverImageId: null,
      blocks: [{ id: createId('blk'), type: 'paragraph', html: '' }],
      tables: [
        {
          id: createId('tbl'),
          name: 'Tabela principal',
          columns: [
            { id: createId('col'), name: 'Nome', type: 'text' },
            {
              id: createId('col'),
              name: 'Status',
              type: 'select',
              options: [
                { id: createId('opt'), label: 'Na lista', color: '#64748b' },
                { id: createId('opt'), label: 'Em andamento', color: '#3b82f6' },
                { id: createId('opt'), label: 'Concluído', color: '#10b981' },
              ],
            },
          ],
          rows: [],
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    updateData((prev) => ({ ...prev, hobbies: [...prev.hobbies, newHobby] }));
    setRoute({ section: 'hobby', hobbyId: id });
  };

  return (
    <div className="page-container page-enter">
      {/* Cabeçalho de boas-vindas com data e atalhos do dia */}
      <div className="home-hero">
        <div>
          <span className="home-date-pill">{formatFullDiaryDate(todayIso)}</span>
          <h1 className="page-title" style={{ marginTop: 8 }}>
            {getGreetingByHour()}
          </h1>
          <p className="page-subtitle">
            Sua central pessoal offline para rotina, metas de vida, hobbies e finanças.
          </p>
        </div>

        <div className="home-quick-pills">
          <button
            type="button"
            className="quick-stat-pill"
            onClick={() => setRoute({ section: 'diary', date: todayIso })}
          >
            <PenLine size={15} style={{ color: 'var(--accent)' }} />
            <span>Diário de hoje</span>
          </button>
          <button
            type="button"
            className="quick-stat-pill"
            onClick={() => setRoute({ section: 'goals' })}
          >
            <Target size={15} style={{ color: '#10b981' }} />
            <span>Metas: {quickStats.goalsPct}%</span>
          </button>
          <button
            type="button"
            className="quick-stat-pill"
            onClick={() => setRoute({ section: 'calculator' })}
          >
            <PiggyBank size={15} style={{ color: '#f59e0b' }} />
            <span>Cofrinho: {formatCurrencyBRL(quickStats.cofrinhoTotal)}</span>
          </button>
        </div>
      </div>

      {/* 1. Cards separados de acesso às seções principais */}
      <section className="home-sections-grid" aria-label="Acesso às seções">
        {/* Card Dia a Dia */}
        <div className="section-hub-card hub-indigo">
          <div className="section-hub-header">
            <span
              className="section-hub-icon"
              style={{ background: 'rgba(99, 102, 241, 0.18)', color: '#818cf8' }}
            >
              <Sun size={18} />
            </span>
            <div>
              <div>Dia a Dia</div>
              <div className="section-hub-sub">Foco, tarefas e registros diários</div>
            </div>
          </div>
          <div className="section-hub-links">
            <button
              type="button"
              className="hub-link-btn"
              onClick={() => setRoute({ section: 'weekly', tab: 'planejamento' })}
            >
              <span className="flex-row">
                <CalendarDays size={15} /> Planejamento semanal
              </span>
              <span className="flex-row" style={{ gap: 6 }}>
                {quickStats.weeklyPending > 0 && (
                  <span className="count-pill">{quickStats.weeklyPending}</span>
                )}
                <ArrowRight size={14} className="muted" />
              </span>
            </button>
            <button
              type="button"
              className="hub-link-btn"
              onClick={() => setRoute({ section: 'habits' })}
            >
              <span className="flex-row">
                <Clock size={15} /> Hábitos (Rotina diária)
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <button
              type="button"
              className="hub-link-btn"
              onClick={() => setRoute({ section: 'diary' })}
            >
              <span className="flex-row">
                <BookOpen size={15} /> Diário
              </span>
              <span className="flex-row" style={{ gap: 6 }}>
                <span className="count-pill">{quickStats.diaryCount}</span>
                <ArrowRight size={14} className="muted" />
              </span>
            </button>
          </div>
        </div>

        {/* Card Vida */}
        <div className="section-hub-card hub-emerald">
          <div className="section-hub-header">
            <span
              className="section-hub-icon"
              style={{ background: 'rgba(16, 185, 129, 0.18)', color: '#34d399' }}
            >
              <Compass size={18} />
            </span>
            <div>
              <div>Vida</div>
              <div className="section-hub-sub">Propósito, reflexões e planos anuais</div>
            </div>
          </div>
          <div className="section-hub-links">
            <button
              type="button"
              className="hub-link-btn"
              onClick={() => setRoute({ section: 'goals' })}
            >
              <span className="flex-row">
                <Target size={15} /> Objetivos para o ano
              </span>
              <span className="flex-row" style={{ gap: 6 }}>
                <span className="count-pill">{quickStats.goalsPct}%</span>
                <ArrowRight size={14} className="muted" />
              </span>
            </button>
            <button
              type="button"
              className="hub-link-btn"
              onClick={() => setRoute({ section: 'reflection' })}
            >
              <span className="flex-row">
                <Sparkles size={15} /> Reflexão mensal
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <button
              type="button"
              className="hub-link-btn"
              onClick={() => setRoute({ section: 'bucket' })}
            >
              <span className="flex-row">
                <CheckSquare size={15} /> Antes de morrer
              </span>
              <span className="flex-row" style={{ gap: 6 }}>
                <span className="count-pill">
                  {quickStats.bucketDone}/{quickStats.bucketTotal}
                </span>
                <ArrowRight size={14} className="muted" />
              </span>
            </button>
            <button
              type="button"
              className="hub-link-btn"
              onClick={() => setRoute({ section: 'life-summary' })}
            >
              <span className="flex-row">
                <Compass size={15} /> VIDA EM RESUMO
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
          </div>
        </div>

        {/* Card Finanças */}
        <div className="section-hub-card hub-amber">
          <div className="section-hub-header">
            <span
              className="section-hub-icon"
              style={{ background: 'rgba(245, 158, 11, 0.18)', color: '#fbbf24' }}
            >
              <Wallet size={18} />
            </span>
            <div>
              <div>Finanças</div>
              <div className="section-hub-sub">Compras, cofrinho e Chaos Control</div>
            </div>
          </div>
          <div className="section-hub-links">
            <button
              type="button"
              className="hub-link-btn"
              onClick={() => setRoute({ section: 'shopping' })}
            >
              <span className="flex-row">
                <ShoppingCart size={15} /> Lista de compras
              </span>
              <span className="flex-row" style={{ gap: 6 }}>
                {quickStats.shoppingPending > 0 && (
                  <span className="count-pill">{quickStats.shoppingPending}</span>
                )}
                <ArrowRight size={14} className="muted" />
              </span>
            </button>
            <button
              type="button"
              className="hub-link-btn"
              onClick={() => setRoute({ section: 'calculator' })}
            >
              <span className="flex-row">
                <Calculator size={15} /> Calculadora mensal
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <button
              type="button"
              className="hub-link-btn accent-btn"
              onClick={() => handleOpenChaosControl()}
            >
              <span className="flex-row">
                <Wallet size={15} /> Gestor (Chaos Control)
              </span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* 2. Tabela "O que vem por aí" (Tabela + Calendário sincronizados) */}
      <section className="card stack-md" style={{ marginBottom: 28, padding: 20 }}>
        <div className="flex-between flex-wrap">
          <div>
            <h2 style={{ margin: 0, fontSize: '1.2rem' }}>O que vem por aí</h2>
            <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.85rem' }}>
              Eventos, entregas e compromissos sincronizados entre tabela e calendário mensal.
            </p>
          </div>
        </div>
        <DynamicTable
          table={data.upcoming}
          enableCalendar
          emptyMessage="Nenhum compromisso em 'O que vem por aí'. Clique em '+ Novo item' ou selecione um dia no calendário."
          onChange={(nextUpcoming) =>
            updateData((prev) => ({
              ...prev,
              upcoming: nextUpcoming,
            }))
          }
        />
      </section>

      {/* 3. Seção "Hobbies" no final da página inicial */}
      <section className="stack-md">
        <div className="flex-between flex-wrap">
          <div>
            <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Hobbies</h2>
            <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.85rem' }}>
              Páginas personalizadas com capa, anotações com imagens/GIFs e tabelas próprias.
            </p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleAddHobby}>
            <Plus size={15} /> Adicionar novo hobby
          </button>
        </div>

        <div className="hobbies-grid">
          {data.hobbies.map((hobby) => (
            <HobbyCardItem
              key={hobby.id}
              hobby={hobby}
              onOpen={() => setRoute({ section: 'hobby', hobbyId: hobby.id })}
            />
          ))}
          <button type="button" className="hobby-add-card" onClick={handleAddHobby}>
            <Plus size={22} />
            <span>Adicionar novo hobby</span>
          </button>
        </div>
      </section>
    </div>
  );
};
