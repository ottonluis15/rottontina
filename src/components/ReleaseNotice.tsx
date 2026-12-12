import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { AppLauncher } from '@capacitor/app-launcher';
import { availableVersion, latestVersion, releasePage } from '../services/releases';
import { useApp } from '../store/AppContext';

const prefix = 'rottontina:releases:';
const interval = 24 * 60 * 60 * 1000;
function read(key: string) {
  try { return localStorage.getItem(prefix + key); } catch { return null; }
}

function useReleaseCheck() {
  const { toast } = useApp();
  const [enabled, setEnabled] = useState(() => read('enabled') !== 'false');
  const [tag, setTag] = useState(() => availableVersion(read('tag')));
  const [dismissed, setDismissed] = useState(() => read('dismissed'));

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let controller: AbortController | undefined;
    let timer: number;
    function schedule(delay: number) {
      clearTimeout(timer);
      timer = window.setTimeout(check, delay);
    }
    async function check() {
      if (stopped || controller || !navigator.onLine) return;
      const elapsed = Date.now() - Number(read('checked'));
      if (elapsed >= 0 && elapsed < interval) {
        schedule(interval - elapsed);
        return;
      }
      controller = new AbortController();
      const request = controller;
      const timeout = window.setTimeout(() => request.abort(), 8000);
      try {
        const latest = await latestVersion(request.signal);
        if (stopped || request.signal.aborted) return;
        setTag(latest);
        schedule(interval);
        try {
          localStorage.setItem(prefix + 'tag', latest ?? '');
          localStorage.setItem(prefix + 'checked', String(Date.now()));
        } catch { /* O aviso ainda funciona durante a sessão. */ }
      } catch {
        // Falhas de conexão e limites da API não interrompem o uso offline.
        if (!stopped && navigator.onLine) schedule(60 * 60 * 1000);
      } finally {
        clearTimeout(timeout);
        controller = undefined;
      }
    }
    const offline = () => { controller?.abort(); clearTimeout(timer); };
    window.addEventListener('online', check);
    window.addEventListener('offline', offline);
    schedule(1000);
    return () => {
      stopped = true;
      offline();
      window.removeEventListener('online', check);
      window.removeEventListener('offline', offline);
    };
  }, [enabled]);

  function toggle(value: boolean) {
    setEnabled(value);
    try { localStorage.setItem(prefix + 'enabled', String(value)); }
    catch { toast('A preferência vale apenas para esta sessão.', 'warning'); }
  }
  function dismiss() {
    if (!tag) return;
    setDismissed(tag);
    try { localStorage.setItem(prefix + 'dismissed', tag); } catch { /* Somente nesta sessão. */ }
  }
  return { enabled, tag, dismissed, toggle, dismiss };
}

const Releases = createContext<ReturnType<typeof useReleaseCheck> | null>(null);

export function ReleaseProvider({ children }: { children: ReactNode }) {
  const value = useReleaseCheck();
  return <Releases.Provider value={value}>{children}</Releases.Provider>;
}

function DownloadLink({ tag }: { tag: string }) {
  const { toast } = useApp();
  const url = releasePage(tag);
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-sm"
      onClick={async event => {
        if (Capacitor.getPlatform() !== 'android') return;
        event.preventDefault();
        const result = await AppLauncher.openUrl({ url }).catch(() => null);
        if (!result?.completed) toast('Não foi possível abrir o GitHub no navegador.', 'warning');
      }}>
      Baixar {tag} <ArrowUpRight size={15} aria-hidden />
    </a>
  );
}

export function ReleaseNotice() {
  const state = useContext(Releases);
  if (!state?.enabled || !state.tag || state.tag === state.dismissed) return null;
  return (
    <aside className="release-notice" aria-label="Nova versão" aria-live="polite">
      <span>Nova versão disponível</span>
      <DownloadLink tag={state.tag} />
      <button className="btn btn-ghost btn-icon" type="button" onClick={state.dismiss}
        aria-label="Dispensar aviso desta versão" title="Dispensar aviso desta versão">
        <X size={16} />
      </button>
    </aside>
  );
}

export function ReleaseSettings() {
  const state = useContext(Releases);
  if (!state) return null;
  return (
    <section className="card stack-sm">
      <h2>Atualizações</h2>
      <label className="flex-row">
        <input type="checkbox" checked={state.enabled} onChange={e => state.toggle(e.target.checked)} />
        Avisar quando houver uma nova versão
      </label>
      <p className="muted">Quando há internet, o app consulta o GitHub uma vez por dia. Seus registros
        ficam no aparelho. Você decide quando baixar e instalar.</p>
      {state.enabled && state.tag && <div><DownloadLink tag={state.tag} /></div>}
    </section>
  );
}
