import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  Bell,
  Calendar,
  Check,
  Download,
  FileDown,
  FileText,
  Fingerprint,
  Lock,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  applyBackupZip,
  DEFAULT_BACKUP_REMINDER_CONFIG,
  exportFullBackupZip,
  inspectBackupZip,
  loadBackupReminderConfig,
  saveBackupReminderConfig,
  type InspectedBackupZip,
} from '../../services/backupService';
import {
  exportDiaryDocument,
  exportRoutineDocument,
  exportYearGoalsDocument,
  type DiaryExportScope,
  type ExportFileFormat,
} from '../../services/exportService';
import { exportRoutineIcsFile, exportUpcomingIcsFile } from '../../utils/icsExport';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  dispatchLocalNotification,
  getNotificationPermissionState,
  loadNotificationSettings,
  requestLocalNotificationPermission,
  saveNotificationSettings,
} from '../../services/notificationService';
import {
  clearSecurityLock,
  configureSecurityPin,
  disableBiometricLock,
  enableBiometricLock,
  isBiometricAvailable,
  updateSecurityLockScope,
} from '../../services/securityService';
import {
  DEFAULT_TRASH_CONFIG,
  loadTrashConfig,
  saveTrashConfig,
} from '../../services/trashService';
import { useApp } from '../../store/AppContext';
import type {
  BackupReminderConfig,
  NotificationSettings,
  SecurityLockScope,
  TrashConfig,
} from '../../types';
import { getTodayIso } from '../../utils/tableUtils';

