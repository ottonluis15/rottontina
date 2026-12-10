import { useSearchAnchor } from '../search/useSearchAnchor';
import React, { useEffect, useState } from 'react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { DataTableWorkspace } from '../components/data-table/DataTableWorkspace';
import { RichBlockEditor } from '../components/editor/RichBlockEditor';
import { CoverBanner } from '../components/media/CoverBanner';
import {
  cleanupHobbyTables,
  createTableForHobby,
  HOBBIES_COLLECTION,
  hobbiesRepo,
  loadHobbyTablesAndRows,
  saveHobby,
} from '../services/hobbiesService';
import {
  saveTableSchema,
  tableRowsRepository,
  TABLES_COLLECTION,
} from '../services/tableService';
import { useApp } from '../store/AppContext';
import type { HobbyEntity, TableRowEntity, TableSchemaRecord } from '../types';

interface HobbyDetailPageProps {
  hobbyId: string;
}

export const HobbyDetailPage: React.FC<HobbyDetailPageProps> = ({ hobbyId }) => {
  const { setRoute, openHobby, removeEntity, bumpHobbiesRevision, toast } = useApp();
  const anchor = useSearchAnchor();

  const [hobby, setHobby] = useState<HobbyEntity | null>(null);
  const [tables, setTables] = useState<TableSchemaRecord[]>([]);
  const [rowsByTable, setRowsByTable] = useState<Record<string, TableRowEntity[]>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([hobbiesRepo.getById(hobbyId), loadHobbyTablesAndRows(hobbyId)])
      .then(([loadedHobby, tableData]) => {
        if (!active) return;
        setHobby(loadedHobby);
        setTables(tableData.tables);
        setRowsByTable(tableData.rowsByTable);
      })
      .catch((err) => console.error('Erro ao carregar hobby:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [hobbyId]);

  const updateHobby = (patch: Partial<HobbyEntity>) => {
    if (!hobby) return;
    const updated: HobbyEntity = {
      ...hobby,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    setHobby(updated);
    saveHobby(updated)
      .then(() => {
        if (patch.name !== undefined || patch.icon !== undefined) {
          bumpHobbiesRevision();
        }
      })
      .catch((err) => console.error('Erro ao salvar hobby:', err));
  };

  const handleDeleteHobby = async () => {
    if (!hobby) return;
    await removeEntity<HobbyEntity>({
      collection: HOBBIES_COLLECTION,
      id: hobby.id,
      label: hobby.name,
      description: 'Todas as tabelas, itens e anotações deste hobby serão removidos.',
      onDeleted: () => {
        cleanupHobbyTables(hobby.id).catch(() => {});
        bumpHobbiesRevision();
        openHobby(null);
        setRoute('home');
      },
    });
  };

  const handleAddTable = async () => {
    if (!hobby) return;
    const created = await createTableForHobby(hobby.id, `Tabela ${tables.length + 1}`);
    setTables((prev) => [...prev, created]);
    setRowsByTable((prev) => ({ ...prev, [created.id]: [] }));
    bumpHobbiesRevision();
    toast(`Tabela "${created.name}" adicionada.`, 'success');
  };

  const handleRenameTable = (table: TableSchemaRecord, name: string) => {
    const updated: TableSchemaRecord = {
      ...table,
      name,
      updatedAt: new Date().toISOString(),
    };
    setTables((prev) => prev.map((t) => (t.id === table.id ? updated : t)));
    saveTableSchema(updated).catch(() => {});
  };

  const handleDeleteTable = async (table: TableSchemaRecord) => {
    await removeEntity<TableSchemaRecord>({
      collection: TABLES_COLLECTION,
      id: table.id,
      label: table.name,
      description: 'Todos os registros salvos nesta tabela serão removidos.',
      onDeleted: () => {
        const rowsToClean = rowsByTable[table.id] || [];
        for (const r of rowsToClean) {
          tableRowsRepository.hardDelete(r.id).catch(() => {});
        }
        setTables((prev) => prev.filter((t) => t.id !== table.id));
        setRowsByTable((prev) => {
          const next = { ...prev };
          delete next[table.id];
          return next;
        });
        bumpHobbiesRevision();
      },
    });
  };

  if (loading) {
    return (
      <div className="page-container">
        <div className="placeholder-box" style={{ padding: 36 }}>
          <span className="muted">Carregando hobby...</span>
        </div>
      </div>
    );
  }

  if (!hobby) {
    return (
      <div className="page-container narrow">
        <div className="placeholder-box stack-md" style={{ alignItems: 'center' }}>
          <p className="muted" style={{ margin: 0 }}>
            Este hobby não foi encontrado.
          </p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              openHobby(null);
              setRoute('home');
            }}
          >
            <ArrowLeft size={14} /> Voltar ao início
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container wide page-enter stack-lg" {...anchor(hobby.id)}>
      <div>
        <div className="flex-between" style={{ marginBottom: 12 }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              openHobby(null);
              setRoute('hobbies');
            }}
          >
            <ArrowLeft size={15} /> Todos os hobbies
          </button>
          <button type="button" className="btn btn-danger btn-sm" onClick={handleDeleteHobby}>
            <Trash2 size={14} /> Excluir hobby
          </button>
        </div>

        <CoverBanner
          mediaId={hobby.coverImageId}
          onChangeMedia={(nextId) => updateHobby({ coverImageId: nextId })}
        />

        <div className="flex-row" style={{ marginTop: 14 }}>
          <input
            className="input"
            value={hobby.icon}
            onChange={(e) => updateHobby({ icon: e.target.value.slice(0, 4) })}
            title="Ícone ou emoji do hobby"
            style={{ width: 58, textAlign: 'center', fontSize: '1.4rem', padding: 6 }}
          />
          <input
            className="table-cell-input"
            value={hobby.name}
            onChange={(e) => updateHobby({ name: e.target.value })}
            placeholder="Nome do hobby..."
            style={{ fontSize: '1.75rem', fontWeight: 800 }}
          />
        </div>
      </div>

      {/* Várias tabelas personalizáveis reusando DataTableWorkspace (Tabela, Galeria e Kanban) */}
      <section className="stack-md">
        <div className="flex-between flex-wrap">
          <div>
            <h2 style={{ margin: 0, fontSize: '1.16rem' }}>Tabelas do hobby</h2>
            <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.84rem' }}>
              Alterne livremente entre <strong>Tabela</strong>, <strong>Galeria</strong> (cards com capa) e{' '}
              <strong>Kanban</strong> (colunas por status), com filtros, busca e ordenação.
            </p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleAddTable}>
            <Plus size={14} /> Nova tabela
          </button>
        </div>

        {tables.length === 0 ? (
          <div className="placeholder-box stack-sm" style={{ alignItems: 'center' }}>
            <span className="muted">Nenhuma tabela neste hobby ainda.</span>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleAddTable}>
              <Plus size={14} /> Criar primeira tabela
            </button>
          </div>
        ) : (
          tables.map((table) => (
            <div key={table.id} className="card stack-md" style={{ padding: 20 }}>
              <div className="flex-between flex-wrap">
                <input
                  className="table-cell-input"
                  style={{ fontSize: '1.08rem', fontWeight: 700, maxWidth: 380 }}
                  value={table.name}
                  onChange={(e) => handleRenameTable(table, e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => handleDeleteTable(table)}
                >
                  <Trash2 size={14} /> Excluir tabela
                </button>
              </div>

              <DataTableWorkspace
                table={table}
                rows={rowsByTable[table.id] || []}
                enabledViews={['table', 'gallery', 'kanban']}
                enableReminders={false}
                enableItemCover
                emptyMessage="Nenhum item nesta tabela ainda. Clique em '+ Novo item' para começar."
                onTableChange={(nextTable) =>
                  setTables((prev) => prev.map((t) => (t.id === nextTable.id ? nextTable : t)))
                }
                onRowsChange={(nextRows) =>
                  setRowsByTable((prev) => ({ ...prev, [table.id]: nextRows }))
                }
              />
            </div>
          ))
        )}
      </section>

      {/* Notas livres, imagens e GIFs do hobby */}
      <section className="card stack-md">
        <h2 style={{ margin: 0, fontSize: '1.08rem' }}>Notas, inspirações, imagens e GIFs</h2>
        <RichBlockEditor
          blocks={hobby.notesBlocks}
          onChange={(nextBlocks) => updateHobby({ notesBlocks: nextBlocks })}
          placeholder="Escreva anotações ou cole imagens e GIFs sobre este hobby..."
        />
      </section>
    </div>
  );
};
