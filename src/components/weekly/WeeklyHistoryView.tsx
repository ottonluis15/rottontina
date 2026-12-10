import { useApp } from '../../store/AppContext';
import { useSearchAnchor } from '../../search/useSearchAnchor';
import React, { useState } from 'react';
import { Archive, CheckCircle2, ChevronDown, ChevronUp, Circle, Repeat, Trash2 } from 'lucide-react';
import type { WeeklyArchiveEntity } from '../../types';
import { formatDateTimeBr, WEEK_DAYS } from '../../utils/weekUtils';

interface WeeklyHistoryViewProps {
  archives: WeeklyArchiveEntity[];
  onDeleteArchive: (archive: WeeklyArchiveEntity) => Promise<void>;
}

/** Tela de histórico das semanas arquivadas */
export const WeeklyHistoryView: React.FC<WeeklyHistoryViewProps> = ({
  archives,
  onDeleteArchive,
}) => {
  const { searchTarget } = useApp();
  const anchor = useSearchAnchor();
  const [expandedId, setExpandedId] = useState<string | null>(searchTarget?.archiveId ?? archives[0]?.id ?? null);

  if (archives.length === 0) {
    return (
      <div className="placeholder-box stack-sm" style={{ alignItems: 'center' }}>
        <Archive size={28} className="muted" />
        <strong style={{ fontSize: '1.02rem' }}>Nenhuma semana arquivada ainda</strong>
        <p className="muted" style={{ margin: 0, maxWidth: 440, fontSize: '0.88rem' }}>
          Quando terminar sua semana no Planejamento semanal, clique em{' '}
          <strong>Arquivar semana</strong> para salvar o registro aqui no histórico.
        </p>
      </div>
    );
  }

  return (
    <div className="stack-md">
      {archives.map((archive) => {
        const pct =
          archive.totalTasks > 0
            ? Math.round((archive.completedTasks / archive.totalTasks) * 100)
            : 0;
        const isOpen = expandedId === archive.id;

        return (
          <div key={archive.id} className="card stack-md">
            <div className="flex-between flex-wrap">
              <div
                style={{ cursor: 'pointer', flex: 1, minWidth: 220 }}
                onClick={() => setExpandedId(isOpen ? null : archive.id)}
              >
                <div className="flex-row flex-wrap" style={{ gap: 10 }}>
                  <strong style={{ fontSize: '1.04rem' }}>Semana {archive.rangeLabel}</strong>
                  <span className="stage-badge">
                    {archive.completedTasks}/{archive.totalTasks} concluídas ({pct}%)
                  </span>
                </div>
                <div className="muted" style={{ fontSize: '0.8rem', marginTop: 3 }}>
                  Arquivada em {formatDateTimeBr(archive.archivedAt)}
                </div>
              </div>

              <div className="flex-row">
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => setExpandedId(isOpen ? null : archive.id)}
                >
                  {isOpen ? (
                    <>
                      <ChevronUp size={15} /> Recolher
                    </>
                  ) : (
                    <>
                      <ChevronDown size={15} /> Ver tarefas
                    </>
                  )}
                </button>
                <button
                  type="button"
                  className="btn btn-icon btn-danger"
                  title="Excluir semana do histórico"
                  onClick={() => onDeleteArchive(archive)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${pct}%` }} />
            </div>

            {isOpen && (
              <div className="archive-days-grid">
                {WEEK_DAYS.map((day) => {
                  const dayTasks = archive.tasks.filter((t) => t.day === day.key);
                  return (
                    <div key={day.key} className="archive-day-card">
                      <div className="archive-day-title">{day.label}</div>
                      {dayTasks.length === 0 ? (
                        <span className="muted" style={{ fontSize: '0.8rem' }}>
                          Sem tarefas
                        </span>
                      ) : (
                        <div className="stack-sm" style={{ gap: 5 }}>
                          {dayTasks.map((t) => (
                            <div
                              key={t.id}
                              {...(archive.id === searchTarget?.archiveId ? anchor(t.id) : {})}
                              className="flex-row"
                              style={{
                                alignItems: 'flex-start',
                                fontSize: '0.84rem',
                                opacity: t.done ? 0.65 : 1,
                              }}
                            >
                              {t.done ? (
                                <CheckCircle2
                                  size={14}
                                  style={{ color: 'var(--success)', marginTop: 3, flexShrink: 0 }}
                                />
                              ) : (
                                <Circle
                                  size={14}
                                  className="muted"
                                  style={{ marginTop: 3, flexShrink: 0 }}
                                />
                              )}
                              <span
                                style={{
                                  flex: 1,
                                  textDecoration: t.done ? 'line-through' : 'none',
                                }}
                              >
                                {t.text}
                              </span>
                              {t.wasRecurring && (
                                <span title="Tarefa recorrente">
                                  <Repeat size={11} className="muted" />
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
