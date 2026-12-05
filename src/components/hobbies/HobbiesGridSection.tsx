import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useMediaUrl } from '../../hooks/useMediaUrl';
import { countTablesByHobby, listHobbies } from '../../services/hobbiesService';
import { useApp } from '../../store/AppContext';
import type { HobbyEntity } from '../../types';
import { NewHobbyModal } from './NewHobbyModal';

const HobbyCardPreview: React.FC<{
  hobby: HobbyEntity;
  tableCount: number;
  onOpen: () => void;
}> = ({ hobby, tableCount, onOpen }) => {
  const coverUrl = useMediaUrl(hobby.coverImageId);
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
          {tableCount} {tableCount === 1 ? 'tabela' : 'tabelas'}
        </div>
      </div>
    </button>
  );
};

interface HobbiesGridSectionProps {
  showHeading?: boolean;
}

/** Seção reutilizável de Hobbies (exibida no final da Página Inicial e na página Hobbies) */
export const HobbiesGridSection: React.FC<HobbiesGridSectionProps> = ({ showHeading = true }) => {
  const { openHobby, hobbiesRevision, bumpHobbiesRevision, toast } = useApp();
  const [hobbies, setHobbies] = useState<HobbyEntity[]>([]);
  const [tableCounts, setTableCounts] = useState<Record<string, number>>({});
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([listHobbies(), countTablesByHobby()])
      .then(([list, counts]) => {
        if (!active) return;
        setHobbies(list);
        setTableCounts(counts);
      })
      .catch((err) => console.error('Erro ao carregar hobbies:', err));
    return () => {
      active = false;
    };
  }, [hobbiesRevision]);

  return (
    <section className="stack-md" aria-label="Hobbies">
      <div className="flex-between flex-wrap">
        {showHeading ? (
          <div>
            <h2 style={{ margin: 0, fontSize: '1.22rem' }}>Hobbies</h2>
            <p className="muted" style={{ margin: '3px 0 0', fontSize: '0.86rem' }}>
              Páginas personalizadas com capa, templates prontos e tabelas em Tabela, Galeria e Kanban.
            </p>
          </div>
        ) : (
          <span className="muted" style={{ fontSize: '0.86rem' }}>
            {hobbies.length} {hobbies.length === 1 ? 'hobby cadastrado' : 'hobbies cadastrados'}
          </span>
        )}

        <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalOpen(true)}>
          <Plus size={15} /> Adicionar novo hobby
        </button>
      </div>

      <div className="hobbies-grid">
        {hobbies.map((hobby) => (
          <HobbyCardPreview
            key={hobby.id}
            hobby={hobby}
            tableCount={tableCounts[hobby.id] || 0}
            onOpen={() => openHobby(hobby.id)}
          />
        ))}

        <button type="button" className="hobby-add-card" onClick={() => setModalOpen(true)}>
          <Plus size={22} />
          <span>Adicionar novo hobby</span>
        </button>
      </div>

      <NewHobbyModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={(created) => {
          bumpHobbiesRevision();
          toast(`Hobby "${created.name}" criado!`, 'success');
          openHobby(created.id);
        }}
      />
    </section>
  );
};
