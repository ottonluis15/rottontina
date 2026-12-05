import React, { useEffect, useState } from 'react';
import { Plus, Repeat, Trash2, X } from 'lucide-react';
import type { DayOfWeekKey, RecurringWeeklyRule } from '../../types';
import { WEEK_DAYS } from '../../utils/weekUtils';

interface RecurringTasksModalProps {
  open: boolean;
  initialText?: string;
  initialDay?: DayOfWeekKey;
  rules: RecurringWeeklyRule[];
  onClose: () => void;
  onCreateRule: (text: string, days: DayOfWeekKey[]) => Promise<void>;
  onUpdateRule: (rule: RecurringWeeklyRule) => Promise<void>;
  onDeleteRule: (rule: RecurringWeeklyRule) => Promise<void>;
}

/** Modal para criar e gerenciar tarefas recorrentes ("repetir toda semana") com escolha de dias */
export const RecurringTasksModal: React.FC<RecurringTasksModalProps> = ({
  open,
  initialText = '',
  initialDay,
  rules,
  onClose,
  onCreateRule,
  onUpdateRule,
  onDeleteRule,
}) => {
  const [text, setText] = useState(initialText);
  const [selectedDays, setSelectedDays] = useState<DayOfWeekKey[]>(
    initialDay ? [initialDay] : ['seg', 'qua', 'sex']
  );

  useEffect(() => {
    if (!open) return;
    setText(initialText);
    setSelectedDays(initialDay ? [initialDay] : ['seg', 'qua', 'sex']);
  }, [open, initialText, initialDay]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const toggleDraftDay = (day: DayOfWeekKey) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || selectedDays.length === 0) return;
    await onCreateRule(trimmed, selectedDays);
    setText('');
  };

  const toggleRuleDay = (rule: RecurringWeeklyRule, day: DayOfWeekKey) => {
    const exists = rule.days.includes(day);
    const nextDays = exists ? rule.days.filter((d) => d !== day) : [...rule.days, day];
    if (nextDays.length === 0) return;
    onUpdateRule({ ...rule, days: nextDays, updatedAt: new Date().toISOString() });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-box modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="flex-between" style={{ marginBottom: 14 }}>
          <h3 className="modal-title flex-row" style={{ margin: 0 }}>
            <Repeat size={17} style={{ color: 'var(--accent)' }} /> Tarefas recorrentes (repetir toda semana)
          </h3>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            aria-label="Fechar"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <p className="muted" style={{ marginTop: 0, fontSize: '0.86rem' }}>
          As tarefas abaixo são criadas automaticamente nos dias escolhidos na semana atual e em
          todas as semanas seguintes.
        </p>

        {/* Formulário para nova tarefa recorrente */}
        <form onSubmit={handleSubmit} className="card stack-sm" style={{ marginBottom: 18 }}>
          <div>
            <label className="field-label">Descrição da tarefa recorrente</label>
            <input
              className="input"
              autoFocus
              placeholder="Ex.: Revisar finanças, Estudar inglês, Treino..."
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>

          <div>
            <div className="flex-between flex-wrap" style={{ marginBottom: 6 }}>
              <label className="field-label" style={{ margin: 0 }}>
                Dias da semana para repetir
              </label>
              <div className="flex-row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setSelectedDays(['seg', 'ter', 'qua', 'qui', 'sex'])}
                >
                  Seg–Sex
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setSelectedDays(WEEK_DAYS.map((d) => d.key))}
                >
                  Todos
                </button>
              </div>
            </div>

            <div className="flex-row flex-wrap" style={{ gap: 6 }}>
              {WEEK_DAYS.map((d) => {
                const active = selectedDays.includes(d.key);
                return (
                  <button
                    key={d.key}
                    type="button"
                    className={`day-toggle-pill ${active ? 'active' : ''}`}
                    onClick={() => toggleDraftDay(d.key)}
                  >
                    {d.short}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-row" style={{ justifyContent: 'flex-end', marginTop: 4 }}>
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={!text.trim() || selectedDays.length === 0}
            >
              <Plus size={14} /> Criar recorrência semanal
            </button>
          </div>
        </form>

        {/* Lista de regras existentes */}
        <div className="stack-sm">
          <div className="field-label" style={{ margin: 0 }}>
            Recorrências cadastradas ({rules.length})
          </div>

          {rules.length === 0 ? (
            <div className="placeholder-box" style={{ padding: 20 }}>
              <span className="muted" style={{ fontSize: '0.86rem' }}>
                Nenhuma tarefa recorrente criada ainda.
              </span>
            </div>
          ) : (
            rules.map((rule) => (
              <div
                key={rule.id}
                className="card stack-sm"
                style={{
                  padding: '12px 14px',
                  opacity: rule.active ? 1 : 0.6,
                }}
              >
                <div className="flex-row flex-wrap">
                  <input
                    className="table-cell-input"
                    style={{ flex: 1, minWidth: 180, fontWeight: 600 }}
                    value={rule.text}
                    onChange={(e) =>
                      onUpdateRule({
                        ...rule,
                        text: e.target.value,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                  />
                  <label className="flex-row muted" style={{ fontSize: '0.8rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={rule.active}
                      onChange={(e) =>
                        onUpdateRule({
                          ...rule,
                          active: e.target.checked,
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      style={{ accentColor: 'var(--accent)' }}
                    />
                    Ativa
                  </label>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    title="Excluir recorrência"
                    onClick={() => onDeleteRule(rule)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <div className="flex-row flex-wrap" style={{ gap: 5 }}>
                  {WEEK_DAYS.map((d) => {
                    const active = rule.days.includes(d.key);
                    return (
                      <button
                        key={d.key}
                        type="button"
                        className={`day-toggle-pill small ${active ? 'active' : ''}`}
                        onClick={() => toggleRuleDay(rule, d.key)}
                        title={`Alternar ${d.label}`}
                      >
                        {d.short}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
