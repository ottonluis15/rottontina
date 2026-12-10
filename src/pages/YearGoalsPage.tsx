import { useSearchAnchor } from '../search/useSearchAnchor';
import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { createEntityId } from '../config/appInfo';
import {
  GOAL_FIELDS_COLLECTION,
  loadGoalsData,
  saveGoalField,
  saveGoalsYear,
} from '../services/lifeService';
import { sanitizeHexColor, useApp } from '../store/AppContext';
import type { GoalFieldEntity } from '../types';
import { TAG_PRESET_COLORS } from '../utils/tableUtils';

export const YearGoalsPage: React.FC = () => {
  const { confirm, removeEntity, toast } = useApp();
  const anchor = useSearchAnchor();

  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [fields, setFields] = useState<GoalFieldEntity[]>([]);
  const [loading, setLoading] = useState(true);

  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldColor, setNewFieldColor] = useState(TAG_PRESET_COLORS[0]);
  const [goalDrafts, setGoalDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    loadGoalsData()
      .then((res) => {
        if (!active) return;
        setYear(res.year);
        setFields(res.fields);
      })
      .catch((err) => console.error('Erro ao carregar objetivos do ano:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const f of fields) {
      total += f.items.length;
      done += f.items.filter((i) => i.done).length;
    }
    return { total, done, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
  }, [fields]);

  const handleYearChange = (nextYear: number) => {
    if (!Number.isFinite(nextYear) || nextYear < 2000 || nextYear > 2100) return;
    setYear(nextYear);
    saveGoalsYear(nextYear).catch(() => {});
  };

  const handleAddField = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFieldName.trim();
    if (!trimmed) return;
    const now = new Date().toISOString();
    const created = await saveGoalField({
      id: createEntityId('gf'),
      name: trimmed,
      color: newFieldColor,
      items: [],
      createdAt: now,
      updatedAt: now,
    });
    setFields((prev) => [...prev, created]);
    setNewFieldName('');
    toast(`Campo "${created.name}" adicionado.`, 'success');
  };

  const updateField = (field: GoalFieldEntity, patch: Partial<GoalFieldEntity>) => {
    const updated: GoalFieldEntity = {
      ...field,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    setFields((prev) => prev.map((f) => (f.id === field.id ? updated : f)));
    saveGoalField(updated).catch((err) => console.error('Erro ao salvar campo de objetivos:', err));
  };

  const handleDeleteField = async (field: GoalFieldEntity) => {
    await removeEntity<GoalFieldEntity>({
      collection: GOAL_FIELDS_COLLECTION,
      id: field.id,
      label: field.name,
      description: 'Todos os objetivos listados dentro deste campo serão removidos.',
      onDeleted: () => {
        setFields((prev) => prev.filter((f) => f.id !== field.id));
      },
    });
  };

  const handleAddGoal = (field: GoalFieldEntity) => {
    const text = (goalDrafts[field.id] || '').trim();
    if (!text) return;
    updateField(field, {
      items: [...field.items, { id: createEntityId('goal'), text, done: false }],
    });
    setGoalDrafts((prev) => ({ ...prev, [field.id]: '' }));
  };

  const handleDeleteGoal = async (field: GoalFieldEntity, itemId: string, label: string) => {
    const ok = await confirm({
      title: `Excluir objetivo "${label}"?`,
      description: 'Este objetivo será removido da lista.',
      confirmLabel: 'Excluir',
      danger: true,
    });
    if (!ok) return;
    updateField(field, { items: field.items.filter((i) => i.id !== itemId) });
  };

  return (
    <div className="page-container page-enter stack-md">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Objetivos para o ano</h1>
          <p className="page-subtitle">
            Organize suas metas por áreas da vida, crie novos campos e acompanhe o avanço geral.
          </p>
        </div>

        <div className="flex-row">
          <span className="muted" style={{ fontSize: '0.86rem' }}>
            Ano:
          </span>
          <input
            type="number"
            className="input"
            style={{ width: 96 }}
            value={year}
            onChange={(e) => handleYearChange(Number(e.target.value))}
          />
        </div>
      </div>

      {/* Progresso geral do ano */}
      <div className="card stack-sm">
        <div className="flex-between">
          <strong>
            Progresso geral de {year}: {stats.done} de {stats.total} concluídos
          </strong>
          <strong style={{ color: 'var(--accent)' }}>{stats.pct}%</strong>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${stats.pct}%` }} />
        </div>
      </div>

      {/* Formulário para adicionar novo campo */}
      <form onSubmit={handleAddField} className="card flex-row flex-wrap">
        <input
          type="color"
          className="color-swatch-input"
          value={sanitizeHexColor(newFieldColor, '#7c6af7')}
          onChange={(e) => setNewFieldColor(e.target.value)}
          title="Cor do campo"
        />
        <input
          className="input"
          style={{ flex: 1, minWidth: 210 }}
          placeholder="Adicionar novo campo (ex.: Carreira, Estudos, Espiritualidade...)"
          value={newFieldName}
          onChange={(e) => setNewFieldName(e.target.value)}
        />
        <button type="submit" className="btn btn-primary">
          <Plus size={15} /> Adicionar campo
        </button>
      </form>

      {loading ? (
        <div className="placeholder-box" style={{ padding: 32 }}>
          <span className="muted">Carregando objetivos...</span>
        </div>
      ) : (
        <div className="goals-grid">
          {fields.map((field) => {
            const doneCount = field.items.filter((i) => i.done).length;
            const pct =
              field.items.length > 0 ? Math.round((doneCount / field.items.length) * 100) : 0;

            return (
              <div key={field.id} className="card stack-md">
                <div className="flex-between">
                  <div className="flex-row" style={{ flex: 1, minWidth: 0 }}>
                    <input
                      type="color"
                      className="color-swatch-input"
                      style={{ width: 26, height: 26 }}
                      value={sanitizeHexColor(field.color, '#7c6af7')}
                      onChange={(e) => updateField(field, { color: e.target.value })}
                      title="Alterar cor"
                    />
                    <input
                      className="table-cell-input"
                      style={{ fontWeight: 700, fontSize: '1.02rem' }}
                      value={field.name}
                      onChange={(e) => updateField(field, { name: e.target.value })}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    title="Excluir campo"
                    onClick={() => handleDeleteField(field)}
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
                      style={{ width: `${pct}%`, background: field.color }}
                    />
                  </div>
                </div>

                <div className="stack-sm">
                  {field.items.map((item) => (
                    <div key={item.id} {...anchor(item.id)} className="flex-row">
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() =>
                          updateField(field, {
                            items: field.items.map((g) =>
                              g.id === item.id ? { ...g, done: !g.done } : g
                            ),
                          })
                        }
                        style={{
                          width: 16,
                          height: 16,
                          accentColor: field.color,
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      />
                      <input
                        className="table-cell-input"
                        style={
                          item.done ? { textDecoration: 'line-through', opacity: 0.52 } : undefined
                        }
                        value={item.text}
                        onChange={(e) =>
                          updateField(field, {
                            items: field.items.map((g) =>
                              g.id === item.id ? { ...g, text: e.target.value } : g
                            ),
                          })
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        style={{ width: 24, height: 24 }}
                        title="Excluir objetivo"
                        onClick={() => handleDeleteGoal(field, item.id, item.text || 'Objetivo')}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAddGoal(field);
                  }}
                  className="flex-row"
                  style={{ marginTop: 'auto' }}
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
      )}
    </div>
  );
};
