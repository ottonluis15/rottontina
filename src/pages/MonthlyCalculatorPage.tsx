import { useExchange, chooseMonth, refreshExchange } from '../services/exchange';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Calculator,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  ExternalLink,
  Landmark,
  PiggyBank,
  Plus,
  Target,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { FinanceEvolutionChart } from '../components/finance/FinanceEvolutionChart';
import { createEntityId } from '../config/appInfo';
import {
  FINANCE_ENTRIES_COLLECTION,
  listFinanceEntries,
  loadPiggyBankGoals,
  saveFinanceEntry,
  savePiggyBankGoals,
} from '../services/financeService';
import { useApp } from '../store/AppContext';
import type {
  FinanceEntryEntity,
  FinanceEntryType,
  PiggyBankGoalItem,
} from '../types';
import { formatCurrencyBRL, parseCurrencyInput } from '../utils/currency';
import { getMonthLabelPt } from '../utils/tableUtils';

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  return `${getMonthLabelPt((m || 1) - 1)} de ${y}`;
}

const TYPE_META: Record<
  FinanceEntryType,
  { label: string; color: string; bg: string; placeholder: string }
> = {
  renda: {
    label: 'Renda',
    color: '#10b981',
    bg: 'rgba(16, 185, 129, 0.16)',
    placeholder: 'Ex.: Salário, Freelance, Mesada...',
  },
  despesa: {
    label: 'Despesa',
    color: '#ef4444',
    bg: 'rgba(239, 68, 68, 0.16)',
    placeholder: 'Ex.: Aluguel, Mercado, Transporte...',
  },
  cofrinho: {
    label: 'Cofrinho',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.16)',
    placeholder: 'Ex.: Reserva do mês, Depósito na meta...',
  },
};

