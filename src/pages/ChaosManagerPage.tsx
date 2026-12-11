import { ExchangePanel } from '../components/finance/ExchangePanel';
import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Clock,
  ExternalLink,
  FileJson,
  Globe,
  Landmark,
  Lock,
  PiggyBank,
  Settings,
  Sliders,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import {
  CHAOS_ANDROID_PACKAGE,
  CHAOS_SNAPSHOT_COLLECTION,
  CHAOS_SNAPSHOT_SINGLETON_ID,
  getRuntimeEnvironment,
  isHttpUrl,
  loadChaosConfig,
  loadChaosMapping,
  loadChaosSnapshot,
  saveChaosMapping,
  saveChaosSnapshot,
} from '../services/chaosControlService';
import { useApp } from '../store/AppContext';
import type {
  ChaosControlConfig,
  ChaosCustomFieldMapping,
  ChaosSnapshotEntity,
} from '../types';
import {
  DEFAULT_CHAOS_MAPPING,
  parseChaosBackupJsonText,
  parseCustomChaosBackup,
} from '../utils/chaosControlParser';
import { formatCurrencyBRL } from '../utils/currency';
import { getMonthLabelPt } from '../utils/tableUtils';

function formatMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return `${getMonthLabelPt(m - 1)} de ${y}`;
}

