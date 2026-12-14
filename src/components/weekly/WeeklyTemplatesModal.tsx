import React, { useEffect, useState } from 'react';
import { CopyPlus, LayoutTemplate, Play, Trash2, X } from 'lucide-react';
import type { WeeklyTaskEntity, WeeklyTemplateEntity } from '../../types';
import { WEEK_DAYS } from '../../utils/weekUtils';

interface WeeklyTemplatesModalProps {
  open: boolean;
  weekRangeLabel: string;
  currentTasks: WeeklyTaskEntity[];
  templates: WeeklyTemplateEntity[];
  onClose: () => void;
  onSaveCurrentAsTemplate: (name: string) => Promise<void>;
  onApplyTemplate: (template: WeeklyTemplateEntity) => Promise<void>;
  onDeleteTemplate: (template: WeeklyTemplateEntity) => Promise<void>;
}

/**
 * Modal de Templates de Planejamento semanal:
 * permite salvar a semana atual como modelo (ex.: "Semana de provas") e aplicar em 1 clique.
 */
export const WeeklyTemplatesModal: React.FC<WeeklyTemplatesModalProps> = ({
  open,
  weekRangeLabel,
  currentTasks,
  templates,
  onClose,
  onSaveCurrentAsTemplate,
  onApplyTemplate,
  onDeleteTemplate,
}) => {
  const [templateName, setTemplateName] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = templateName.trim();
    if (!trimmed || currentTasks.length === 0) return;
    setBusy(true);
    try {
      await onSaveCurrentAsTemplate(trimmed);
      setTemplateName('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Templates de semana"
      onClick={onClose}
    >
      <div className="modal-box modal-wide stack-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex-between">
          <div className="flex-row" style={{ gap: 8 }}>
            <LayoutTemplate size={18} style={{ color: 'var(--accent)' }} />
            <div>
              <h3 className="modal-title" style={{ margin: 0 }}>
                Templates de planejamento semanal
              </h3>
              <span className="muted" style={{ fontSize: '0.78rem' }}>
                Semana ativa: {weekRangeLabel}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Fechar templates"
          >
            <X size={16} />
          </button>
        </div>

        {/* Salvar semana atual como novo template */}
        <form className="card stack-sm" style={{ padding: 12 }} onSubmit={handleSave}>
          <label className="field-label" htmlFor="weekly-tpl-name" style={{ marginBottom: 2 }}>
            Salvar tarefas desta semana ({currentTasks.length}) como novo template
          </label>
          <div className="flex-row flex-wrap" style={{ gap: 8 }}>
            <input
              id="weekly-tpl-name"
              type="text"
              className="input"
              style={{ flex: 1, minWidth: 200 }}
              placeholder="Ex.: Semana normal, Semana de provas, Férias..."
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={busy || !templateName.trim() || currentTasks.length === 0}
            >
              <CopyPlus size={14} /> Salvar template
            </button>
          </div>
          {currentTasks.length === 0 && (
            <span className="muted" style={{ fontSize: '0.76rem' }}>
              Adicione ao menos uma tarefa nesta semana para poder salvá-la como modelo.
            </span>
          )}
        </form>

        {/* Lista de templates salvos */}
        <div className="stack-sm">
          <strong style={{ fontSize: '0.9rem' }}>Templates salvos ({templates.length})</strong>

          {templates.length === 0 ? (
            <div className="placeholder-box" style={{ padding: 24 }}>
              <span className="muted" style={{ fontSize: '0.84rem' }}>
                Nenhum template semanal salvo ainda. Monte sua semana ideal e salve acima!
              </span>
            </div>
          ) : (
            templates.map((tpl) => {
              const daysSummary = Array.from(new Set(tpl.tasks.map((t) => t.day)))
                .map((d) => WEEK_DAYS.find((wd) => wd.key === d)?.short || d)
                .join(', ');

              return (
                <div key={tpl.id} className="trash-item-row">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="flex-row flex-wrap" style={{ gap: 6 }}>
                      <strong>{tpl.name}</strong>
                      <span className="stage-badge">
                        {tpl.tasks.length} {tpl.tasks.length === 1 ? 'tarefa' : 'tarefas'}
                      </span>
                    </div>
                    <div className="muted" style={{ fontSize: '0.77rem', marginTop: 2 }}>
                      Dias: {daysSummary || '—'}
                    </div>
                  </div>

                  <div className="flex-row" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await onApplyTemplate(tpl);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      <Play size={13} /> Aplicar nesta semana
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => onDeleteTemplate(tpl)}
                      title="Excluir template"
                      aria-label={`Excluir template ${tpl.name}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
