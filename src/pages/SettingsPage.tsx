import { ShortcutSettings } from '../components/shortcuts/AppShortcuts';
import { ReleaseSettings } from '../components/ReleaseNotice';
import { TraySettings } from '../components/TraySettings';
import { SyncPanel } from '../components/SyncPanel';
import { ExchangePanel } from '../components/finance/ExchangePanel';
import React, { useEffect, useState } from 'react';
import {
  Check,
  Database,
  ExternalLink,
  FolderOpen,
  Info,
  Landmark,
  Palette,
  RotateCcw,
} from 'lucide-react';
import { APP_NAME, APP_VERSION, DEFAULT_THEME, SCHEMA_VERSION } from '../config/appInfo';
import { ThemePreferences } from '../components/settings/ThemePreferences';
import { Stage10SettingsSections } from '../components/settings/Stage10SettingsSections';
import {
  CHAOS_ANDROID_PACKAGE,
  CHAOS_LOCAL_SERVER_URL,
  getDefaultChaosConfig,
  getRuntimeEnvironment,
  loadChaosConfig,
  saveChaosConfig,
} from '../services/chaosControlService';
import { TRASH_ENABLED } from '../services/deleteService';
import { sanitizeHexColor, useApp } from '../store/AppContext';
import type { ChaosControlConfig } from '../types';

