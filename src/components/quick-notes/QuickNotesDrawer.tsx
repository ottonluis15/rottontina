import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  CalendarPlus,
  Pin,
  Plus,
  ShoppingCart,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import {
  addQuickNote,
  convertNoteToDiaryBlock,
  convertNoteToShoppingItem,
  convertNoteToUpcomingItem,
  convertNoteToWeeklyTask,
  listQuickNotes,
  QUICK_NOTES_COLLECTION,
  togglePinQuickNote,
} from '../../services/quickNotesService';
import { useApp } from '../../store/AppContext';
import type { QuickNoteEntity } from '../../types';

function formatShortTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Inbox / Notas Rápidas (Ctrl+N ou botão na barra superior):
 * captura ideias em segundos e converte com 1 clique para Tarefa de hoje,
 * "O que vem por aí", Lista de compras ou Diário de hoje.
 */
export const QuickNotesDrawer: React.FC = () => {
  const {
    quickNotesOpen,
    setQuickNotesOpen,
    isDiaryLocked,
    removeEntity,
    bumpDataRevision,
    toast,
  } = useApp();

  const [notes, setNotes] = useState<QuickNoteEntity[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!quickNotesOpen) return;
    let active = true;
    setLoading(true);
    listQuickNotes()
      .then((list) => {
        if (active) setNotes(list);
      })
      .catch((err) => console.error('Erro ao carregar notas rápidas:', err))
      .finally(() => {
        if (active) setLoading(false);
      });

    window.setTimeout(() => inputRef.current?.focus(), 40);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuickNotesOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [quickNotesOpen, setQuickNotesOpen]);

  if (!quickNotesOpen) return null;

  const handleCreate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    const saved = await addQuickNote(trimmed);
    setNotes((prev) => {
      const pinned = prev.filter((n) => n.pinned);
      const unpinned = prev.filter((n) => !n.pinned);
      return [...pinned, saved, ...unpinned];
    });
    setDraft('');
    inputRef.current?.focus();
  };

  const handleTogglePin = async (note: QuickNoteEntity) => {
    await togglePinQuickNote(note);
    const refreshed = await listQuickNotes();
    setNotes(refreshed);
  };

  const handleConvert = async (
    note: QuickNoteEntity,
    target: 'weekly' | 'upcoming' | 'shopping' | 'diary'
  ) => {
    try {
      if (target === 'weekly') {
        await convertNoteToWeeklyTask(note);
        toast('Nota enviada para as tarefas de hoje no Planejamento semanal.', 'success');
      } else if (target === 'upcoming') {
        await convertNoteToUpcomingItem(note);
        toast('Nota adicionada em "O que vem por aí".', 'success');
      } else if (target === 'shopping') {
        await convertNoteToShoppingItem(note);
        toast('Nota adicionada à Lista de compras.', 'success');
      } else if (target === 'diary') {
        if (isDiaryLocked) {
          toast('Desbloqueie o Diário antes de enviar notas para ele.', 'warning');
          return;
        }
        await convertNoteToDiaryBlock(note);
        toast('Nota adicionada à página de hoje do Diário.', 'success');
      }
      setNotes((prev) => prev.filter((n) => n.id !== note.id));
      bumpDataRevision();
    } catch (err) {
      toast(
        err instanceof Error ? err.message : 'Não foi possível converter esta nota.',
        'danger'
      );
    }
  };

  const handleDelete = async (note: QuickNoteEntity) => {
    const label = note.text.length > 42 ? `${note.text.slice(0, 42)}…` : note.text;
    await removeEntity<QuickNoteEntity>({
      collection: QUICK_NOTES_COLLECTION,
      id: note.id,
      label,
      onDeleted: () => {
        setNotes((prev) => prev.filter((n) => n.id !== note.id));
      },
    });
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Inbox — Notas rápidas"
      onClick={() => setQuickNotesOpen(false)}
    >
      <div
        className="modal-box modal-wide stack-md quick-notes-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex-between">
          <div className="flex-row" style={{ gap: 8 }}>
            <StickyNote size={18} style={{ color: 'var(--accent)' }} />
            <div>
              <h3 className="modal-title" style={{ margin: 0 }}>
                Inbox / Notas rápidas
              </h3>
              <span className="muted" style={{ fontSize: '0.78rem' }}>
                Capture ideias com <code>Ctrl+N</code> e envie para qualquer seção em 1 clique.
              </span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={() => setQuickNotesOpen(false)}
            aria-label="Fechar notas rápidas"
          >
            <X size={16} />
          </button>
        </div>

        {/* Captura instantânea */}
        <form className="stack-sm" onSubmit={handleCreate}>
          <textarea
            ref={inputRef}
            className="input quick-note-textarea"
            rows={2}
            placeholder="Anote uma ideia, tarefa, compra ou lembrete... (Enter para salvar, Shift+Enter para nova linha)"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleCreate();
              }
            }}
          />
          <div className="flex-between">
            <span className="muted" style={{ fontSize: '0.76rem' }}>
              {notes.length} {notes.length === 1 ? 'nota na Inbox' : 'notas na Inbox'}
            </span>
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={!draft.trim()}
            >
              <Plus size={14} /> Capturar nota
            </button>
          </div>
        </form>

        {/* Lista de notas com ações de conversão */}
        <div className="quick-notes-list stack-sm">
          {loading ? (
            <div className="placeholder-box" style={{ padding: 20 }}>
              <span className="muted">Carregando Inbox...</span>
            </div>
          ) : notes.length === 0 ? (
            <div className="placeholder-box" style={{ padding: 24 }}>
              <span className="muted" style={{ fontSize: '0.85rem' }}>
                Sua Inbox está limpa! Capture qualquer ideia acima para organizar depois.
              </span>
            </div>
          ) : (
            notes.map((note) => (
              <div
                key={note.id}
                className={`quick-note-item ${note.pinned ? 'is-pinned' : ''}`}
              >
                <div className="flex-between" style={{ alignItems: 'flex-start', gap: 8 }}>
                  <div className="quick-note-text">{note.text}</div>
                  <div className="flex-row" style={{ gap: 2, flexShrink: 0 }}>
                    <button
                      type="button"
                      className={`btn btn-ghost btn-icon ${note.pinned ? 'is-active-tool' : ''}`}
                      style={{ width: 26, height: 26 }}
                      onClick={() => handleTogglePin(note)}
                      title={note.pinned ? 'Desafixar nota' : 'Fixar no topo'}
                      aria-label={note.pinned ? 'Desafixar nota' : 'Fixar nota'}
                    >
                      <Pin size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      style={{ width: 26, height: 26 }}
                      onClick={() => handleDelete(note)}
                      title="Excluir nota"
                      aria-label="Excluir nota"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div className="flex-between flex-wrap" style={{ marginTop: 8, gap: 6 }}>
                  <span className="muted" style={{ fontSize: '0.73rem' }}>
                    {formatShortTime(note.createdAt)}
                  </span>

                  <div className="flex-row flex-wrap" style={{ gap: 5 }}>
                    <button
                      type="button"
                      className="quick-convert-chip"
                      onClick={() => handleConvert(note, 'weekly')}
                      title="Mover para tarefas de hoje no Planejamento semanal"
                    >
                      <CalendarDays size={12} /> Tarefa hoje
                    </button>
                    <button
                      type="button"
                      className="quick-convert-chip"
                      onClick={() => handleConvert(note, 'upcoming')}
                      title="Mover para O que vem por aí"
                    >
                      <CalendarPlus size={12} /> Vem por aí
                    </button>
                    <button
                      type="button"
                      className="quick-convert-chip"
                      onClick={() => handleConvert(note, 'shopping')}
                      title="Mover para a Lista de compras"
                    >
                      <ShoppingCart size={12} /> Compras
                    </button>
                    <button
                      type="button"
                      className="quick-convert-chip"
                      onClick={() => handleConvert(note, 'diary')}
                      disabled={isDiaryLocked}
                      title={
                        isDiaryLocked
                          ? 'Desbloqueie o Diário para enviar notas'
                          : 'Adicionar à página de hoje do Diário'
                      }
                    >
                      <BookOpen size={12} /> Diário
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
