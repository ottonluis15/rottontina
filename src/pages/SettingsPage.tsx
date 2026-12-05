import React from 'react';
import { Database, Info, Palette, RotateCcw } from 'lucide-react';
import { APP_NAME, APP_VERSION, DEFAULT_THEME, SCHEMA_VERSION } from '../config/appInfo';
import { sanitizeHexColor, useApp } from '../store/AppContext';
import { TRASH_ENABLED } from '../services/deleteService';

export const SettingsPage: React.FC = () => {
  const { theme, updateTheme, resetTheme, dbMeta } = useApp();

  return (
    <div className="page-container narrow stack-lg page-enter">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Configurações</h1>
          <p className="page-subtitle">
            Personalização base do tema e informações da instalação local do {APP_NAME}.
          </p>
        </div>
      </div>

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

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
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

      {/* Banco local e arquitetura */}
      <section className="card stack-sm">
        <h2 style={{ margin: 0, fontSize: '1.1rem' }} className="flex-row">
          <Database size={17} style={{ color: 'var(--accent)' }} /> Dados locais (Offline-first)
        </h2>
        <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
          Armazenamento em IndexedDB com repositórios genéricos por coleção e serviço central de
          exclusão (<code>deleteItem</code>) preparado para a Lixeira.
        </p>
        <div className="flex-row flex-wrap" style={{ marginTop: 6 }}>
          <span className="stage-badge">
            Esquema do banco: v{dbMeta?.schemaVersion ?? SCHEMA_VERSION}
          </span>
          <span className="stage-badge">
            Lixeira: {TRASH_ENABLED ? 'Ativada' : 'Preparada (etapa futura)'}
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
