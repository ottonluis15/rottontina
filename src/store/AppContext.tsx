import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getContrastColor } from '../utils/tableUtils';
import { setCurrencyPrivacyMode } from '../utils/currency';
import { DEFAULT_THEME } from '../config/appInfo';
import { initializeDatabase } from '../db/database';
import { getSettingValue, setSettingValue } from '../db/repository';
import { launchChaosControl, loadChaosConfig } from '../services/chaosControlService';
import { deleteItem, type DeleteItemResult } from '../services/deleteService';
import {
  checkDueLocalNotifications,
  syncAndroidScheduledNotifications,
} from '../services/notificationService';
import { DEFAULT_SECURITY_CONFIG, loadSecurityConfig } from '../services/securityService';
import { purgeExpiredTrashItems, restoreTrashEntry } from '../services/trashService';
import type {
  ConfirmOptions,
  DatabaseMeta,
  EntityBase,
  RouteKey,
  SecurityLockConfig,
  ThemeConfig,
  ToastMessage,
  TrashRecord,
} from '../types';

import type { SearchTarget } from '../search/types';

interface AppContextValue {
  searchTarget: SearchTarget | null;
  searchNavigation: number;
  openSearchTarget: (target: SearchTarget) => void;
  ready: boolean;
  dbMeta: DatabaseMeta | null;
  route: RouteKey;
  setRoute: (next: RouteKey) => void;
  activeHobbyId: string | null;
  openHobby: (hobbyId: string | null) => void;
  hobbiesRevision: number;
  bumpHobbiesRevision: () => void;
  chaosRevision: number;
  bumpChaosRevision: () => void;
  trashRevision: number;
  bumpTrashRevision: () => void;
  dataRevision: number;
  bumpDataRevision: () => void;
  securityConfig: SecurityLockConfig;
  refreshSecurityConfig: () => Promise<void>;
  isAppLocked: boolean;
  isDiaryLocked: boolean;
  unlockApp: () => void;
  unlockDiary: () => void;
  lockNow: () => void;
  chaosModal: { url: string | null; message: string } | null;
  closeChaosModal: () => void;
  openChaosGestor: (options?: { forceWebView?: boolean }) => Promise<void>;
  theme: ThemeConfig;
  updateTheme: (patch: Partial<ThemeConfig>) => void;
  resetTheme: () => Promise<void>;
  hideValues: boolean;
  toggleHideValues: () => void;
  quickNotesOpen: boolean;
  setQuickNotesOpen: (open: boolean) => void;
  toggleQuickNotes: () => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  confirmState: { options: ConfirmOptions; resolve: (value: boolean) => void } | null;
  toasts: ToastMessage[];
  toast: (
    text: string,
    tone?: ToastMessage['tone'],
    options?: { actionLabel?: string; onAction?: () => void; durationMs?: number }
  ) => void;
  dismissToast: (id: string) => void;
  removeEntity: <T extends EntityBase>(params: {
    collection: string;
    id: string;
    label: string;
    description?: string;
    onDeleted?: (item?: T) => void;
  }) => Promise<DeleteItemResult>;
}

const THEME_STORAGE_KEY = 'theme_config';
const PRIVACY_STORAGE_KEY = 'privacy_hide_values_v1';

const AppContext = createContext<AppContextValue | null>(null);

