import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { ROUTES } from '../config/routes';
import { useApp } from '../store/AppContext';
import type { RouteKey } from '../types';

interface SectionPlaceholderPageProps {
  routeKey: RouteKey;
}

/** Página inicial vazia com título para as seções que serão construídas nas próximas etapas */
export const SectionPlaceholderPage: React.FC<SectionPlaceholderPageProps> = ({ routeKey }) => {
  const { setRoute } = useApp();
  const def = ROUTES[routeKey];

  return (
    <div className="page-container narrow page-enter">
      <div className="page-header">
        <div>
          <h1 className="page-title">{def.title}</h1>
          <p className="page-subtitle">{def.subtitle}</p>
        </div>
        <button type="button" className="btn btn-sm" onClick={() => setRoute('home')}>
          <ArrowLeft size={14} /> Voltar ao início
        </button>
      </div>

      <div className="placeholder-box stack-md" style={{ alignItems: 'center' }}>
        <span className="stage-badge">{def.plannedStage}</span>
        <p className="muted" style={{ margin: 0, maxWidth: 460 }}>
          Esta seção já está conectada ao roteamento e à camada de dados local e receberá suas
          funcionalidades completas nas próximas etapas do roadmap.
        </p>
      </div>
    </div>
  );
};
