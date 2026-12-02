import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useApp } from '../store/AppContext';
import type { NavRoute } from '../types';
import { formatDatePtBr } from '../utils/format';

interface QuickResult {
  id: string;
  label: string;
  category: string;
  route: NavRoute;
}

/** Paleta de navegação e busca rápida acessível via Ctrl+K */
export const QuickSearchModal: React.FC = () => {
  const { data, quickSearchOpen, setQuickSearchOpen, setRoute } = useApp();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (quickSearchOpen) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [quickSearchOpen]);

  useEffect(() => {
    if (!quickSearchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuickSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [quickSearchOpen, setQuickSearchOpen]);

  const allResults = useMemo<QuickResult[]>(() => {
    const base: QuickResult[] = [
      { id: 'home', label: 'Página Inicial', category: 'Geral', route: { section: 'home' } },
      { id: 'weekly', label: 'Planejamento semanal', category: 'Dia a Dia', route: { section: 'weekly' } },
      { id: 'habits', label: 'Hábitos / Rotina diária', category: 'Dia a Dia', route: { section: 'habits' } },
      { id: 'diary', label: 'Diário', category: 'Dia a Dia', route: { section: 'diary' } },
      { id: 'goals', label: 'Objetivos para o ano', category: 'Vida', route: { section: 'goals' } },
      { id: 'reflection', label: 'Reflexão mensal', category: 'Vida', route: { section: 'reflection' } },
      { id: 'bucket', label: 'Antes de morrer', category: 'Vida', route: { section: 'bucket' } },
      { id: 'summary', label: 'VIDA EM RESUMO', category: 'Vida', route: { section: 'life-summary' } },
      { id: 'shopping', label: 'Lista de compras', category: 'Finanças', route: { section: 'shopping' } },
      { id: 'calc', label: 'Calculadora mensal', category: 'Finanças', route: { section: 'calculator' } },
      { id: 'settings', label: 'Configurações e Backup', category: 'Sistema', route: { section: 'settings' } },
    ];

    for (const h of data.hobbies) {
      base.push({
        id: `hobby_${h.id}`,
        label: `${h.icon} ${h.name}`,
        category: 'Hobbies',
        route: { section: 'hobby', hobbyId: h.id },
      });
    }

    for (const entry of Object.values(data.diary)) {
      base.push({
        id: `diary_${entry.date}`,
        label: `${formatDatePtBr(entry.date)} — ${entry.title || 'Entrada de diário'}`,
        category: 'Diário',
        route: { section: 'diary', date: entry.date },
      });
    }

    return base;
  }, [data.hobbies, data.diary]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allResults.slice(0, 14);
    return allResults
      .filter((r) => r.label.toLowerCase().includes(q) || r.category.toLowerCase().includes(q))
      .slice(0, 18);
  }, [allResults, query]);

  if (!quickSearchOpen) return null;

  return (
    <div className="modal-backdrop" onClick={() => setQuickSearchOpen(false)}>
      <div className="modal-box" style={{ padding: 14 }} onClick={(e) => e.stopPropagation()}>
        <div className="flex-row" style={{ marginBottom: 10 }}>
          <Search size={18} className="muted" />
          <input
            ref={inputRef}
            className="input"
            placeholder="Ir para página, hobby ou data do diário..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && filtered[0]) {
                setRoute(filtered[0].route);
                setQuickSearchOpen(false);
              }
            }}
          />
          <button
            type="button"
            className="btn btn-icon btn-ghost"
            onClick={() => setQuickSearchOpen(false)}
            aria-label="Fechar busca"
          >
            <X size={16} />
          </button>
        </div>

        <div className="stack-sm" style={{ maxHeight: '55vh', overflowY: 'auto' }}>
          {filtered.length === 0 ? (
            <div className="empty-state" style={{ padding: 18 }}>
              Nenhum resultado encontrado.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                className="hub-link-btn"
                onClick={() => {
                  setRoute(item.route);
                  setQuickSearchOpen(false);
                }}
              >
                <span>{item.label}</span>
                <span className="muted" style={{ fontSize: '0.78rem' }}>
                  {item.category}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