/** Garante formato hexadecimal válido (#rrggbb) antes de aplicar nas CSS variables */
export function sanitizeHexColor(color: string, fallback: string): string {
  const trimmed = (color || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  return fallback;
}

function restorePreferences(saved: Partial<ThemeConfig> | null): ThemeConfig {
  const color = (value: unknown, fallback: string) =>
    typeof value === 'string' ? sanitizeHexColor(value, fallback) : fallback;
  return {
    bgColor: color(saved?.bgColor, DEFAULT_THEME.bgColor),
    textColor: color(saved?.textColor, DEFAULT_THEME.textColor),
    accentColor: color(saved?.accentColor, DEFAULT_THEME.accentColor),
    fontSize: typeof saved?.fontSize === 'number' && Number.isFinite(saved.fontSize)
      ? Math.max(12, Math.min(22, Math.round(saved.fontSize))) : DEFAULT_THEME.fontSize,
    density: saved?.density === 'compact' ? 'compact' : 'comfortable',
  };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [dbMeta, setDbMeta] = useState<DatabaseMeta | null>(null);
  const [route, setRouteState] = useState<RouteKey>('home');
  const [searchTarget, setSearchTarget] = useState<SearchTarget | null>(null);
  const [searchNavigation, setSearchNavigation] = useState(0);
  const [activeHobbyId, setActiveHobbyId] = useState<string | null>(null);
  const [hobbiesRevision, setHobbiesRevision] = useState(0);
  const [chaosRevision, setChaosRevision] = useState(0);
  const [trashRevision, setTrashRevision] = useState(0);
  const [dataRevision, setDataRevision] = useState(0);
  const [securityConfig, setSecurityConfig] = useState<SecurityLockConfig>(DEFAULT_SECURITY_CONFIG);
  const [isAppLocked, setIsAppLocked] = useState(false);
  const [isDiaryLocked, setIsDiaryLocked] = useState(false);
  const [chaosModal, setChaosModal] = useState<{ url: string | null; message: string } | null>(
    null
  );
  const [theme, setTheme] = useState<ThemeConfig>(DEFAULT_THEME);
  const [hideValues, setHideValues] = useState(false);
  const [quickNotesOpen, setQuickNotesOpen] = useState(false);
  const lastUndoRef = useRef<{
    trashId: string;
    expiresAt: number;
    runUndo: () => Promise<void>;
  } | null>(null);

  const setRoute = useCallback((next: RouteKey) => {
    setSearchTarget(null);
    setRouteState(next);
    if (next !== 'hobbies') {
      setActiveHobbyId(null);
    }
  }, []);

  const openHobby = useCallback((hobbyId: string | null) => {
    setSearchTarget(null);
    setActiveHobbyId(hobbyId);
    if (hobbyId) {
      setRouteState('hobbies');
    }
  }, []);

  const openSearchTarget = useCallback((target: SearchTarget) => {
    setActiveHobbyId(target.hobbyId ?? null);
    setSearchTarget(target);
    setSearchNavigation(n => n + 1);
    setRouteState(target.route);
  }, []);

  const bumpHobbiesRevision = useCallback(() => {
    setHobbiesRevision((r) => r + 1);
  }, []);

  const bumpChaosRevision = useCallback(() => {
    setChaosRevision((r) => r + 1);
  }, []);

  const bumpTrashRevision = useCallback(() => {
    setTrashRevision((r) => r + 1);
  }, []);

  const bumpDataRevision = useCallback(() => {
    setDataRevision((r) => r + 1);
  }, []);

  const refreshSecurityConfig = useCallback(async () => {
    const cfg = await loadSecurityConfig();
    setSecurityConfig(cfg);
    if (cfg.scope === 'off' || !cfg.pinHash) {
      setIsAppLocked(false);
      setIsDiaryLocked(false);
    } else if (cfg.scope === 'app') {
      setIsDiaryLocked(false);
    } else if (cfg.scope === 'diary') {
      setIsAppLocked(false);
    }
  }, []);

  const unlockApp = useCallback(() => {
    setIsAppLocked(false);
  }, []);

  const unlockDiary = useCallback(() => {
    setIsDiaryLocked(false);
  }, []);

  const lockNow = useCallback(() => {
    if (!securityConfig.pinHash) return;
    if (securityConfig.scope === 'app') {
      setIsAppLocked(true);
    } else if (securityConfig.scope === 'diary') {
      setIsDiaryLocked(true);
    }
  }, [securityConfig.pinHash, securityConfig.scope]);

  const closeChaosModal = useCallback(() => {
    setChaosModal(null);
  }, []);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<{
    options: ConfirmOptions;
    resolve: (value: boolean) => void;
  } | null>(null);

  // Inicializa banco IndexedDB, carrega tema/segurança e limpa itens expirados da Lixeira
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const meta = await initializeDatabase();
        const [savedTheme, secCfg, savedPrivacy] = await Promise.all([
          getSettingValue<ThemeConfig>(THEME_STORAGE_KEY, DEFAULT_THEME),
          loadSecurityConfig(),
          getSettingValue<boolean>(PRIVACY_STORAGE_KEY, false),
        ]);
        await purgeExpiredTrashItems().catch(() => {});
        if (!active) return;
        setDbMeta(meta);
        setTheme(restorePreferences(savedTheme));
        const privacyOn = Boolean(savedPrivacy);
        setCurrencyPrivacyMode(privacyOn);
        setHideValues(privacyOn);
        setSecurityConfig(secCfg);
        if (secCfg.pinHash && secCfg.scope === 'app') {
          setIsAppLocked(true);
        } else if (secCfg.pinHash && secCfg.scope === 'diary') {
          setIsDiaryLocked(true);
        }
      } catch (err) {
        console.error('Erro ao inicializar banco local do Rottontina:', err);
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Uma restauração de backup pode trazer preferências de versões anteriores.
  useEffect(() => {
    if (!dataRevision) return;
    let active = true;
    getSettingValue<ThemeConfig>(THEME_STORAGE_KEY, DEFAULT_THEME)
      .then(saved => { if (active) setTheme(restorePreferences(saved)); })
      .catch(err => console.error('Erro ao restaurar aparência:', err));
    return () => { active = false; };
  }, [dataRevision]);

  // Aplica CSS variables globais sempre que o tema mudar
  useEffect(() => {
    const root = document.documentElement;
    const bg = sanitizeHexColor(theme.bgColor, DEFAULT_THEME.bgColor);
    const text = sanitizeHexColor(theme.textColor, DEFAULT_THEME.textColor);
    const accent = sanitizeHexColor(theme.accentColor, DEFAULT_THEME.accentColor);

    root.dataset.density = theme.density;
    root.dataset.black = String(bg.toLowerCase() === '#000000');
    root.style.colorScheme = getContrastColor(bg) === '#141414' ? 'light' : 'dark';
    root.style.setProperty('--on-accent', getContrastColor(accent));
    root.style.setProperty('--bg-base', bg);
    root.style.setProperty('--text-base', text);
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--font-size-base', `${theme.fontSize}px`);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', bg);
  }, [theme]);

  // Sincroniza o Modo Privacidade (esconder valores financeiros) com o formatador BRL e DOM
  useEffect(() => {
    setCurrencyPrivacyMode(hideValues);
    document.documentElement.dataset.privacy = String(hideValues);
  }, [hideValues]);

  const toggleHideValues = useCallback(() => {
    setHideValues((prev) => {
      const next = !prev;
      setCurrencyPrivacyMode(next);
      setSettingValue(PRIVACY_STORAGE_KEY, next).catch(() => {});
      return next;
    });
  }, []);

  const toggleQuickNotes = useCallback(() => {
    setQuickNotesOpen((prev) => !prev);
  }, []);

  // Atalhos globais: Ctrl+N / ⌘N (Notas rápidas) e Ctrl+Z / ⌘Z (Desfazer exclusão recente)
  useEffect(() => {
    if (!ready || isAppLocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
      );

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
        const key = e.key.toLowerCase();
        if (key === 'n' && !isEditing) {
          e.preventDefault();
          setQuickNotesOpen((v) => !v);
          return;
        }
        if (key === 'z' && !isEditing && lastUndoRef.current) {
          if (Date.now() <= lastUndoRef.current.expiresAt) {
            e.preventDefault();
            const pending = lastUndoRef.current;
            lastUndoRef.current = null;
            pending.runUndo().catch(() => {});
          } else {
            lastUndoRef.current = null;
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ready, isAppLocked]);

  const toast = useCallback(
    (
      text: string,
      tone: ToastMessage['tone'] = 'info',
      options?: { actionLabel?: string; onAction?: () => void; durationMs?: number }
    ) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [
        ...prev.slice(-3),
        {
          id,
          text,
          tone,
          actionLabel: options?.actionLabel,
          onAction: options?.onAction,
        },
      ]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, options?.durationMs ?? 3800);
    },
    []
  );

  // Verifica notificações locais vencidas ao iniciar e a cada 60 segundos
  useEffect(() => {
    if (!ready) return;
    syncAndroidScheduledNotifications().catch(() => {});
    checkDueLocalNotifications((msg) => toast(msg, 'info')).catch(() => {});

    const timer = window.setInterval(() => {
      checkDueLocalNotifications((msg) => toast(msg, 'info')).catch(() => {});
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [ready, dataRevision, toast]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (answer: boolean) => {
        if (settled) return;
        settled = true;
        setConfirmState(null);
        resolve(answer);
      };
      setConfirmState({ options, resolve: finish });
    });
  }, []);

  const updateTheme = useCallback((patch: Partial<ThemeConfig>) => {
    setTheme((prev) => {
      const next = { ...prev, ...patch };
      setSettingValue(THEME_STORAGE_KEY, next).catch((err) =>
        console.error('Erro ao salvar tema local:', err)
      );
      return next;
    });
  }, []);

  const resetTheme = useCallback(async () => {
    const ok = await confirm({
      title: 'Restaurar tema padrão?',
      description:
        'O aplicativo voltará ao tema Escuro padrão, com densidade confortável e fonte de 15 px.',
      confirmLabel: 'Restaurar padrão',
    });
    if (!ok) return;
    setTheme(DEFAULT_THEME);
    await setSettingValue(THEME_STORAGE_KEY, DEFAULT_THEME);
    toast('Tema padrão restaurado.', 'success');
  }, [confirm, toast]);

  const openChaosGestor = useCallback(
    async (options?: { forceWebView?: boolean }) => {
      try {
        const config = await loadChaosConfig();
        const outcome = await launchChaosControl(config, options);
        if (outcome.status === 'opened-native' || outcome.status === 'opened-external') {
          toast(outcome.message, 'success');
          return;
        }
        if (outcome.status === 'open-webview' && outcome.url) {
          setChaosModal({ url: outcome.url, message: outcome.message });
          return;
        }
        setChaosModal({ url: outcome.url ?? null, message: outcome.message });
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Não foi possível abrir o Chaos Control.';
        toast(msg, 'danger');
      }
    },
    [toast]
  );

  // Atalho conveniente que delega toda exclusão ao serviço central `deleteItem`
  const removeEntity = useCallback(
    async <T extends EntityBase>(params: {
      collection: string;
      id: string;
      label: string;
      description?: string;
      onDeleted?: (item?: T) => void;
    }): Promise<DeleteItemResult> => {
      const result = await deleteItem<T>({
        ...params,
        confirm,
      });
      if (result.deleted) {
        if (result.movedToTrash && result.trashRecord) {
          const trashRecord: TrashRecord = result.trashRecord;
          bumpTrashRevision();

          let undone = false;
          const runUndo = async () => {
            if (undone) return;
            undone = true;
            if (lastUndoRef.current?.trashId === trashRecord.id) {
              lastUndoRef.current = null;
            }
            const restored = await restoreTrashEntry(trashRecord);
            if (!restored) {
              toast('Este item já foi restaurado ou removido da Lixeira.', 'warning');
              return;
            }
            bumpTrashRevision();
            if (trashRecord.collection === 'hobbies') bumpHobbiesRevision();
            if (trashRecord.collection === 'chaos_snapshots') bumpChaosRevision();
            bumpDataRevision();
            toast(`"${params.label}" restaurado.`, 'success');
          };

          lastUndoRef.current = {
            trashId: trashRecord.id,
            expiresAt: Date.now() + 8000,
            runUndo,
          };

          toast(`"${params.label}" movido para a Lixeira.`, 'info', {
            actionLabel: 'Desfazer',
            onAction: () => {
              runUndo().catch(() => {});
            },
            durationMs: 7000,
          });
        } else {
          if (result.movedToTrash) bumpTrashRevision();
          toast(
            result.movedToTrash
              ? `"${params.label}" movido para a Lixeira.`
              : `"${params.label}" excluído.`,
            'info'
          );
        }
      }
      return result;
    },
    [bumpChaosRevision, bumpDataRevision, bumpHobbiesRevision, bumpTrashRevision, confirm, toast]
  );

  return (
    <AppContext.Provider
      value={{
        ready,
        dbMeta,
        route,
        setRoute,
        searchTarget,
        searchNavigation,
        openSearchTarget,
        activeHobbyId,
        openHobby,
        hobbiesRevision,
        bumpHobbiesRevision,
        chaosRevision,
        bumpChaosRevision,
        trashRevision,
        bumpTrashRevision,
        dataRevision,
        bumpDataRevision,
        securityConfig,
        refreshSecurityConfig,
        isAppLocked,
        isDiaryLocked,
        unlockApp,
        unlockDiary,
        lockNow,
        chaosModal,
        closeChaosModal,
        openChaosGestor,
        theme,
        updateTheme,
        resetTheme,
        hideValues,
        toggleHideValues,
        quickNotesOpen,
        setQuickNotesOpen,
        toggleQuickNotes,
        confirm,
        confirmState,
        toasts,
        toast,
        dismissToast,
        removeEntity,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser utilizado dentro de AppProvider.');
  return ctx;
}
