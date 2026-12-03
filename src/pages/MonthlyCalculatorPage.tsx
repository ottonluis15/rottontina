import React, { useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { createId, getCurrentMonthKey } from '../data/defaults';
import {
  formatCurrencyBRL,
  formatMonthKeyLabel,
  parseCurrencyInput,
  shiftMonthKey,
} from '../utils/format';
import type { FinanceEntryType, MonthlyFinanceEntry } from '../types';

const TYPE_META: Record<FinanceEntryType, { label: string; color: string }> = {
  renda: { label: 'Renda', color: '#10b981' },
  despesa: { label: 'Despesa', color: '#ef4444' },
  cofrinho: { label: 'Cofrinho', color: '#f59e0b' },
};

export const MonthlyCalculatorPage: React.FC = () => {
  const { data, updateData, confirm, toast, handleOpenChaosControl } = useApp();
  const [monthKey, setMonthKey] = useState(getCurrentMonthKey());
  const [type, setType] = useState<FinanceEntryType>('renda');
  const [description, setDescription] = useState('');
  const [amountText, setAmountText] = useState('');

  // Edição inline de lançamento existente
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editAmountText, setEditAmountText] = useState('');

  const monthEntries = useMemo(
    () =>
      data.financeEntries
        .filter((e) => e.monthKey === monthKey)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [data.financeEntries, monthKey]
  );

  const totals = useMemo(() => {
    let renda = 0;
    let despesa = 0;
    let cofrinhoMes = 0;
    for (const e of monthEntries) {
      if (e.type === 'renda') renda += e.amount;
      else if (e.type === 'despesa') despesa += e.amount;
      else if (e.type === 'cofrinho') cofrinhoMes += e.amount;
    }

    const cofrinhoAcumulado = data.financeEntries
      .filter((e) => e.type === 'cofrinho')
      .reduce((acc, e) => acc + e.amount, 0);

    const saldoMes = renda - despesa - cofrinhoMes;
    return { renda, despesa, cofrinhoMes, saldoMes, cofrinhoAcumulado };
  }, [monthEntries, data.financeEntries]);

  const addEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseCurrencyInput(amountText);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      toast('Informe um valor numérico válido maior que zero (ex.: 250,00 ou 1.250,50).', 'warning');
      return;
    }

    updateData((prev) => ({
      ...prev,
      financeEntries: [
        ...prev.financeEntries,
        {
          id: createId('fin'),
          monthKey,
          type,
          description: description.trim() || TYPE_META[type].label,
          amount: Math.round(parsed * 100) / 100,
          createdAt: new Date().toISOString(),
        },
      ],
    }));
    setDescription('');
    setAmountText('');
  };

  const startEdit = (entry: MonthlyFinanceEntry) => {
    setEditingId(entry.id);
    setEditDesc(entry.description);
    setEditAmountText(entry.amount.toFixed(2).replace('.', ','));
  };

  const saveEdit = (id: string) => {
    const parsed = parseCurrencyInput(editAmountText);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      toast('Informe um valor válido maior que zero.', 'warning');
      return;
    }
    updateData((prev) => ({
      ...prev,
      financeEntries: prev.financeEntries.map((item) =>
        item.id === id
          ? {
              ...item,
              description: editDesc.trim() || TYPE_META[item.type].label,
              amount: Math.round(parsed * 100) / 100,
            }
          : item
      ),
    }));
    setEditingId(null);
  };

  const deleteEntry = async (id: string) => {
    const ok = await confirm({
      title: 'Excluir lançamento',
      description: 'Deseja remover este lançamento da calculadora mensal?',
      confirmLabel: 'Excluir',
      danger: true,
    });
    if (!ok) return;
    if (editingId === id) setEditingId(null);
    updateData((prev) => ({
      ...prev,
      financeEntries: prev.financeEntries.filter((e) => e.id !== id),
    }));
  };

  return (
    <div className="page-container narrow page-enter">
      <div className="page-header">
        <div>
          <h1 className="page-title">Calculadora mensal</h1>
          <p className="page-subtitle">
            Controle simples por mês com Renda, Despesa e Cofrinho — e acesso rápido ao Chaos Control.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => handleOpenChaosControl()}
        >
          <Wallet size={15} /> Gestor (Chaos Control)
        </button>
      </div>

      {/* Navegação entre meses */}
      <div className="card flex-between flex-wrap" style={{ marginBottom: 18 }}>
        <div className="flex-row">
          <button
            type="button"
            className="btn btn-icon btn-sm"
            onClick={() => setMonthKey((m) => shiftMonthKey(m, -1))}
            aria-label="Mês anterior"
          >
            <ChevronLeft size={16} />
          </button>
          <strong style={{ minWidth: 170, textAlign: 'center', fontSize: '1.05rem' }}>
            {formatMonthKeyLabel(monthKey)}
          </strong>
          <button
            type="button"
            className="btn btn-icon btn-sm"
            onClick={() => setMonthKey((m) => shiftMonthKey(m, 1))}
            aria-label="Próximo mês"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <button
          type="button"
          className="btn btn-sm"
          onClick={() => setMonthKey(getCurrentMonthKey())}
        >
          Mês atual
        </button>
      </div>

      {/* Cards de resumo do mês e acumulado do cofrinho */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label flex-row" style={{ gap: 5 }}>
            <ArrowUpCircle size={14} style={{ color: '#10b981' }} /> Renda do mês
          </div>
          <div className="stat-value" style={{ color: '#10b981' }}>
            {formatCurrencyBRL(totals.renda)}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label flex-row" style={{ gap: 5 }}>
            <ArrowDownCircle size={14} style={{ color: '#ef4444' }} /> Despesa do mês
          </div>
          <div className="stat-value" style={{ color: '#ef4444' }}>
            {formatCurrencyBRL(totals.despesa)}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label flex-row" style={{ gap: 5 }}>
            <PiggyBank size={14} style={{ color: '#f59e0b' }} /> Cofrinho no mês
          </div>
          <div className="stat-value" style={{ color: '#f59e0b' }}>
            {formatCurrencyBRL(totals.cofrinhoMes)}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Saldo do mês</div>
          <div
            className="stat-value"
            style={{ color: totals.saldoMes >= 0 ? 'var(--text-base)' : '#ef4444' }}
          >
            {formatCurrencyBRL(totals.saldoMes)}
          </div>
          <div className="muted" style={{ fontSize: '0.76rem' }}>
            Renda − Despesa − Cofrinho
          </div>
        </div>
      </div>

      <div
        className="card flex-between flex-wrap"
        style={{
          marginBottom: 20,
          borderColor: 'color-mix(in srgb, #f59e0b 40%, var(--border-subtle))',
          background: 'color-mix(in srgb, #f59e0b 10%, var(--bg-surface))',
        }}
      >
        <div className="flex-row">
          <PiggyBank size={22} style={{ color: '#f59e0b' }} />
          <div>
            <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>Total acumulado no Cofrinho</div>
            <div className="muted" style={{ fontSize: '0.78rem' }}>
              Soma de todos os depósitos no cofrinho em todos os meses
            </div>
          </div>
        </div>
        <strong style={{ fontSize: '1.35rem', color: '#f59e0b' }}>
          {formatCurrencyBRL(totals.cofrinhoAcumulado)}
        </strong>
      </div>

      {/* Formulário de adição rápida (somente Renda, Despesa e Cofrinho) */}
      <form onSubmit={addEntry} className="card stack-sm" style={{ marginBottom: 18 }}>
        <div className="segmented-control" style={{ alignSelf: 'flex-start' }}>
          {(['renda', 'despesa', 'cofrinho'] as FinanceEntryType[]).map((t) => (
            <button
              key={t}
              type="button"
              className={`segmented-btn ${type === t ? 'active' : ''}`}
              style={type === t ? { background: TYPE_META[t].color } : undefined}
              onClick={() => setType(t)}
            >
              {TYPE_META[t].label}
            </button>
          ))}
        </div>

        <div className="flex-row flex-wrap">
          <input
            className="input"
            style={{ flex: 2, minWidth: 180 }}
            placeholder={`Descrição de ${TYPE_META[type].label.toLowerCase()} (opcional)...`}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <input
            className="input"
            style={{ flex: 1, minWidth: 140 }}
            inputMode="decimal"
            placeholder="Valor (ex.: 1.250,00)"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            <Plus size={15} /> Lançar
          </button>
        </div>
      </form>

      {/* Lançamentos do mês selecionado */}
      <div className="stack-sm">
        {monthEntries.length === 0 ? (
          <div className="empty-state">
            Nenhum lançamento registrado em {formatMonthKeyLabel(monthKey)}.
          </div>
        ) : (
          monthEntries.map((entry) => {
            const isEditing = editingId === entry.id;
            return (
              <div
                key={entry.id}
                className="card flex-between flex-wrap"
                style={{ padding: '10px 14px' }}
              >
                <div className="flex-row" style={{ gap: 10, flex: 1, minWidth: 180 }}>
                  <span
                    className="tag-pill"
                    style={{
                      background: TYPE_META[entry.type].color,
                      color: '#fff',
                    }}
                  >
                    {TYPE_META[entry.type].label}
                  </span>
                  {isEditing ? (
                    <input
                      className="input"
                      style={{ padding: '5px 8px', flex: 1 }}
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                    />
                  ) : (
                    <span style={{ fontWeight: 500 }}>{entry.description}</span>
                  )}
                </div>

                <div className="flex-row">
                  {isEditing ? (
                    <>
                      <input
                        className="input"
                        style={{ width: 115, padding: '5px 8px' }}
                        inputMode="decimal"
                        value={editAmountText}
                        onChange={(e) => setEditAmountText(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-primary btn-icon"
                        onClick={() => saveEdit(entry.id)}
                        title="Salvar alteração"
                      >
                        <Check size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={() => setEditingId(null)}
                        title="Cancelar"
                      >
                        <X size={14} />
                      </button>
                    </>
                  ) : (
                    <>
                      <strong style={{ color: TYPE_META[entry.type].color }}>
                        {formatCurrencyBRL(entry.amount)}
                      </strong>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={() => startEdit(entry)}
                        title="Editar lançamento"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={() => deleteEntry(entry.id)}
                        title="Excluir lançamento"
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
