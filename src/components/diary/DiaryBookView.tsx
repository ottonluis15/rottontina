import React, { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  BookOpen,
  Droplets,
  Edit3,
  Hash,
  Moon,
  Zap,
} from 'lucide-react';
import { LazyMediaImage } from '../media/LazyMediaImage';
import type { ContentBlock, DiaryEntryEntity, Rating1To5 } from '../../types';
import { formatSleepHours, formatWaterLiters } from '../../utils/diaryUtils';
import { getMonthLabelPt } from '../../utils/tableUtils';

interface DiaryBookViewProps {
  entries: DiaryEntryEntity[];
  initialMonthKey: string; // YYYY-MM
  onOpenInEditor: (dateIso: string) => void;
}

const MOOD_EMOJI: Record<Rating1To5, string> = {
  1: '😣',
  2: '😕',
  3: '😐',
  4: '🙂',
  5: '😄',
};

const WEEKDAY_PT = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

function formatFullDatePt(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d);
  return `${WEEKDAY_PT[dt.getDay()]}, ${d} de ${getMonthLabelPt(m - 1)} de ${y}`;
}

function stripBlockHtml(html: string): string {
  if (!html) return '';
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html.replace(/<br\s*\/?>/gi, '\n'), 'text/html');
    return (doc.body.textContent || '').trim();
  }
  return html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').trim();
}

const BookBlockRenderer: React.FC<{ block: ContentBlock }> = ({ block }) => {
  if (block.type === 'divider') {
    return <hr className="diary-book-divider" />;
  }

  if (block.type === 'image') {
    if (!block.mediaId) return null;
    return (
      <figure className="diary-book-figure">
        <LazyMediaImage
          mediaId={block.mediaId}
          alt={block.caption || 'Imagem do Diário'}
          className="diary-book-image"
        />
        {block.caption && <figcaption className="muted">{block.caption}</figcaption>}
      </figure>
    );
  }

  const text = stripBlockHtml(block.html);
  if (!text) return null;

  switch (block.type) {
    case 'heading1':
      return <h3 className="diary-book-h1">{text}</h3>;
    case 'heading2':
      return <h4 className="diary-book-h2">{text}</h4>;
    case 'heading3':
      return <h5 className="diary-book-h3">{text}</h5>;
    case 'quote':
      return <blockquote className="diary-book-quote">{text}</blockquote>;
    case 'bullet':
      return <div className="diary-book-bullet">• {text}</div>;
    case 'todo':
      return (
        <div className={`diary-book-todo ${block.checked ? 'is-done' : ''}`}>
          <span>{block.checked ? '☑' : '☐'}</span>
          <span>{text}</span>
        </div>
      );
    default:
      return <p className="diary-book-paragraph">{text}</p>;
  }
};

/**
 * Modo Leitura / Livro do Diário:
 * exibe as páginas em leitura contínua sem caixas de edição, por mês, ano ou filtro ativo.
 */
