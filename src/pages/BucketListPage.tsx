import { useSearchAnchor } from '../search/useSearchAnchor';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  ImagePlus,
  Images,
  ListChecks,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { createEntityId } from '../config/appInfo';
import { LazyMediaImage } from '../components/media/LazyMediaImage';
import {
  BUCKET_LIST_COLLECTION,
  loadBucketList,
  saveBucketListItem,
} from '../services/lifeService';
import { saveLocalMedia } from '../services/mediaService';
import { useApp } from '../store/AppContext';
import type { BucketListItemEntity } from '../types';
import { getTodayIso } from '../utils/tableUtils';

function formatBrDate(iso: string | null): string {
  if (!iso) return 'Sem data';
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

const MemoryThumb: React.FC<{ mediaId: string | null; large?: boolean }> = ({
  mediaId,
  large = false,
}) => {
  const placeholder = large ? (
    <div className="memory-placeholder">
      <Sparkles size={22} className="muted" />
      <span className="muted" style={{ fontSize: '0.78rem' }}>
        Sem foto/GIF anexado
      </span>
    </div>
  ) : null;

  if (!mediaId) return placeholder;

  return (
    <LazyMediaImage
      mediaId={mediaId}
      alt="Memória realizada"
      className={large ? 'memory-card-img' : 'memory-inline-thumb'}
      fallback={placeholder}
    />
  );
};

export const BucketListPage: React.FC = () => {
  const { removeEntity, toast } = useApp();
  const anchor = useSearchAnchor();
  const todayIso = getTodayIso();

  const [items, setItems] = useState<BucketListItemEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [newText, setNewText] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'gallery'>('list');
  const [filter, setFilter] = useState<'all' | 'pending' | 'done'>('all');

  const uploadTargetIdRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    loadBucketList()
      .then((list) => {
        if (active) setItems(list);
      })
      .catch((err) => console.error('Erro ao carregar Antes de morrer:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const doneItems = useMemo(
    () =>
      items
        .filter((i) => i.done)
        .sort((a, b) => (b.completedDate || b.updatedAt).localeCompare(a.completedDate || a.updatedAt)),
    [items]
  );

  const visibleList = useMemo(() => {
    if (filter === 'pending') return items.filter((i) => !i.done);
    if (filter === 'done') return items.filter((i) => i.done);
    return items;
  }, [items, filter]);

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newText.trim();
    if (!trimmed) return;
    const now = new Date().toISOString();
    const created = await saveBucketListItem({
      id: createEntityId('bl'),
      text: trimmed,
      done: false,
      completedDate: null,
      note: '',
      memoryMediaId: null,
      createdAt: now,
      updatedAt: now,
    });
    setItems((prev) => [...prev, created]);
    setNewText('');
  };

  const updateItem = (item: BucketListItemEntity, patch: Partial<BucketListItemEntity>) => {
    const updated: BucketListItemEntity = {
      ...item,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    setItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
    saveBucketListItem(updated).catch((err) => console.error('Erro ao salvar item:', err));
  };

  const handleToggleDone = (item: BucketListItemEntity) => {
    const nextDone = !item.done;
    updateItem(item, {
      done: nextDone,
      completedDate: nextDone ? item.completedDate || todayIso : null,
    });
    if (nextDone) {
      toast('Parabéns! Você pode anexar uma foto ou GIF para registrar essa memória.', 'success');
    }
  };

  const triggerAttachMedia = (itemId: string) => {
    uploadTargetIdRef.current = itemId;
    fileInputRef.current?.click();
  };

  const handleMediaSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = uploadTargetIdRef.current;
    e.target.value = '';
    if (!file || !targetId) return;

    const target = items.find((i) => i.id === targetId);
    if (!target) return;
    const mediaId = await saveLocalMedia(file);
    updateItem(target, { memoryMediaId: mediaId });
    toast('Foto/GIF de memória salvo localmente!', 'success');
  };

  const handleDeleteItem = async (item: BucketListItemEntity) => {
    await removeEntity<BucketListItemEntity>({
      collection: BUCKET_LIST_COLLECTION,
      id: item.id,
      label: item.text || 'Item da lista',
      description: 'Este item e a memória vinculada serão removidos da lista "Antes de morrer".',
      onDeleted: () => {
        setItems((prev) => prev.filter((i) => i.id !== item.id));
      },
    });
  };

  return (
    <div className="page-container narrow page-enter stack-md">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.gif"
        style={{ display: 'none' }}
        onChange={handleMediaSelected}
      />

      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Antes de morrer</h1>
          <p className="page-subtitle">
            Lista de experiências para viver, com data de conclusão, foto/GIF e galeria de memórias.
          </p>
        </div>

        <div className="segmented-control">
          <button
            type="button"
            className={`segmented-btn ${viewMode === 'list' ? 'active' : ''}`}
            onClick={() => setViewMode('list')}
          >
            <ListChecks size={14} /> Lista ({items.length})
          </button>
          <button
            type="button"
            className={`segmented-btn ${viewMode === 'gallery' ? 'active' : ''}`}
            onClick={() => setViewMode('gallery')}
          >
            <Images size={14} /> Memórias ({doneItems.length})
          </button>
        </div>
      </div>

      {/* Formulário para novo item */}
      <form onSubmit={handleAddItem} className="card flex-row">
        <input
          className="input"
          placeholder="Algo incrível que quero viver ou realizar..."
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
        />
        <button type="submit" className="btn btn-primary">
          <Plus size={15} /> Adicionar
        </button>
      </form>

      {loading ? (
        <div className="placeholder-box" style={{ padding: 28 }}>
          <span className="muted">Carregando lista...</span>
        </div>
      ) : viewMode === 'list' ? (
        <>
          <div className="flex-row flex-wrap">
            <button
              type="button"
              className={`btn btn-sm ${filter === 'all' ? 'btn-primary' : ''}`}
              onClick={() => setFilter('all')}
            >
              Todos ({items.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${filter === 'pending' ? 'btn-primary' : ''}`}
              onClick={() => setFilter('pending')}
            >
              Pendentes ({items.length - doneItems.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${filter === 'done' ? 'btn-primary' : ''}`}
              onClick={() => setFilter('done')}
            >
              Realizados ({doneItems.length})
            </button>
          </div>

          <div className="stack-sm">
            {visibleList.length === 0 ? (
              <div className="placeholder-box">
                <span className="muted">Nenhum item nesta visualização ainda.</span>
              </div>
            ) : (
              visibleList.map((item) => (
                <div key={item.id} {...anchor(item.id)} className="card stack-sm">
                  <div className="flex-row flex-wrap">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() => handleToggleDone(item)}
                      style={{
                        width: 18,
                        height: 18,
                        accentColor: 'var(--accent)',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    />
                    <input
                      className="table-cell-input"
                      style={{
                        flex: 1,
                        minWidth: 190,
                        fontWeight: 600,
                        textDecoration: item.done ? 'line-through' : 'none',
                        opacity: item.done ? 0.65 : 1,
                      }}
                      value={item.text}
                      onChange={(e) => updateItem(item, { text: e.target.value })}
                    />

                    <div className="flex-row flex-wrap">
                      <span className="muted" style={{ fontSize: '0.78rem' }}>
                        Data:
                      </span>
                      <input
                        type="date"
                        className="input"
                        style={{ width: 146, padding: '4px 8px', fontSize: '0.82rem' }}
                        value={item.completedDate || ''}
                        onChange={(e) =>
                          updateItem(item, { completedDate: e.target.value || null })
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        title="Excluir item"
                        onClick={() => handleDeleteItem(item)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <input
                    className="table-cell-input muted"
                    style={{ fontSize: '0.85rem', paddingLeft: 26 }}
                    placeholder="Memória, história ou detalhe opcional..."
                    value={item.note}
                    onChange={(e) => updateItem(item, { note: e.target.value })}
                  />

                  {/* Anexar foto/GIF quando concluído */}
                  {item.done && (
                    <div
                      className="flex-row flex-wrap"
                      style={{
                        paddingLeft: 26,
                        paddingTop: 4,
                        gap: 10,
                      }}
                    >
                      <MemoryThumb mediaId={item.memoryMediaId} />
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => triggerAttachMedia(item.id)}
                      >
                        <ImagePlus size={14} />
                        {item.memoryMediaId ? 'Trocar foto/GIF' : 'Anexar foto ou GIF'}
                      </button>
                      {item.memoryMediaId && (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => updateItem(item, { memoryMediaId: null })}
                        >
                          Remover foto
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        /* Galeria / Linha do tempo de memórias realizadas */
        <div className="stack-md">
          {doneItems.length === 0 ? (
            <div className="placeholder-box stack-sm" style={{ alignItems: 'center' }}>
              <Images size={26} className="muted" />
              <strong>Nenhuma memória realizada ainda</strong>
              <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>
                Conclua itens na lista e anexe fotos ou GIFs para montar sua linha do tempo.
              </p>
            </div>
          ) : (
            <div className="memory-timeline">
              {doneItems.map((item) => (
                <article key={item.id} className="memory-timeline-item">
                  <div className="memory-timeline-dot" />
                  <div className="card memory-gallery-card stack-sm">
                    <div className="flex-between flex-wrap">
                      <span className="stage-badge">
                        <Calendar size={12} /> {formatBrDate(item.completedDate)}
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => triggerAttachMedia(item.id)}
                      >
                        <ImagePlus size={13} /> {item.memoryMediaId ? 'Trocar foto' : 'Anexar foto/GIF'}
                      </button>
                    </div>

                    <MemoryThumb mediaId={item.memoryMediaId} large />

                    <h3 style={{ margin: '4px 0 0', fontSize: '1.05rem' }}>{item.text}</h3>
                    {item.note && (
                      <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
                        {item.note}
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
