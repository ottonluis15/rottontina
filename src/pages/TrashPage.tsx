import { useSearchAnchor } from '../search/useSearchAnchor';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  RotateCcw,
  Search,
  Settings,
  Trash2,
} from 'lucide-react';
import {
  computeDaysRemaining,
  DEFAULT_TRASH_CONFIG,
  emptyAllTrash,
  getCollectionLabel,
  listActiveTrashItems,
  permanentlyDeleteTrashEntry,
  restoreTrashEntry,
} from '../services/trashService';
import { useApp } from '../store/AppContext';
import type { TrashConfig, TrashRecord } from '../types';

function formatDeletedAt(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const TrashPage: React.FC = () => {
  const {
    confirm,
    toast,
    setRoute,
    bumpHobbiesRevision,
    bumpChaosRevision,
    bumpTrashRevision,
    trashRevision,
  } = useApp();
  const anchor = useSearchAnchor();

  const [items, setItems] = useState<TrashRecord[]>([]);
  const [config, setConfig] = useState<TrashConfig>(DEFAULT_TRASH_CONFIG);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [collectionFilter, setCollectionFilter] = useState<string>('all');

  useEffect(() => {
    let active = true;
    listActiveTrashItems()
      .then(({ items: loaded, config: cfg }) => {
        if (!active) return;
        setItems(loaded);
        setConfig(cfg);
      })
      .catch((err) => console.error('Erro ao carregar Lixeira:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [trashRevision]);

  const collections = useMemo(() => {
    const unique = new Set<string>();
    for (const item of items) unique.add(item.collection);
    return Array.from(unique);
  }, [items]);

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (collectionFilter !== 'all' && item.collection !== collectionFilter) return false;
      if (!q) return true;
      const section = getCollectionLabel(item.collection).toLowerCase();
      return item.label.toLowerCase().includes(q) || section.includes(q);
    });
  }, [items, query, collectionFilter]);

  const handleRestore = async (entry: TrashRecord) => {
    const ok = await restoreTrashEntry(entry);
    if (!ok) {
      toast('Não foi possível restaurar este item.', 'danger');
      return;
    }
    setItems((prev) => prev.filter((it) => it.id !== entry.id));
    if (entry.collection === 'hobbies') bumpHobbiesRevision();
    if (entry.collection === 'chaos_snapshots') bumpChaosRevision();
    bumpTrashRevision();
    toast(`"${entry.label}" restaurado em ${getCollectionLabel(entry.collection)}.`, 'success');
  };

  const handlePermanentDelete = async (entry: TrashRecord) => {
    const ok = await confirm({
      title: `Excluir "${entry.label}" permanentemente?`,
      description: 'Esta ação apaga o item definitivamente e não poderá ser desfeita.',
      confirmLabel: 'Excluir definitivamente',
      cancelLabel: 'Cancelar',
      danger: true,
    });
    if (!ok) return;

    await permanentlyDeleteTrashEntry(entry.id);
    setItems((prev) => prev.filter((it) => it.id !== entry.id));
    bumpTrashRevision();
    toast(`"${entry.label}" removido permanentemente.`, 'info');
  };

  const handleEmptyTrash = async () => {
    if (items.length === 0) return;
    const ok = await confirm({
      title: `Esvaziar Lixeira (${items.length} ${items.length === 1 ? 'item' : 'itens'})?`,
      description:
        'Todos os itens na Lixeira serão apagados definitivamente e não poderão ser recuperados.',
      confirmLabel: 'Esvaziar lixeira',
      cancelLabel: 'Cancelar',
      danger: true,
    });
    if (!ok) return;

    const removed = await emptyAllTrash();
    setItems([]);
    bumpTrashRevision();
    toast(`Lixeira esvaziada (${removed} item(ns) apagado(s)).`, 'success');
  };

  return (
    <div className="page-container narrow page-enter stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title flex-row" style={{ gap: 10 }}>
            <Trash2 size={25} style={{ color: '#ef4444' }} /> Lixeira
          </h1>
          <p className="page-subtitle">
            Itens excluídos permanecem guardados localmente por{' '}
            <strong>{config.retentionDays} dias</strong> antes da remoção automática.
          </p>
        </div>

        <div className="flex-row flex-wrap" style={{ gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={() => setRoute('settings')}>
            <Settings size={14} /> Prazo ({config.retentionDays}d)
          </button>
          {items.length > 0 && (
            <button type="button" className="btn btn-sm btn-danger" onClick={handleEmptyTrash}>
              <Trash2 size={14} /> Esvaziar lixeira ({items.length})
            </button>
          )}
        </div>
      </div>

      {/* Busca e filtros por seção */}
      {items.length > 0 && (
        <div className="card stack-sm" style={{ padding: 14 }}>
          <div className="flex-row flex-wrap" style={{ gap: 10 }}>
            <div className="flex-row" style={{ flex: 1, minWidth: 200 }}>
              <Search size={15} className="muted" />
              <input
                type="text"
                className="input"
                placeholder="Buscar na lixeira por nome ou seção..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>

          {collections.length > 1 && (
            <div className="flex-row flex-wrap" style={{ gap: 6 }}>
              <button
                type="button"
                className={`filter-chip ${collectionFilter === 'all' ? 'active' : ''}`}
                onClick={() => setCollectionFilter('all')}
              >
                Todos ({items.length})
              </button>
              {collections.map((col) => {
                const count = items.filter((i) => i.collection === col).length;
                return (
                  <button
                    key={col}
                    type="button"
                    className={`filter-chip ${collectionFilter === col ? 'active' : ''}`}
                    onClick={() => setCollectionFilter(col)}
                  >
                    {getCollectionLabel(col)} ({count})
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Lista de itens na Lixeira */}
      {loading ? (
        <div className="placeholder-box" style={{ padding: 28 }}>
          <span className="muted">Carregando Lixeira...</span>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="placeholder-box" style={{ padding: 36 }}>
          <Trash2 size={28} className="muted" style={{ marginBottom: 8 }} />
          <div style={{ fontWeight: 600 }}>
            {items.length === 0 ? 'A Lixeira está vazia' : 'Nenhum item corresponde à busca'}
          </div>
          <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.84rem' }}>
            {items.length === 0
              ? 'Tudo o que você excluir pelo app aparecerá aqui para restauração rápida.'
              : 'Limpe a busca ou altere o filtro de seção.'}
          </p>
        </div>
      ) : (
        <div className="card stack-sm" style={{ padding: 14 }}>
          {visibleItems.map((entry) => {
            const remainingDays = computeDaysRemaining(entry.deletedAt, config.retentionDays);
            return (
              <div key={entry.id} {...anchor(entry.id)} className="trash-item-row">
                <div className="stack-sm" style={{ gap: 4, minWidth: 0, flex: 1 }}>
                  <div className="flex-row flex-wrap" style={{ gap: 8 }}>
                    <strong style={{ wordBreak: 'break-word' }}>{entry.label}</strong>
                    <span className="stage-badge">{getCollectionLabel(entry.collection)}</span>
                  </div>
                  <div className="flex-row flex-wrap muted" style={{ fontSize: '0.78rem', gap: 12 }}>
                    <span>Excluído em {formatDeletedAt(entry.deletedAt)}</span>
                    <span className="flex-row" style={{ gap: 4 }}>
                      <Clock size={12} />
                      {remainingDays === 0
                        ? 'Expira hoje'
                        : `Expira em ${remainingDays} ${remainingDays === 1 ? 'dia' : 'dias'}`}
                    </span>
                  </div>
                </div>

                <div className="flex-row" style={{ gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => handleRestore(entry)}
                  >
                    <RotateCcw size={13} /> Restaurar
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => handlePermanentDelete(entry)}
                    title="Excluir permanentemente"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
