import { useSearchAnchor } from '../search/useSearchAnchor';
import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Hourglass,
  ImagePlus,
  Lock,
  LockOpen,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { createEntityId } from '../config/appInfo';
import { useMediaUrl } from '../hooks/useMediaUrl';
import {
  loadTimeCapsules,
  saveTimeCapsule,
  TIME_CAPSULES_COLLECTION,
} from '../services/lifeService';
import { saveLocalMedia } from '../services/mediaService';
import { useApp } from '../store/AppContext';
import type { TimeCapsuleEntity } from '../types';
import { getTodayIso } from '../utils/tableUtils';

function formatBrDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

function daysUntil(targetIso: string, todayIso: string): number {
  const [ty, tm, td] = targetIso.split('-').map(Number);
  const [cy, cm, cd] = todayIso.split('-').map(Number);
  const target = new Date(ty, (tm || 1) - 1, td || 1).getTime();
  const current = new Date(cy, (cm || 1) - 1, cd || 1).getTime();
  return Math.max(0, Math.ceil((target - current) / (1000 * 60 * 60 * 24)));
}

function getNextYearIso(): string {
  const now = new Date();
  const next = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
}

const CapsuleImagePreview: React.FC<{ mediaId: string | null }> = ({ mediaId }) => {
  const url = useMediaUrl(mediaId);
  if (!url) return null;
  return (
    <img
      src={url}
      alt="Imagem da cápsula do tempo"
      style={{
        width: '100%',
        maxHeight: 360,
        objectFit: 'contain',
        borderRadius: 10,
        border: '1px solid var(--border-subtle)',
        background: 'rgba(0,0,0,0.25)',
      }}
    />
  );
};

