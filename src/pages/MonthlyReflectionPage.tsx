import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, RotateCcw, Settings2, Trash2, X } from 'lucide-react';
import { createEntityId } from '../config/appInfo';
import { MoodEnergyChart } from '../components/life/MoodEnergyChart';
import { listDiaryEntries } from '../services/diaryService';
import {
  DEFAULT_REFLECTION_PROMPTS,
  loadReflectionsAndPrompts,
  MONTHLY_REFLECTIONS_COLLECTION,
  saveDefaultReflectionPrompts,
  saveMonthlyReflection,
} from '../services/lifeService';
import { useApp } from '../store/AppContext';
import type { DiaryEntryEntity, MonthlyReflectionEntity, ReflectionQuestion } from '../types';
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

export const MonthlyReflectionPage: React.FC = () => {
  const { confirm, removeEntity, toast } = useApp();

  const [monthKey, setMonthKey] = useState<string>(getCurrentMonthKey());
  const [reflections, setReflections] = useState<MonthlyReflectionEntity[]>([]);
  const [defaultPrompts, setDefaultPrompts] = useState<string[]>(DEFAULT_REFLECTION_PROMPTS);
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntryEntity[]>([]);
  const [loading, setLoading] = useState(true);

  const [showDefaultsModal, setShowDefaultsModal] = useState(false);
  const [newDefaultPrompt, setNewDefaultPrompt] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([loadReflectionsAndPrompts(), listDiaryEntries()])
      .then(([refData, diaryList]) => {
        if (!active) return;
        setReflections(refData.reflections);
        setDefaultPrompts(refData.defaultPrompts);
        setDiaryEntries(diaryList);
      })
      .catch((err) => console.error('Erro ao carregar reflexão mensal:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!showDefaultsModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowDefaultsModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showDefaultsModal]);

  const currentReflection = useMemo(
    () => reflections.find((r) => r.monthKey === monthKey) || null,
    [reflections, monthKey]
  );

  // Filtra entradas do Diário do mês selecionado para o gráfico automático de Humor e Energia
  const monthDiaryEntries = useMemo(
    () => diaryEntries.filter((e) => e.date.startsWith(monthKey)),
    [diaryEntries, monthKey]
  );

  const createReflectionForMonth = async (targetMonth: string) => {
    const now = new Date().toISOString();
    const created = await saveMonthlyReflection({
      id: targetMonth,
      monthKey: targetMonth,
      questions: defaultPrompts.map((prompt) => ({
        id: createEntityId('rq'),
        prompt,
        answer: '',
      })),
      createdAt: now,
      updatedAt: now,
    });
    setReflections((prev) =>
      [created, ...prev.filter((r) => r.id !== created.id)].sort((a, b) =>
        b.monthKey.localeCompare(a.monthKey)
      )
    );
  };

  const updateQuestions = (nextQuestions: ReflectionQuestion[]) => {
    if (!currentReflection) return;
    const updated: MonthlyReflectionEntity = {
      ...currentReflection,
      questions: nextQuestions,
      updatedAt: new Date().toISOString(),
    };
    setReflections((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    saveMonthlyReflection(updated).catch((err) =>
      console.error('Erro ao salvar reflexão mensal:', err)
    );
  };

  const handleRemoveQuestion = async (qId: string, prompt: string) => {
    if (!currentReflection) return;
    const ok = await confirm({
      title: 'Remover pergunta?',
      description: `Remover "${prompt}" e sua resposta desta reflexão mensal?`,
      confirmLabel: 'Remover',
      danger: true,
    });
    if (!ok) return;
    updateQuestions(currentReflection.questions.filter((q) => q.id !== qId));
  };

  const handleDeleteReflection = async () => {
    if (!currentReflection) return;
    await removeEntity<MonthlyReflectionEntity>({
      collection: MONTHLY_REFLECTIONS_COLLECTION,
      id: currentReflection.id,
      label: `Reflexão de ${formatMonthKey(currentReflection.monthKey)}`,
      description: 'Todas as respostas registradas para este mês serão removidas.',
      onDeleted: () => {
        setReflections((prev) => prev.filter((r) => r.id !== currentReflection.id));
      },
    });
  };

  const persistDefaultPrompts = (next: string[]) => {
    setDefaultPrompts(next);
    saveDefaultReflectionPrompts(next).catch(() => {});
  };

  return (
    <div className="page-container narrow page-enter stack-md">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Reflexão mensal</h1>
          <p className="page-subtitle">
            Revise seu mês, acompanhe humor e energia do Diário e defina metas para o próximo ciclo.
          </p>
        </div>

        <button type="button" className="btn btn-sm" onClick={() => setShowDefaultsModal(true)}>
          <Settings2 size={14} /> Perguntas padrão
        </button>
      </div>

      {/* Navegação de meses */}
      <div className="card flex-between flex-wrap" style={{ padding: '12px 16px' }}>
        <div className="flex-row">
          <button
            type="button"
            className="btn btn-icon btn-sm"
            aria-label="Mês anterior"
            onClick={() => setMonthKey((m) => shiftMonthKey(m, -1))}
          >
            <ChevronLeft size={16} />
          </button>
          <strong style={{ minWidth: 175, textAlign: 'center', fontSize: '1.02rem' }}>
            {formatMonthKey(monthKey)}
          </strong>
          <button
            type="button"
            className="btn btn-icon btn-sm"
            aria-label="Próximo mês"
            onClick={() => setMonthKey((m) => shiftMonthKey(m, 1))}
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
          {reflections.length > 0 && (
            <select
              className="select"
              style={{ width: 178, padding: '5px 8px', fontSize: '0.83rem' }}
              value={reflections.some((r) => r.monthKey === monthKey) ? monthKey : ''}
              onChange={(e) => {
                if (e.target.value) setMonthKey(e.target.value);
              }}
            >
              <option value="">Meses salvos ({reflections.length})</option>
              {reflections.map((r) => (
                <option key={r.monthKey} value={r.monthKey}>
                  {formatMonthKey(r.monthKey)}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Gráfico automático de Humor e Energia do mês vindo do Diário */}
      <MoodEnergyChart
        entries={monthDiaryEntries}
        title={`Humor e Energia em ${formatMonthKey(monthKey)}`}
        emptyMessage={`Nenhum registro de humor ou energia encontrado no Diário em ${formatMonthKey(monthKey)}.`}
      />

      {/* Perguntas e respostas do mês */}
      {loading ? (
        <div className="placeholder-box" style={{ padding: 28 }}>
          <span className="muted">Carregando reflexão...</span>
        </div>
      ) : !currentReflection ? (
        <div className="placeholder-box stack-md" style={{ alignItems: 'center', padding: 38 }}>
          <div>
            <h3 style={{ margin: 0 }}>{formatMonthKey(monthKey)}</h3>
            <p className="muted" style={{ marginTop: 6 }}>
              Nenhuma reflexão iniciada para este mês ainda.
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
          {currentReflection.questions.map((q) => (
            <div key={q.id} className="card stack-sm">
              <div className="flex-between">
                <input
                  className="table-cell-input"
                  style={{ fontWeight: 700, fontSize: '1rem' }}
                  value={q.prompt}
                  onChange={(e) =>
                    updateQuestions(
                      currentReflection.questions.map((item) =>
                        item.id === q.id ? { ...item, prompt: e.target.value } : item
                      )
                    )
                  }
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  title="Remover pergunta"
                  onClick={() => handleRemoveQuestion(q.id, q.prompt)}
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
                    currentReflection.questions.map((item) =>
                      item.id === q.id ? { ...item, answer: e.target.value } : item
                    )
                  )
                }
              />
            </div>
          ))}

          <div className="flex-between flex-wrap">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() =>
                updateQuestions([
                  ...currentReflection.questions,
                  { id: createEntityId('rq'), prompt: 'Nova pergunta de reflexão', answer: '' },
                ])
              }
            >
              <Plus size={14} /> Adicionar pergunta neste mês
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={handleDeleteReflection}>
              <Trash2 size={14} /> Excluir reflexão deste mês
            </button>
          </div>
        </div>
      )}

      {/* Modal: editar perguntas padrão de futuros meses */}
      {showDefaultsModal && (
        <div className="modal-backdrop" onClick={() => setShowDefaultsModal(false)}>
          <div className="modal-box modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="flex-between" style={{ marginBottom: 14 }}>
              <h3 className="modal-title" style={{ margin: 0 }}>
                Perguntas padrão (novos meses)
              </h3>
              <div className="flex-row">
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    persistDefaultPrompts([...DEFAULT_REFLECTION_PROMPTS]);
                    toast('Perguntas padrão restauradas.', 'info');
                  }}
                >
                  <RotateCcw size={13} /> Padrão
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  onClick={() => setShowDefaultsModal(false)}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="stack-sm" style={{ marginBottom: 14 }}>
              {defaultPrompts.map((prompt, idx) => (
                <div key={idx} className="flex-row">
                  <input
                    className="input"
                    value={prompt}
                    onChange={(e) =>
                      persistDefaultPrompts(
                        defaultPrompts.map((p, i) => (i === idx ? e.target.value : p))
                      )
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-icon btn-danger"
                    onClick={() =>
                      persistDefaultPrompts(defaultPrompts.filter((_, i) => i !== idx))
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = newDefaultPrompt.trim();
                if (!trimmed) return;
                persistDefaultPrompts([...defaultPrompts, trimmed]);
                setNewDefaultPrompt('');
              }}
              className="flex-row"
            >
              <input
                className="input"
                placeholder="Nova pergunta padrão..."
                value={newDefaultPrompt}
                onChange={(e) => setNewDefaultPrompt(e.target.value)}
              />
              <button type="submit" className="btn btn-primary" aria-label="Adicionar">
                <Plus size={14} />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
