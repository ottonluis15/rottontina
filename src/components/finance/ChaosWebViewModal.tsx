import React, { useEffect } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Globe,
  Settings,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../store/AppContext';

/**
 * Fallback visual do botão "Gestor":
 * - Quando há URL HTTP/HTTPS: abre WebView interna (iframe) com atalho para abrir externamente.
 * - Quando não é possível abrir nativamente nem há URL: orienta o usuário para Configurações ou importação JSON.
 */
export const ChaosWebViewModal: React.FC = () => {
  const { chaosModal, closeChaosModal, setRoute } = useApp();

  useEffect(() => {
    if (!chaosModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeChaosModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [chaosModal, closeChaosModal]);

  if (!chaosModal) return null;

  const { url, message } = chaosModal;

  const handleOpenExternal = () => {
    if (!url) return;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleGoSettings = () => {
    closeChaosModal();
    setRoute('settings');
  };

  const handleGoGestor = () => {
    closeChaosModal();
    setRoute('gestor');
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Chaos Control — Fallback"
      onClick={closeChaosModal}
    >
      <div
        className={`modal-box ${url ? 'chaos-webview-modal' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex-between flex-wrap" style={{ marginBottom: 10 }}>
          <div className="flex-row" style={{ gap: 8, minWidth: 0 }}>
            {url ? (
              <Globe size={18} style={{ color: '#fbbf24', flexShrink: 0 }} />
            ) : (
              <AlertCircle size={18} style={{ color: '#fbbf24', flexShrink: 0 }} />
            )}
            <h3 className="modal-title" style={{ margin: 0 }}>
              {url ? 'Chaos Control — WebView interna' : 'Não foi possível abrir o Chaos Control'}
            </h3>
          </div>

          <div className="flex-row" style={{ gap: 6 }}>
            {url && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={handleOpenExternal}
              >
                <ExternalLink size={14} /> Abrir link externo
              </button>
            )}
            <button type="button" className="btn btn-sm" onClick={handleGoSettings}>
              <Settings size={14} /> Configurações
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={closeChaosModal}
              aria-label="Fechar"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <p className="muted" style={{ margin: '0 0 12px', fontSize: '0.84rem' }}>
          {message}
        </p>

        {url ? (
          <div className="stack-sm">
            <div className="chaos-webview-urlbar">
              <span className="muted" style={{ fontSize: '0.78rem' }}>
                Endereço:
              </span>
              <code style={{ fontSize: '0.8rem', wordBreak: 'break-all' }}>{url}</code>
            </div>

            <div className="chaos-webview-frame-wrap">
              <iframe
                src={url}
                title="Chaos Control"
                className="chaos-webview-iframe"
                sandbox="allow-scripts allow-same-origin allow-forms allow-downloads allow-modals allow-popups"
              />
            </div>

            <p className="muted" style={{ margin: 0, fontSize: '0.76rem' }}>
              Dica: se a página aparecer em branco (por exemplo, servidor local desligado ou bloqueio
              de <code>iframe</code>), clique em <strong>Abrir link externo</strong> acima ou inicie
              o Chaos Control localmente (<code>npm start</code> em <code>http://localhost:4173</code>).
            </p>
          </div>
        ) : (
          <div className="stack-md">
            <div className="placeholder-box" style={{ padding: 18, textAlign: 'left' }}>
              <strong style={{ fontSize: '0.88rem' }}>Como configurar a abertura rápida:</strong>
              <ul className="muted" style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: '0.83rem' }}>
                <li>
                  <strong>PC (Desktop Electron):</strong> informe o caminho do executável{' '}
                  <code>Chaos Control.exe</code>, a pasta do projeto local ou a URL{' '}
                  <code>http://localhost:4173</code>.
                </li>
                <li>
                  <strong>Android:</strong> use o pacote{' '}
                  <code>br.com.chaoscontrol.financeiro</code> ou a URL da PWA hospedada.
                </li>
                <li>
                  <strong>Navegador / PWA:</strong> configure a URL HTTP/HTTPS do Chaos Control para
                  abrir na WebView interna ou em nova aba.
                </li>
              </ul>
            </div>

            <div className="flex-row flex-wrap" style={{ justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-sm" onClick={handleGoGestor}>
                <Upload size={14} /> Ir para Gestor / Importar JSON
              </button>
              <button type="button" className="btn btn-sm btn-primary" onClick={handleGoSettings}>
                <Settings size={14} /> Abrir Configurações
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