export const TimeCapsulePage: React.FC = () => {
  const { removeEntity, toast, searchTarget } = useApp();
  const anchor = useSearchAnchor();
  const todayIso = getTodayIso();

  const [capsules, setCapsules] = useState<TimeCapsuleEntity[]>([]);
  const [loading, setLoading] = useState(true);

  // Formulário de nova cápsula
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [unlockDate, setUnlockDate] = useState(getNextYearIso());
  const [content, setContent] = useState('');
  const [draftMediaId, setDraftMediaId] = useState<string | null>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);

  // Modal de leitura de cápsula desbloqueada
  const [readingCapsule, setReadingCapsule] = useState<TimeCapsuleEntity | null>(null);

  useEffect(() => {
    let active = true;
    loadTimeCapsules()
      .then((list) => {
        if (active) setCapsules(list);
      })
      .catch((err) => console.error('Erro ao carregar cápsulas do tempo:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (readingCapsule) setReadingCapsule(null);
      else if (showCreate) setShowCreate(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [readingCapsule, showCreate]);

  const handleCreateCapsule = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();
    if (!trimmedTitle || !unlockDate || !trimmedContent) {
      toast('Preencha título, data de desbloqueio e mensagem da cápsula.', 'warning');
      return;
    }

    const now = new Date().toISOString();
    const created = await saveTimeCapsule({
      id: createEntityId('cap'),
      title: trimmedTitle,
      unlockDate,
      content: trimmedContent,
      mediaId: draftMediaId,
      openedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    setCapsules((prev) => [...prev, created].sort((a, b) => a.unlockDate.localeCompare(b.unlockDate)));
    setTitle('');
    setContent('');
    setDraftMediaId(null);
    setUnlockDate(getNextYearIso());
    setShowCreate(false);
    toast(
      created.unlockDate > todayIso
        ? `Cápsula "${created.title}" lacrada até ${formatBrDate(created.unlockDate)}!`
        : `Cápsula "${created.title}" criada.`,
      'success'
    );
  };

  const handleOpenCapsule = async (capsule: TimeCapsuleEntity) => {
    if (todayIso < capsule.unlockDate) {
      toast(`Esta cápsula só pode ser aberta em ${formatBrDate(capsule.unlockDate)}.`, 'warning');
      return;
    }

    let nextCapsule = capsule;
    if (!capsule.openedAt) {
      const now = new Date().toISOString();
      nextCapsule = await saveTimeCapsule({
        ...capsule,
        openedAt: now,
        updatedAt: now,
      });
      setCapsules((prev) => prev.map((c) => (c.id === nextCapsule.id ? nextCapsule : c)));
    }
    setReadingCapsule(nextCapsule);
  };

  // Uma cápsula lacrada recebe foco no cartão. A disponível usa a mesma abertura do botão.
  const openedFromSearch = useRef(false);
  useEffect(() => {
    const selected = capsules.find(c => c.id === searchTarget?.id);
    if (!selected || selected.unlockDate > todayIso || openedFromSearch.current) return;
    openedFromSearch.current = true;
    void handleOpenCapsule(selected).catch(() => toast('Não foi possível abrir a cápsula.', 'danger'));
  }, [capsules, searchTarget, todayIso]);

  const handleDeleteCapsule = async (capsule: TimeCapsuleEntity) => {
    await removeEntity<TimeCapsuleEntity>({
      collection: TIME_CAPSULES_COLLECTION,
      id: capsule.id,
      label: capsule.title,
      description: 'Esta cápsula do tempo será removida permanentemente.',
      onDeleted: () => {
        if (readingCapsule?.id === capsule.id) setReadingCapsule(null);
        setCapsules((prev) => prev.filter((c) => c.id !== capsule.id));
      },
    });
  };

  return (
    <div className="page-container narrow page-enter stack-md">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Cápsula do tempo</h1>
          <p className="page-subtitle">
            Escreva cartas para o seu eu do futuro. Antes da data escolhida, o conteúdo fica lacrado.
          </p>
        </div>

        <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={15} /> Nova cápsula
        </button>
      </div>

      {loading ? (
        <div className="placeholder-box" style={{ padding: 28 }}>
          <span className="muted">Carregando cápsulas...</span>
        </div>
      ) : capsules.length === 0 ? (
        <div className="placeholder-box stack-md" style={{ alignItems: 'center', padding: 40 }}>
          <Hourglass size={28} className="muted" />
          <div>
            <strong style={{ fontSize: '1.05rem' }}>Nenhuma cápsula lacrada ainda</strong>
            <p className="muted" style={{ margin: '6px 0 0', maxWidth: 440, fontSize: '0.88rem' }}>
              Crie uma carta para abrir no fim do ano, no seu próximo aniversário ou daqui a alguns anos.
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <Plus size={15} /> Escrever primeira cápsula
          </button>
        </div>
      ) : (
        <div className="capsules-grid">
          {capsules.map((capsule) => {
            const locked = todayIso < capsule.unlockDate;
            const remaining = locked ? daysUntil(capsule.unlockDate, todayIso) : 0;

            return (
              <div
                key={capsule.id}
                {...anchor(capsule.id)}
                className={`card capsule-card stack-md ${locked ? 'is-locked' : 'is-unlocked'}`}
              >
                <div className="flex-between">
                  <span className={`capsule-status-pill ${locked ? 'locked' : 'unlocked'}`}>
                    {locked ? <Lock size={12} /> : <LockOpen size={12} />}
                    {locked
                      ? `Bloqueada • Faltam ${remaining} ${remaining === 1 ? 'dia' : 'dias'}`
                      : capsule.openedAt
                        ? 'Aberta'
                        : 'Pronta para abrir!'}
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    title="Excluir cápsula"
                    onClick={() => handleDeleteCapsule(capsule)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem' }}>{capsule.title}</h3>
                  <div className="muted flex-row" style={{ fontSize: '0.82rem', marginTop: 6, gap: 5 }}>
                    <Calendar size={13} />
                    <span>Desbloqueio em {formatBrDate(capsule.unlockDate)}</span>
                  </div>
                </div>

                {locked ? (
                  <div className="capsule-sealed-box">
                    <Lock size={16} className="muted" />
                    <span className="muted" style={{ fontSize: '0.82rem' }}>
                      Conteúdo lacrado até {formatBrDate(capsule.unlockDate)}.
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ alignSelf: 'flex-start' }}
                    onClick={() => handleOpenCapsule(capsule)}
                  >
                    <LockOpen size={14} /> {capsule.openedAt ? 'Ler cápsula' : 'Abrir cápsula'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Criar nova Cápsula do tempo */}
      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal-box modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="flex-between" style={{ marginBottom: 14 }}>
              <h3 className="modal-title" style={{ margin: 0 }}>
                Nova cápsula do tempo
              </h3>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setShowCreate(false)}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateCapsule} className="stack-md">
              <div>
                <label className="field-label">Título da cápsula (visível mesmo bloqueada)</label>
                <input
                  className="input"
                  autoFocus
                  placeholder="Ex.: Carta para o meu eu de 2027..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div>
                <label className="field-label">Data de desbloqueio</label>
                <input
                  type="date"
                  className="input"
                  value={unlockDate}
                  onChange={(e) => setUnlockDate(e.target.value)}
                />
              </div>

              <div>
                <label className="field-label">Mensagem (ficará oculta até a data escolhida)</label>
                <textarea
                  className="textarea"
                  rows={6}
                  placeholder="Escreva tudo o que quer contar ou lembrar para o futuro..."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                />
              </div>

              <div className="stack-sm">
                <input
                  ref={mediaInputRef}
                  type="file"
                  accept="image/*,.gif"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const id = await saveLocalMedia(file);
                    setDraftMediaId(id);
                    e.target.value = '';
                  }}
                />
                <div className="flex-row flex-wrap">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => mediaInputRef.current?.click()}
                  >
                    <ImagePlus size={14} /> {draftMediaId ? 'Trocar imagem/GIF' : 'Anexar foto ou GIF (opcional)'}
                  </button>
                  {draftMediaId && (
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => setDraftMediaId(null)}
                    >
                      Remover anexo
                    </button>
                  )}
                </div>
                {draftMediaId && <CapsuleImagePreview mediaId={draftMediaId} />}
              </div>

              <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn" onClick={() => setShowCreate(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  <Lock size={14} /> Lacrar cápsula
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Leitura da cápsula desbloqueada */}
      {readingCapsule && (
        <div className="modal-backdrop" onClick={() => setReadingCapsule(null)}>
          <div className="modal-box modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="flex-between" style={{ marginBottom: 12 }}>
              <div>
                <h3 className="modal-title" style={{ margin: 0 }}>
                  {readingCapsule.title}
                </h3>
                <span className="muted" style={{ fontSize: '0.8rem' }}>
                  Criada em {formatBrDate(readingCapsule.createdAt.slice(0, 10))} • Desbloqueada em{' '}
                  {formatBrDate(readingCapsule.unlockDate)}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setReadingCapsule(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="stack-md">
              <CapsuleImagePreview mediaId={readingCapsule.mediaId} />
              <div className="capsule-letter-body">{readingCapsule.content}</div>
              <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setReadingCapsule(null)}
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
