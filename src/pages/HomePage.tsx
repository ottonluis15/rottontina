import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CalendarDays,
  CheckSquare,
  Clock,
  Compass,
  Palette,
  ShoppingCart,
  Sparkles,
  Sun,
  Target,
  Wallet,
} from 'lucide-react';
import { APP_NAME, APP_VERSION } from '../config/appInfo';
import { useApp } from '../store/AppContext';

export const HomePage: React.FC = () => {
  const { setRoute } = useApp();

  return (
    <div className="page-container page-enter stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">{APP_NAME}</h1>
          <p className="page-subtitle">
            Sua central pessoal offline-first de rotina, vida, hobbies e finanças.
          </p>
        </div>
        <span className="stage-badge">v{APP_VERSION} • Etapa 1</span>
      </div>

      {/* Cards de acesso às três seções principais */}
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
    </div>
  );
};