export const MonthlyCalculatorPage: React.FC = () => {
  const { confirm, removeEntity, toast, openChaosGestor } = useApp();
  const currentMonthKey = getCurrentMonthKey();

  const [monthKey, setMonthKey] = useState<string>(currentMonthKey);
  const exchange = useExchange();
  const usePeer = Boolean(exchange.folder) && exchange.months.includes(monthKey);
  const published = exchange.peer?.months.find(m => m.month === monthKey);
  const waitingSavings = Boolean(exchange.folder && !exchange.peer);
  const [entries, setEntries] = useState<FinanceEntryEntity[]>([]);
  const [goals, setGoals] = useState<PiggyBankGoalItem[]>([
    { id: 'pgoal_primary', name: 'Reserva pessoal', targetAmount: 5000, color: '#f59e0b' },
  ]);
  const [loading, setLoading] = useState(true);

  // Formulário de novo lançamento (somente Renda, Despesa ou Cofrinho)
  const [entryType, setEntryType] = useState<FinanceEntryType>('renda');
  const [descriptionInput, setDescriptionInput] = useState('');
  const [amountInput, setAmountInput] = useState('');

  // Edição inline de lançamento
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editType, setEditType] = useState<FinanceEntryType>('renda');
  const [editDesc, setEditDesc] = useState('');
  const [editAmount, setEditAmount] = useState('');

  // Edição / criação de metas do Cofrinho (suporta múltiplas metas)
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [creatingGoal, setCreatingGoal] = useState(false);
  const [goalNameInput, setGoalNameInput] = useState('');
  const [goalTargetInput, setGoalTargetInput] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([listFinanceEntries(), loadPiggyBankGoals()])
      .then(([loadedEntries, loadedGoals]) => {
        if (!active) return;
        setEntries(loadedEntries);
        setGoals(loadedGoals);
      })
      .catch((err) => console.error('Erro ao carregar Calculadora mensal:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const monthEntries = useMemo(
    () => entries.filter((e) => e.monthKey === monthKey),
    [entries, monthKey]
  );

  const monthStats = useMemo(() => {
    if (usePeer && published) return {renda:published.income,despesa:published.expense,cofrinhoMes:published.savings,saldoMes:published.balance};
    let renda = 0;
    let despesa = 0;
    let cofrinhoMes = 0;

    for (const e of monthEntries) {
      if (e.type === 'renda') renda += e.amount;
      else if (e.type === 'despesa') despesa += e.amount;
      else if (e.type === 'cofrinho') cofrinhoMes += e.amount;
    }

    const saldoMes = renda - despesa - cofrinhoMes;
    return { renda, despesa, cofrinhoMes, saldoMes };
  }, [monthEntries, usePeer, published]);

  // Acumulado total do Cofrinho somando todos os meses registrados
  const totalCofrinho = useMemo(
    () => exchange.folder ? exchange.peer?.savingsTotal ?? 0 :
      entries
        .filter((e) => e.type === 'cofrinho')
        .reduce((sum, e) => sum + e.amount, 0),
    [entries, exchange.folder, exchange.peer]
  );

  const computeGoalStats = (targetAmount: number) => {
    const target = targetAmount > 0 ? targetAmount : 0;
    const rawPct = target > 0 ? (totalCofrinho / target) * 100 : 0;
    const pct = Math.min(100, Math.max(0, Math.round(rawPct)));
    const remaining = Math.max(0, target - totalCofrinho);
    const reached = target > 0 && totalCofrinho >= target;
    return { pct, remaining, reached };
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseCurrencyInput(amountInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      toast('Informe um valor válido maior que R$ 0,00.', 'warning');
      return;
    }

    const now = new Date().toISOString();
    const nextEntry: FinanceEntryEntity = {
      id: createEntityId(),
      monthKey,
      type: entryType,
      description: descriptionInput.trim() || TYPE_META[entryType].label,
      amount: Math.round(parsed * 100) / 100,
      createdAt: now,
      updatedAt: now,
    };

    const saved = await saveFinanceEntry(nextEntry);
    setEntries((prev) => [saved, ...prev]);
    setDescriptionInput('');
    setAmountInput('');
    toast(`${TYPE_META[entryType].label} adicionada em ${formatMonthKey(monthKey)}.`, 'success');
  };

  const startEditEntry = (entry: FinanceEntryEntity) => {
    setEditingEntryId(entry.id);
    setEditType(entry.type);
    setEditDesc(entry.description);
    setEditAmount(entry.amount.toFixed(2).replace('.', ','));
  };

  const cancelEditEntry = () => {
    setEditingEntryId(null);
    setEditDesc('');
    setEditAmount('');
  };

  const handleSaveEntryEdit = async (entry: FinanceEntryEntity) => {
    const parsed = parseCurrencyInput(editAmount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      toast('Informe um valor válido maior que R$ 0,00.', 'warning');
      return;
    }

    const updated: FinanceEntryEntity = {
      ...entry,
      type: editType,
      description: editDesc.trim() || TYPE_META[editType].label,
      amount: Math.round(parsed * 100) / 100,
      updatedAt: new Date().toISOString(),
    };
    const saved = await saveFinanceEntry(updated);
    setEntries((prev) => prev.map((it) => (it.id === saved.id ? saved : it)));
    cancelEditEntry();
    toast('Lançamento atualizado.', 'success');
  };

  const handleDeleteEntry = async (entry: FinanceEntryEntity) => {
    await removeEntity<FinanceEntryEntity>({
      collection: FINANCE_ENTRIES_COLLECTION,
      id: entry.id,
      label: `${TYPE_META[entry.type].label}: ${entry.description} (${formatCurrencyBRL(entry.amount)})`,
      onDeleted: () => {
        setEntries((prev) => prev.filter((it) => it.id !== entry.id));
        if (editingEntryId === entry.id) cancelEditEntry();
      },
    });
  };

  const openGoalEditor = (targetGoal: PiggyBankGoalItem) => {
    setCreatingGoal(false);
    setEditingGoalId(targetGoal.id);
    setGoalNameInput(targetGoal.name);
    setGoalTargetInput(targetGoal.targetAmount.toFixed(2).replace('.', ','));
  };

  const openNewGoalForm = () => {
    setEditingGoalId(null);
    setCreatingGoal(true);
    setGoalNameInput('');
    setGoalTargetInput('');
  };

  const closeGoalForm = () => {
    setEditingGoalId(null);
    setCreatingGoal(false);
    setGoalNameInput('');
    setGoalTargetInput('');
  };

  const handleSaveGoalForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTarget = parseCurrencyInput(goalTargetInput);
    const trimmedName = goalNameInput.trim();
    if (!trimmedName) {
      toast('Informe um nome para a meta do Cofrinho.', 'warning');
      return;
    }
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
      toast('Informe um valor de meta maior que R$ 0,00.', 'warning');
      return;
    }

    const roundedTarget = Math.round(parsedTarget * 100) / 100;
    let nextGoals: PiggyBankGoalItem[];

    if (creatingGoal) {
      const palette = ['#f59e0b', '#7c6af7', '#10b981', '#06b6d4', '#ec4899'];
      const newGoal: PiggyBankGoalItem = {
        id: createEntityId('pgoal'),
        name: trimmedName,
        targetAmount: roundedTarget,
        color: palette[goals.length % palette.length],
      };
      nextGoals = [...goals, newGoal];
    } else {
      nextGoals = goals.map((g) =>
        g.id === editingGoalId ? { ...g, name: trimmedName, targetAmount: roundedTarget } : g
      );
    }

    const saved = await savePiggyBankGoals(nextGoals);
    setGoals(saved);
    closeGoalForm();
    toast(creatingGoal ? 'Nova meta adicionada ao Cofrinho.' : 'Meta do Cofrinho atualizada.', 'success');
  };

  const handleSetPrimaryGoal = async (goalId: string) => {
    const picked = goals.find((g) => g.id === goalId);
    if (!picked) return;
    const reordered = [picked, ...goals.filter((g) => g.id !== goalId)];
    const saved = await savePiggyBankGoals(reordered);
    setGoals(saved);
    toast(`"${picked.name}" definida como meta principal.`, 'success');
  };

  const handleRemoveGoal = async (targetGoal: PiggyBankGoalItem) => {
    if (goals.length <= 1) {
      toast('Mantenha ao menos uma meta ativa no Cofrinho.', 'warning');
      return;
    }
    const ok = await confirm({
      title: `Excluir meta "${targetGoal.name}"?`,
      description: 'Os lançamentos do Cofrinho não serão alterados; apenas esta meta será removida.',
      confirmLabel: 'Excluir meta',
      cancelLabel: 'Cancelar',
      danger: true,
    });
    if (!ok) return;
    const saved = await savePiggyBankGoals(goals.filter((g) => g.id !== targetGoal.id));
    setGoals(saved);
    if (editingGoalId === targetGoal.id) closeGoalForm();
    toast(`Meta "${targetGoal.name}" removida.`, 'info');
  };

  const saldoColor =
    monthStats.saldoMes > 0
      ? '#10b981'
      : monthStats.saldoMes < 0
      ? '#ef4444'
      : 'var(--text-base)';

  return (
    <div className="page-container narrow page-enter stack-lg">
      {/* Cabeçalho e navegação entre meses */}
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title flex-row" style={{ gap: 10 }}>
            <Calculator size={26} style={{ color: '#fbbf24' }} /> Calculadora mensal
          </h1>
          <p className="page-subtitle">
            Controle simples de Renda, Despesa e Cofrinho por mês, com meta automática e gráfico de
            evolução.
          </p>
        </div>

        <div className="flex-row flex-wrap" style={{ gap: 6 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setMonthKey((m) => shiftMonthKey(m, -1))}
            title="Mês anterior"
          >
            <ChevronLeft size={15} /> Anterior
          </button>
          <span className="finance-month-pill">{formatMonthKey(monthKey)}</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setMonthKey((m) => shiftMonthKey(m, 1))}
            title="Próximo mês"
          >
            Próximo <ChevronRight size={15} />
          </button>
          {monthKey !== currentMonthKey && (
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => setMonthKey(currentMonthKey)}
            >
              Mês atual
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => openChaosGestor()}
            title="Abrir Chaos Control (Gestor)"
          >
            <Landmark size={14} style={{ color: '#fbbf24' }} /> Gestor
            <ExternalLink size={12} className="muted" />
          </button>
        </div>
      </div>

      <section className="card stack-sm">
        <label><input type="checkbox" disabled={!exchange.folder} checked={usePeer} onChange={e => void chooseMonth(monthKey,e.target.checked)} /> Usar dados do Chaos Control em {formatMonthKey(monthKey)}</label>
        {!exchange.folder && <small>Escolha a pasta compartilhada nas Configurações para usar esta opção.</small>}
        {usePeer && <div><span className="stage-badge">Chaos Control · somente leitura</span>{' '}
          <button className="btn btn-sm" onClick={refreshExchange}>Atualizar agora</button>
          {exchange.peer && <p>Atualizado em {new Date(exchange.peer.updatedAt).toLocaleString('pt-BR')}</p>}
          {!published && <p>Resumo deste mês indisponível. Confira a pasta em Configurações.</p>}
          {exchange.readStatus && <small>{exchange.readStatus}</small>}</div>}
      </section>
      {/* Cards de resumo do mês e acumulado do Cofrinho */}
      {(!usePeer || published) && <section className="finance-summary-grid" aria-label="Resumo financeiro do mês">
        <div className="stat-card">
          <div className="stat-label flex-row" style={{ gap: 5 }}>
            <ArrowUpCircle size={13} style={{ color: '#10b981' }} /> Renda do mês
          </div>
          <div className="stat-value finance-stat-value" style={{ color: '#10b981' }}>
            {formatCurrencyBRL(monthStats.renda)}
          </div>
          <div className="muted" style={{ fontSize: '0.78rem' }}>
            Entradas em {formatMonthKey(monthKey)}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label flex-row" style={{ gap: 5 }}>
            <ArrowDownCircle size={13} style={{ color: '#ef4444' }} /> Despesa do mês
          </div>
          <div className="stat-value finance-stat-value" style={{ color: '#ef4444' }}>
            {formatCurrencyBRL(monthStats.despesa)}
          </div>
          <div className="muted" style={{ fontSize: '0.78rem' }}>
            Saídas em {formatMonthKey(monthKey)}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label flex-row" style={{ gap: 5 }}>
            <PiggyBank size={13} style={{ color: '#f59e0b' }} /> Cofrinho no mês
          </div>
          <div className="stat-value finance-stat-value" style={{ color: '#f59e0b' }}>
            {formatCurrencyBRL(monthStats.cofrinhoMes)}
          </div>
          <div className="muted" style={{ fontSize: '0.78rem' }}>
            Guardado neste mês
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label flex-row" style={{ gap: 5 }}>
            <Wallet size={13} style={{ color: 'var(--accent)' }} /> Saldo do mês
          </div>
          <div className="stat-value finance-stat-value" style={{ color: saldoColor }}>
            {formatCurrencyBRL(monthStats.saldoMes)}
          </div>
          <div className="muted" style={{ fontSize: '0.78rem' }}>
            Renda − Despesa − Cofrinho
          </div>
        </div>

        <div className="stat-card finance-piggy-total-card">
          <div className="stat-label flex-row" style={{ gap: 5 }}>
            <PiggyBank size={13} style={{ color: '#fbbf24' }} /> Cofrinho acumulado
          </div>
          <div className="stat-value finance-stat-value" style={{ color: '#fbbf24' }}>
            {waitingSavings ? "—" : formatCurrencyBRL(totalCofrinho)}
          </div>
          <div className="muted" style={{ fontSize: '0.78rem' }}>
            {exchange.folder ? "Fonte: caixinhas do Chaos Control" : "Soma de todos os meses"}
          </div>
        </div>
      </section>}

      {/* Card de Metas do Cofrinho (suporta múltiplas metas independentes) */}
      <section className="card finance-goal-card stack-md" aria-label="Metas do Cofrinho">
        <div className="flex-between flex-wrap">
          <div className="flex-row" style={{ gap: 8 }}>
            <Target size={18} style={{ color: '#fbbf24' }} />
            <strong>
              {goals.length === 1 ? 'Meta do Cofrinho' : `Metas do Cofrinho (${goals.length})`}
            </strong>
            {exchange.folder && <span className="stage-badge">Chaos Control</span>}
          </div>

          {!creatingGoal && !editingGoalId && (
            <button type="button" className="btn btn-sm" onClick={openNewGoalForm}>
              <Plus size={13} /> Nova meta
            </button>
          )}
        </div>

        {(creatingGoal || editingGoalId) && (
          <form className="stack-sm" onSubmit={handleSaveGoalForm}>
            <div className="flex-between">
              <strong className="flex-row" style={{ gap: 6, fontSize: '0.92rem' }}>
                <Target size={15} style={{ color: '#fbbf24' }} />
                {creatingGoal ? 'Adicionar nova meta ao Cofrinho' : 'Editar meta do Cofrinho'}
              </strong>
              <button
                type="button"
                className="btn-icon"
                onClick={closeGoalForm}
                aria-label="Fechar formulário de meta"
              >
                <X size={15} />
              </button>
            </div>

            <div className="finance-goal-form-grid">
              <div className="field-group">
                <label className="field-label" htmlFor="piggy-goal-name">
                  Nome da meta
                </label>
                <input
                  id="piggy-goal-name"
                  type="text"
                  className="input"
                  placeholder="Ex.: Reserva de emergência, Viagem, PC novo..."
                  value={goalNameInput}
                  onChange={(e) => setGoalNameInput(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="piggy-goal-target">
                  Valor objetivo (R$)
                </label>
                <input
                  id="piggy-goal-target"
                  type="text"
                  inputMode="decimal"
                  className="input"
                  placeholder="Ex.: 5.000,00"
                  value={goalTargetInput}
                  onChange={(e) => setGoalTargetInput(e.target.value)}
                />
              </div>

              <div className="shopping-add-submit">
                <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                  <Check size={15} /> {creatingGoal ? 'Adicionar' : 'Salvar'}
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="stack-md">
          {goals.map((g, idx) => {
            const st = computeGoalStats(g.targetAmount);
            const isPrimary = idx === 0;
            return (
              <div key={g.id} className={`finance-goal-item stack-sm ${isPrimary ? 'is-primary' : ''}`}>
                <div className="flex-between flex-wrap" style={{ gap: 8 }}>
                  <div>
                    <div className="flex-row flex-wrap" style={{ gap: 7 }}>
                      <strong style={{ fontSize: '0.98rem' }}>
                        {g.name} — {formatCurrencyBRL(g.targetAmount)}
                      </strong>
                      {isPrimary && goals.length > 1 && (
                        <span className="stage-badge">Principal</span>
                      )}
                      {st.reached && (
                        <span className="finance-goal-reached-badge">Meta atingida!</span>
                      )}
                    </div>
                    <p className="muted" style={{ margin: '3px 0 0', fontSize: '0.81rem' }}>
                      {waitingSavings
                        ? 'Aguardando o saldo das caixinhas.'
                        : st.reached
                        ? `Você acumulou ${formatCurrencyBRL(totalCofrinho)} e superou o objetivo.`
                        : `Acumulado: ${formatCurrencyBRL(totalCofrinho)} • Faltam ${formatCurrencyBRL(st.remaining)}`}
                    </p>
                  </div>

                  <div className="flex-row flex-wrap" style={{ gap: 6 }}>
                    <strong style={{ fontSize: '1.08rem', color: st.reached ? '#10b981' : '#fbbf24' }}>
                      {waitingSavings ? '—' : `${st.pct}%`}
                    </strong>
                    {!isPrimary && (
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => handleSetPrimaryGoal(g.id)}
                        title="Exibir como meta principal em VIDA EM RESUMO"
                      >
                        Tornar principal
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => openGoalEditor(g)}
                      title="Editar meta"
                    >
                      <Edit3 size={13} /> Editar
                    </button>
                    {goals.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        style={{ width: 28, height: 28 }}
                        onClick={() => handleRemoveGoal(g)}
                        title="Excluir meta"
                        aria-label={`Excluir meta ${g.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="progress-track" style={{ height: 9 }}>
                  <div
                    className="progress-fill"
                    style={{
                      width: `${st.pct}%`,
                      background: st.reached ? '#10b981' : g.color || '#f59e0b',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Formulário para adicionar Renda, Despesa ou Cofrinho no mês */}
      {!usePeer && <><form className="card stack-md" onSubmit={handleAddEntry}>
        <div className="flex-between flex-wrap">
          <h2 style={{ margin: 0, fontSize: '1.04rem' }}>
            Adicionar lançamento em {formatMonthKey(monthKey)}
          </h2>

          <div className="finance-type-selector" role="radiogroup" aria-label="Tipo de lançamento">
            {(['renda', 'despesa', 'cofrinho'] as FinanceEntryType[]).map((type) => {
              const meta = TYPE_META[type];
              const active = entryType === type;
              return (
                <button
                  key={type}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`finance-type-btn ${active ? 'active' : ''}`}
                  style={
                    active
                      ? {
                          borderColor: meta.color,
                          background: meta.bg,
                          color: meta.color,
                        }
                      : undefined
                  }
                  onClick={() => setEntryType(type)}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="finance-add-grid">
          <div className="field-group">
            <label className="field-label" htmlFor="finance-desc">
              Descrição (opcional)
            </label>
            <input
              id="finance-desc"
              type="text"
              className="input"
              placeholder={TYPE_META[entryType].placeholder}
              value={descriptionInput}
              onChange={(e) => setDescriptionInput(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="finance-amount">
              Valor (R$) *
            </label>
            <input
              id="finance-amount"
              type="text"
              inputMode="decimal"
              className="input"
              placeholder="Ex.: 1.250,00"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
            />
          </div>

          <div className="shopping-add-submit">
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              <Plus size={16} /> Adicionar {TYPE_META[entryType].label}
            </button>
          </div>
        </div>
      </form>

      {/* Lista de lançamentos do mês */}
      <section className="card stack-sm" aria-label="Lançamentos do mês">
        <div className="flex-between">
          <h2 style={{ margin: 0, fontSize: '1.04rem' }}>
            Lançamentos de {formatMonthKey(monthKey)}
          </h2>
          <span className="muted" style={{ fontSize: '0.82rem' }}>
            {monthEntries.length} {monthEntries.length === 1 ? 'registro' : 'registros'}
          </span>
        </div>

        {loading ? (
          <div className="placeholder-box" style={{ padding: 24 }}>
            <span className="muted">Carregando lançamentos...</span>
          </div>
        ) : monthEntries.length === 0 ? (
          <div className="placeholder-box" style={{ padding: 26 }}>
            <span className="muted" style={{ fontSize: '0.86rem' }}>
              Nenhum lançamento em {formatMonthKey(monthKey)}. Adicione Renda, Despesa ou Cofrinho
              acima.
            </span>
          </div>
        ) : (
          <div className="stack-sm">
            {monthEntries.map((entry) => {
              const meta = TYPE_META[entry.type];
              const isEditing = editingEntryId === entry.id;

              if (isEditing) {
                return (
                  <div key={entry.id} className="finance-entry-row is-editing">
                    <div className="finance-edit-grid">
                      <select
                        className="input"
                        value={editType}
                        onChange={(e) => setEditType(e.target.value as FinanceEntryType)}
                      >
                        <option value="renda">Renda</option>
                        <option value="despesa">Despesa</option>
                        <option value="cofrinho">Cofrinho</option>
                      </select>
                      <input
                        type="text"
                        className="input"
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        placeholder="Descrição"
                      />
                      <input
                        type="text"
                        inputMode="decimal"
                        className="input"
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                        placeholder="Valor em R$"
                      />
                    </div>
                    <div className="flex-row" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => handleSaveEntryEdit(entry)}
                      >
                        <Check size={14} /> Salvar
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={cancelEditEntry}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div key={entry.id} className="finance-entry-row">
                  <div className="flex-row" style={{ gap: 10, minWidth: 0, flex: 1 }}>
                    <span
                      className="finance-entry-badge"
                      style={{ background: meta.bg, color: meta.color }}
                    >
                      {meta.label}
                    </span>
                    <span className="finance-entry-desc">{entry.description}</span>
                  </div>

                  <div className="flex-row" style={{ gap: 8 }}>
                    <strong className="finance-entry-amount" style={{ color: meta.color }}>
                      {entry.type === 'despesa' ? '− ' : '+ '}
                      {formatCurrencyBRL(entry.amount)}
                    </strong>
                    <button
                      type="button"
                      className="btn-icon"
                      onClick={() => startEditEntry(entry)}
                      title="Editar lançamento"
                      aria-label={`Editar ${entry.description}`}
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn-icon"
                      onClick={() => handleDeleteEntry(entry)}
                      title="Excluir lançamento"
                      aria-label={`Excluir ${entry.description}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      </>}
      {/* Gráfico de evolução de 6 ou 12 meses */}
      <FinanceEvolutionChart
        entries={entries}
        endMonthKey={monthKey}
        onSelectMonth={(selected) => setMonthKey(selected)}
      />
    </div>
  );
};
