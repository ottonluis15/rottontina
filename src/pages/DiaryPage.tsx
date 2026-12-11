import { useSearchAnchor } from '../search/useSearchAnchor';
import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  Dices,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  Smile,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { createEntityId } from '../config/appInfo';
import { RichBlockEditor } from '../components/editor/RichBlockEditor';
import { CoverBanner } from '../components/media/CoverBanner';
import {
  createBlankDiaryEntry,
  DEFAULT_DIARY_PROMPTS,
  DIARY_COLLECTION,
  listDiaryEntries,
  loadDiaryPrompts,
  saveDiaryEntry,
  saveDiaryPrompts,
} from '../services/diaryService';
import { useApp } from '../store/AppContext';
import type { DiaryEntryEntity, Rating1To5 } from '../types';
import { getMonthLabelPt, getTodayIso } from '../utils/tableUtils';

const MOOD_SCALE: Array<{ value: Rating1To5; emoji: string; label: string }> = [
  { value: 1, emoji: '😣', label: 'Muito baixo' },
  { value: 2, emoji: '😕', label: 'Baixo' },
  { value: 3, emoji: '😐', label: 'Neutro' },
  { value: 4, emoji: '🙂', label: 'Bom' },
  { value: 5, emoji: '😄', label: 'Ótimo' },
];

const ENERGY_SCALE: Array<{ value: Rating1To5; label: string }> = [
  { value: 1, label: 'Exausto' },
  { value: 2, label: 'Cansado' },
  { value: 3, label: 'Ok' },
  { value: 4, label: 'Disposto' },
  { value: 5, label: 'No máximo' },
];

const WEEKDAY_NAMES_PT = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

function formatBrDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

function formatFullDiaryDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d);
  return `${WEEKDAY_NAMES_PT[dt.getDay()]}, ${d} de ${getMonthLabelPt(m - 1)} de ${y}`;
}

