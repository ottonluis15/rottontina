import React, { useEffect, useMemo, useState } from 'react';
import { CheckCheck, Plus, Trash2, Wallet } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { createId } from '../data/defaults';

const SUGGESTED_CATEGORIES = ['Mercado', 'Casa', 'Pessoal', 'Saúde', 'Estudos', 'Eletrônicos', 'Outro'];

export const ShoppingListPage: React.FC = () => {
  const { data, updateData, confirm, handleOpenChaosControl, toast } = useApp();
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [category, setCategory] = useState('');
  const [filterCat, setFilterCat] = useState<string>('all');

  const categoriesUsed = useMemo(() => {
    const set = new Set<string>();
    for (const item of data.shoppingList) {
      if (item.category.trim()) set.add(item.category.trim());
    }
    return Array.from(set).sort();
  }, [data.shoppingList]);

  useEffect(() => {
    if (filterCat !== 'all' && filterCat !== 'pending' && !categoriesUsed.includes(filterCat)) {
      setFilterCat('all');
    }
  }, [categoriesUsed, filterCat]);

  const visibleItems = useMemo(() => {
    return data.shoppingList.filter((item) => {
      if (filterCat === 'all') return true;
      if (filterCat === 'pending') return !item.done;
      return item.category.trim() === filterCat;
    });
  }, [data.shoppingList, filterCat]);

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    updateData((prev) => ({
      ...prev,
      shoppingList: [
        ...prev.shoppingList,
        {
          id: createId('shop'),
          name: trimmed,
          quantity: quantity.trim(),
          category: category.trim(),
          done: false,
        },
      ],
    }));
    setName('');
    setQuantity('');
  };

  const toggleItem = (id: string) => {
    updateData((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.map((i) => (i.id === id ? { ...i, done: !i.done } : i)),
    }));
  };

  const updateItem = (
    id: string,
    patch: Partial<{ name: string; quantity: string; category: string }>
  ) => {
    updateData((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    }));
  };

  const deleteItem = async (id: string) => {
    const ok = await confirm({
      title: 'Excluir item da lista',
      description: 'Deseja remover este item da lista de compras?',
      confirmLabel: 'Excluir',
      danger: true,
    });
    if (!ok) return;
    updateData((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.filter((i) => i.id !== id),
    }));
  };

  const clearChecked = async () => {
    const count = data.shoppingList.filter((i) => i.done).length;
    if (count === 0) {
      toast('Não há itens marcados como comprados para limpar.', 'info');
      return;
    }
    const ok = await confirm({
      title: 'Limpar itens comprados',
      description: `Remover ${count} ${count === 1 ? 'item marcado' : 'itens marcados'} como comprado?`,
      confirmLabel: 'Limpar',
      danger: true,
    });
    if (!ok) return;
    updateData((prev) => ({
      ...prev,
      shoppingList: prev.shoppingList.filter((i) => !i.done),
    }));
    toast('Itens comprados removidos.', 'info');
  };

  return (
    <div className="page-container narrow">
      <div className="page-header">
        <div>
          <h1 className="page-title">Lista de compras</h1>
          <p className="page-subtitle">
            Anote itens para comprar com quantidade e categoria opcionais.
          </p>
        </div>

        <div className="flex-row flex-wrap">
          <button type="button" className="btn btn-sm" onClick={clearChecked}>
            <CheckCheck size={14} /> Limpar comprados
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => handleOpenChaosControl()}
          >
            <Wallet size={14} /> Gestor (Chaos Control)
          </button>
        </div>
      </div>

      {/* Formulário para novo item */}
      <form onSubmit={addItem} className="card stack-sm" style={{ marginBottom: 16 }}>
        <div className="flex-row flex-wrap">
          <input
            className="input"
            style={{ flex: 2, minWidth: 180 }}
            placeholder="Nome do item (ex.: Café, Caderno...)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            className="input"
            style={{ flex: 1, minWidth: 110 }}
            placeholder="Qtd (opcional)"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
          <input
            className="input"
            list="shopping-categories"
            style={{ flex: 1, minWidth: 130 }}
            placeholder="Categoria (opcional)"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
          <datalist id="shopping-categories">
            {SUGGESTED_CATEGORIES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <button type="submit" className="btn btn-primary">
            <Plus size={15} /> Adicionar
          </button>
        </div>
      </form>

      {/* Filtros */}
      <div className="flex-row flex-wrap" style={{ marginBottom: 14 }}>
        <button
          type="button"
          className={`btn btn-sm ${filterCat === 'all' ? 'btn-primary' : ''}`}
          onClick={() => setFilterCat('all')}
        >
          Todos ({data.shoppingList.length})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${filterCat === 'pending' ? 'btn-primary' : ''}`}
          onClick={() => setFilterCat('pending')}
        >
          Pendentes ({data.shoppingList.filter((i) => !i.done).length})
        </button>
        {categoriesUsed.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`btn btn-sm ${filterCat === cat ? 'btn-primary' : ''}`}
            onClick={() => setFilterCat(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Lista */}
      <div className="stack-sm">
        {visibleItems.length === 0 ? (
          <div className="empty-state">Sua lista de compras está vazia.</div>
        ) : (
          visibleItems.map((item) => (
            <div key={item.id} className="card flex-row flex-wrap" style={{ padding: '10px 14px' }}>
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => toggleItem(item.id)}
                style={{ width: 17, height: 17, accentColor: 'var(--accent)', cursor: 'pointer' }}
              />
              <input
                className="table-cell-input"
                style={{
                  flex: 2,
                  minWidth: 160,
                  fontWeight: 600,
                  textDecoration: item.done ? 'line-through' : 'none',
                  opacity: item.done ? 0.55 : 1,
                }}
                value={item.name}
                onChange={(e) => updateItem(item.id, { name: e.target.value })}
              />
              <input
                className="table-cell-input muted"
                style={{ width: 100, fontSize: '0.86rem' }}
                placeholder="Qtd..."
                value={item.quantity}
                onChange={(e) => updateItem(item.id, { quantity: e.target.value })}
              />
              <input
                className="table-cell-input muted"
                style={{ width: 130, fontSize: '0.86rem' }}
                placeholder="Categoria..."
                value={item.category}
                onChange={(e) => updateItem(item.id, { category: e.target.value })}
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
          ))
        )}
      </div>
    </div>
  );
};
