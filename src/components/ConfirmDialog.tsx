import React, { useEffect } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { useApp } from '../store/AppContext';

/** Renderiza o diálogo global de confirmação, toasts e o modal fallback do Chaos Control */
export const GlobalOverlays: React.FC = () => {
  const { confirmState, toasts, dismissToast, chaosModalUrl, setChaosModalUrl } = useApp();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmState) confirmState.resolve(false);
        else if (chaosModalUrl) setChaosModalUrl(null);
      } else if (e.key === 'Enter' && confirmState && !confirmState.options.danger) {
        e.preventDefault();
        confirmState.resolve(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmState, chaosModalUrl, setChaosModalUrl]);

  return (
    <>
      {confirmState && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => confirmState.resolve(false)}
        >
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0, marginBottom: 8 }}>{confirmState.options.title}</h3>
            <p className="muted" style={{ marginTop: 0, marginBottom: 20 }}>
              {confirmState.options.description}
            </p>
            <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn"
                onClick={() => confirmState.resolve(false)}
              >
                {confirmState.options.cancelLabel || 'Cancelar'}
              </button>
              <button
                type="button"
                className={`btn ${confirmState.options.danger ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => confirmState.resolve(true)}
              >
                {confirmState.options.confirmLabel || 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {chaosModalUrl && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setChaosModalUrl(null)}
        >
          <div
            className="modal-box modal-lg"
            style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', height: '86vh' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex-between"
              style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)' }}
            >
              <strong>Chaos Control — Visualização Interna</strong>
              <div className="flex-row">
                <a
                  href={chaosModalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm"
                  style={{ textDecoration: 'none' }}
                >
                  <ExternalLink size={14} /> Abrir em nova aba
                </a>
                <button
                  type="button"
                  className="btn btn-icon btn-ghost"
                  aria-label="Fechar"
                  onClick={() => setChaosModalUrl(null)}
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <iframe
              src={chaosModalUrl}
              title="Chaos Control"
              style={{ flex: 1, width: '100%', border: 'none', background: '#111' }}
            />
          </div>
        </div>
      )}

      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast-item ${t.tone}`}>
            <span>{t.text}</span>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={() => dismissToast(t.id)}
              aria-label="Fechar aviso"
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </>
  );
};
