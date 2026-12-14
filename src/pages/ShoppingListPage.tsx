import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightCircle,
  Check,
  CheckCircle2,
  Edit3,
  Plus,
  ShoppingCart,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { createEntityId } from '../config/appInfo';
import { deleteItem } from '../services/deleteService';
import {
  listShoppingItems,
  saveFinanceEntry,
  saveShoppingItem,
  SHOPPING_ITEMS_COLLECTION,
} from '../services/financeService';
import { useApp } from '../store/AppContext';
import type { ShoppingItemEntity } from '../types';
import { formatCurrencyBRL, parseCurrencyInput } from '../utils/currency';
import { getTodayIso } from '../utils/tableUtils';

const SUGGESTED_CATEGORIES = [
  'Mercado',
  'Casa',
  'Pessoal',
  'Saúde',
  'Estudos',
  'Eletrônicos',
  'Outro',
];

export const ShoppingListPage: React.FC = () => {
  const { confirm, removeEntity, toast } = useApp();

  const [items, setItems] = useState<ShoppingItemEntity[]>([]);
  const [loading, setLoading] = useState(true);

  const [nameInput, setNameInput] = useState('');
  const [quantityInput, setQuantityInput] = useState('');
  const [categoryInput, setCategoryInput] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [activeFilter, setActiveFilter] = useState<string>('all');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editQuantity, setEditQuantity] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editPrice, setEditPrice] = useState('');

  useEffect(() => {
    let active = true;
    listShoppingItems()
      .then((list) => {
        if (active) setItems(list);
      })
      .catch((err) => console.error('Erro ao carregar Lista de compras:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      const cat = item.category.trim();
      if (cat) set.add(cat);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [items]);

  // Se o filtro apontar para uma categoria que não existe mais, volta para "Todos"
  useEffect(() => {
    if (
      activeFilter !== 'all' &&
      activeFilter !== 'pending' &&
      activeFilter !== 'done' &&
      !categories.includes(activeFilter)
    ) {
      setActiveFilter('all');
    }
  }, [activeFilter, categories]);

  const counts = useMemo(() => {
    let done = 0;
    let totalEstimated = 0;
    let pendingEstimated = 0;
    let doneEstimated = 0;
    let hasAnyPrice = false;

    for (const item of items) {
      if (item.done) done++;
      const price =
        typeof item.estimatedPrice === 'number' &&
        Number.isFinite(item.estimatedPrice) &&
        item.estimatedPrice > 0
          ? item.estimatedPrice
          : 0;
      if (price > 0) {
        hasAnyPrice = true;
        totalEstimated += price;
        if (item.done) doneEstimated += price;
        else pendingEstimated += price;
      }
    }

    return {
      total: items.length,
      done,
      pending: items.length - done,
      totalEstimated: Math.round(totalEstimated * 100) / 100,
      pendingEstimated: Math.round(pendingEstimated * 100) / 100,
      doneEstimated: Math.round(doneEstimated * 100) / 100,
      hasAnyPrice,
    };
  }, [items]);

  const visibleItems = useMemo(() => {
    const filtered = items.filter((item) => {
      if (activeFilter === 'pending') return !item.done;
      if (activeFilter === 'done') return item.done;
      if (activeFilter !== 'all') return item.category.trim() === activeFilter;
      return true;
    });
    // Pendentes primeiro, comprados ao final
    return [...filtered].sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      return a.createdAt.localeCompare(b.createdAt);
    });
  }, [items, activeFilter]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = nameInput.trim();
    if (!trimmedName) {
      toast('Informe o nome do item.', 'warning');
      return;
    }

    const parsedPrice = priceInput.trim() ? parseCurrencyInput(priceInput) : null;
    if (parsedPrice !== null && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
      toast('Informe um preço estimado válido em R$ ou deixe em branco.', 'warning');
      return;
    }

    const now = new Date().toISOString();
    const nextItem: ShoppingItemEntity = {
      id: createEntityId(),
      name: trimmedName,
      quantity: quantityInput.trim(),
      category: categoryInput.trim(),
      estimatedPrice: parsedPrice !== null ? Math.round(parsedPrice * 100) / 100 : null,
      done: false,
      createdAt: now,
      updatedAt: now,
    };

    const saved = await saveShoppingItem(nextItem);
    setItems((prev) => [...prev, saved]);
    setNameInput('');
    setQuantityInput('');
    setPriceInput('');
    toast('Item adicionado à lista.', 'success');
  };

  const handleToggleDone = async (item: ShoppingItemEntity) => {
    const updated: ShoppingItemEntity = {
      ...item,
      done: !item.done,
      updatedAt: new Date().toISOString(),
    };
    const saved = await saveShoppingItem(updated);
    setItems((prev) => prev.map((it) => (it.id === saved.id ? saved : it)));
  };

  const startEdit = (item: ShoppingItemEntity) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditQuantity(item.quantity);
    setEditCategory(item.category);
    setEditPrice(
      typeof item.estimatedPrice === 'number' && Number.isFinite(item.estimatedPrice)
        ? item.estimatedPrice.toFixed(2).replace('.', ',')
        : ''
    );
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName('');
    setEditQuantity('');
    setEditCategory('');
    setEditPrice('');
  };

  const handleSaveEdit = async (item: ShoppingItemEntity) => {
    const trimmed = editName.trim();
    if (!trimmed) {
      toast('O nome do item não pode ficar vazio.', 'warning');
      return;
    }

    const parsedPrice = editPrice.trim() ? parseCurrencyInput(editPrice) : null;
    if (parsedPrice !== null && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
      toast('Preço estimado inválido.', 'warning');
      return;
    }

    const updated: ShoppingItemEntity = {
      ...item,
      name: trimmed,
      quantity: editQuantity.trim(),
      category: editCategory.trim(),
      estimatedPrice: parsedPrice !== null ? Math.round(parsedPrice * 100) / 100 : null,
      updatedAt: new Date().toISOString(),
    };
    const saved = await saveShoppingItem(updated);
    setItems((prev) => prev.map((it) => (it.id === saved.id ? saved : it)));
    cancelEdit();
    toast('Item atualizado.', 'success');
  };

  const handleSendPurchasedToExpense = async () => {
    if (counts.doneEstimated <= 0) {
      toast('Marque como comprados os itens com preço estimado para lançar como despesa.', 'warning');
      return;
    }
    const doneWithPrice = items.filter(
      (i) => i.done && typeof i.estimatedPrice === 'number' && i.estimatedPrice > 0
    );
    const monthKey = getTodayIso().slice(0, 7);
    const ok = await confirm({
      title: `Lançar ${formatCurrencyBRL(counts.doneEstimated, { ignorePrivacy: true })} como Despesa?`,
      description: `Será criada uma despesa em ${monthKey} na Calculadora mensal com base em ${doneWithPrice.length} item(ns) comprado(s).`,
      confirmLabel: 'Lançar despesa',
      cancelLabel: 'Cancelar',
    });
    if (!ok) return;

    const now = new Date().toISOString();
    await saveFinanceEntry({
      id: createEntityId('fin'),
      monthKey,
      type: 'despesa',
      description: `Lista de compras (${doneWithPrice.length} ${
        doneWithPrice.length === 1 ? 'item' : 'itens'
      })`,
      amount: counts.doneEstimated,
      createdAt: now,
      updatedAt: now,
    });
    toast(
      `Despesa de ${formatCurrencyBRL(counts.doneEstimated)} lançada na Calculadora mensal.`,
      'success'
    );
  };

  const handleDeleteOne = async (item: ShoppingItemEntity) => {
    await removeEntity<ShoppingItemEntity>({
      collection: SHOPPING_ITEMS_COLLECTION,
      id: item.id,
      label: item.name,
      onDeleted: () => {
        setItems((prev) => prev.filter((it) => it.id !== item.id));
        if (editingId === item.id) cancelEdit();
      },
    });
  };

  const handleClearCompleted = async () => {
    const doneItems = items.filter((i) => i.done);
    if (doneItems.length === 0) return;

    const ok = await confirm({
      title: `Limpar ${doneItems.length} item(ns) comprado(s)?`,
      description: 'Todos os itens marcados como comprados serão removidos da lista.',
      confirmLabel: 'Limpar comprados',
      cancelLabel: 'Cancelar',
      danger: true,
    });
    if (!ok) return;

    const removedIds = new Set<string>();
    for (const item of doneItems) {
      const res = await deleteItem<ShoppingItemEntity>({
        collection: SHOPPING_ITEMS_COLLECTION,
        id: item.id,
        label: item.name,
        confirm: async () => true,
      });
      if (res.deleted) removedIds.add(item.id);
    }

    if (removedIds.size > 0) {
      setItems((prev) => prev.filter((it) => !removedIds.has(it.id)));
      toast(`${removedIds.size} item(ns) comprado(s) removido(s).`, 'success');
    }
  };

  return (
    <div className="page-container narrow page-enter stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title flex-row" style={{ gap: 10 }}>
            <ShoppingCart size={26} style={{ color: '#fbbf24' }} /> Lista de compras
          </h1>
          <p className="page-subtitle">
            Organize o que precisa comprar com marcação rápida, quantidade e categoria opcionais.
          </p>
        </div>

        <div className="flex-row flex-wrap">
          <span className="stage-badge">
            {counts.pending} pendente(s) • {counts.done} comprado(s)
          </span>
          {counts.done > 0 && (
            <button
              type="button"
              className="btn btn-sm btn-danger"
              onClick={handleClearCompleted}
            >
              <Trash2 size={14} /> Limpar comprados ({counts.done})
            </button>
          )}
        </div>
      </div>

      {/* Resumo de preços estimados do carrinho */}
      {counts.hasAnyPrice && (
        <section className="finance-summary-grid" aria-label="Totais estimados da lista de compras">
          <div className="stat-card">
            <div className="stat-label">Total estimado</div>
            <div className="stat-value finance-stat-value">
              {formatCurrencyBRL(counts.totalEstimated)}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Falta comprar</div>
            <div className="stat-value finance-stat-value" style={{ color: '#fbbf24' }}>
              {formatCurrencyBRL(counts.pendingEstimated)}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">No carrinho (comprados)</div>
            <div className="stat-value finance-stat-value" style={{ color: '#10b981' }}>
              {formatCurrencyBRL(counts.doneEstimated)}
            </div>
            {counts.doneEstimated > 0 && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                style={{ marginTop: 8 }}
                onClick={handleSendPurchasedToExpense}
              >
                <ArrowRightCircle size={13} /> Lançar como Despesa
              </button>
            )}
          </div>
        </section>
      )}

      {/* Formulário de adição rápida */}
      <form className="card stack-sm" onSubmit={handleAdd}>
        <div className="shopping-add-grid shopping-add-grid-5">
          <div className="field-group">
            <label className="field-label" htmlFor="shopping-name">
              Item *
            </label>
            <input
              id="shopping-name"
              type="text"
              className="input"
              placeholder="Ex.: Arroz, Café, Caderno..."
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="shopping-qty">
              Quantidade (opcional)
            </label>
            <input
              id="shopping-qty"
              type="text"
              className="input"
              placeholder="Ex.: 2 un, 500 g"
              value={quantityInput}
              onChange={(e) => setQuantityInput(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="shopping-price">
              Preço est. (R$)
            </label>
            <input
              id="shopping-price"
              type="text"
              inputMode="decimal"
              className="input"
              placeholder="Ex.: 24,90"
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="shopping-cat">
              Categoria (opcional)
            </label>
            <input
              id="shopping-cat"
              type="text"
              className="input"
              list="shopping-category-suggestions"
              placeholder="Ex.: Mercado, Casa..."
              value={categoryInput}
              onChange={(e) => setCategoryInput(e.target.value)}
            />
            <datalist id="shopping-category-suggestions">
              {Array.from(new Set([...SUGGESTED_CATEGORIES, ...categories])).map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </div>

          <div className="shopping-add-submit">
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              <Plus size={16} /> Adicionar
            </button>
          </div>
        </div>
      </form>

      {/* Filtros por status e categoria */}
      {items.length > 0 && (
        <div className="flex-row flex-wrap" style={{ gap: 6 }}>
          <button
            type="button"
            className={`filter-chip ${activeFilter === 'all' ? 'active' : ''}`}
            onClick={() => setActiveFilter('all')}
          >
            Todos ({counts.total})
          </button>
          <button
            type="button"
            className={`filter-chip ${activeFilter === 'pending' ? 'active' : ''}`}
            onClick={() => setActiveFilter('pending')}
          >
            Pendentes ({counts.pending})
          </button>
          <button
            type="button"
            className={`filter-chip ${activeFilter === 'done' ? 'active' : ''}`}
            onClick={() => setActiveFilter('done')}
          >
            Comprados ({counts.done})
          </button>

          {categories.map((cat) => {
            const countInCat = items.filter((i) => i.category.trim() === cat).length;
            return (
              <button
                key={cat}
                type="button"
                className={`filter-chip ${activeFilter === cat ? 'active' : ''}`}
                onClick={() => setActiveFilter(cat)}
              >
                <Tag size={12} /> {cat} ({countInCat})
              </button>
            );
          })}
        </div>
      )}

      {/* Lista de itens */}
      {loading ? (
        <div className="placeholder-box" style={{ padding: 28 }}>
          <span className="muted">Carregando lista de compras...</span>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="placeholder-box" style={{ padding: 34 }}>
          <CheckCircle2 size={28} className="muted" style={{ marginBottom: 8 }} />
          <div style={{ fontWeight: 600 }}>
            {items.length === 0
              ? 'Sua lista de compras está vazia'
              : 'Nenhum item encontrado para este filtro'}
          </div>
          <p className="muted" style={{ fontSize: '0.85rem', margin: '4px 0 0' }}>
            {items.length === 0
              ? 'Adicione um item acima para começar a organizar suas compras.'
              : 'Troque o filtro acima para visualizar outros itens.'}
          </p>
        </div>
      ) : (
        <div className="card stack-sm" style={{ padding: 14 }}>
          {visibleItems.map((item) => {
            const isEditing = editingId === item.id;

            if (isEditing) {
              return (
                <div key={item.id} className="shopping-item-row is-editing">
                  <div className="shopping-edit-grid">
                    <input
                      type="text"
                      className="input"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Nome do item"
                      autoFocus
                    />
                    <input
                      type="text"
                      className="input"
                      value={editQuantity}
                      onChange={(e) => setEditQuantity(e.target.value)}
                      placeholder="Quantidade"
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      className="input"
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      placeholder="Preço (R$)"
                    />
                    <input
                      type="text"
                      className="input"
                      list="shopping-category-suggestions"
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      placeholder="Categoria"
                    />
                  </div>
                  <div className="flex-row" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => handleSaveEdit(item)}
                      title="Salvar alterações"
                    >
                      <Check size={14} /> Salvar
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={cancelEdit}
                      title="Cancelar edição"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={item.id}
                className={`shopping-item-row ${item.done ? 'is-done' : ''}`}
              >
                <label className="shopping-item-check">
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={() => handleToggleDone(item)}
                  />
                  <span className="shopping-item-name">{item.name}</span>
                </label>

                <div className="shopping-item-meta">
                  {typeof item.estimatedPrice === 'number' && item.estimatedPrice > 0 && (
                    <span className="shopping-price-badge">
                      {formatCurrencyBRL(item.estimatedPrice)}
                    </span>
                  )}
                  {item.quantity && (
                    <span className="shopping-qty-badge">{item.quantity}</span>
                  )}
                  {item.category && (
                    <span className="shopping-cat-badge">
                      <Tag size={11} /> {item.category}
                    </span>
                  )}
                </div>

                <div className="flex-row" style={{ gap: 4 }}>
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => startEdit(item)}
                    title="Editar item"
                    aria-label={`Editar ${item.name}`}
                  >
                    <Edit3 size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => handleDeleteOne(item)}
                    title="Excluir item"
                    aria-label={`Excluir ${item.name}`}
                  >
                    <Trash2 size={14} />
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