function formatDateTimeBr(iso: string | null): string {
  if (!iso) return 'Ainda não realizado';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Seções da Etapa 10 (v1.10.0) exibidas na tela de Configurações:
 * - Bloqueio local por PIN (hash) e biometria
 * - Notificações locais offline
 * - Backup completo (.zip) com lembrete 15/30 dias
 * - Exportar em Markdown (.md) ou PDF (Rotina, Objetivos e Diário)
 * - Retenção da Lixeira (7 a 30 dias)
 */
export const Stage10SettingsSections: React.FC = () => {
  const {
    securityConfig,
    refreshSecurityConfig,
    lockNow,
    confirm,
    toast,
    setRoute,
    bumpDataRevision,
    bumpHobbiesRevision,
    bumpChaosRevision,
    bumpTrashRevision,
  } = useApp();

  const todayIso = getTodayIso();

  // ---- 1. Segurança (PIN + Biometria) ----
  const [pinInput, setPinInput] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [selectedScope, setSelectedScope] = useState<Exclude<SecurityLockScope, 'off'>>(
    securityConfig.scope === 'diary' ? 'diary' : 'app'
  );
  const [biometricSupported, setBiometricSupported] = useState(false);

  // ---- 2. Notificações locais offline ----
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>(
    DEFAULT_NOTIFICATION_SETTINGS
  );
  const [notifPerm, setNotifPerm] = useState<'granted' | 'denied' | 'default' | 'unsupported'>(
    'default'
  );

  // ---- 3. Backup .zip ----
  const [backupReminder, setBackupReminder] = useState<BackupReminderConfig>(
    DEFAULT_BACKUP_REMINDER_CONFIG
  );
  const [exportingZip, setExportingZip] = useState(false);
  const [inspectedZip, setInspectedZip] = useState<InspectedBackupZip | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importingZip, setImportingZip] = useState(false);
  const zipInputRef = useRef<HTMLInputElement>(null);

  // ---- 4. Exportação Markdown / PDF ----
  const [diaryScopeKind, setDiaryScopeKind] = useState<'day' | 'month' | 'year'>('day');
  const [diaryDate, setDiaryDate] = useState(todayIso);
  const [diaryMonth, setDiaryMonth] = useState(todayIso.slice(0, 7));
  const [diaryYear, setDiaryYear] = useState(todayIso.slice(0, 4));
  const [exportBusy, setExportBusy] = useState(false);

  // ---- 5. Lixeira ----
  const [trashConfig, setTrashConfig] = useState<TrashConfig>(DEFAULT_TRASH_CONFIG);

  useEffect(() => {
    let active = true;
    Promise.all([
      isBiometricAvailable(),
      loadNotificationSettings(),
      getNotificationPermissionState(),
      loadBackupReminderConfig(),
      loadTrashConfig(),
    ])
      .then(([bioOk, nCfg, nPerm, bCfg, tCfg]) => {
        if (!active) return;
        setBiometricSupported(bioOk);
        setNotifSettings(nCfg);
        setNotifPerm(nPerm);
        setBackupReminder(bCfg);
        setTrashConfig(tCfg);
      })
      .catch((err) => console.error('Erro ao carregar ajustes da Etapa 10:', err));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (securityConfig.scope === 'app' || securityConfig.scope === 'diary') {
      setSelectedScope(securityConfig.scope);
    }
  }, [securityConfig.scope]);

  // ---------- Handlers Segurança ----------

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4,8}$/.test(pinInput.trim())) {
      toast('Digite um PIN numérico de 4 a 8 dígitos.', 'warning');
      return;
    }
    if (pinInput.trim() !== pinConfirm.trim()) {
      toast('Os dois campos de PIN não conferem.', 'warning');
      return;
    }
    try {
      await configureSecurityPin(pinInput.trim(), selectedScope);
      await refreshSecurityConfig();
      setPinInput('');
      setPinConfirm('');
      toast(
        selectedScope === 'app'
          ? 'Bloqueio por PIN ativado para o aplicativo inteiro.'
          : 'Bloqueio por PIN ativado exclusivamente para o Diário.',
        'success'
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erro ao salvar PIN.', 'danger');
    }
  };

  const handleChangeScope = async (nextScope: SecurityLockScope) => {
    if (nextScope === 'off') {
      const ok = await confirm({
        title: 'Desativar bloqueio local?',
        description:
          'O bloqueio por PIN e biometria será pausado. Você pode reativar quando quiser.',
        confirmLabel: 'Desativar',
        cancelLabel: 'Cancelar',
      });
      if (!ok) return;
    }
    try {
      await updateSecurityLockScope(nextScope);
      await refreshSecurityConfig();
      toast('Escopo de proteção atualizado.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Defina um PIN primeiro.', 'warning');
    }
  };

  const handleToggleBiometric = async () => {
    try {
      if (securityConfig.biometricEnabled) {
        await disableBiometricLock();
        await refreshSecurityConfig();
        toast('Desbloqueio por biometria desativado.', 'info');
      } else {
        await enableBiometricLock();
        await refreshSecurityConfig();
        toast('Biometria cadastrada com sucesso neste dispositivo!', 'success');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Falha ao configurar biometria.', 'warning');
    }
  };

  const handleRemovePin = async () => {
    const ok = await confirm({
      title: 'Remover PIN e desativar bloqueio?',
      description: 'O hash do PIN e a credencial biométrica local serão apagados.',
      confirmLabel: 'Remover bloqueio',
      cancelLabel: 'Cancelar',
      danger: true,
    });
    if (!ok) return;
    await clearSecurityLock();
    await refreshSecurityConfig();
    toast('Bloqueio local removido.', 'info');
  };

  // ---------- Handlers Notificações ----------

  const updateNotif = async (patch: Partial<NotificationSettings>) => {
    const next = { ...notifSettings, ...patch };
    setNotifSettings(next);
    await saveNotificationSettings(next);
  };

  const handleRequestNotifPermission = async () => {
    const res = await requestLocalNotificationPermission();
    setNotifPerm(res);
    if (res === 'granted') {
      await saveNotificationSettings(notifSettings);
      toast('Permissão para notificações locais concedida!', 'success');
    } else if (res === 'denied') {
      toast('Permissão negada no sistema/navegador. Habilite nas configurações do dispositivo.', 'warning');
    } else {
      toast('Notificações nativas indisponíveis neste navegador; alertas aparecerão na tela.', 'info');
    }
  };

  const handleTestNotification = async () => {
    const sent = await dispatchLocalNotification(
      'Rottontina — Teste local',
      'Notificações locais offline estão funcionando neste aparelho!',
      (fallbackMsg) => toast(fallbackMsg, 'info')
    );
    if (sent) toast('Notificação de teste enviada.', 'success');
  };

  // ---------- Handlers Backup .zip ----------

  const handleExportZip = async () => {
    setExportingZip(true);
    try {
      const res = await exportFullBackupZip();
      const updatedReminder = await loadBackupReminderConfig();
      setBackupReminder(updatedReminder);
      toast(
        `Backup ${res.fileName} exportado (${res.entitiesCount} registros e ${res.mediaCount} mídia(s)).`,
        'success'
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Falha ao gerar backup .zip.', 'danger');
    } finally {
      setExportingZip(false);
    }
  };

  const handlePickBackupZip = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const inspected = await inspectBackupZip(file);
      setInspectedZip(inspected);
      toast('Backup validado! Escolha Substituir ou Mesclar e confirme abaixo.', 'info');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Arquivo .zip inválido.', 'danger');
    }
  };

  const handleConfirmImportZip = async () => {
    if (!inspectedZip) return;
    const isReplace = importMode === 'replace';
    const ok = await confirm({
      title: isReplace
        ? 'Substituir todos os dados pelo backup?'
        : 'Mesclar backup com os dados atuais?',
      description: isReplace
        ? `Todos os dados locais atuais serão substituídos por "${inspectedZip.preview.fileName}" (${inspectedZip.preview.entitiesCount} registros e ${inspectedZip.preview.mediaCount} mídia(s)).`
        : `Os registros de "${inspectedZip.preview.fileName}" serão mesclados aos dados atuais sem apagar itens exclusivos deste aparelho.`,
      confirmLabel: isReplace ? 'Substituir tudo' : 'Mesclar dados',
      cancelLabel: 'Cancelar',
      danger: isReplace,
    });
    if (!ok) return;

    setImportingZip(true);
    try {
      const res = await applyBackupZip(inspectedZip, importMode);
      setInspectedZip(null);
      await refreshSecurityConfig();
      bumpHobbiesRevision();
      bumpChaosRevision();
      bumpTrashRevision();
      bumpDataRevision();
      toast(
        `Backup importado (${res.entitiesApplied} registros e ${res.mediaApplied} mídia(s)).`,
        'success'
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Falha ao importar backup .zip.', 'danger');
    } finally {
      setImportingZip(false);
    }
  };

  const handleChangeReminderDays = async (days: 0 | 15 | 30) => {
    const saved = await saveBackupReminderConfig({
      ...backupReminder,
      reminderDays: days,
    });
    setBackupReminder(saved);
    toast(
      days === 0
        ? 'Lembrete periódico de backup desativado.'
        : `Lembrete discreto configurado para ${days} dias sem backup.`,
      'success'
    );
  };

  // ---------- Handlers Exportação Markdown / PDF ----------

  const runExport = async (task: () => Promise<{ ok: boolean; message: string }>) => {
    setExportBusy(true);
    try {
      const res = await task();
      toast(res.message, res.ok ? 'success' : 'warning');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erro ao exportar documento.', 'danger');
    } finally {
      setExportBusy(false);
    }
  };

  const buildDiaryScope = (): DiaryExportScope => {
    if (diaryScopeKind === 'day') return { kind: 'day', date: diaryDate || todayIso };
    if (diaryScopeKind === 'month') {
      return { kind: 'month', monthKey: diaryMonth || todayIso.slice(0, 7) };
    }
    return { kind: 'year', year: diaryYear || todayIso.slice(0, 4) };
  };

  const handleExportDiary = (format: ExportFileFormat) => {
    runExport(() => exportDiaryDocument(format, buildDiaryScope()));
  };

  // ---------- Handlers Lixeira ----------

  const handleChangeTrashRetention = async (days: number) => {
    const saved = await saveTrashConfig({ ...trashConfig, retentionDays: days });
    setTrashConfig(saved);
    bumpTrashRevision();
    toast(`Retenção da Lixeira definida para ${saved.retentionDays} dias.`, 'success');
  };

  const hasPin = Boolean(securityConfig.pinHash);

  return (
    <>
      {/* 1. Segurança — Bloqueio local por PIN (hash) ou Biometria */}
      <section className="card stack-md" aria-label="Bloqueio local por PIN ou biometria">
        <div className="flex-between flex-wrap">
          <h2 style={{ margin: 0, fontSize: '1.1rem' }} className="flex-row">
            <Shield size={17} style={{ color: 'var(--accent)' }} /> Bloqueio local (PIN e biometria)
          </h2>
          <span className="stage-badge">
            {securityConfig.scope === 'app'
              ? 'Ativo: App inteiro'
              : securityConfig.scope === 'diary'
              ? 'Ativo: Só o Diário'
              : 'Desativado'}
          </span>
        </div>

        <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>
          Proteja o aplicativo inteiro ou apenas o <strong>Diário</strong>. O PIN é armazenado
          somente em <strong>hash PBKDF2-SHA256 com salt</strong> (nunca em texto puro).
        </p>

        {hasPin && (
          <div className="stack-sm">
            <label className="field-label">Onde aplicar o bloqueio</label>
            <div className="flex-row flex-wrap" style={{ gap: 6 }}>
              {(
                [
                  { id: 'app', label: 'App inteiro' },
                  { id: 'diary', label: 'Só o Diário' },
                  { id: 'off', label: 'Pausado' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`filter-chip ${securityConfig.scope === opt.id ? 'active' : ''}`}
                  onClick={() => handleChangeScope(opt.id)}
                >
                  {opt.label}
                </button>
              ))}

              {securityConfig.scope !== 'off' && (
                <button type="button" className="btn btn-sm" onClick={lockNow}>
                  <Lock size={13} /> Bloquear agora
                </button>
              )}
            </div>
          </div>
        )}

        <form className="stack-sm" onSubmit={handleSavePin}>
          <div className="chaos-mapper-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="sec-pin-input">
                {hasPin ? 'Novo PIN (4 a 8 dígitos)' : 'Criar PIN (4 a 8 dígitos)'}
              </label>
              <input
                id="sec-pin-input"
                type="password"
                inputMode="numeric"
                maxLength={8}
                className="input"
                placeholder="Ex.: 2580"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="sec-pin-confirm">
                Confirmar PIN
              </label>
              <input
                id="sec-pin-confirm"
                type="password"
                inputMode="numeric"
                maxLength={8}
                className="input"
                placeholder="Repita o PIN"
                value={pinConfirm}
                onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, ''))}
              />
            </div>

            {!hasPin && (
              <div className="field-group">
                <label className="field-label" htmlFor="sec-pin-scope">
                  Proteger
                </label>
                <select
                  id="sec-pin-scope"
                  className="input"
                  value={selectedScope}
                  onChange={(e) =>
                    setSelectedScope(e.target.value as Exclude<SecurityLockScope, 'off'>)
                  }
                >
                  <option value="app">App inteiro</option>
                  <option value="diary">Só o Diário</option>
                </select>
              </div>
            )}
          </div>

          <div className="flex-row flex-wrap" style={{ gap: 8 }}>
            <button type="submit" className="btn btn-primary btn-sm">
              <Check size={14} /> {hasPin ? 'Alterar PIN' : 'Ativar bloqueio por PIN'}
            </button>

            {hasPin && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleToggleBiometric}
                disabled={!biometricSupported && !securityConfig.biometricEnabled}
                title={
                  biometricSupported
                    ? 'Usa Windows Hello, Touch ID ou Biometria do Android via WebAuthn'
                    : 'Biometria não detectada neste navegador/dispositivo'
                }
              >
                <Fingerprint size={14} style={{ color: 'var(--accent)' }} />
                {securityConfig.biometricEnabled
                  ? 'Desativar biometria'
                  : biometricSupported
                  ? 'Ativar biometria do dispositivo'
                  : 'Biometria indisponível aqui'}
              </button>
            )}

            {hasPin && (
              <button type="button" className="btn btn-sm btn-danger" onClick={handleRemovePin}>
                Remover bloqueio
              </button>
            )}
          </div>
        </form>
      </section>

      {/* 2. Notificações locais offline */}
      <section className="card stack-md" aria-label="Notificações locais offline">
        <div className="flex-between flex-wrap">
          <h2 style={{ margin: 0, fontSize: '1.1rem' }} className="flex-row">
            <Bell size={17} style={{ color: 'var(--accent)' }} /> Notificações locais offline
          </h2>
          <span className="stage-badge">
            Permissão:{' '}
            {notifPerm === 'granted'
              ? 'Concedida'
              : notifPerm === 'denied'
              ? 'Negada'
              : notifPerm === 'unsupported'
              ? 'Fallback em tela'
              : 'Pendente'}
          </span>
        </div>

        <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>
          Alertas locais no Android e Desktop sem servidor: lembretes de <strong>O que vem por aí</strong>,
          lembrete noturno do <strong>Diário</strong>, fim de ciclos do <strong>Pomodoro</strong> e
          desbloqueio de <strong>Cápsulas do tempo</strong>.
        </p>

        <div className="stack-sm">
          <label className="flex-row" style={{ cursor: 'pointer', fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={notifSettings.enabled}
              onChange={(e) => updateNotif({ enabled: e.target.checked })}
            />
            <span>Ativar notificações locais do Rottontina</span>
          </label>

          <div
            className="stack-sm"
            style={{
              paddingLeft: 18,
              opacity: notifSettings.enabled ? 1 : 0.5,
              pointerEvents: notifSettings.enabled ? 'auto' : 'none',
            }}
          >
            <label className="flex-row" style={{ cursor: 'pointer', fontSize: '0.88rem' }}>
              <input
                type="checkbox"
                checked={notifSettings.upcomingEnabled}
                onChange={(e) => updateNotif({ upcomingEnabled: e.target.checked })}
              />
              <span>Itens de "O que vem por aí" na data/hora marcada</span>
            </label>

            <div className="flex-row flex-wrap" style={{ gap: 10 }}>
              <label className="flex-row" style={{ cursor: 'pointer', fontSize: '0.88rem' }}>
                <input
                  type="checkbox"
                  checked={notifSettings.diaryReminderEnabled}
                  onChange={(e) => updateNotif({ diaryReminderEnabled: e.target.checked })}
                />
                <span>Lembrete noturno do Diário às</span>
              </label>
              <input
                type="time"
                className="input"
                style={{ width: 120 }}
                value={notifSettings.diaryReminderTime}
                onChange={(e) => updateNotif({ diaryReminderTime: e.target.value })}
              />
            </div>

            <label className="flex-row" style={{ cursor: 'pointer', fontSize: '0.88rem' }}>
              <input
                type="checkbox"
                checked={notifSettings.pomodoroEnabled}
                onChange={(e) => updateNotif({ pomodoroEnabled: e.target.checked })}
              />
              <span>Fim de ciclos do Modo Foco / Pomodoro</span>
            </label>

            <label className="flex-row" style={{ cursor: 'pointer', fontSize: '0.88rem' }}>
              <input
                type="checkbox"
                checked={notifSettings.capsulesEnabled}
                onChange={(e) => updateNotif({ capsulesEnabled: e.target.checked })}
              />
              <span>Desbloqueio de Cápsulas do tempo</span>
            </label>
          </div>
        </div>

        <div className="flex-row flex-wrap" style={{ gap: 8 }}>
          {notifPerm !== 'granted' && (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={handleRequestNotifPermission}
            >
              Permitir notificações no aparelho
            </button>
          )}
          <button type="button" className="btn btn-sm" onClick={handleTestNotification}>
            <Bell size={14} /> Testar notificação
          </button>
        </div>
      </section>

      {/* 3. Exportar / Importar Backup completo (.zip) */}
      <section className="card stack-md" aria-label="Backup completo em ZIP">
        <div className="flex-between flex-wrap">
          <h2 style={{ margin: 0, fontSize: '1.1rem' }} className="flex-row">
            <Archive size={17} style={{ color: 'var(--accent)' }} /> Backup completo (.zip)
          </h2>
          <span className="muted" style={{ fontSize: '0.8rem' }}>
            Último backup: <strong>{formatDateTimeBr(backupReminder.lastBackupAt)}</strong>
          </span>
        </div>

        <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>
          Exporta um arquivo <code>.zip</code> com <code>backup.json</code> versionado e todas as
          imagens/GIFs em arquivos separados na pasta <code>media/</code>.
        </p>

        <div className="flex-row flex-wrap" style={{ gap: 8 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleExportZip}
            disabled={exportingZip}
          >
            <Download size={15} /> {exportingZip ? 'Gerando .zip...' : 'Exportar backup (.zip)'}
          </button>

          <input
            ref={zipInputRef}
            type="file"
            accept=".zip,application/zip"
            style={{ display: 'none' }}
            onChange={handlePickBackupZip}
          />
          <button
            type="button"
            className="btn"
            onClick={() => zipInputRef.current?.click()}
          >
            <Upload size={15} /> Importar backup (.zip)
          </button>
        </div>

        {/* Prévia de importação com escolha Substituir vs Mesclar */}
        {inspectedZip && (
          <div className="chaos-mapper-box stack-sm">
            <div className="flex-between flex-wrap">
              <strong>Prévia do backup: {inspectedZip.preview.fileName}</strong>
              <span className="stage-badge">
                v{inspectedZip.preview.appVersion} • esquema v{inspectedZip.preview.schemaVersion}
              </span>
            </div>

            <div className="muted" style={{ fontSize: '0.82rem' }}>
              Exportado em {formatDateTimeBr(inspectedZip.preview.exportedAt)} •{' '}
              <strong>{inspectedZip.preview.entitiesCount}</strong> registros,{' '}
              <strong>{inspectedZip.preview.mediaCount}</strong> imagem(ns)/GIF(s) e{' '}
              <strong>{inspectedZip.preview.trashCount}</strong> item(ns) na Lixeira.
            </div>

            <div className="flex-row flex-wrap" style={{ gap: 8, marginTop: 4 }}>
              <label className="flex-row" style={{ cursor: 'pointer', fontSize: '0.86rem' }}>
                <input
                  type="radio"
                  name="backup-import-mode"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                />
                <span>
                  <strong>Mesclar</strong> (mantém dados locais e adiciona/atualiza do backup)
                </span>
              </label>

              <label className="flex-row" style={{ cursor: 'pointer', fontSize: '0.86rem' }}>
                <input
                  type="radio"
                  name="backup-import-mode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                />
                <span>
                  <strong>Substituir tudo</strong> (apaga dados atuais e restaura o backup)
                </span>
              </label>
            </div>

            <div className="flex-row flex-wrap" style={{ gap: 8, marginTop: 4 }}>
              <button
                type="button"
                className={`btn btn-sm ${importMode === 'replace' ? 'btn-danger' : 'btn-primary'}`}
                onClick={handleConfirmImportZip}
                disabled={importingZip}
              >
                {importingZip
                  ? 'Importando...'
                  : importMode === 'replace'
                  ? 'Confirmar e substituir tudo'
                  : 'Confirmar e mesclar'}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setInspectedZip(null)}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* Lembrete discreto sem backup (15 / 30 dias) */}
        <div className="flex-between flex-wrap" style={{ paddingTop: 4 }}>
          <span className="muted" style={{ fontSize: '0.84rem' }}>
            Lembrete discreto na Página Inicial sem backup:
          </span>
          <div className="flex-row" style={{ gap: 6 }}>
            {([0, 15, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                className={`filter-chip ${backupReminder.reminderDays === days ? 'active' : ''}`}
                onClick={() => handleChangeReminderDays(days)}
              >
                {days === 0 ? 'Desativado' : `${days} dias`}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Exportar em Markdown (.md), PDF ou Calendário (.ics) */}
      <section className="card stack-md" aria-label="Exportar em Markdown, PDF ou Calendário">
        <h2 style={{ margin: 0, fontSize: '1.1rem' }} className="flex-row">
          <FileDown size={17} style={{ color: 'var(--accent)' }} /> Exportar em Markdown, PDF ou
          Calendário (.ics)
        </h2>

        <div className="stack-sm">
          <div className="export-row-card">
            <div>
              <strong>Rotina diária</strong>
              <div className="muted" style={{ fontSize: '0.8rem' }}>
                Tabelas de rotina em Markdown/PDF ou eventos semanais recorrentes em <code>.ics</code>.
              </div>
            </div>
            <div className="flex-row flex-wrap" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={exportBusy}
                onClick={() => runExport(() => exportRoutineDocument('md'))}
              >
                <FileText size={13} /> Markdown (.md)
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={exportBusy}
                onClick={() => runExport(() => exportRoutineIcsFile())}
                title="Importável no Google Calendar, Apple Calendar e Thunderbird"
              >
                <Calendar size={13} /> Calendário (.ics)
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={exportBusy}
                onClick={() => runExport(() => exportRoutineDocument('pdf'))}
              >
                <FileDown size={13} /> PDF
              </button>
            </div>
          </div>

          <div className="export-row-card">
            <div>
              <strong>O que vem por aí</strong>
              <div className="muted" style={{ fontSize: '0.8rem' }}>
                Compromissos datados e lembretes para importar no Google Calendar, Apple Calendar ou Thunderbird.
              </div>
            </div>
            <div className="flex-row" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={exportBusy}
                onClick={() => runExport(() => exportUpcomingIcsFile())}
              >
                <Calendar size={13} /> Exportar (.ics)
              </button>
            </div>
          </div>

          <div className="export-row-card">
            <div>
              <strong>Objetivos para o ano</strong>
              <div className="muted" style={{ fontSize: '0.8rem' }}>
                Áreas, itens com checkboxes concluídos/pendentes e progresso geral.
              </div>
            </div>
            <div className="flex-row" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={exportBusy}
                onClick={() => runExport(() => exportYearGoalsDocument('md'))}
              >
                <FileText size={13} /> Markdown (.md)
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={exportBusy}
                onClick={() => runExport(() => exportYearGoalsDocument('pdf'))}
              >
                <FileDown size={13} /> PDF
              </button>
            </div>
          </div>

          <div className="export-row-card" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <div className="flex-between flex-wrap">
              <div>
                <strong>Diário</strong>
                <div className="muted" style={{ fontSize: '0.8rem' }}>
                  Escolha um dia, um mês inteiro ou o ano completo (inclui humor, energia e textos).
                </div>
              </div>
              <div className="flex-row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={exportBusy}
                  onClick={() => handleExportDiary('md')}
                >
                  <FileText size={13} /> Markdown (.md)
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  disabled={exportBusy}
                  onClick={() => handleExportDiary('pdf')}
                >
                  <FileDown size={13} /> PDF
                </button>
              </div>
            </div>

            <div className="flex-row flex-wrap" style={{ gap: 8, marginTop: 8 }}>
              <div className="segmented-control">
                <button
                  type="button"
                  className={`segmented-btn ${diaryScopeKind === 'day' ? 'active' : ''}`}
                  onClick={() => setDiaryScopeKind('day')}
                >
                  Um dia
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${diaryScopeKind === 'month' ? 'active' : ''}`}
                  onClick={() => setDiaryScopeKind('month')}
                >
                  Um mês
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${diaryScopeKind === 'year' ? 'active' : ''}`}
                  onClick={() => setDiaryScopeKind('year')}
                >
                  O ano
                </button>
              </div>

              {diaryScopeKind === 'day' && (
                <input
                  type="date"
                  className="input"
                  style={{ width: 165 }}
                  value={diaryDate}
                  onChange={(e) => setDiaryDate(e.target.value)}
                />
              )}
              {diaryScopeKind === 'month' && (
                <input
                  type="month"
                  className="input"
                  style={{ width: 175 }}
                  value={diaryMonth}
                  onChange={(e) => setDiaryMonth(e.target.value)}
                />
              )}
              {diaryScopeKind === 'year' && (
                <input
                  type="number"
                  min={2000}
                  max={2100}
                  className="input"
                  style={{ width: 110 }}
                  value={diaryYear}
                  onChange={(e) => setDiaryYear(e.target.value)}
                />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Lixeira local (7 a 30 dias) */}
      <section className="card stack-md" aria-label="Configurações da Lixeira">
        <div className="flex-between flex-wrap">
          <h2 style={{ margin: 0, fontSize: '1.1rem' }} className="flex-row">
            <Trash2 size={17} style={{ color: '#ef4444' }} /> Lixeira local (7 a 30 dias)
          </h2>
          <button type="button" className="btn btn-sm" onClick={() => setRoute('trash')}>
            <Trash2 size={13} /> Abrir Lixeira
          </button>
        </div>

        <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>
          Todas as exclusões feitas no app passam por <code>deleteItem</code> e ficam guardadas na
          Lixeira para restauração durante o prazo configurado abaixo.
        </p>

        <div className="flex-between flex-wrap" style={{ gap: 12 }}>
          <div className="flex-row" style={{ gap: 10, flex: 1, minWidth: 220 }}>
            <input
              type="range"
              min={7}
              max={30}
              value={trashConfig.retentionDays}
              onChange={(e) =>
                setTrashConfig((prev) => ({
                  ...prev,
                  retentionDays: Number(e.target.value),
                }))
              }
              onMouseUp={(e) =>
                handleChangeTrashRetention(Number((e.target as HTMLInputElement).value))
              }
              onTouchEnd={(e) =>
                handleChangeTrashRetention(Number((e.target as HTMLInputElement).value))
              }
              style={{ flex: 1 }}
            />
            <strong style={{ minWidth: 74, textAlign: 'right' }}>
              {trashConfig.retentionDays} dias
            </strong>
          </div>

          <div className="flex-row" style={{ gap: 6 }}>
            {[7, 15, 30].map((d) => (
              <button
                key={d}
                type="button"
                className={`filter-chip ${trashConfig.retentionDays === d ? 'active' : ''}`}
                onClick={() => handleChangeTrashRetention(d)}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>
      </section>
    </>
  );
};