export const DiaryBookView: React.FC<DiaryBookViewProps> = ({
  entries,
  initialMonthKey,
  onOpenInEditor,
}) => {
  const [scope, setScope] = useState<'month' | 'year' | 'all'>('month');
  const [monthKey, setMonthKey] = useState(initialMonthKey);
  const [year, setYear] = useState(initialMonthKey.slice(0, 4));
  const [chronological, setChronological] = useState(true);

  const visibleEntries = useMemo(() => {
    const filtered = entries.filter((entry) => {
      if (scope === 'month') return entry.date.startsWith(`${monthKey}-`);
      if (scope === 'year') return entry.date.startsWith(`${year}-`);
      return true;
    });
    return [...filtered].sort((a, b) =>
      chronological ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)
    );
  }, [entries, scope, monthKey, year, chronological]);

  return (
    <div className="stack-lg">
      {/* Barra de controle do Modo Livro */}
      <div className="card flex-between flex-wrap" style={{ padding: '12px 16px', gap: 10 }}>
        <div className="flex-row flex-wrap" style={{ gap: 8 }}>
          <div className="segmented-control" role="group" aria-label="Período de leitura">
            <button
              type="button"
              className={`segmented-btn ${scope === 'month' ? 'active' : ''}`}
              onClick={() => setScope('month')}
            >
              Mês
            </button>
            <button
              type="button"
              className={`segmented-btn ${scope === 'year' ? 'active' : ''}`}
              onClick={() => setScope('year')}
            >
              Ano
            </button>
            <button
              type="button"
              className={`segmented-btn ${scope === 'all' ? 'active' : ''}`}
              onClick={() => setScope('all')}
            >
              Todas ({entries.length})
            </button>
          </div>

          {scope === 'month' && (
            <input
              type="month"
              className="input"
              style={{ width: 170 }}
              value={monthKey}
              onChange={(e) => {
                if (e.target.value) setMonthKey(e.target.value);
              }}
            />
          )}
          {scope === 'year' && (
            <input
              type="number"
              min={2000}
              max={2100}
              className="input"
              style={{ width: 106 }}
              value={year}
              onChange={(e) => setYear(e.target.value)}
            />
          )}
        </div>

        <div className="flex-row" style={{ gap: 8 }}>
          <span className="muted" style={{ fontSize: '0.82rem' }}>
            {visibleEntries.length} {visibleEntries.length === 1 ? 'página' : 'páginas'}
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setChronological((c) => !c)}
            title="Alternar ordem cronológica"
          >
            <ArrowDownUp size={13} />
            {chronological ? 'Cronológica (antigas → novas)' : 'Mais recentes primeiro'}
          </button>
        </div>
      </div>

      {/* Páginas em formato contínuo de livro */}
      {visibleEntries.length === 0 ? (
        <div className="placeholder-box" style={{ padding: 40 }}>
          <BookOpen size={28} className="muted" style={{ marginBottom: 8 }} />
          <div style={{ fontWeight: 600 }}>Nenhuma página neste período</div>
          <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.85rem' }}>
            Altere o mês/ano acima ou selecione <strong>Todas</strong> para reler seus registros.
          </p>
        </div>
      ) : (
        <div className="diary-book-container stack-lg">
          {visibleEntries.map((entry) => {
            const hasSleep = entry.sleepHours !== null && entry.sleepHours !== undefined;
            const hasWater = entry.waterLiters !== null && entry.waterLiters !== undefined;
            const tags = entry.tags || [];

            return (
              <article key={entry.id} className="diary-book-chapter">
                <header className="diary-book-chapter-header">
                  <div className="flex-between flex-wrap" style={{ gap: 8 }}>
                    <span className="diary-book-date">{formatFullDatePt(entry.date)}</span>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => onOpenInEditor(entry.date)}
                    >
                      <Edit3 size={13} /> Editar
                    </button>
                  </div>

                  {entry.title.trim() && (
                    <h2 className="diary-book-title">{entry.title.trim()}</h2>
                  )}

                  {(entry.mood !== null ||
                    entry.energy !== null ||
                    hasSleep ||
                    hasWater ||
                    tags.length > 0) && (
                    <div className="flex-row flex-wrap" style={{ gap: 6, marginTop: 8 }}>
                      {entry.mood !== null && (
                        <span className="diary-book-pill">
                          {MOOD_EMOJI[entry.mood]} Humor {entry.mood}/5
                        </span>
                      )}
                      {entry.energy !== null && (
                        <span className="diary-book-pill">
                          <Zap size={12} style={{ color: '#f59e0b' }} /> Energia {entry.energy}/5
                        </span>
                      )}
                      {hasSleep && (
                        <span className="diary-book-pill">
                          <Moon size={12} style={{ color: '#60a5fa' }} /> Sono{' '}
                          {formatSleepHours(entry.sleepHours)}
                        </span>
                      )}
                      {hasWater && (
                        <span className="diary-book-pill">
                          <Droplets size={12} style={{ color: '#06b6d4' }} /> Água{' '}
                          {formatWaterLiters(entry.waterLiters)}
                        </span>
                      )}
                      {tags.map((tag) => (
                        <span key={tag} className="diary-tag-pill">
                          <Hash size={11} />
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </header>

                {entry.coverImageId && (
                  <LazyMediaImage
                    mediaId={entry.coverImageId}
                    alt="Capa do dia"
                    className="diary-book-cover"
                  />
                )}

                <div className="diary-book-body">
                  {entry.blocks.map((block) => (
                    <BookBlockRenderer key={block.id} block={block} />
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
