import React, { useState } from 'react';
import { Clock, Flame } from 'lucide-react';
import { HabitTrackerView } from '../components/habits/HabitTrackerView';
import { RoutineWorkspace } from '../components/habits/RoutineWorkspace';

type HabitsTab = 'rotina' | 'rastreador';

export const HabitsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<HabitsTab>('rotina');

  return (
    <div className="page-container wide page-enter stack-md">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">
            {activeTab === 'rotina' ? 'Rotina diária' : 'Rastreador de hábitos'}
          </h1>
          <p className="page-subtitle">
            {activeTab === 'rotina'
              ? 'Organize seus blocos de horário por categoria e acompanhe em tempo real sua atividade atual.'
              : 'Acompanhe sua consistência diária no mapa de calor mensal, sequências e recordes.'}
          </p>
        </div>

        <div className="segmented-control" role="tablist" aria-label="Abas de Hábitos">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rotina'}
            className={`segmented-btn ${activeTab === 'rotina' ? 'active' : ''}`}
            onClick={() => setActiveTab('rotina')}
          >
            <Clock size={14} /> Rotina diária
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rastreador'}
            className={`segmented-btn ${activeTab === 'rastreador' ? 'active' : ''}`}
            onClick={() => setActiveTab('rastreador')}
          >
            <Flame size={14} /> Rastreador de hábitos
          </button>
        </div>
      </div>

      {activeTab === 'rotina' ? <RoutineWorkspace /> : <HabitTrackerView />}
    </div>
  );
};