function formatDateTimeBr(iso: string): string {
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

export const ChaosManagerPage: React.FC = () => {
  const {
    setRoute,
    openChaosGestor,
    removeEntity,
    toast,
    chaosRevision,
    bumpChaosRevision,
  } = useApp();

  const runtimeEnv = getRuntimeEnvironment();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [config, setConfig] = useState<ChaosControlConfig | null>(null);
  const [snapshot, setSnapshot] = useState<ChaosSnapshotEntity | null>(null);
  const [mapping, setMapping] = useState<ChaosCustomFieldMapping>(DEFAULT_CHAOS_MAPPING);
  const [loading, setLoading] = useState(true);

  // Estado para mapeamento manual quando o JSON não é nativo v2.0.0
  const [showMapper, setShowMapper] = useState(false);
  const [pendingRawJson, setPendingRawJson] = useState<{
    fileName: string;
    rawData: unknown;
    availablePaths: string[];
  } | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([loadChaosConfig(), loadChaosSnapshot(), loadChaosMapping()])
      .then(([cfg, snap, map]) => {
        if (!active) return;
        setConfig(cfg);
        setSnapshot(snap);
        setMapping(map);
      })
      .catch((err) => console.error('Erro ao carregar dados do Gestor:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [chaosRevision]);

  const handleSelectJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseChaosBackupJsonText(
        text,
        file.name,
        CHAOS_SNAPSHOT_SINGLETON_ID
      );

      if (parsed.ok && parsed.snapshot) {
        const saved = await saveChaosSnapshot(parsed.snapshot);
        setSnapshot(saved);
        setPendingRawJson(null);
        setShowMapper(false);
        bumpChaosRevision();
        toast(
          `Backup "${file.name}" importado em modo somente leitura (${saved.movementsCount} lançamentos).`,
          'success'
        );
        return;
      }

      if (parsed.needsCustomMapping && parsed.rawData) {
        setPendingRawJson({
          fileName: file.name,
          rawData: parsed.rawData,
          availablePaths: parsed.availablePaths || [],
        });
        setShowMapper(true);
        toast(
          'Formato diferente do padrão Chaos Control v2.0.0. Ajuste o mapeamento de campos abaixo.',
          'warning'
        );
        return;
      }

      toast(parsed.error || 'Não foi possível ler o arquivo JSON.', 'danger');
    } catch (err) {
      toast(
        err instanceof Error ? err.message : 'Erro ao ler o arquivo JSON selecionado.',
        'danger'
      );
    }
  };

  const handleApplyCustomMapping = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveChaosMapping(mapping);

    if (!pendingRawJson) {
      toast('Mapeamento de campos salvo para futuras importações.', 'success');
      return;
    }

    const res = parseCustomChaosBackup(
      pendingRawJson.rawData,
      pendingRawJson.fileName,
      CHAOS_SNAPSHOT_SINGLETON_ID,
      mapping
    );

    if (res.ok && res.snapshot) {
      const saved = await saveChaosSnapshot(res.snapshot);
      setSnapshot(saved);
      setPendingRawJson(null);
      setShowMapper(false);
      bumpChaosRevision();
      toast(`Backup "${saved.fileName}" importado via mapeamento configurável.`, 'success');
    } else {
      toast(res.error || 'Revise os campos informados no mapeamento.', 'warning');
    }
  };

  const handleRemoveSnapshot = async () => {
    if (!snapshot) return;
    await removeEntity<ChaosSnapshotEntity>({
      collection: CHAOS_SNAPSHOT_COLLECTION,
      id: snapshot.id,
      label: `Resumo importado (${snapshot.fileName})`,
      description:
        'Remove apenas a cópia somente leitura exibida no Rottontina. Os arquivos e dados do Chaos Control não serão tocados.',
      onDeleted: () => {
        setSnapshot(null);
        bumpChaosRevision();
      },
    });
  };

  const webUrlAvailable = Boolean(
    config && (isHttpUrl(config.target) || isHttpUrl(config.fallbackUrl))
  );

  const envLabel =
    runtimeEnv === 'electron'
      ? 'PC / Desktop (Electron)'
      : runtimeEnv === 'android'
      ? 'Android (Capacitor)'
      : 'Navegador / PWA';

  return (
    <div className="page-container narrow page-enter stack-lg">
      {/* Cabeçalho */}
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title flex-row" style={{ gap: 10 }}>
            <Landmark size={26} style={{ color: '#fbbf24' }} /> Gestor (Chaos Control)
          </h1>
          <p className="page-subtitle">
            Pasta compartilhada com o Chaos Control e importação alternativa de backup JSON
            para exibir seu saldo na Página Inicial e em VIDA EM RESUMO.
          </p>
        </div>

        <div className="flex-row flex-wrap" style={{ gap: 8 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openChaosGestor()}
          >
            <ExternalLink size={16} /> Abrir Chaos Control
          </button>
          {webUrlAvailable && (
            <button
              type="button"
              className="btn"
              onClick={() => openChaosGestor({ forceWebView: true })}
            >
              <Globe size={15} /> WebView interna
            </button>
          )}
          <button type="button" className="btn" onClick={() => setRoute('settings')}>
            <Settings size={15} /> Configurar destino
          </button>
        </div>
      </div>

      {/* Status da conexão / destino configurado */}
      <section className="card stack-sm">
        <div className="flex-between flex-wrap">
          <div className="flex-row" style={{ gap: 8 }}>
            <strong style={{ fontSize: '0.96rem' }}>Destino configurado do Gestor</strong>
            <span className="stage-badge">{envLabel}</span>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setRoute('settings')}
          >
            Editar em Configurações
          </button>
        </div>

        <div className="chaos-config-preview">
          <div>
            <span className="muted" style={{ fontSize: '0.78rem' }}>
              Caminho / URL / pacote:
            </span>
            <div style={{ fontWeight: 600, fontSize: '0.88rem', wordBreak: 'break-all' }}>
              {config?.target?.trim()
                ? config.target
                : runtimeEnv === 'electron'
                ? 'Detecção automática no Windows (ou fallback URL)'
                : runtimeEnv === 'android'
                ? CHAOS_ANDROID_PACKAGE
                : 'Não definido (usará URL de fallback)'}
            </div>
          </div>

          <div>
            <span className="muted" style={{ fontSize: '0.78rem' }}>
              Fallback WebView / URL:
            </span>
            <div style={{ fontSize: '0.86rem', wordBreak: 'break-all' }}>
              {config?.fallbackUrl?.trim() || 'Nenhum configurado'}
            </div>
          </div>
        </div>
      </section>

      <ExchangePanel settings />
      {/* Importação somente leitura de backup JSON */}
      <section className="card stack-md" aria-label="Importação somente leitura do backup JSON">
        <div className="flex-between flex-wrap">
          <div>
            <h2 style={{ margin: 0, fontSize: '1.08rem' }} className="flex-row">
              <FileJson size={18} style={{ color: '#fbbf24' }} /> Backup JSON do Chaos Control
            </h2>
            <p className="muted" style={{ margin: '3px 0 0', fontSize: '0.83rem' }}>
              No Chaos Control, exporte em <strong>Importar e exportar → Fazer backup JSON</strong>{' '}
              (<code>ChaosControl-AAAA-MM-DD.json</code>) e importe aqui para leitura.
            </p>
          </div>

          <div className="flex-row flex-wrap" style={{ gap: 8 }}>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={handleSelectJsonFile}
            />
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={15} /> {snapshot ? 'Atualizar backup JSON' : 'Importar backup JSON'}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowMapper((v) => !v)}
            >
              <Sliders size={14} /> Mapeamento de campos
            </button>
          </div>
        </div>

        <div className="chaos-readonly-banner">
          <Lock size={15} style={{ color: '#34d399', flexShrink: 0 }} />
          <span>
            <strong>Modo somente leitura garantido:</strong> o Rottontina apenas lê o arquivo JSON
            escolhido e salva um resumo local próprio. Nenhum arquivo ou banco do Chaos Control é
            modificado.
          </span>
        </div>

        {/* Mapeamento configurável de campos (para JSONs personalizados) */}
        {showMapper && (
          <form className="chaos-mapper-box stack-md" onSubmit={handleApplyCustomMapping}>
            <div className="flex-between flex-wrap">
              <div>
                <strong style={{ fontSize: '0.94rem' }}>
                  Mapeamento de campos configurável (fallback para JSON não padrão)
                </strong>
                <div className="muted" style={{ fontSize: '0.78rem' }}>
                  {pendingRawJson
                    ? `Arquivo carregado aguardando mapeamento: ${pendingRawJson.fileName}`
                    : 'Usado automaticamente se você importar um JSON fora do esquema nativo Version: 1.'}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setMapping(DEFAULT_CHAOS_MAPPING)}
              >
                Restaurar padrão
              </button>
            </div>

            {pendingRawJson && pendingRawJson.availablePaths.length > 0 && (
              <div className="stack-sm">
                <span className="muted" style={{ fontSize: '0.78rem' }}>
                  Campos detectados no arquivo:
                </span>
                <div className="flex-row flex-wrap" style={{ gap: 5 }}>
                  {pendingRawJson.availablePaths.slice(0, 18).map((p) => (
                    <code key={p} className="chaos-path-chip">
                      {p}
                    </code>
                  ))}
                </div>
                <datalist id="chaos-detected-paths">
                  {pendingRawJson.availablePaths.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>
            )}

            <div className="chaos-mapper-grid">
              <div className="field-group">
                <label className="field-label">Estrutura do JSON</label>
                <select
                  className="input"
                  value={mapping.mode}
                  onChange={(e) =>
                    setMapping((m) => ({
                      ...m,
                      mode: e.target.value as 'summary' | 'movements',
                    }))
                  }
                >
                  <option value="movements">Lista de lançamentos (array)</option>
                  <option value="summary">Campos diretos de resumo</option>
                </select>
              </div>

              <div className="field-group">
                <label className="field-label">Unidade dos valores numéricos</label>
                <select
                  className="input"
                  value={mapping.valueUnit}
                  onChange={(e) =>
                    setMapping((m) => ({
                      ...m,
                      valueUnit: e.target.value as 'centavos' | 'reais',
                    }))
                  }
                >
                  <option value="centavos">Centavos inteiros (ex.: 15000 = R$ 150,00)</option>
                  <option value="reais">Reais decimais (ex.: 150.00 = R$ 150,00)</option>
                </select>
              </div>
            </div>

            {mapping.mode === 'movements' ? (
              <div className="chaos-mapper-grid">
                <div className="field-group">
                  <label className="field-label">Caminho do array de lançamentos</label>
                  <input
                    className="input"
                    list="chaos-detected-paths"
                    value={mapping.movementsArrayPath}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, movementsArrayPath: e.target.value }))
                    }
                    placeholder="Ex.: Movements (vazio se a raiz for array)"
                  />
                </div>
                <div className="field-group">
                  <label className="field-label">Campo de valor em cada item</label>
                  <input
                    className="input"
                    value={mapping.amountField}
                    onChange={(e) => setMapping((m) => ({ ...m, amountField: e.target.value }))}
                    placeholder="Ex.: Cents ou valor"
                  />
                </div>
                <div className="field-group">
                  <label className="field-label">Campo de data (YYYY-MM-DD)</label>
                  <input
                    className="input"
                    value={mapping.dateField}
                    onChange={(e) => setMapping((m) => ({ ...m, dateField: e.target.value }))}
                    placeholder="Ex.: Date ou data"
                  />
                </div>
                <div className="field-group">
                  <label className="field-label">Campo booleano de pendente (opcional)</label>
                  <input
                    className="input"
                    value={mapping.pendingField}
                    onChange={(e) => setMapping((m) => ({ ...m, pendingField: e.target.value }))}
                    placeholder="Ex.: Pending"
                  />
                </div>
              </div>
            ) : (
              <div className="chaos-mapper-grid">
                <div className="field-group">
                  <label className="field-label">Caminho do Saldo Total</label>
                  <input
                    className="input"
                    list="chaos-detected-paths"
                    value={mapping.totalBalancePath}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, totalBalancePath: e.target.value }))
                    }
                    placeholder="Ex.: total ou resumo.saldo"
                  />
                </div>
                <div className="field-group">
                  <label className="field-label">Caminho do Reservado / Caixinhas</label>
                  <input
                    className="input"
                    list="chaos-detected-paths"
                    value={mapping.reservedBalancePath}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, reservedBalancePath: e.target.value }))
                    }
                    placeholder="Ex.: reserved"
                  />
                </div>
                <div className="field-group">
                  <label className="field-label">Caminho do Saldo Disponível (opcional)</label>
                  <input
                    className="input"
                    list="chaos-detected-paths"
                    value={mapping.availableBalancePath}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, availableBalancePath: e.target.value }))
                    }
                    placeholder="Ex.: available"
                  />
                </div>
                <div className="field-group">
                  <label className="field-label">Caminho de Entradas do mês (opcional)</label>
                  <input
                    className="input"
                    list="chaos-detected-paths"
                    value={mapping.monthIncomePath}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, monthIncomePath: e.target.value }))
                    }
                    placeholder="Ex.: income"
                  />
                </div>
                <div className="field-group">
                  <label className="field-label">Caminho de Saídas do mês (opcional)</label>
                  <input
                    className="input"
                    list="chaos-detected-paths"
                    value={mapping.monthExpensePath}
                    onChange={(e) =>
                      setMapping((m) => ({ ...m, monthExpensePath: e.target.value }))
                    }
                    placeholder="Ex.: expense"
                  />
                </div>
              </div>
            )}

            <div className="flex-row" style={{ justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setShowMapper(false)}
              >
                Fechar
              </button>
              <button type="submit" className="btn btn-sm btn-primary">
                {pendingRawJson ? 'Aplicar mapeamento e importar' : 'Salvar mapeamento'}
              </button>
            </div>
          </form>
        )}

        {/* Resumo importado do Chaos Control */}
        {loading ? (
          <div className="placeholder-box" style={{ padding: 24 }}>
            <span className="muted">Carregando resumo do Chaos Control...</span>
          </div>
        ) : !snapshot ? (
          <div className="placeholder-box" style={{ padding: 30 }}>
            <FileJson size={28} className="muted" style={{ marginBottom: 8 }} />
            <div style={{ fontWeight: 600 }}>Nenhum backup JSON importado ainda</div>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.84rem' }}>
              Importe um arquivo <code>ChaosControl-AAAA-MM-DD.json</code> acima para ver seu saldo
              total, disponível, caixinhas e resultado do mês aqui, na Página Inicial e em VIDA EM
              RESUMO.
            </p>
          </div>
        ) : (
          <div className="stack-md">
            <div className="flex-between flex-wrap">
              <div className="flex-row flex-wrap" style={{ gap: 8 }}>
                <span className="stage-badge">
                  Arquivo: {snapshot.fileName}
                </span>
                <span className="stage-badge">
                  {snapshot.sourceFormat === 'chaos-v1'
                    ? 'Formato nativo Chaos Control v2 (Version 1)'
                    : 'Mapeamento configurável'}
                </span>
                <span className="muted" style={{ fontSize: '0.78rem' }}>
                  Importado em {formatDateTimeBr(snapshot.importedAt)}
                </span>
              </div>

              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={handleRemoveSnapshot}
              >
                <Trash2 size={14} /> Remover resumo
              </button>
            </div>

            {/* Cards principais de saldo */}
            <div className="finance-summary-grid">
              <div className="stat-card">
                <div className="stat-label flex-row" style={{ gap: 5 }}>
                  <Wallet size={13} style={{ color: 'var(--accent)' }} /> Saldo total
                </div>
                <div
                  className="stat-value finance-stat-value"
                  style={{
                    color:
                      snapshot.totalBalance > 0
                        ? '#10b981'
                        : snapshot.totalBalance < 0
                        ? '#ef4444'
                        : 'var(--text-base)',
                  }}
                >
                  {formatCurrencyBRL(snapshot.totalBalance)}
                </div>
                <div className="muted" style={{ fontSize: '0.76rem' }}>
                  Conta principal: {snapshot.primaryAccount}
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-label flex-row" style={{ gap: 5 }}>
                  <ArrowUpCircle size={13} style={{ color: '#10b981' }} /> Disponível livre
                </div>
                <div className="stat-value finance-stat-value" style={{ color: '#10b981' }}>
                  {formatCurrencyBRL(snapshot.availableBalance)}
                </div>
                <div className="muted" style={{ fontSize: '0.76rem' }}>
                  Saldo total − Caixinhas
                </div>
              </div>

              <div className="stat-card finance-piggy-total-card">
                <div className="stat-label flex-row" style={{ gap: 5 }}>
                  <PiggyBank size={13} style={{ color: '#fbbf24' }} /> Reservado em Caixinhas
                </div>
                <div className="stat-value finance-stat-value" style={{ color: '#fbbf24' }}>
                  {formatCurrencyBRL(snapshot.reservedBalance)}
                </div>
                <div className="muted" style={{ fontSize: '0.76rem' }}>
                  {snapshot.pocketsCount}{' '}
                  {snapshot.pocketsCount === 1 ? 'caixinha ativa' : 'caixinhas ativas'}
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-label flex-row" style={{ gap: 5 }}>
                  <ArrowDownCircle size={13} style={{ color: '#06b6d4' }} /> Resultado (
                  {formatMonthKey(snapshot.referenceMonthKey)})
                </div>
                <div
                  className="stat-value finance-stat-value"
                  style={{
                    color:
                      snapshot.monthResult > 0
                        ? '#10b981'
                        : snapshot.monthResult < 0
                        ? '#ef4444'
                        : 'var(--text-base)',
                  }}
                >
                  {formatCurrencyBRL(snapshot.monthResult)}
                </div>
                <div className="muted" style={{ fontSize: '0.75rem' }}>
                  +{formatCurrencyBRL(snapshot.monthIncome)} / −
                  {formatCurrencyBRL(snapshot.monthExpense)}
                </div>
              </div>
            </div>

            {/* Pendências e estatísticas do ledger */}
            <div className="flex-row flex-wrap muted" style={{ fontSize: '0.8rem', gap: 14 }}>
              <span className="flex-row" style={{ gap: 5 }}>
                <Clock size={13} /> A pagar pendente:{' '}
                <strong style={{ color: '#ef4444' }}>
                  {formatCurrencyBRL(snapshot.pendingPayable)}
                </strong>
              </span>
              <span>
                A receber pendente:{' '}
                <strong style={{ color: '#10b981' }}>
                  {formatCurrencyBRL(snapshot.pendingReceivable)}
                </strong>
              </span>
              <span>{snapshot.movementsCount} lançamentos</span>
              {snapshot.cardsCount > 0 && <span>{snapshot.cardsCount} cartão(ões)</span>}
            </div>

            {/* Caixinhas do Chaos Control */}
            {snapshot.pockets.length > 0 && (
              <div className="stack-sm">
                <strong style={{ fontSize: '0.92rem' }}>Caixinhas (somente leitura)</strong>
                <div className="chaos-pockets-grid">
                  {snapshot.pockets.map((pocket) => {
                    const pct =
                      pocket.goal && pocket.goal > 0
                        ? Math.min(100, Math.max(0, Math.round((pocket.balance / pocket.goal) * 100)))
                        : null;
                    return (
                      <div key={pocket.id} className="chaos-pocket-card">
                        <div className="flex-between">
                          <span className="flex-row" style={{ gap: 6, fontWeight: 600 }}>
                            <span
                              className="finance-legend-dot"
                              style={{ background: pocket.color }}
                            />
                            {pocket.name}
                          </span>
                          <strong style={{ color: '#fbbf24', fontSize: '0.9rem' }}>
                            {formatCurrencyBRL(pocket.balance)}
                          </strong>
                        </div>
                        {pct !== null && pocket.goal !== null && (
                          <div style={{ marginTop: 6 }}>
                            <div
                              className="flex-between muted"
                              style={{ fontSize: '0.74rem', marginBottom: 3 }}
                            >
                              <span>Meta: {formatCurrencyBRL(pocket.goal)}</span>
                              <span>{pct}%</span>
                            </div>
                            <div className="progress-track">
                              <div
                                className="progress-fill"
                                style={{ width: `${pct}%`, background: pocket.color }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
