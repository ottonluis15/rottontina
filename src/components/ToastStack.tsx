import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import { useApp } from '../store/AppContext';

/** Pilha discreta de notificações temporárias (toasts) com suporte a ação rápida (ex.: Desfazer) */
export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((item) => (
        <div key={item.id} className={`toast-item ${item.tone}`}>
          <span style={{ flex: 1 }}>{item.text}</span>
          <div className="flex-row" style={{ gap: 4, flexShrink: 0 }}>
            {item.actionLabel && item.onAction && (
              <button
                type="button"
                className="btn btn-sm toast-action-btn"
                onClick={() => {
                  const fn = item.onAction;
                  dismissToast(item.id);
                  fn?.();
                }}
              >
                <RotateCcw size={12} /> {item.actionLabel}
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={() => dismissToast(item.id)}
              aria-label="Fechar aviso"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
