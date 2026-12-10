import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { subscribeCollections } from '../db/changes';
import SearchWorker from '../search/index.worker?worker&inline';
import { GROUP_NAMES, type SearchHit, type SearchReply, type SearchRequest } from '../search/types';
import { useApp } from '../store/AppContext';
import './global-search.css';

const PAGE_SIZE = 15;
const shortcut = navigator.platform.toLowerCase().includes('mac') ? '⌘K' : 'Ctrl+K';

export function GlobalSearch({ diaryLocked }: { diaryLocked: boolean }) {
  const { openSearchTarget, confirmState } = useApp();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const worker = useRef<Worker | null>(null);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [active, setActive] = useState(0);
  const [reply, setReply] = useState<SearchReply | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let revision = 0;
    const onError = () => setReply({ revision, query: '', hits: [], total: 0, status: 'error' });
    let engine: Worker;
    try {
      engine = new SearchWorker();
    } catch {
      onError();
      return;
    }
    worker.current = engine;
    engine.onmessage = ({ data }: MessageEvent<SearchReply>) => {
      if (data.revision === revision) setReply(data);
    };
    engine.onerror = onError;
    engine.postMessage({ type: 'start', diaryLocked } satisfies SearchRequest);
    const unsubscribe = subscribeCollections(collections => {
      revision++;
      setReply(null);
      engine.postMessage({ type: 'refresh', collections, revision } satisfies SearchRequest);
    });
    return () => {
      unsubscribe();
      engine.terminate();
      worker.current = null;
    };
  }, [diaryLocked, retry]);

  useEffect(() => {
    worker.current?.postMessage({ type: 'query', query, limit } satisfies SearchRequest);
  }, [query, limit, retry]);

  const show = () => {
    if (confirmState) return;
    dialog.current?.showModal();
    input.current?.focus();
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (!confirmState) {
          dialog.current?.showModal();
          input.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmState]);

  const failed = reply?.status === 'error';
  const hits = reply?.query === query ? reply.hits : [];
  const selected = Math.min(active, Math.max(0, hits.length - 1));
  useEffect(() => {
    if (dialog.current?.open) document.getElementById('search-hit-' + selected)?.scrollIntoView({ block: 'nearest' });
  }, [selected, reply]);

  function open(hit: SearchHit) {
    dialog.current?.close();
    openSearchTarget(hit.target);
  }

  function reset() {
    setQuery('');
    setLimit(PAGE_SIZE);
    setActive(0);
  }

  let offset = 0;
  return <>
    <button className="btn btn-ghost search-trigger" type="button" onClick={show}
      title={`Busca global (${shortcut})`} aria-label="Abrir busca global" aria-keyshortcuts="Control+k Meta+k">
      <Search size={17} /><kbd>{shortcut}</kbd>
    </button>
    <dialog className="search-dialog" ref={dialog} aria-label="Busca global" onClose={reset}
      onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}
      onKeyDown={e => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          e.preventDefault();
          dialog.current?.close();
        }
      }}>
      <div className="search-panel">
        <div className="search-heading">
          <Search size={20} aria-hidden="true" />
          <input ref={input} type="text" role="combobox" aria-label="Buscar em todo o aplicativo"
            aria-autocomplete="list" aria-expanded="true" aria-controls="search-results"
            aria-activedescendant={hits.length ? 'search-hit-' + selected : undefined}
            placeholder="Buscar no Rottontina" value={query} autoComplete="off"
            onChange={e => { setQuery(e.target.value); setLimit(PAGE_SIZE); setActive(0); }}
            onKeyDown={e => {
              if (e.nativeEvent.isComposing || !hits.length) return;
              if (e.key === 'Enter') { e.preventDefault(); open(hits[selected]); }
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((selected + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length);
              }
            }} />
          <button type="button" className="btn btn-icon btn-ghost" aria-label="Fechar busca"
            onClick={() => dialog.current?.close()}><X size={17} /></button>
        </div>
        <div className="search-scroll">
          <p className="search-status" role="status">
            {failed ? 'Não foi possível carregar o índice local.' :
              !query.trim() ? 'Busque por nome, data ou parte do texto.' :
              reply?.query !== query ? 'Buscando…' :
              reply.total === 0 ? 'Nenhum resultado encontrado.' :
              reply.total === 1 ? '1 resultado' : reply.total + ' resultados'}
          </p>
          {failed && <button className="btn" onClick={() => { setReply(null); setRetry(n => n + 1); }}>Tentar novamente</button>}
          <div id="search-results" role="listbox" aria-label="Resultados da busca">
            {Object.entries(GROUP_NAMES).map(([group, label]) => {
              const matches = hits.filter(hit => hit.group === group);
              if (!matches.length) return null;
              const start = offset;
              offset += matches.length;
              return <div key={group} role="group" aria-label={label}>
                <h3>{label}</h3>
                {matches.map((hit, index) => {
                  const i = start + index;
                  return <button type="button" role="option" tabIndex={-1}
                    aria-selected={i === selected} id={'search-hit-' + i}
                    key={[hit.target.archiveId, hit.target.tableId, hit.target.id].join('/')}
                    onClick={() => open(hit)}>
                    <span>{hit.title}</span>{hit.detail && <small>{hit.detail}</small>}
                  </button>;
                })}
              </div>;
            })}
          </div>
          {reply?.query === query && hits.length < reply.total &&
            <button type="button" className="btn" onClick={() => setLimit(n => n + PAGE_SIZE)}>Mostrar mais resultados</button>}
        </div>
        <footer><span><kbd>↑</kbd> <kbd>↓</kbd> Navegar</span><span><kbd>Enter</kbd> Abrir</span><span><kbd>Esc</kbd> Fechar</span></footer>
      </div>
    </dialog>
  </>;
}