export const SettingsPage: React.FC = () => {
  const { theme, updateTheme, resetTheme, dbMeta, toast, openChaosGestor } = useApp();
  const [showShortcuts, setShowShortcuts] = useState(false);
  const runtimeEnv = getRuntimeEnvironment();

  const [chaosConfig, setChaosConfig] = useState<ChaosControlConfig>(getDefaultChaosConfig());
  const [savingChaos, setSavingChaos] = useState(false);

  useEffect(() => {
    let active = true;
    loadChaosConfig()
      .then((cfg) => {
        if (active) setChaosConfig(cfg);
      })
      .catch((err) => console.error('Erro ao carregar configuração do Chaos Control:', err));
    return () => {
      active = false;
    };
  }, []);

  const handleSaveChaosConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingChaos(true);
    try {
      await saveChaosConfig({
        target: chaosConfig.target.trim(),
        fallbackUrl: chaosConfig.fallbackUrl.trim(),
        preferInternalWebView: chaosConfig.preferInternalWebView,
      });
      toast('Configuração do Chaos Control salva.', 'success');
    } finally {
      setSavingChaos(false);
    }
  };

  const handlePickDesktopTarget = async (kind: 'file' | 'directory') => {
    if (!window.rottontinaDesktop?.pickChaosTarget) return;
    const picked = await window.rottontinaDesktop.pickChaosTarget(kind);
    if (picked) {
      setChaosConfig((prev) => ({ ...prev, target: picked }));
    }
  };

  const handleTestChaosLaunch = async () => {
    await saveChaosConfig({
      target: chaosConfig.target.trim(),
      fallbackUrl: chaosConfig.fallbackUrl.trim(),
      preferInternalWebView: chaosConfig.preferInternalWebView,
    });
    await openChaosGestor();
  };

  if (showShortcuts) return <ShortcutSettings back={() => setShowShortcuts(false)} />;
  return (
    <div className="page-container narrow stack-lg page-enter">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Configurações</h1>
          <p className="page-subtitle">
            Aparência, integração com o Chaos Control e informações da instalação local do{' '}
            {APP_NAME}.
          </p>
        </div>
      </div>

      <div><button className="btn" onClick={() => setShowShortcuts(true)}>Atalhos</button></div>

      {/* Sistema de Tema (CSS Variables) */}
      <section className="card stack-md">
        <div className="flex-between flex-wrap">
          <h2 style={{ margin: 0, fontSize: '1.1rem' }} className="flex-row">
            <Palette size={17} style={{ color: 'var(--accent)' }} /> Tema e Cores
          </h2>
          <button type="button" className="btn btn-sm" onClick={resetTheme}>
            <RotateCcw size={14} /> Restaurar padrão
          </button>
        </div>

        <ThemePreferences />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))',
            gap: 14,
          }}
        >
          <div>
            <label className="field-label">Cor de fundo (padrão {DEFAULT_THEME.bgColor})</label>
            <div className="flex-row">
              <input
                type="color"
                className="color-swatch-input"
                value={sanitizeHexColor(theme.bgColor, DEFAULT_THEME.bgColor)}
                onChange={(e) => updateTheme({ bgColor: e.target.value })}
              />
              <input
                className="input"
                value={theme.bgColor}
                onChange={(e) => updateTheme({ bgColor: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="field-label">Cor de texto (padrão {DEFAULT_THEME.textColor})</label>
            <div className="flex-row">
              <input
                type="color"
                className="color-swatch-input"
                value={sanitizeHexColor(theme.textColor, DEFAULT_THEME.textColor)}
                onChange={(e) => updateTheme({ textColor: e.target.value })}
              />
              <input
                className="input"
                value={theme.textColor}
                onChange={(e) => updateTheme({ textColor: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="field-label">Cor de destaque</label>
            <div className="flex-row">
              <input
                type="color"
                className="color-swatch-input"
                value={sanitizeHexColor(theme.accentColor, DEFAULT_THEME.accentColor)}
                onChange={(e) => updateTheme({ accentColor: e.target.value })}
              />
              <input
                className="input"
                value={theme.accentColor}
                onChange={(e) => updateTheme({ accentColor: e.target.value })}
              />
            </div>
          </div>
        </div>
      </section>

      <ReleaseSettings />
      <TraySettings />
      <SyncPanel />
      <ExchangePanel settings />
      {/* Integração com Chaos Control (Etapa 9) */}
      <form className="card stack-md" onSubmit={handleSaveChaosConfig}>
        <div className="flex-between flex-wrap">
          <h2 style={{ margin: 0, fontSize: '1.1rem' }} className="flex-row">
            <Landmark size={17} style={{ color: '#fbbf24' }} /> Integração — Chaos Control (Gestor)
          </h2>
          <span className="stage-badge">Somente leitura no backup</span>
        </div>

        <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>
          Define como o botão <strong>Gestor</strong> em Finanças abre o Chaos Control no PC
          (executável/pasta local ou URL), no Android (pacote{' '}
          <code>{CHAOS_ANDROID_PACKAGE}</code>, deep link ou PWA) ou na WebView interna de fallback.
        </p>

        <div className="field-group">
          <label className="field-label" htmlFor="chaos-target-input">
            Caminho/URL/pacote do Chaos Control
          </label>
          <input
            id="chaos-target-input"
            type="text"
            className="input"
            placeholder="Ex.: C:\...\Chaos Control.exe, br.com.chaoscontrol.financeiro ou http://localhost:4173"
            value={chaosConfig.target}
            onChange={(e) => setChaosConfig((prev) => ({ ...prev, target: e.target.value }))}
          />
        </div>

        <div className="flex-row flex-wrap" style={{ gap: 6 }}>
          {runtimeEnv === 'electron' && (
            <>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => handlePickDesktopTarget('file')}
              >
                <FolderOpen size={14} /> Escolher executável (.exe)
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => handlePickDesktopTarget('directory')}
              >
                <FolderOpen size={14} /> Escolher pasta do projeto
              </button>
            </>
          )}
          <button
            type="button"
            className="filter-chip"
            onClick={() =>
              setChaosConfig((prev) => ({ ...prev, target: CHAOS_ANDROID_PACKAGE }))
            }
          >
            Pacote Android ({CHAOS_ANDROID_PACKAGE})
          </button>
          <button
            type="button"
            className="filter-chip"
            onClick={() =>
              setChaosConfig((prev) => ({ ...prev, target: CHAOS_LOCAL_SERVER_URL }))
            }
          >
            Servidor local ({CHAOS_LOCAL_SERVER_URL})
          </button>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="chaos-fallback-input">
            URL de fallback (WebView interna ou link externo)
          </label>
          <input
            id="chaos-fallback-input"
            type="url"
            className="input"
            placeholder="Ex.: http://localhost:4173 ou https://seu-chaos-control.app"
            value={chaosConfig.fallbackUrl}
            onChange={(e) =>
              setChaosConfig((prev) => ({ ...prev, fallbackUrl: e.target.value }))
            }
          />
        </div>

        <label className="flex-row" style={{ cursor: 'pointer', fontSize: '0.88rem' }}>
          <input
            type="checkbox"
            checked={chaosConfig.preferInternalWebView}
            onChange={(e) =>
              setChaosConfig((prev) => ({
                ...prev,
                preferInternalWebView: e.target.checked,
              }))
            }
          />
          <span>Preferir WebView interna quando abrir por URL ou fallback</span>
        </label>

        <div className="flex-row flex-wrap" style={{ gap: 8 }}>
          <button type="submit" className="btn btn-primary" disabled={savingChaos}>
            <Check size={15} /> {savingChaos ? 'Salvando...' : 'Salvar configuração'}
          </button>
          <button type="button" className="btn" onClick={handleTestChaosLaunch}>
            <ExternalLink size={15} /> Testar abertura (Gestor)
          </button>
        </div>
      </form>

      {/* Segurança (PIN/Biometria), Notificações, Backup .zip, Exportação MD/PDF e Lixeira */}
      <Stage10SettingsSections />

      {/* Banco local e arquitetura */}
      <section className="card stack-sm">
        <h2 style={{ margin: 0, fontSize: '1.1rem' }} className="flex-row">
          <Database size={17} style={{ color: 'var(--accent)' }} /> Dados locais (Offline-first)
        </h2>
        <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
          Armazenamento em IndexedDB com repositórios genéricos por coleção e serviço central de
          exclusão (<code>deleteItem</code>) conectado à Lixeira local.
        </p>
        <div className="flex-row flex-wrap" style={{ marginTop: 6 }}>
          <span className="stage-badge">
            Esquema do banco: v{dbMeta?.schemaVersion ?? SCHEMA_VERSION}
          </span>
          <span className="stage-badge">
            Lixeira: {TRASH_ENABLED ? 'Ativada (7–30 dias)' : 'Desativada'}
          </span>
        </div>
      </section>

      {/* Sobre e versão do aplicativo */}
      <section className="card stack-sm">
        <h2 style={{ margin: 0, fontSize: '1.1rem' }} className="flex-row">
          <Info size={17} style={{ color: 'var(--accent)' }} /> Sobre o aplicativo
        </h2>
        <div className="flex-between flex-wrap">
          <span className="muted">Versão instalada do {APP_NAME}</span>
          <strong>v{APP_VERSION}</strong>
        </div>
      </section>
    </div>
  );
};
