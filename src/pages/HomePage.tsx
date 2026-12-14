import { useExchange } from '../services/exchange';
import { ExchangePanel } from '../components/finance/ExchangePanel';
import React, { useEffect, useState } from 'react';
import {
  Archive,
  ArrowRight,
  BookOpen,
  Calculator,
  CalendarDays,
  CheckSquare,
  Clock,
  Compass,
  Download,
  ExternalLink,
  Hourglass,
  Landmark,
  Lock,
  ShoppingCart,
  Sparkles,
  Sun,
  Target,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { APP_NAME, APP_VERSION } from '../config/appInfo';
import { DataTableWorkspace } from '../components/data-table/DataTableWorkspace';
import { MyDayCard } from '../components/home/MyDayCard';
import { HobbiesGridSection } from '../components/hobbies/HobbiesGridSection';
import { exportFullBackupZip, getBackupReminderStatus } from '../services/backupService';
import { loadChaosSnapshot } from '../services/chaosControlService';
import { ensureUpcomingTable } from '../services/tableService';
import { useApp } from '../store/AppContext';
import type { ChaosSnapshotEntity, TableRowEntity, TableSchemaRecord } from '../types';
import { formatCurrencyBRL } from '../utils/currency';

export const HomePage: React.FC = () => {
  const exchange = useExchange();
  const { setRoute, openChaosGestor, chaosRevision, toast } = useApp();
  const [upcomingTable, setUpcomingTable] = useState<TableSchemaRecord | null>(null);
  const [upcomingRows, setUpcomingRows] = useState<TableRowEntity[]>([]);
  const [loadingTable, setLoadingTable] = useState(true);
  const [chaosSnapshot, setChaosSnapshot] = useState<ChaosSnapshotEntity | null>(null);
  const [backupAlert, setBackupAlert] = useState<{
    overdue: boolean;
    daysSince: number | null;
    reminderDays: number;
  } | null>(null);
  const [dismissedBackupAlert, setDismissedBackupAlert] = useState(false);

  // Carrega (ou inicializa) a tabela "O que vem por aí" diretamente do repositório local
  useEffect(() => {
    let active = true;
    ensureUpcomingTable()
      .then(({ table, rows }) => {
        if (!active) return;
        setUpcomingTable(table);
        setUpcomingRows(rows);
      })
      .catch((err) => console.error('Erro ao carregar "O que vem por aí":', err))
      .finally(() => {
        if (active) setLoadingTable(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Carrega resumo somente leitura do Chaos Control (quando importado)
  useEffect(() => {
    let active = true;
    loadChaosSnapshot()
      .then((snap) => {
        if (active) setChaosSnapshot(snap);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [chaosRevision]);

  // Verifica lembrete discreto de backup periódico (15 ou 30 dias)
  useEffect(() => {
    let active = true;
    getBackupReminderStatus()
      .then((status) => {
        if (active && status.overdue) {
          setBackupAlert({
            overdue: true,
            daysSince: status.daysSince,
            reminderDays: status.reminderDays,
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleQuickBackupZip = async () => {
    try {
      const res = await exportFullBackupZip();
      setBackupAlert(null);
      toast(`Backup ${res.fileName} exportado com sucesso.`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Falha ao gerar backup .zip.', 'danger');
    }
  };

  return (
    <div className="page-container page-enter stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">{APP_NAME}</h1>
          <p className="page-subtitle">
            Sua central pessoal offline-first de rotina, vida, hobbies e finanças.
          </p>
        </div>
        <span className="stage-badge">v{APP_VERSION} • Etapa 22</span>
      </div>

      {/* Painel "Meu Dia" — agenda unificada de hoje */}
      <MyDayCard upcomingRows={upcomingRows} />

      {/* Lembrete discreto após 15 ou 30 dias sem backup */}
      {backupAlert?.overdue && !dismissedBackupAlert && (
        <div className="backup-reminder-banner flex-between flex-wrap" role="status">
          <div className="flex-row" style={{ gap: 10 }}>
            <Archive size={16} style={{ color: '#fbbf24', flexShrink: 0 }} />
            <span style={{ fontSize: '0.85rem' }}>
              Faz <strong>{backupAlert.daysSince ?? backupAlert.reminderDays} dias</strong> ou mais
              desde seu último backup. Salve uma cópia <code>.zip</code> para manter seus dados
              seguros.
            </span>
          </div>
          <div className="flex-row" style={{ gap: 6 }}>
            <button type="button" className="btn btn-sm btn-primary" onClick={handleQuickBackupZip}>
              <Download size={13} /> Fazer backup (.zip)
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setRoute('settings')}>
              Configurar
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={() => setDismissedBackupAlert(true)}
              aria-label="Dispensar lembrete por agora"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* 1. Cards de acesso às três seções principais */}
      <section className="home-sections-grid" aria-label="Acesso às seções">
        {/* Card Dia a Dia */}
        <div className="section-hub-card hub-indigo">
          <div className="section-hub-header">
            <span
              className="section-hub-icon"
              style={{ background: 'rgba(99, 102, 241, 0.18)', color: '#818cf8' }}
            >
              <Sun size={18} />
            </span>
            <div>
              <div>Dia a Dia</div>
              <div className="section-hub-sub">Tarefas, rotina e diário</div>
            </div>
          </div>

          <div className="section-hub-links">
            <button type="button" className="hub-link-btn" onClick={() => setRoute('weekly')}>
              <span className="flex-row">
                <CalendarDays size={15} /> Planejamento semanal
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <button type="button" className="hub-link-btn" onClick={() => setRoute('habits')}>
              <span className="flex-row">
                <Clock size={15} /> Hábitos
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <button type="button" className="hub-link-btn" onClick={() => setRoute('diary')}>
              <span className="flex-row">
                <BookOpen size={15} /> Diário
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
          </div>
        </div>

        {/* Card Vida */}
        <div className="section-hub-card hub-emerald">
          <div className="section-hub-header">
            <span
              className="section-hub-icon"
              style={{ background: 'rgba(16, 185, 129, 0.18)', color: '#34d399' }}
            >
              <Compass size={18} />
            </span>
            <div>
              <div>Vida</div>
              <div className="section-hub-sub">Objetivos, reflexões e visão</div>
            </div>
          </div>

          <div className="section-hub-links">
            <button type="button" className="hub-link-btn" onClick={() => setRoute('goals')}>
              <span className="flex-row">
                <Target size={15} /> Objetivos para o ano
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <button type="button" className="hub-link-btn" onClick={() => setRoute('reflection')}>
              <span className="flex-row">
                <Sparkles size={15} /> Reflexão mensal
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <button type="button" className="hub-link-btn" onClick={() => setRoute('bucket')}>
              <span className="flex-row">
                <CheckSquare size={15} /> Antes de morrer
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <button type="button" className="hub-link-btn" onClick={() => setRoute('capsules')}>
              <span className="flex-row">
                <Hourglass size={15} /> Cápsula do tempo
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <button type="button" className="hub-link-btn" onClick={() => setRoute('life-summary')}>
              <span className="flex-row">
                <Compass size={15} /> VIDA EM RESUMO
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
          </div>
        </div>

        {/* Card Finanças */}
        <div className="section-hub-card hub-amber">
          <div className="section-hub-header">
            <span
              className="section-hub-icon"
              style={{ background: 'rgba(245, 158, 11, 0.18)', color: '#fbbf24' }}
            >
              <Wallet size={18} />
            </span>
            <div>
              <div>Finanças</div>
              <div className="section-hub-sub">Compras, cofrinho e gestor</div>
            </div>
          </div>

          <div className="section-hub-links">
            <button type="button" className="hub-link-btn" onClick={() => setRoute('shopping')}>
              <span className="flex-row">
                <ShoppingCart size={15} /> Lista de compras
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <button type="button" className="hub-link-btn" onClick={() => setRoute('calculator')}>
              <span className="flex-row">
                <Calculator size={15} /> Calculadora mensal
              </span>
              <ArrowRight size={14} className="muted" />
            </button>
            <div className="chaos-hub-action-row">
              <button
                type="button"
                className="hub-link-btn"
                style={{ flex: 1 }}
                onClick={() => openChaosGestor()}
                title="Abrir Chaos Control diretamente"
              >
                <span className="flex-row">
                  <Landmark size={15} style={{ color: '#fbbf24' }} /> Gestor (Chaos Control)
                </span>
                <ExternalLink size={14} className="muted" />
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setRoute('gestor')}
                title="Abrir painel do Gestor e backup JSON"
              >
                <Upload size={13} /> JSON
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Resumo somente leitura do Chaos Control na Página Inicial (quando importado) */}
      <ExchangePanel />
      {!exchange.peer && chaosSnapshot && (
        <section
          className="card chaos-home-banner stack-sm"
          aria-label="Resumo financeiro do Chaos Control"
        >
          <div className="flex-between flex-wrap">
            <div className="flex-row" style={{ gap: 8 }}>
              <Landmark size={18} style={{ color: '#fbbf24' }} />
              <strong>Chaos Control — Resumo financeiro</strong>
              <span className="stage-badge flex-row" style={{ gap: 4 }}>
                <Lock size={11} /> Somente leitura
              </span>
            </div>

            <div className="flex-row flex-wrap" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => openChaosGestor()}
              >
                <ExternalLink size={13} /> Abrir Gestor
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setRoute('gestor')}
              >
                Detalhes / Atualizar JSON
              </button>
            </div>
          </div>

          <div className="finance-summary-grid">
            <div className="stat-card clickable" onClick={() => setRoute('gestor')}>
              <div className="stat-label">Saldo total</div>
              <div
                className="stat-value finance-stat-value"
                style={{
                  color:
                    chaosSnapshot.totalBalance > 0
                      ? '#10b981'
                      : chaosSnapshot.totalBalance < 0
                      ? '#ef4444'
                      : 'var(--text-base)',
                }}
              >
                {formatCurrencyBRL(chaosSnapshot.totalBalance)}
              </div>
            </div>

            <div className="stat-card clickable" onClick={() => setRoute('gestor')}>
              <div className="stat-label">Disponível livre</div>
              <div className="stat-value finance-stat-value" style={{ color: '#10b981' }}>
                {formatCurrencyBRL(chaosSnapshot.availableBalance)}
              </div>
            </div>

            <div className="stat-card clickable" onClick={() => setRoute('gestor')}>
              <div className="stat-label">Caixinhas</div>
              <div className="stat-value finance-stat-value" style={{ color: '#fbbf24' }}>
                {formatCurrencyBRL(chaosSnapshot.reservedBalance)}
              </div>
            </div>

            <div className="stat-card clickable" onClick={() => setRoute('gestor')}>
              <div className="stat-label">Resultado ({chaosSnapshot.referenceMonthKey})</div>
              <div
                className="stat-value finance-stat-value"
                style={{
                  color:
                    chaosSnapshot.monthResult > 0
                      ? '#10b981'
                      : chaosSnapshot.monthResult < 0
                      ? '#ef4444'
                      : 'var(--text-base)',
                }}
              >
                {formatCurrencyBRL(chaosSnapshot.monthResult)}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 2. Tabela "O que vem por aí" (Tabela + Calendário mensal sincronizados) */}
      <section className="card stack-md" aria-label="O que vem por aí" style={{ padding: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.22rem' }}>O que vem por aí</h2>
          <p className="muted" style={{ margin: '3px 0 0', fontSize: '0.86rem' }}>
            Eventos, compromissos e lembretes sincronizados entre Tabela editável e Calendário mensal.
          </p>
        </div>

        {loadingTable || !upcomingTable ? (
          <div className="placeholder-box" style={{ padding: 28 }}>
            <span className="muted">Carregando tabela local...</span>
          </div>
        ) : (
          <DataTableWorkspace
            table={upcomingTable}
            rows={upcomingRows}
            onTableChange={setUpcomingTable}
            onRowsChange={setUpcomingRows}
            enableCalendar
            enableReminders
            emptyMessage="Nenhum item cadastrado ainda. Clique em '+ Novo item' ou selecione um dia no calendário."
          />
        )}
      </section>

      {/* 3. Seção Hobbies no final da Página Inicial */}
      <HobbiesGridSection showHeading />
    </div>
  );
};
