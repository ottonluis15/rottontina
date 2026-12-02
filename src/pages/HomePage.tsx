import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CalendarDays,
  CheckSquare,
  Clock,
  Compass,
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
import { createId } from '../data/defaults';
import type { HobbyPage } from '../types';

const HobbyCardItem: React.FC<{ hobby: HobbyPage; onOpen: () => void }> = ({ hobby, onOpen }) => {
  const coverUrl = useMediaUrl(hobby.coverImageId);
  return (
    <button type="button" className="hobby-card" onClick={onOpen}>
      <div
        className="hobby-card-cover"
        style={coverUrl ? { backgroundImage: `url("${coverUrl}")` } : undefined}
      >
        {!coverUrl && <span>{hobby.icon || '✨'}</span>}
      </div>
      <div className="hobby-card-body">
        <div className="hobby-card-title">
          <span>{hobby.icon || '✨'}</span>
          <span>{hobby.name}</span>
        </div>
        <div className="hobby-card-meta">
          {hobby.tables.length} {hobby.tables.length === 1 ? 'tabela' : 'tabelas'}
        </div>
      </div>
    </button>
  );
};

export const HomePage: React.FC = () => {
  const { data, setRoute, updateData, handleOpenChaosControl } = useApp();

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
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Rottontina</h1>
          <p className="page-subtitle">
            Sua central pessoal offline para rotina, planos de vida, hobbies e finanças.
          </p>
        </div>
      </div>

      {/* 1. Cards separados de acesso às seções principais */}
      <section className="home-sections-grid" aria-label="Acesso às seções">
        {/* Card Dia a Dia */}
        <div className="section-hub-card">
          <div className="section-hub-header">
            <span
              className="section-hub-icon"
              style={{ background: 'rgba(99, 102, 241, 0.2)', color: '#818cf8' }}
            >
              <Sun size={18} />
            </span>
            <span>Dia a Dia</span>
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
              <ArrowRight size={14} className="muted" />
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
              <ArrowRight size={14} className="muted" />
            </button>
          </div>
        </div>

        {/* Card Vida */}
        <div className="section-hub-card">
          <div className="section-hub-header">
            <span
              className="section-hub-icon"
              style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#34d399' }}
            >
              <Compass size={18} />
            </span>
            <span>Vida</span>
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
              <ArrowRight size={14} className="muted" />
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
              <ArrowRight size={14} className="muted" />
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
        <div className="section-hub-card">
          <div className="section-hub-header">
            <span
              className="section-hub-icon"
              style={{ background: 'rgba(245, 158, 11, 0.2)', color: '#fbbf24' }}
            >
              <Wallet size={18} />
            </span>
            <span>Finanças</span>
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
              <ArrowRight size={14} className="muted" />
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
      <section className="stack-md" style={{ marginBottom: 34 }}>
        <div className="flex-between flex-wrap">
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>O que vem por aí</h2>
            <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.86rem' }}>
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
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Hobbies</h2>
            <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.86rem' }}>
              Páginas personalizadas com capa, anotações com imagens/GIFs e tabelas próprias.
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={handleAddHobby}>
            <Plus size={16} /> Adicionar novo hobby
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
        </div>
      </section>
    </div>
  );
};
