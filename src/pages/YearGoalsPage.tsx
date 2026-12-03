import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { createId } from '../data/defaults';
import { PRESET_COLORS, sanitizeHexColor } from '../utils/format';
import type { GoalField } from '../types';

export const YearGoalsPage: React.FC = () => {
  const { data, updateData, confirm, toast } = useApp();
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldColor, setNewFieldColor] = useState(PRESET_COLORS[0]);
  const [goalDrafts, setGoalDrafts] = useState<Record<string, string>>({});

  const stats = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const field of data.goalFields) {
      total += field.items.length;
      done += field.items.filter((i) => i.done).length;
    }
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, percent };
  }, [data.goalFields]);

  const addField = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newFieldName.trim();
    if (!name) return;
    const field: GoalField = {
      id: createId('gf'),
      name,
      color: newFieldColor,
      items: [],
    };
    updateData((prev) => ({ ...prev, goalFields: [...prev.goalFields, field] }));
    setNewFieldName('');
    toast(`Campo "${name}" adicionado.`, 'success');
  };

  const updateField = (fieldId: string, patch: Partial<GoalField>) => {
    updateData((prev) => ({
      ...prev,
      goalFields: prev.goalFields.map((f) => (f.id === fieldId ? { ...f, ...patch } : f)),
    }));
  };

  const deleteField = async (field: GoalField) => {
    const ok = await confirm({
      title: `Excluir campo "${field.name}"`,
      description: 'Todos os objetivos listados dentro deste campo serão removidos.',
      confirmLabel: 'Excluir campo',
      danger: true,
    });
    if (!ok) return;
    updateData((prev) => ({
      ...prev,
      goalFields: prev.goalFields.filter((f) => f.id !== field.id),
    }));
  };

  const addGoalItem = (fieldId: string) => {
    const text = (goalDrafts[fieldId] || '').trim();
    if (!text) return;
    updateData((prev) => ({
      ...prev,
      goalFields: prev.goalFields.map((f) =>
        f.id === fieldId
          ? { ...f, items: [...f.items, { id: createId('g'), text, done: false }] }
          : f
      ),
    }));
    setGoalDrafts((prev) => ({ ...prev, [fieldId]: '' }));
  };

  const toggleGoalItem = (fieldId: string, itemId: string) => {
    updateData((prev) => ({
      ...prev,
      goalFields: prev.goalFields.map((f) =>
        f.id === fieldId
          ? {
              ...f,
              items: f.items.map((item) =>
                item.id === itemId ? { ...item, done: !item.done } : item
              ),
            }
          : f
      ),
    }));
  };

  const editGoalText = (fieldId: string, itemId: string, text: string) => {
    updateData((prev) => ({
      ...prev,
      goalFields: prev.goalFields.map((f) =>
        f.id === fieldId
          ? {
              ...f,
              items: f.items.map((item) => (item.id === itemId ? { ...item, text } : item)),
            }
          : f
      ),
    }));
  };

  const deleteGoalItem = async (fieldId: string, itemId: string) => {
    const ok = await confirm({
      title: 'Excluir objetivo',
      description: 'Deseja remover este objetivo da lista?',
      confirmLabel: 'Excluir',
      danger: true,
    });
    if (!ok) return;
    updateData((prev) => ({
      ...prev,
      goalFields: prev.goalFields.map((f) =>
        f.id === fieldId ? { ...f, items: f.items.filter((i) => i.id !== itemId) } : f
      ),
    }));
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Objetivos para o ano</h1>
          <p className="page-subtitle">
            Organize suas metas por áreas da vida e acompanhe o progresso geral.
          </p>
        </div>

        <div className="flex-row">
          <label className="muted" style={{ fontSize: '0.86rem' }}>
            Ano:
          </label>
          <input
            type="number"
            className="input"
            style={{ width: 96 }}
            value={data.goalsYear}
            onChange={(e) =>
              updateData((prev) => ({ ...prev, goalsYear: Number(e.target.value) || prev.goalsYear }))
            }
          />
        </div>
      </div>

      {/* Resumo de progresso anual */}
      <div className="card stack-sm" style={{ marginBottom: 20 }}>
        <div className="flex-between">
          <strong>
            Progresso geral de {data.goalsYear}: {stats.done} de {stats.total} concluídos
          </strong>
          <strong style={{ color: 'var(--accent)' }}>{stats.percent}%</strong>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${stats.percent}%` }} />
        </div>
      </div>

      {/* Formulário para adicionar novo campo */}
      <form onSubmit={addField} className="card flex-row flex-wrap" style={{ marginBottom: 20 }}>
        <input
          type="color"
          value={sanitizeHexColor(newFieldColor, '#7c6af7')}
          onChange={(e) => setNewFieldColor(e.target.value)}
          className="color-swatch-input"
          title="Cor do campo"
        />
        <input
          className="input"
          style={{ flex: 1, minWidth: 200 }}
          placeholder="Adicionar novo campo (ex.: Carreira, Estudos, Espiritualidade...)"
          value={newFieldName}
          onChange={(e) => setNewFieldName(e.target.value)}
        />
        <button type="submit" className="btn btn-primary">
          <Plus size={15} /> Adicionar campo
        </button>
      </form>

      {/* Cards de cada campo */}
      <div className="goals-grid">
        {data.goalFields.map((field) => {
          const doneCount = field.items.filter((i) => i.done).length;
          const pct = field.items.length > 0 ? Math.round((doneCount / field.items.length) * 100) : 0;

          return (
            <div key={field.id} className="card stack-md">
              <div className="flex-between">
                <div className="flex-row" style={{ flex: 1 }}>
                  <input
                    type="color"
                    value={sanitizeHexColor(field.color, '#7c6af7')}
                    onChange={(e) => updateField(field.id, { color: e.target.value })}
                    className="color-swatch-input"
                    style={{ width: 26, height: 26 }}
                    title="Alterar cor do campo"
                  />
                  <input
                    className="table-cell-input"
                    style={{ fontWeight: 700, fontSize: '1.02rem' }}
                    value={field.name}
                    onChange={(e) => updateField(field.id, { name: e.target.value })}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  title="Excluir campo"
                  onClick={() => deleteField(field)}
                >
                  <Trash2 size={14} />
                </button>
              </div>

              <div>
                <div className="flex-between muted" style={{ fontSize: '0.78rem', marginBottom: 4 }}>
                  <span>
                    {doneCount}/{field.items.length} objetivos
                  </span>
                  <span>{pct}%</span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${pct}%`, backgroundColor: field.color }}
                  />
                </div>
              </div>

              <div className="stack-sm">
                {field.items.map((item) => (
                  <div key={item.id} className="flex-row">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() => toggleGoalItem(field.id, item.id)}
                      style={{ width: 16, height: 16, accentColor: field.color, cursor: 'pointer' }}
                    />
                    <input
                      className="table-cell-input"
                      style={
                        item.done
                          ? { textDecoration: 'line-through', opacity: 0.55 }
                          : undefined
                      }
                      value={item.text}
                      onChange={(e) => editGoalText(field.id, item.id, e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      style={{ width: 24, height: 24 }}
                      onClick={() => deleteGoalItem(field.id, item.id)}
                      title="Excluir objetivo"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addGoalItem(field.id);
                }}
                className="flex-row"
              >
                <input
                  className="input"
                  style={{ padding: '6px 9px', fontSize: '0.86rem' }}
                  placeholder="+ Novo objetivo..."
                  value={goalDrafts[field.id] || ''}
                  onChange={(e) =>
                    setGoalDrafts((prev) => ({ ...prev, [field.id]: e.target.value }))
                  }
                />
                <button type="submit" className="btn btn-sm btn-primary" aria-label="Adicionar">
                  <Plus size={14} />
                </button>
              </form>
            </div>
          );
        })}
      </div>
    </div>
  );
};
