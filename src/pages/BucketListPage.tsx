import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { createId, getTodayIso } from '../data/defaults';

export const BucketListPage: React.FC = () => {
  const { data, updateData, confirm } = useApp();
  const [newText, setNewText] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'done'>('all');

  const doneCount = useMemo(
    () => data.bucketList.filter((item) => item.done).length,
    [data.bucketList]
  );

  const visibleItems = useMemo(() => {
    if (filter === 'pending') return data.bucketList.filter((i) => !i.done);
    if (filter === 'done') return data.bucketList.filter((i) => i.done);
    return data.bucketList;
  }, [data.bucketList, filter]);

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newText.trim();
    if (!trimmed) return;
    updateData((prev) => ({
      ...prev,
      bucketList: [
        ...prev.bucketList,
        { id: createId('bl'), text: trimmed, done: false, completedDate: null, note: '' },
      ],
    }));
    setNewText('');
  };

  const toggleItem = (id: string) => {
    updateData((prev) => ({
      ...prev,
      bucketList: prev.bucketList.map((item) => {
        if (item.id !== id) return item;
        const nextDone = !item.done;
        return {
          ...item,
          done: nextDone,
          completedDate: nextDone ? item.completedDate || getTodayIso() : null,
        };
      }),
    }));
  };

  const updateItem = (
    id: string,
    patch: Partial<{ text: string; completedDate: string | null; note: string }>
  ) => {
    updateData((prev) => ({
      ...prev,
      bucketList: prev.bucketList.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const deleteItem = async (id: string) => {
    const ok = await confirm({
      title: 'Excluir item',
      description: 'Deseja remover este desejo da lista "Antes de morrer"?',
      confirmLabel: 'Excluir',
      danger: true,
    });
    if (!ok) return;
    updateData((prev) => ({
      ...prev,
      bucketList: prev.bucketList.filter((i) => i.id !== id),
    }));
  };

  return (
    <div className="page-container narrow">
      <div className="page-header">
        <div>
          <h1 className="page-title">Antes de morrer</h1>
          <p className="page-subtitle">
            Sua lista de experiências e sonhos para viver, com data de conclusão opcional.
          </p>
        </div>

        <div className="segmented-control">
          <button
            type="button"
            className={`segmented-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            Todos ({data.bucketList.length})
          </button>
          <button
            type="button"
            className={`segmented-btn ${filter === 'pending' ? 'active' : ''}`}
            onClick={() => setFilter('pending')}
          >
            Pendentes ({data.bucketList.length - doneCount})
          </button>
          <button
            type="button"
            className={`segmented-btn ${filter === 'done' ? 'active' : ''}`}
            onClick={() => setFilter('done')}
          >
            Realizados ({doneCount})
          </button>
        </div>
      </div>

      <form onSubmit={addItem} className="card flex-row" style={{ marginBottom: 18 }}>
        <input
          className="input"
          placeholder="Algo incrível que quero fazer na vida..."
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
        />
        <button type="submit" className="btn btn-primary">
          <Plus size={15} /> Adicionar
        </button>
      </form>

      <div className="stack-sm">
        {visibleItems.length === 0 ? (
          <div className="empty-state">Nenhum item nesta visualização ainda.</div>
        ) : (
          visibleItems.map((item) => (
            <div key={item.id} className="card stack-sm">
              <div className="flex-row flex-wrap">
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() => toggleItem(item.id)}
                  style={{ width: 18, height: 18, accentColor: 'var(--accent)', cursor: 'pointer' }}
                />
                <input
                  className="table-cell-input"
                  style={{
                    flex: 1,
                    minWidth: 200,
                    fontWeight: 600,
                    textDecoration: item.done ? 'line-through' : 'none',
                    opacity: item.done ? 0.65 : 1,
                  }}
                  value={item.text}
                  onChange={(e) => updateItem(item.id, { text: e.target.value })}
                />
                <div className="flex-row">
                  <span className="muted" style={{ fontSize: '0.78rem' }}>
                    Concluído em:
                  </span>
                  <input
                    type="date"
                    className="input"
                    style={{ width: 148, padding: '4px 8px', fontSize: '0.82rem' }}
                    value={item.completedDate || ''}
                    onChange={(e) =>
                      updateItem(item.id, { completedDate: e.target.value || null })
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => deleteItem(item.id)}
                    title="Excluir item"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              <input
                className="table-cell-input muted"
                style={{ fontSize: '0.85rem', paddingLeft: 26 }}
                placeholder="Nota ou memória opcional..."
                value={item.note}
                onChange={(e) => updateItem(item.id, { note: e.target.value })}
              />
            </div>
          ))
        )}
      </div>
    </div>
  );
};
