import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ExternalLink, Plus } from 'lucide-react';
import { createEntityId } from '../../config/appInfo';
import { subscribeCollections } from '../../db/changes';
import { useMediaUrl } from '../../hooks/useMediaUrl';
import { saveLocalMedia } from '../../services/mediaService';
import { launchShortcut, shortcuts, validateShortcut, type AppShortcut } from '../../services/shortcutService';
import { useApp } from '../../store/AppContext';

export function useShortcuts() {
  const [items, setItems] = useState<AppShortcut[]>([]);
  const { toast } = useApp();
  useEffect(() => {
    let revision = 0;
    const refresh = async () => {
      const ticket = ++revision;
      try {
        const list = await shortcuts.list();
        if (ticket === revision) setItems(list.sort((a,b) => a.name.localeCompare(b.name, 'pt-BR')));
      } catch { if (ticket === revision) toast('Falha ao carregar atalhos.', 'danger'); }
    };
    const stop = subscribeCollections(names => {
      if (names.includes('*') || names.includes(shortcuts.collection)) void refresh();
    });
    void refresh();
    return () => { revision++; stop(); };
  }, [toast]);
  return items;
}

function Icon({ item }: { item: AppShortcut }) {
  const url = useMediaUrl(item.mediaId);
  return url ? <img src={url} alt="" width="24" height="24" style={{objectFit:'contain'}} />
    : <span aria-hidden="true">{item.icon || '↗'}</span>;
}

export function LaunchButton({ item }: { item?: AppShortcut }) {
  const { toast } = useApp();
  if (!item) return null;
  const open = async () => {
    try {
      const message = await launchShortcut(item);
      if (message) toast(message, 'info');
    } catch (err) { toast(err instanceof Error ? err.message : 'Falha ao abrir atalho.', 'warning'); }
  };
  return <button type="button" className="btn btn-sm" onClick={event => { event.stopPropagation(); void open(); }} aria-label={'Abrir ' + item.name}>
    <Icon item={item} /> {item.name} <ExternalLink size={13} />
  </button>;
}

function ShortcutEditor({ item, close, saved }: {
  item?: AppShortcut; close: () => void; saved: (value: AppShortcut) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<AppShortcut>(() => item ?? {
    id: createEntityId('shortcut'), name: '', icon: '↗', mediaId: null, android: '', desktop: '',
    web: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const field = (key: 'name'|'icon'|'android'|'desktop'|'web', label: string, placeholder = '') =>
    <label className="stack-sm">{label}<input className="input" value={draft[key]} placeholder={placeholder}
      autoFocus={key === 'name'} required={key === 'name'} maxLength={key === 'icon' ? 12 : 2048}
      onChange={e => setDraft({ ...draft, [key]: e.target.value })} /></label>;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const next = { ...draft, name: draft.name.trim(), android: draft.android.trim(),
      desktop: draft.desktop.trim(), web: draft.web.trim() };
    const problem = validateShortcut(next);
    if (problem) { setError(problem); return; }
    if (image && !['image/png','image/jpeg','image/gif','image/webp'].includes(image.type)) {
      setError('Escolha uma imagem PNG, JPEG, GIF ou WebP.'); return;
    }
    setBusy(true);
    try {
      if (image) next.mediaId = await saveLocalMedia(image);
      saved(await shortcuts.save(next));
    } catch { setError('Falha ao salvar. Seus campos continuam disponíveis.'); setBusy(false); }
  };
  return <dialog ref={dialog} className="modal-box" aria-labelledby="shortcut-heading"
    style={{color:'var(--text-base)',background:'var(--bg-surface)',maxWidth:'min(480px, 94vw)'}}
    onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
    <form className="stack-md" onSubmit={save}>
      <h2 id="shortcut-heading" className="modal-title">{item ? 'Editar atalho' : 'Novo atalho'}</h2>
      {field('name', 'Nome do aplicativo', 'Duolingo')}
      {field('icon', 'Ícone ou emoji', '📚')}
      <label>Imagem local<input className="input" type="file" accept="image/png,image/jpeg,image/gif,image/webp"
        onChange={e => setImage(e.target.files?.[0] ?? null)} /></label>
      {draft.mediaId && <div className="flex-row"><Icon item={draft} />
        <button type="button" className="btn" onClick={() => setDraft({...draft, mediaId:null})}>Usar ícone</button></div>}
      {field('android','Android · pacote ou deep link','com.duolingo')}
      {field('desktop','PC · executável ou protocolo','spotify: ou steam://')}
      {window.rottontinaDesktop && <button type="button" className="btn" onClick={async () => {
        try {
          const target = await window.rottontinaDesktop!.pickShortcut();
          if (target) setDraft(prev => ({...prev, desktop:target}));
        } catch { setError('Não foi possível autorizar esse aplicativo. Selecione um executável instalado.'); }
      }}>Selecionar e permitir aplicativo neste PC</button>}
      {field('web','Web · endereço de reserva','https://www.duolingo.com')}
      {error && <p role="alert">{error}</p>}
      <div className="flex-row"><button type="submit" className="btn btn-primary" disabled={busy}>Salvar atalho</button>
        <button type="button" className="btn" disabled={busy} onClick={close}>Cancelar</button></div>
    </form>
  </dialog>;
}

export function ShortcutBinding({ items, id, change, quick = false }: {
  items: AppShortcut[]; id?: string | null; change: (id: string | null) => void; quick?: boolean;
}) {
  const [creating, setCreating] = useState(false);
  return <div className="flex-row flex-wrap">
    <label>Atalho <select className="select" value={items.some(s => s.id === id) ? id! : ''}
      onChange={e => change(e.target.value || null)}>
      <option value="">Sem atalho</option>{items.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select></label>
    {quick && <button type="button" className="btn btn-sm" onClick={() => setCreating(true)}><Plus size={14}/> Novo atalho</button>}
    {creating && <ShortcutEditor close={() => setCreating(false)} saved={s => { change(s.id); setCreating(false); }} />}
  </div>;
}

export function ShortcutSettings({ back }: { back: () => void }) {
  const items = useShortcuts();
  const { removeEntity } = useApp();
  const [editor, setEditor] = useState<AppShortcut | 'new' | null>(null);
  return <div className="page-container narrow stack-md">
    <div><button className="btn btn-ghost" onClick={back}><ArrowLeft size={15}/> Configurações</button></div>
    <div className="flex-between flex-wrap"><h1 className="page-title">Atalhos</h1>
      <button className="btn btn-primary" onClick={() => setEditor('new')}><Plus size={15}/> Novo atalho</button></div>
    <p className="muted">Cadastre os aplicativos que você quer abrir pela rotina e pelos hábitos.</p>
    {!items.length && <p className="placeholder-box">Nenhum aplicativo cadastrado.</p>}
    {items.map(s => <section key={s.id} className="card flex-between flex-wrap">
      <LaunchButton item={s} /><div className="flex-row"><button className="btn" onClick={() => setEditor(s)}>Editar</button>
        <button className="btn btn-danger" onClick={() => void removeEntity({collection:shortcuts.collection,
          id:s.id, label:s.name, description:'Os botões vinculados serão ocultados até que o atalho seja restaurado.'})}>Excluir</button></div>
    </section>)}
    {editor && <ShortcutEditor item={editor === 'new' ? undefined : editor} close={() => setEditor(null)} saved={() => setEditor(null)} />}
  </div>;
}
