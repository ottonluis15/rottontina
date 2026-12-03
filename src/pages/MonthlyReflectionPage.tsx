import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Settings2, Trash2, X } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { createId, getCurrentMonthKey } from '../data/defaults';
import { formatMonthKeyLabel, shiftMonthKey } from '../utils/format';
import type { MonthlyReflection, ReflectionQuestion } from '../types';

interface MonthlyReflectionPageProps {
  initialMonthKey?: string;
}

export const MonthlyReflectionPage: React.FC<MonthlyReflectionPageProps> = ({ initialMonthKey }) => {
  const { data, updateData, confirm, toast } = useApp();
  const [monthKey, setMonthKey] = useState(initialMonthKey || getCurrentMonthKey());
  const [showDefaultsModal, setShowDefaultsModal] = useState(false);
  const [newDefaultPrompt, setNewDefaultPrompt] = useState('');

  useEffect(() => {
    if (initialMonthKey) setMonthKey(initialMonthKey);
  }, [initialMonthKey]);

  useEffect(() => {
    if (!showDefaultsModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowDefaultsModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showDefaultsModal]);

  const reflection: MonthlyReflection | undefined = data.reflections[monthKey];

  const existingMonths = useMemo(
    () => Object.keys(data.reflections).sort((a, b) => b.localeCompare(a)),
    [data.reflections]
  );

  const createReflectionForMonth = (targetMonth: string) => {
    const questions: ReflectionQuestion[] = data.defaultReflectionPrompts.map((prompt) => ({
      id: createId('rq'),
      prompt,
      answer: '',
    }));
    const entry: MonthlyReflection = {
      id: targetMonth,
      monthKey: targetMonth,
      questions,
      updatedAt: new Date().toISOString(),
    };
    updateData((prev) => ({
      ...prev,
      reflections: { ...prev.reflections, [targetMonth]: entry },
    }));
  };

  const updateQuestions = (nextQuestions: ReflectionQuestion[]) => {
    updateData((prev) => ({
      ...prev,
      reflections: {
        ...prev.reflections,
        [monthKey]: {
          id: monthKey,
          monthKey,
          questions: nextQuestions,
          updatedAt: new Date().toISOString(),
        },
      },
    }));
  };

  const addQuestion = () => {
    if (!reflection) return;
    updateQuestions([
      ...reflection.questions,
      { id: createId('rq'), prompt: 'Nova pergunta de reflexão', answer: '' },
    ]);
  };

  const deleteQuestion = async (qId: string) => {
    if (!reflection) return;
    const ok = await confirm({
      title: 'Remover pergunta',
      description: 'Deseja remover esta pergunta e sua resposta desta reflexão mensal?',
      confirmLabel: 'Remover',
      danger: true,
    });
    if (!ok) return;
    updateQuestions(reflection.questions.filter((q) => q.id !== qId));
  };

  const deleteMonthReflection = async () => {
    if (!reflection) return;
    const ok = await confirm({
      title: `Excluir reflexão de ${formatMonthKeyLabel(monthKey)}`,
      description: 'Todas as respostas deste mês serão apagadas.',
      confirmLabel: 'Excluir',
      danger: true,
    });
    if (!ok) return;
    updateData((prev) => {
      const next = { ...prev.reflections };
      delete next[monthKey];
      return { ...prev, reflections: next };
    });
    toast('Reflexão mensal removida.', 'info');
  };

  return (
    <div className="page-container narrow">
      <div className="page-header">
        <div>
          <h1 className="page-title">Reflexão mensal</h1>
          <p className="page-subtitle">
            Reserve um momento no fim do mês para revisar aprendizados, vitórias e próximos passos.
          </p>
        </div>

        <button type="button" className="btn btn-sm" onClick={() => setShowDefaultsModal(true)}>
          <Settings2 size={14} /> Perguntas padrão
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

        <div className="flex-row flex-wrap">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setMonthKey(getCurrentMonthKey())}
          >
            Mês atual
          </button>
          {existingMonths.length > 0 && (
            <select
              className="select"
              style={{ width: 175, padding: '5px 8px', fontSize: '0.84rem' }}
              value={existingMonths.includes(monthKey) ? monthKey : ''}
              onChange={(e) => {
                if (e.target.value) setMonthKey(e.target.value);
              }}
            >
              <option value="">Meses salvos ({existingMonths.length})</option>
              {existingMonths.map((mk) => (
                <option key={mk} value={mk}>
                  {formatMonthKeyLabel(mk)}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Conteúdo da reflexão do mês */}
      {!reflection ? (
        <div className="empty-state stack-md" style={{ alignItems: 'center', padding: 40 }}>
          <div>
            <h3 style={{ margin: 0 }}>{formatMonthKeyLabel(monthKey)}</h3>
            <p className="muted" style={{ marginTop: 6 }}>
              Nenhuma reflexão criada para este mês ainda.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => createReflectionForMonth(monthKey)}
          >
            <Plus size={15} /> Iniciar reflexão deste mês
          </button>
        </div>
      ) : (
        <div className="stack-md">
          {reflection.questions.map((q) => (
            <div key={q.id} className="card stack-sm">
              <div className="flex-between">
                <input
                  className="table-cell-input"
                  style={{ fontWeight: 700, fontSize: '1rem' }}
                  value={q.prompt}
                  onChange={(e) =>
                    updateQuestions(
                      reflection.questions.map((item) =>
                        item.id === q.id ? { ...item, prompt: e.target.value } : item
                      )
                    )
                  }
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  onClick={() => deleteQuestion(q.id)}
                  title="Remover pergunta"
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <textarea
                className="textarea"
                rows={4}
                placeholder="Escreva sua reflexão..."
                value={q.answer}
                onChange={(e) =>
                  updateQuestions(
                    reflection.questions.map((item) =>
                      item.id === q.id ? { ...item, answer: e.target.value } : item
                    )
                  )
                }
              />
            </div>
          ))}

          <div className="flex-between flex-wrap">
            <button type="button" className="btn btn-primary btn-sm" onClick={addQuestion}>
              <Plus size={14} /> Adicionar pergunta neste mês
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={deleteMonthReflection}>
              <Trash2 size={14} /> Excluir reflexão deste mês
            </button>
          </div>
        </div>
      )}

      {/* Modal para editar o modelo de perguntas padrão */}
      {showDefaultsModal && (
        <div className="modal-backdrop" onClick={() => setShowDefaultsModal(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="flex-between" style={{ marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Perguntas padrão (novos meses)</h3>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setShowDefaultsModal(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="stack-sm" style={{ marginBottom: 14 }}>
              {data.defaultReflectionPrompts.map((prompt, idx) => (
                <div key={idx} className="flex-row">
                  <input
                    className="input"
                    value={prompt}
                    onChange={(e) =>
                      updateData((prev) => ({
                        ...prev,
                        defaultReflectionPrompts: prev.defaultReflectionPrompts.map((p, i) =>
                          i === idx ? e.target.value : p
                        ),
                      }))
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-icon btn-danger"
                    onClick={() =>
                      updateData((prev) => ({
                        ...prev,
                        defaultReflectionPrompts: prev.defaultReflectionPrompts.filter(
                          (_, i) => i !== idx
                        ),
                      }))
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex-row">
              <input
                className="input"
                placeholder="Nova pergunta padrão..."
                value={newDefaultPrompt}
                onChange={(e) => setNewDefaultPrompt(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const trimmed = newDefaultPrompt.trim();
                  if (!trimmed) return;
                  updateData((prev) => ({
                    ...prev,
                    defaultReflectionPrompts: [...prev.defaultReflectionPrompts, trimmed],
                  }));
                  setNewDefaultPrompt('');
                }}
              >
                <Plus size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
