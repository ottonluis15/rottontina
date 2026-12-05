import React from 'react';
import { X } from 'lucide-react';
import { useApp } from '../store/AppContext';

/** Pilha discreta de notificações temporárias (toasts) */
export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((item) => (
        <div key={item.id} className={`toast-item ${item.tone}`}>
          <span>{item.text}</span>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={() => dismissToast(item.id)}
            aria-label="Fechar aviso"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
};
