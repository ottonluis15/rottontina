import React from 'react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { CoverBanner } from '../components/CoverBanner';
import { DynamicTable } from '../components/DynamicTable';
import { RichBlockEditor } from '../components/RichBlockEditor';
import { createId } from '../data/defaults';
import type { CustomTable, HobbyPage as HobbyModel } from '../types';

interface HobbyPageProps {
  hobbyId: string;
}

export const HobbyPage: React.FC<HobbyPageProps> = ({ hobbyId }) => {
  const { data, updateData, setRoute, confirm, toast } = useApp();
  const hobby = data.hobbies.find((h) => h.id === hobbyId);

  if (!hobby) {
    return (
      <div className="page-container narrow">
        <div className="empty-state stack-md" style={{ alignItems: 'center' }}>
          <p>Este hobby não foi encontrado.</p>
          <button type="button" className="btn btn-primary" onClick={() => setRoute({ section: 'home' })}>
            <ArrowLeft size={15} /> Voltar para o início
          </button>
        </div>
      </div>
    );
  }

  const updateHobby = (patch: Partial<HobbyModel>) => {
    updateData((prev) => ({
      ...prev,
      hobbies: prev.hobbies.map((h) =>
        h.id === hobby.id ? { ...h, ...patch, updatedAt: new Date().toISOString() } : h
      ),
    }));
  };

  const handleDeleteHobby = async () => {
    const ok = await confirm({
      title: `Excluir hobby "${hobby.name}"`,
      description: 'Todas as tabelas e notas deste hobby serão removidas permanentemente.',
      confirmLabel: 'Excluir hobby',
      danger: true,
    });
    if (!ok) return;
    updateData((prev) => ({
      ...prev,
      hobbies: prev.hobbies.filter((h) => h.id !== hobby.id),
    }));
    toast(`Hobby "${hobby.name}" excluído.`, 'info');
    setRoute({ section: 'home' });
  };

  const addTable = () => {
    const newTable: CustomTable = {
      id: createId('tbl'),
      name: `Nova tabela ${hobby.tables.length + 1}`,
      columns: [
        { id: createId('col'), name: 'Nome', type: 'text' },
        { id: createId('col'), name: 'Concluído', type: 'checkbox' },
      ],
      rows: [],
    };
    updateHobby({ tables: [...hobby.tables, newTable] });
  };

  const updateTable = (tableId: string, nextTable: CustomTable) => {
    updateHobby({
      tables: hobby.tables.map((t) => (t.id === tableId ? nextTable : t)),
    });
  };

  const deleteTable = async (table: CustomTable) => {
    const ok = await confirm({
      title: `Excluir tabela "${table.name}"`,
      description: 'Todos os registros desta tabela serão apagados. Deseja continuar?',
      confirmLabel: 'Excluir tabela',
      danger: true,
    });
    if (!ok) return;
    updateHobby({ tables: hobby.tables.filter((t) => t.id !== table.id) });
  };

  return (
    <div className="page-container">
      <div className="flex-between" style={{ marginBottom: 12 }}>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRoute({ section: 'home' })}>
          <ArrowLeft size={15} /> Voltar ao início
        </button>
        <button type="button" className="btn btn-danger btn-sm" onClick={handleDeleteHobby}>
          <Trash2 size={14} /> Excluir hobby
        </button>
      </div>

      <CoverBanner
        mediaId={hobby.coverImageId}
        onChangeMedia={(nextId) => updateHobby({ coverImageId: nextId })}
      />

      {/* Ícone e título editáveis */}
      <div className="flex-row" style={{ marginBottom: 22 }}>
        <input
          className="input"
          value={hobby.icon}
          onChange={(e) => updateHobby({ icon: e.target.value.slice(0, 4) })}
          title="Emoji ou ícone do hobby"
          style={{ width: 58, textAlign: 'center', fontSize: '1.4rem', padding: '6px' }}
        />
        <input
          className="table-cell-input"
          value={hobby.name}
          onChange={(e) => updateHobby({ name: e.target.value })}
          placeholder="Nome do hobby..."
          style={{ fontSize: '1.7rem', fontWeight: 700 }}
        />
      </div>

      {/* Tabelas personalizáveis do hobby */}
      <section className="stack-lg" style={{ marginBottom: 32 }}>
        <div className="flex-between flex-wrap">
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Tabelas do hobby</h2>
          <button type="button" className="btn btn-primary btn-sm" onClick={addTable}>
            <Plus size={14} /> Adicionar nova tabela
          </button>
        </div>

        {hobby.tables.length === 0 ? (
          <div className="empty-state">
            Nenhuma tabela ainda. Clique em "+ Adicionar nova tabela" para estruturar informações deste hobby.
          </div>
        ) : (
          hobby.tables.map((table) => (
            <div key={table.id} className="card stack-md">
              <div className="flex-between">
                <input
                  className="table-cell-input"
                  value={table.name}
                  onChange={(e) => updateTable(table.id, { ...table, name: e.target.value })}
                  style={{ fontSize: '1.05rem', fontWeight: 700, maxWidth: 360 }}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => deleteTable(table)}
                  title="Excluir tabela"
                >
                  <Trash2 size={14} /> Excluir tabela
                </button>
              </div>
              <DynamicTable
                table={table}
                onChange={(next) => updateTable(table.id, next)}
                emptyMessage="Nenhum registro nesta tabela ainda."
              />
            </div>
          ))
        )}
      </section>

      {/* Notas, imagens e GIFs do hobby */}
      <section className="card stack-md">
        <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Notas, inspirações, imagens e GIFs</h2>
        <RichBlockEditor
          blocks={hobby.blocks}
          onChange={(nextBlocks) => updateHobby({ blocks: nextBlocks })}
          placeholder="Anote ideias, referências ou cole imagens e GIFs sobre este hobby..."
        />
      </section>
    </div>
  );
};
