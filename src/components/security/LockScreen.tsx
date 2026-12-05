import React, { useState } from 'react';
import { Fingerprint, Lock, ShieldCheck, Unlock } from 'lucide-react';
import { APP_NAME } from '../../config/appInfo';
import { verifyBiometricLock, verifySecurityPin } from '../../services/securityService';
import type { SecurityLockConfig } from '../../types';

interface LockScreenProps {
  config: SecurityLockConfig;
  mode: 'app' | 'diary';
  onUnlocked: () => void;
}

/**
 * Tela de desbloqueio por PIN (verificado via hash salted) ou biometria do dispositivo.
 * No modo `'app'`, cobre a janela inteira; no modo `'diary'`, protege exclusivamente o Diário.
 */
export const LockScreen: React.FC<LockScreenProps> = ({ config, mode, onUnlocked }) => {
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handleSubmitPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim()) {
      setError('Digite seu PIN.');
      return;
    }
    setChecking(true);
    setError(null);
    try {
      const ok = await verifySecurityPin(pinInput, config);
      if (ok) {
        setPinInput('');
        onUnlocked();
      } else {
        setError('PIN incorreto. Tente novamente.');
        setPinInput('');
      }
    } finally {
      setChecking(false);
    }
  };

  const handleBiometric = async () => {
    setChecking(true);
    setError(null);
    try {
      const ok = await verifyBiometricLock(config);
      if (ok) {
        onUnlocked();
      } else {
        setError('Autenticação biométrica não concluída. Use seu PIN.');
      }
    } finally {
      setChecking(false);
    }
  };

  const isFullApp = mode === 'app';

  return (
    <div
      className={isFullApp ? 'lock-screen-fullscreen' : 'lock-screen-inline'}
      role="dialog"
      aria-modal={isFullApp}
      aria-label={isFullApp ? `${APP_NAME} bloqueado` : 'Diário protegido'}
    >
      <div className="lock-card stack-md">
        <div className="lock-icon-circle">
          <Lock size={26} />
        </div>

        <div style={{ textAlign: 'center' }}>
          <h2 style={{ margin: 0, fontSize: '1.3rem' }}>
            {isFullApp ? `${APP_NAME} bloqueado` : 'Diário protegido'}
          </h2>
          <p className="muted" style={{ margin: '5px 0 0', fontSize: '0.86rem' }}>
            {isFullApp
              ? 'Digite seu PIN ou use a biometria para acessar seus dados locais.'
              : 'Esta seção está protegida. Digite seu PIN ou use a biometria para abrir o Diário.'}
          </p>
        </div>

        <form className="stack-sm" onSubmit={handleSubmitPin}>
          <input
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={8}
            autoComplete="off"
            autoFocus
            className="input lock-pin-input"
            placeholder="••••"
            value={pinInput}
            onChange={(e) => {
              setPinInput(e.target.value.replace(/\D/g, ''));
              if (error) setError(null);
            }}
          />

          {error && (
            <div className="lock-error-text" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center' }}
            disabled={checking}
          >
            <Unlock size={16} /> {checking ? 'Verificando...' : 'Desbloquear com PIN'}
          </button>
        </form>

        {config.biometricEnabled && config.biometricCredentialId && (
          <button
            type="button"
            className="btn"
            style={{ width: '100%', justifyContent: 'center' }}
            onClick={handleBiometric}
            disabled={checking}
          >
            <Fingerprint size={17} style={{ color: 'var(--accent)' }} /> Desbloquear com biometria
          </button>
        )}

        <div className="flex-row muted" style={{ justifyContent: 'center', fontSize: '0.75rem' }}>
          <ShieldCheck size={13} /> PIN armazenado localmente apenas com hash seguro
        </div>
      </div>
    </div>
  );
};
