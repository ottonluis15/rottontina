import React, { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { createId, getTodayIso } from '../data/defaults';
import { formatDatePtBr, formatFullDiaryDate } from '../utils/format';
import { CoverBanner } from '../components/CoverBanner';
import { RichBlockEditor } from '../components/RichBlockEditor';
import type { DiaryEntry } from '../types';

interface DiaryPageProps {
  initialDate?: string;
}

export const DiaryPage: React.FC<DiaryPageProps> = ({ initialDate }) => {
  const { data, updateData, confirm, toast } = useApp();
  const today = getTodayIso();
  const [selectedDate, setSelectedDate] = useState<string>(initialDate || today);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (initialDate) setSelectedDate(initialDate);
  }, [initialDate]);

  const sortedEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return Object.values(data.diary)
      .filter((entry) => {
        if (!q) return true;
        const bodyText = entry.blocks.map((b) => b.html).join(' ').toLowerCase();
        return (
          entry.date.includes(q) ||
          formatDatePtBr(entry.date).includes(q) ||
          entry.title.toLowerCase().includes(q) ||
          bodyText.includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.diary, search]);

  const currentEntry: DiaryEntry | undefined = data.diary[selectedDate];

  const ensureEntry = (isoDate: string) => {
    if (data.diary[isoDate]) {
      setSelectedDate(isoDate);
      return;
    }
    const newEntry: DiaryEntry = {
      id: isoDate,
      date: isoDate,
      title: '',
      coverImageId: null,
      blocks: [{ id: createId('blk'), type: 'paragraph', html: '' }],
      updatedAt: new Date().toISOString(),
    };
    updateData((prev) => ({
      ...prev,
      diary: { ...prev.diary, [isoDate]: newEntry },
    }));
    setSelectedDate(isoDate);
  };

  const updateCurrentEntry = (patch: Partial<DiaryEntry>) => {
    updateData((prev) => {
      const existing = prev.diary[selectedDate];
      if (!existing) return prev;
      return {
        ...prev,
        diary: {
          ...prev.diary,
          [selectedDate]: {
            ...existing,
            ...patch,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  };

  const deleteCurrentEntry = async () => {
    if (!currentEntry) return;
    const ok = await confirm({
      title: `Excluir página de ${formatDatePtBr(currentEntry.date)}`,
      description: 'Todo o texto e as imagens desta página do diário serão removidos.',
      confirmLabel: 'Excluir página',
      danger: true,
    });
    if (!ok) return;
    updateData((prev) => {
      const next = { ...prev.diary };
      delete next[currentEntry.date];
      return { ...prev, diary: next };
    });
    toast('Entrada do diário excluída.', 'info');
  };

  return (
    <div className="page-container wide">
      <div className="page-header">
        <div>
          <h1 className="page-title">Diário</h1>
          <p className="page-subtitle">
            Cada dia é uma página própria com editor de texto rico, imagens e GIFs salvos localmente.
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
          <button type="button" className="btn btn-primary" onClick={() => ensureEntry(today)}>
            <CalendarPlus size={15} /> Página de hoje
          </button>
        </div>
      </div>

      <div className="diary-layout">
        {/* Lista lateral de páginas por data */}
        <aside className="card stack-sm">
          <div className="flex-row">
            <Search size={15} className="muted" />
            <input
              className="input"
              style={{ padding: '6px 9px', fontSize: '0.86rem' }}
              placeholder="Buscar no diário..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="diary-list">
            {sortedEntries.length === 0 ? (
              <div className="empty-state" style={{ padding: 14, fontSize: '0.84rem' }}>
                Nenhuma página criada ainda. Clique em "Página de hoje" para começar.
              </div>
            ) : (
              sortedEntries.map((entry) => (
                <button
                  key={entry.date}
                  type="button"
                  className={`diary-list-item ${selectedDate === entry.date ? 'active' : ''}`}
                  onClick={() => setSelectedDate(entry.date)}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                    {formatDatePtBr(entry.date)}
                  </div>
                  <div
                    className="muted"
                    style={{
                      fontSize: '0.8rem',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {entry.title || 'Sem título'}
                  </div>
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Área do editor da página do dia selecionado */}
        <section className="card stack-md">
          {!currentEntry ? (
            <div className="empty-state stack-md" style={{ alignItems: 'center', padding: 40 }}>
              <div>
                <h3 style={{ margin: 0 }}>{formatFullDiaryDate(selectedDate)}</h3>
                <p className="muted" style={{ marginTop: 6 }}>
                  Ainda não existe uma página no diário para esta data.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => ensureEntry(selectedDate)}
              >
                <CalendarPlus size={16} /> Criar página para {formatDatePtBr(selectedDate)}
              </button>
            </div>
          ) : (
            <>
              <div className="flex-between flex-wrap">
                <span className="muted" style={{ fontSize: '0.86rem', fontWeight: 600 }}>
                  {formatFullDiaryDate(currentEntry.date)}
                </span>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={deleteCurrentEntry}
                >
                  <Trash2 size={14} /> Excluir página
                </button>
              </div>

              <CoverBanner
                mediaId={currentEntry.coverImageId}
                onChangeMedia={(nextId) => updateCurrentEntry({ coverImageId: nextId })}
              />

              <input
                className="table-cell-input"
                style={{ fontSize: '1.5rem', fontWeight: 700 }}
                placeholder="Título do dia (opcional)..."
                value={currentEntry.title}
                onChange={(e) => updateCurrentEntry({ title: e.target.value })}
              />

              <RichBlockEditor
                blocks={currentEntry.blocks}
                onChange={(nextBlocks) => updateCurrentEntry({ blocks: nextBlocks })}
                placeholder="Como foi o seu dia? Escreva livremente ou cole imagens/GIFs..."
              />
            </>
          )}
        </section>
      </div>
    </div>
  );
};
