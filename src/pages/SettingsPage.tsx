import React, { useRef, useState } from 'react';
import {
  Download,
  FolderOpen,
  ImagePlus,
  Palette,
  RotateCcw,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { DEFAULT_THEME, getTodayIso } from '../data/defaults';
import {
  exportBackup,
  importBackup,
  saveMediaFile,
  validateBackupFile,
} from '../db/storage';
import { sanitizeHexColor } from '../utils/format';
import type { FontFamilyOption, RottontinaBackupFile } from '../types';

const THEME_PRESETS: Array<{
  name: string;
  bgColor: string;
  textColor: string;
  accentColor: string;
}> = [
  { name: 'Rottontina (Padrão)', bgColor: '#191919', textColor: '#f0efed', accentColor: '#7c6af7' },
  { name: 'OLED Profundo', bgColor: '#0c0c0e', textColor: '#f4f4f5', accentColor: '#3b82f6' },
  { name: 'Ardósia Noturna', bgColor: '#131924', textColor: '#e9eef5', accentColor: '#10b981' },
  { name: 'Café Quente', bgColor: '#1d1815', textColor: '#f3ece4', accentColor: '#f59e0b' },
  { name: 'Claro Papel', bgColor: '#f6f5f2', textColor: '#1e1e1d', accentColor: '#6366f1' },
];

export const SettingsPage: React.FC = () => {
  const { data, updateData, replaceAllData, confirm, toast, handleOpenChaosControl } = useApp();
  const bgFileRef = useRef<HTMLInputElement>(null);
  const importFileRef = useRef<HTMLInputElement>(null);

  const [pendingBackup, setPendingBackup] = useState<RottontinaBackupFile | null>(null);
  const [busy, setBusy] = useState(false);

  const isElectron = typeof window !== 'undefined' && Boolean(window.rottontinaDesktop?.isElectron);

  const updateTheme = (patch: Partial<typeof data.theme>) => {
    updateData((prev) => ({
      ...prev,
      theme: { ...prev.theme, ...patch },
    }));
  };

  const handleRestoreDefaultTheme = async () => {
    const ok = await confirm({
      title: 'Restaurar aparência padrão',
      description:
        'Voltar para o tema escuro padrão (#191919 fundo, #f0efed texto, fonte padrão) e remover a imagem de fundo?',
      confirmLabel: 'Restaurar padrão',
    });
    if (!ok) return;
    updateData((prev) => ({ ...prev, theme: { ...DEFAULT_THEME } }));
    toast('Aparência padrão restaurada.', 'success');
  };

  const handlePickWallpaper = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const id = await saveMediaFile(file);
    updateTheme({ backgroundImageId: id });
    toast('Imagem de fundo salva localmente.', 'success');
    e.target.value = '';
  };

  const handlePickChaosExe = async () => {
    if (!window.rottontinaDesktop?.pickChaosControlFile) return;
    const chosen = await window.rottontinaDesktop.pickChaosControlFile();
    if (chosen) {
      updateData((prev) => ({
        ...prev,
        chaosControl: { ...prev.chaosControl, target: chosen },
      }));
      toast('Caminho do Chaos Control atualizado.', 'success');
    }
  };

  const handleExportJson = async () => {
    try {
      setBusy(true);
      const backup = await exportBackup(data);
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rottontina-backup-${getTodayIso()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast(
        `Backup exportado com sucesso (${backup.media.length} imagens/GIFs incluídos).`,
        'success'
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erro ao exportar backup.', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const handleSelectImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const validated = validateBackupFile(parsed);
      setPendingBackup(validated);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Arquivo de backup inválido.', 'danger');
    } finally {
      e.target.value = '';
    }
  };

  const applyImport = async (mode: 'replace' | 'merge') => {
    if (!pendingBackup) return;
    if (mode === 'replace') {
      const ok = await confirm({
        title: 'Substituir todos os dados atuais?',
        description:
          'Esta ação sobrescreverá todas as suas páginas, rotinas, finanças e imagens locais atuais pelos dados do arquivo de backup.',
        confirmLabel: 'Sim, substituir tudo',
        danger: true,
      });
      if (!ok) return;
    }

    try {
      setBusy(true);
      const restored = await importBackup(pendingBackup, mode, data);
      replaceAllData(restored);
      setPendingBackup(null);
      toast(
        mode === 'replace'
          ? 'Backup restaurado (dados substituídos com sucesso).'
          : 'Backup mesclado com seus dados atuais.',
        'success'
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erro ao importar backup.', 'danger');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-container narrow stack-lg page-enter">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Configurações</h1>
          <p className="page-subtitle">
            Personalize a aparência, configure a integração com o Chaos Control e gerencie backups offline.
          </p>
        </div>
      </div>

      {/* 1. Personalização de Aparência */}
      <section className="card stack-md">
        <div className="flex-between flex-wrap">
          <h2 style={{ margin: 0, fontSize: '1.15rem' }} className="flex-row">
            <Palette size={18} style={{ color: 'var(--accent)' }} /> Aparência
          </h2>
          <button type="button" className="btn btn-sm" onClick={handleRestoreDefaultTheme}>
            <RotateCcw size={14} /> Restaurar padrão
          </button>
        </div>

        {/* Paletas rápidas */}
        <div>
          <label className="field-label">Paletas rápidas</label>
          <div className="flex-row flex-wrap">
            {THEME_PRESETS.map((preset) => {
              const isCurrent =
                data.theme.bgColor.toLowerCase() === preset.bgColor &&
                data.theme.textColor.toLowerCase() === preset.textColor &&
                data.theme.accentColor.toLowerCase() === preset.accentColor;
              return (
                <button
                  key={preset.name}
                  type="button"
                  className={`preset-theme-btn ${isCurrent ? 'active' : ''}`}
                  onClick={() =>
                    updateTheme({
                      bgColor: preset.bgColor,
                      textColor: preset.textColor,
                      accentColor: preset.accentColor,
                    })
                  }
                >
                  <span
                    className="preset-swatch"
                    style={{
                      background: preset.bgColor,
                      borderColor: preset.accentColor,
                    }}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 99,
                        background: preset.accentColor,
                        display: 'block',
                      }}
                    />
                  </span>
                  <span>{preset.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            gap: 14,
          }}
        >
          <div>
            <label className="field-label">Cor de fundo</label>
            <div className="flex-row">
              <input
                type="color"
                value={sanitizeHexColor(data.theme.bgColor, '#191919')}
                onChange={(e) => updateTheme({ bgColor: e.target.value })}
                className="color-swatch-input"
              />
              <input
                className="input"
                value={data.theme.bgColor}
                onChange={(e) => updateTheme({ bgColor: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="field-label">Cor de texto</label>
            <div className="flex-row">
              <input
                type="color"
                value={sanitizeHexColor(data.theme.textColor, '#f0efed')}
                onChange={(e) => updateTheme({ textColor: e.target.value })}
                className="color-swatch-input"
              />
              <input
                className="input"
                value={data.theme.textColor}
                onChange={(e) => updateTheme({ textColor: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="field-label">Cor de destaque</label>
            <div className="flex-row">
              <input
                type="color"
                value={sanitizeHexColor(data.theme.accentColor, '#7c6af7')}
                onChange={(e) => updateTheme({ accentColor: e.target.value })}
                className="color-swatch-input"
              />
              <input
                className="input"
                value={data.theme.accentColor}
                onChange={(e) => updateTheme({ accentColor: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 14,
          }}
        >
          <div>
            <label className="field-label">Fonte</label>
            <select
              className="select"
              value={data.theme.fontFamily}
              onChange={(e) => updateTheme({ fontFamily: e.target.value as FontFamilyOption })}
            >
              <option value="sans">Padrão limpa (Sans-serif)</option>
              <option value="serif">Editorial (Serif)</option>
              <option value="mono">Técnica (Monospace)</option>
              <option value="rounded">Suave (Arredondada)</option>
            </select>
          </div>

          <div>
            <label className="field-label">Tamanho da fonte ({data.theme.fontSize}px)</label>
            <input
              type="range"
              min={13}
              max={20}
              step={1}
              value={data.theme.fontSize}
              onChange={(e) => updateTheme({ fontSize: Number(e.target.value) })}
              style={{ width: '100%', accentColor: 'var(--accent)' }}
            />
          </div>
        </div>

        {/* Imagem/GIF de fundo opcional */}
        <div
          style={{
            paddingTop: 12,
            borderTop: '1px solid var(--border-subtle)',
          }}
          className="stack-sm"
        >
          <label className="field-label">Imagem ou GIF de fundo (opcional, salvo localmente)</label>
          <input
            ref={bgFileRef}
            type="file"
            accept="image/*,.gif"
            style={{ display: 'none' }}
            onChange={handlePickWallpaper}
          />
          <div className="flex-row flex-wrap">
            <button type="button" className="btn btn-sm" onClick={() => bgFileRef.current?.click()}>
              <ImagePlus size={14} /> Escolher imagem / GIF de fundo
            </button>
            {data.theme.backgroundImageId && (
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => updateTheme({ backgroundImageId: null })}
              >
                <Trash2 size={14} /> Remover fundo
              </button>
            )}
          </div>
          {data.theme.backgroundImageId && (
            <div style={{ maxWidth: 320 }}>
              <label className="field-label">
                Opacidade do fundo ({Math.round(data.theme.backgroundOpacity * 100)}%)
              </label>
              <input
                type="range"
                min={0.05}
                max={0.6}
                step={0.01}
                value={data.theme.backgroundOpacity}
                onChange={(e) => updateTheme({ backgroundOpacity: Number(e.target.value) })}
                style={{ width: '100%', accentColor: 'var(--accent)' }}
              />
            </div>
          )}
        </div>
      </section>

      {/* 2. Integração com o Chaos Control */}
      <section className="card stack-md">
        <div className="flex-between flex-wrap">
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Integração — Chaos Control</h2>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => handleOpenChaosControl()}
          >
            <Wallet size={14} /> Testar abertura
          </button>
        </div>

        <div>
          <label className="field-label">Caminho / URL / pacote do Chaos Control</label>
          <div className="flex-row flex-wrap">
            <input
              className="input"
              style={{ flex: 1, minWidth: 220 }}
              placeholder="Ex.: C:\...\Chaos Control.exe ou br.com.chaoscontrol.financeiro ou https://..."
              value={data.chaosControl.target}
              onChange={(e) =>
                updateData((prev) => ({
                  ...prev,
                  chaosControl: { ...prev.chaosControl, target: e.target.value },
                }))
              }
            />
            {isElectron && (
              <button type="button" className="btn" onClick={handlePickChaosExe}>
                <FolderOpen size={15} /> Procurar arquivo...
              </button>
            )}
          </div>
        </div>

        <label className="flex-row" style={{ cursor: 'pointer', fontSize: '0.88rem' }}>
          <input
            type="checkbox"
            checked={data.chaosControl.preferInternalView}
            onChange={(e) =>
              updateData((prev) => ({
                ...prev,
                chaosControl: { ...prev.chaosControl, preferInternalView: e.target.checked },
              }))
            }
            style={{ accentColor: 'var(--accent)' }}
          />
          Quando for uma URL (http/https), abrir em janela/WebView interna como padrão
        </label>

        <div
          className="muted"
          style={{
            fontSize: '0.82rem',
            background: 'color-mix(in srgb, var(--bg-base) 55%, transparent)',
            padding: 12,
            borderRadius: 8,
            border: '1px solid var(--border-subtle)',
          }}
        >
          <strong>Como configurar por plataforma:</strong>
          <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
            <li>
              <strong>Android (APK):</strong> mantenha o pacote oficial{' '}
              <code>br.com.chaoscontrol.financeiro</code> (já preenchido por padrão).
            </li>
            <li>
              <strong>PC (Windows / Linux / Mac):</strong> selecione o executável{' '}
              <code>Chaos Control.exe</code>, a pasta do projeto (com <code>www/index.html</code>)
              ou deixe vazio no Windows para detecção automática do instalador padrão.
            </li>
            <li>
              <strong>Web / PWA (fallback):</strong> informe a URL onde o Chaos Control está rodando
              (ex.: <code>http://localhost:4173</code> ou o endereço HTTPS da PWA).
            </li>
          </ul>
        </div>
      </section>

      {/* 3. Importar e Exportar Dados */}
      <section className="card stack-md">
        <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Importar e Exportar dados (Backup offline)</h2>
        <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
          Exporta um arquivo <code>.json</code> versionado (v{data.schemaVersion}) contendo todas as
          suas tabelas, rotina, diário, objetivos, finanças, configurações e todas as imagens/GIFs
          locais em base64.
        </p>

        <input
          ref={importFileRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={handleSelectImportFile}
        />

        <div className="flex-row flex-wrap">
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={handleExportJson}
          >
            <Download size={15} /> Exportar backup (.json)
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => importFileRef.current?.click()}
          >
            <Upload size={15} /> Importar backup (.json)
          </button>
        </div>

        {/* Painel de escolha: Substituir ou Mesclar após carregar o arquivo */}
        {pendingBackup && (
          <div
            className="card stack-sm"
            style={{
              borderColor: 'var(--accent)',
              background: 'color-mix(in srgb, var(--accent) 10%, var(--bg-surface))',
            }}
          >
            <strong>Backup carregado e validado!</strong>
            <div className="muted" style={{ fontSize: '0.84rem' }}>
              Versão do formato: v{pendingBackup.schemaVersion} • Exportado em:{' '}
              {new Date(pendingBackup.exportedAt).toLocaleString('pt-BR')} • Mídias incluídas:{' '}
              {pendingBackup.media.length}
            </div>
            <div className="flex-row flex-wrap" style={{ marginTop: 6 }}>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={busy}
                onClick={() => applyImport('replace')}
              >
                Substituir tudo
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy}
                onClick={() => applyImport('merge')}
              >
                Mesclar com dados atuais
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setPendingBackup(null)}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