export const DiaryPage: React.FC = () => {
  const { removeEntity, toast, searchTarget } = useApp();
  const anchor = useSearchAnchor();
  const todayIso = getTodayIso();

  const [entries, setEntries] = useState<DiaryEntryEntity[]>([]);
  const [prompts, setPrompts] = useState<string[]>(DEFAULT_DIARY_PROMPTS);
  const [loading, setLoading] = useState(true);

  const [selectedDate, setSelectedDate] = useState<string>(searchTarget?.id ?? todayIso);
  const [search, setSearch] = useState('');

  // Prompt sorteado + modal de edição das perguntas
  const [suggestedPrompt, setSuggestedPrompt] = useState<string | null>(null);
  const [showPromptsModal, setShowPromptsModal] = useState(false);
  const [newPromptText, setNewPromptText] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([listDiaryEntries(), loadDiaryPrompts()])
      .then(([loadedEntries, loadedPrompts]) => {
        if (!active) return;
        if(searchTarget?.createToday && selectedDate===todayIso && !loadedEntries.some(e=>e.date===todayIso)){
          const blank=createBlankDiaryEntry(todayIso);
          setEntries([blank,...loadedEntries]);
          saveDiaryEntry(blank).catch(()=>toast('Falha ao criar a página de hoje.','warning'));
        }else setEntries(loadedEntries);
        setPrompts(loadedPrompts);
      })
      .catch((err) => console.error('Erro ao carregar diário:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!showPromptsModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowPromptsModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showPromptsModal]);

  const currentEntry = useMemo(
    () => entries.find((e) => e.date === selectedDate) || null,
    [entries, selectedDate]
  );

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((entry) => {
      const bodyText = entry.blocks.map((b) => b.html).join(' ').toLowerCase();
      return (
        entry.date.includes(q) ||
        formatBrDate(entry.date).includes(q) ||
        entry.title.toLowerCase().includes(q) ||
        bodyText.includes(q)
      );
    });
  }, [entries, search]);

  const ensureEntry = async (isoDate: string) => {
    const existing = entries.find((e) => e.date === isoDate);
    if (existing) {
      setSelectedDate(isoDate);
      return;
    }
    const created = await saveDiaryEntry(createBlankDiaryEntry(isoDate));
    setEntries((prev) => [created, ...prev].sort((a, b) => b.date.localeCompare(a.date)));
    setSelectedDate(isoDate);
  };

  const updateCurrentEntry = (patch: Partial<DiaryEntryEntity>) => {
    setEntries((prev) =>
      prev.map((entry) => {
        if (entry.date !== selectedDate) return entry;
        const updated: DiaryEntryEntity = {
          ...entry,
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        saveDiaryEntry(updated).catch((err) => console.error('Erro ao salvar diário:', err));
        return updated;
      })
    );
  };

  const handleDeleteCurrentEntry = async () => {
    if (!currentEntry) return;
    await removeEntity<DiaryEntryEntity>({
      collection: DIARY_COLLECTION,
      id: currentEntry.id,
      label: `Diário de ${formatBrDate(currentEntry.date)}`,
      description: 'Todo o texto, humor/energia e blocos desta página serão removidos.',
      onDeleted: () => {
        setEntries((prev) => prev.filter((e) => e.id !== currentEntry.id));
        setSuggestedPrompt(null);
      },
    });
  };

  // ---------- Perguntas guiadas ("Me dê uma pergunta") ----------

  const pickRandomPrompt = () => {
    if (prompts.length === 0) {
      toast('Adicione ao menos uma pergunta em "Editar perguntas".', 'warning');
      return;
    }
    const pool = prompts.length > 1 ? prompts.filter((p) => p !== suggestedPrompt) : prompts;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    setSuggestedPrompt(chosen);
  };

  const insertSuggestedPrompt = () => {
    if (!currentEntry || !suggestedPrompt) return;
    const nextBlocks = [
      ...currentEntry.blocks,
      { id: createEntityId('blk'), type: 'quote' as const, html: `<strong>${suggestedPrompt}</strong>` },
      { id: createEntityId('blk'), type: 'paragraph' as const, html: '' },
    ];
    updateCurrentEntry({ blocks: nextBlocks });
    setSuggestedPrompt(null);
    toast('Pergunta inserida na página do dia.', 'success');
  };

  const persistPrompts = (nextPrompts: string[]) => {
    setPrompts(nextPrompts);
    saveDiaryPrompts(nextPrompts).catch(() => {});
  };

  return (
    <div className="page-container wide page-enter stack-md">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Diário</h1>
          <p className="page-subtitle">
            Uma página por dia com humor, energia, perguntas guiadas e editor rico com imagens e GIFs locais.
          </p>
        </div>

        <div className="flex-row flex-wrap">
          <input
            type="date"
            className="input"
            style={{ width: 165 }}
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
          />
          <button type="button" className="btn btn-primary" onClick={() => ensureEntry(todayIso)}>
            <CalendarPlus size={15} /> Página de hoje
          </button>
        </div>
      </div>

      <div className="diary-layout">
        {/* Lista lateral de páginas por data */}
        <aside className="card stack-sm">
          <div className="search-input-wrap" style={{ width: '100%' }}>
            <Search size={14} className="muted" />
            <input
              className="search-inline-input"
              placeholder="Buscar no diário..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="diary-list">
            {loading ? (
              <div className="placeholder-box" style={{ padding: 14 }}>
                <span className="muted" style={{ fontSize: '0.84rem' }}>
                  Carregando páginas...
                </span>
              </div>
            ) : filteredEntries.length === 0 ? (
              <div className="placeholder-box" style={{ padding: 16 }}>
                <span className="muted" style={{ fontSize: '0.84rem' }}>
                  Nenhuma página encontrada. Clique em <strong>Página de hoje</strong> para começar.
                </span>
              </div>
            ) : (
              filteredEntries.map((entry) => {
                const moodObj = MOOD_SCALE.find((m) => m.value === entry.mood);
                return (
                  <button
                    key={entry.date}
                    type="button"
                    className={`diary-list-item ${selectedDate === entry.date ? 'active' : ''}`}
                    onClick={() => setSelectedDate(entry.date)}
                  >
                    <div className="flex-between" style={{ gap: 6 }}>
                      <span style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                        {formatBrDate(entry.date)}
                      </span>
                      <span style={{ fontSize: '0.82rem' }}>
                        {moodObj ? moodObj.emoji : ''}
                        {entry.energy ? ` ⚡${entry.energy}` : ''}
                      </span>
                    </div>
                    <div
                      className="muted nav-truncate"
                      style={{ fontSize: '0.8rem', marginTop: 2 }}
                    >
                      {entry.title || 'Sem título'}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Página do dia selecionado */}
        <section className="card stack-md" {...(currentEntry ? anchor(currentEntry.date) : {})}>
          {!currentEntry ? (
            <div className="placeholder-box stack-md" style={{ alignItems: 'center', padding: 42 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.2rem' }}>{formatFullDiaryDate(selectedDate)}</h2>
                <p className="muted" style={{ marginTop: 6 }}>
                  Ainda não existe uma página no diário para esta data.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => ensureEntry(selectedDate)}
              >
                <CalendarPlus size={16} /> Criar página para {formatBrDate(selectedDate)}
              </button>
            </div>
          ) : (
            <>
              {/* Cabeçalho da data + ações */}
              <div className="flex-between flex-wrap">
                <span className="muted" style={{ fontSize: '0.88rem', fontWeight: 600 }}>
                  {formatFullDiaryDate(currentEntry.date)}
                </span>
                <div className="flex-row flex-wrap">
                  <button type="button" className="btn btn-sm" onClick={pickRandomPrompt}>
                    <Sparkles size={14} style={{ color: 'var(--accent)' }} /> Me dê uma pergunta
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    title="Editar perguntas guiadas"
                    onClick={() => setShowPromptsModal(true)}
                  >
                    <Settings2 size={14} /> Perguntas
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={handleDeleteCurrentEntry}
                  >
                    <Trash2 size={14} /> Excluir página
                  </button>
                </div>
              </div>

              {/* Registro de Humor (1-5) e Energia (1-5) com 1 clique */}
              <div className="diary-vitals-bar">
                <div className="diary-vital-group">
                  <span className="diary-vital-label">
                    <Smile size={14} /> Humor
                  </span>
                  <div className="flex-row" style={{ gap: 5 }}>
                    {MOOD_SCALE.map((item) => {
                      const active = currentEntry.mood === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button"
                          className={`rating-btn ${active ? 'active' : ''}`}
                          title={`${item.value} — ${item.label}`}
                          onClick={() =>
                            updateCurrentEntry({
                              mood: active ? null : item.value,
                            })
                          }
                        >
                          <span>{item.emoji}</span>
                          <span className="rating-num">{item.value}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="diary-vital-group">
                  <span className="diary-vital-label">
                    <Zap size={14} style={{ color: '#f59e0b' }} /> Energia
                  </span>
                  <div className="flex-row" style={{ gap: 5 }}>
                    {ENERGY_SCALE.map((item) => {
                      const active = currentEntry.energy === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button"
                          className={`rating-btn energy ${active ? 'active' : ''}`}
                          title={`${item.value} — ${item.label}`}
                          onClick={() =>
                            updateCurrentEntry({
                              energy: active ? null : item.value,
                            })
                          }
                        >
                          <Zap size={12} />
                          <span className="rating-num">{item.value}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Cartão da pergunta guiada sorteada */}
              {suggestedPrompt && (
                <div className="diary-prompt-card flex-between flex-wrap">
                  <div className="flex-row" style={{ flex: 1, minWidth: 200 }}>
                    <Sparkles size={16} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                    <span style={{ fontWeight: 600 }}>{suggestedPrompt}</span>
                  </div>
                  <div className="flex-row">
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={insertSuggestedPrompt}
                    >
                      Inserir na página
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      title="Sortear outra pergunta"
                      onClick={pickRandomPrompt}
                    >
                      <Dices size={14} /> Outra
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      aria-label="Fechar sugestão"
                      onClick={() => setSuggestedPrompt(null)}
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              )}

              {/* Capa opcional (imagem/GIF local) */}
              <CoverBanner
                mediaId={currentEntry.coverImageId}
                onChangeMedia={(nextId) => updateCurrentEntry({ coverImageId: nextId })}
              />

              {/* Título do dia */}
              <input
                className="table-cell-input"
                style={{ fontSize: '1.48rem', fontWeight: 700 }}
                placeholder="Título do dia (opcional)..."
                value={currentEntry.title}
                onChange={(e) => updateCurrentEntry({ title: e.target.value })}
              />

              {/* Editor de texto rico em blocos com imagens e GIFs locais */}
              <RichBlockEditor
                blocks={currentEntry.blocks}
                onChange={(nextBlocks) => updateCurrentEntry({ blocks: nextBlocks })}
                placeholder="Como foi o seu dia? Escreva livremente ou cole imagens/GIFs com Ctrl+V..."
              />
            </>
          )}
        </section>
      </div>

      {/* Modal: Editar perguntas guiadas do Diário */}
      {showPromptsModal && (
        <div className="modal-backdrop" onClick={() => setShowPromptsModal(false)}>
          <div className="modal-box modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="flex-between" style={{ marginBottom: 14 }}>
              <h3 className="modal-title" style={{ margin: 0 }}>
                Perguntas guiadas do Diário
              </h3>
              <div className="flex-row">
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    persistPrompts([...DEFAULT_DIARY_PROMPTS]);
                    toast('Perguntas padrão restauradas.', 'info');
                  }}
                >
                  <RotateCcw size={13} /> Restaurar padrão
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  onClick={() => setShowPromptsModal(false)}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="stack-sm" style={{ marginBottom: 14 }}>
              {prompts.map((prompt, idx) => (
                <div key={idx} className="flex-row">
                  <input
                    className="input"
                    value={prompt}
                    onChange={(e) =>
                      persistPrompts(prompts.map((p, i) => (i === idx ? e.target.value : p)))
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-icon btn-danger"
                    title="Remover pergunta"
                    onClick={() => persistPrompts(prompts.filter((_, i) => i !== idx))}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = newPromptText.trim();
                if (!trimmed) return;
                persistPrompts([...prompts, trimmed]);
                setNewPromptText('');
              }}
              className="flex-row"
            >
              <input
                className="input"
                placeholder="Adicionar nova pergunta guiada..."
                value={newPromptText}
                onChange={(e) => setNewPromptText(e.target.value)}
              />
              <button type="submit" className="btn btn-primary" aria-label="Adicionar pergunta">
                <Plus size={14} />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
