import React from 'react';
import { HobbiesGridSection } from '../components/hobbies/HobbiesGridSection';
import { useApp } from '../store/AppContext';
import { HobbyDetailPage } from './HobbyDetailPage';

export const HobbiesPage: React.FC = () => {
  const { activeHobbyId } = useApp();

  if (activeHobbyId) {
    return <HobbyDetailPage hobbyId={activeHobbyId} />;
  }

  return (
    <div className="page-container page-enter stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Hobbies</h1>
          <p className="page-subtitle">
            Crie páginas próprias a partir de templates prontos ou do zero, com múltiplas tabelas em Tabela, Galeria e Kanban.
          </p>
        </div>
      </div>

      <HobbiesGridSection showHeading={false} />
    </div>
  );
};
