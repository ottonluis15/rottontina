import React, { useEffect } from 'react';
import { useApp } from '../store/AppContext';

/** Modal global de confirmação utilizado pelo serviço central `deleteItem` e ações críticas */
export const ConfirmDialog: React.FC = () => {
  const { confirmState } = useApp();

  useEffect(() => {
    if (!confirmState) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') confirmState.resolve(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmState]);

  if (!confirmState) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={() => confirmState.resolve(false)}
    >
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <h3 className="modal-title">{confirmState.options.title}</h3>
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
  );
};
