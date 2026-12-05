import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CalendarDays,
  CheckSquare,
  Clock,
  Compass,
  Hourglass,
  Palette,
  ShoppingCart,
  Sparkles,
  Sun,
  Target,
  Wallet,
} from 'lucide-react';
import { APP_NAME, APP_VERSION } from '../config/appInfo';
import { DataTableWorkspace } from '../components/data-table/DataTableWorkspace';
import { HobbiesGridSection } from '../components/hobbies/HobbiesGridSection';
import { ensureUpcomingTable } from '../services/tableService';
import { useApp } from '../store/AppContext';
import type { TableRowEntity, TableSchemaRecord } from '../types';

export const HomePage: React.FC = () => {
  const { setRoute } = useApp();
  const [upcomingTable, setUpcomingTable] = useState<TableSchemaRecord | null>(null);
  const [upcomingRows, setUpcomingRows] = useState<TableRowEntity[]>([]);
  const [loadingTable, setLoadingTable] = useState(true);

  // Carrega (ou inicializa) a tabela "O que vem por aí" diretamente do repositório local
  useEffect(() => {
    let active = true;
    ensureUpcomingTable()
      .then(({ table, rows }) => {
        if (!active) return;
        setUpcomingTable(table);
        setUpcomingRows(rows);
      })
      .catch((err) => console.error('Erro ao carregar "O que vem por aí":', err))
      .finally(() => {
        if (active) setLoadingTable(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="page-container page-enter stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">{APP_NAME}</h1>
          <p className="page-subtitle">
            Sua central pessoal offline-first de rotina, vida, hobbies e finanças.
          </p>
        </div>
        <span className="stage-badge">v{APP_VERSION} • Etapa 7</span>
      </div>

      {/* 1. Cards de acesso às três seções principais */}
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
              <div className="section-hub-sub">Tarefas, rotina e diário</div>
            </div>
          </div>

          <div className="section-hub-links">
            <button type="button" className="hub-link-btn" onClick={() => setRoute('weekly')}>
              <span className="flex-row">
                <CalendarDays size={15} /> Planejamento semanal
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <button type="button" className="hub-link-btn" onClick={() => setRoute('habits')}>
              <span className="flex-row">
                <Clock size={15} /> Hábitos
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <button type="button" className="hub-link-btn" onClick={() => setRoute('diary')}>
              <span className="flex-row">
                <BookOpen size={15} /> Diário
              </span>
              <ArrowRight size={14} className="muted" />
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
              <div className="section-hub-sub">Objetivos, reflexões e visão</div>
            </div>
          </div>

          <div className="section-hub-links">
            <button type="button" className="hub-link-btn" onClick={() => setRoute('goals')}>
              <span className="flex-row">
                <Target size={15} /> Objetivos para o ano
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <button type="button" className="hub-link-btn" onClick={() => setRoute('reflection')}>
              <span className="flex-row">
                <Sparkles size={15} /> Reflexão mensal
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <button type="button" className="hub-link-btn" onClick={() => setRoute('bucket')}>
              <span className="flex-row">
                <CheckSquare size={15} /> Antes de morrer
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <button type="button" className="hub-link-btn" onClick={() => setRoute('capsules')}>
              <span className="flex-row">
                <Hourglass size={15} /> Cápsula do tempo
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <button type="button" className="hub-link-btn" onClick={() => setRoute('life-summary')}>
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
              <div className="section-hub-sub">Compras, cofrinho e gestor</div>
            </div>
          </div>

          <div className="section-hub-links">
            <button type="button" className="hub-link-btn" onClick={() => setRoute('shopping')}>
              <span className="flex-row">
                <ShoppingCart size={15} /> Lista de compras
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <button type="button" className="hub-link-btn" onClick={() => setRoute('calculator')}>
              <span className="flex-row">
                <Calculator size={15} /> Calculadora mensal
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <button type="button" className="hub-link-btn" onClick={() => setRoute('hobbies')}>
              <span className="flex-row">
                <Palette size={15} /> Hobbies
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
          </div>
        </div>
      </section>

      {/* 2. Tabela "O que vem por aí" (Tabela + Calendário mensal sincronizados) */}
      <section className="card stack-md" aria-label="O que vem por aí" style={{ padding: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.22rem' }}>O que vem por aí</h2>
          <p className="muted" style={{ margin: '3px 0 0', fontSize: '0.86rem' }}>
            Eventos, compromissos e lembretes sincronizados entre Tabela editável e Calendário mensal.
          </p>
        </div>

        {loadingTable || !upcomingTable ? (
          <div className="placeholder-box" style={{ padding: 28 }}>
            <span className="muted">Carregando tabela local...</span>
          </div>
        ) : (
          <DataTableWorkspace
            table={upcomingTable}
            rows={upcomingRows}
            onTableChange={setUpcomingTable}
            onRowsChange={setUpcomingRows}
            enableCalendar
            enableReminders
            emptyMessage="Nenhum item cadastrado ainda. Clique em '+ Novo item' ou selecione um dia no calendário."
          />
        )}
      </section>

      {/* 3. Seção Hobbies no final da Página Inicial */}
      <HobbiesGridSection showHeading />
    </div>
  );
};
