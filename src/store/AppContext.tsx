import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEFAULT_THEME } from '../config/appInfo';
import { initializeDatabase } from '../db/database';
import { getSettingValue, setSettingValue } from '../db/repository';
import { deleteItem, type DeleteItemResult } from '../services/deleteService';
import type {
  ConfirmOptions,
  DatabaseMeta,
  EntityBase,
  RouteKey,
  ThemeConfig,
  ToastMessage,
} from '../types';

interface AppContextValue {
  ready: boolean;
  dbMeta: DatabaseMeta | null;
  route: RouteKey;
  setRoute: (next: RouteKey) => void;
  theme: ThemeConfig;
  updateTheme: (patch: Partial<ThemeConfig>) => void;
  resetTheme: () => Promise<void>;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  confirmState: { options: ConfirmOptions; resolve: (value: boolean) => void } | null;
  toasts: ToastMessage[];
  toast: (text: string, tone?: ToastMessage['tone']) => void;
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

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [dbMeta, setDbMeta] = useState<DatabaseMeta | null>(null);
  const [route, setRoute] = useState<RouteKey>('home');
  const [theme, setTheme] = useState<ThemeConfig>(DEFAULT_THEME);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<{
    options: ConfirmOptions;
    resolve: (value: boolean) => void;
  } | null>(null);

  // Inicializa banco IndexedDB e carrega tema persistido
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const meta = await initializeDatabase();
        const savedTheme = await getSettingValue<ThemeConfig>(THEME_STORAGE_KEY, DEFAULT_THEME);
        if (!active) return;
        setDbMeta(meta);
        setTheme({ ...DEFAULT_THEME, ...savedTheme });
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

  // Aplica CSS variables globais sempre que o tema mudar
  useEffect(() => {
    const root = document.documentElement;
    const bg = sanitizeHexColor(theme.bgColor, DEFAULT_THEME.bgColor);
    const text = sanitizeHexColor(theme.textColor, DEFAULT_THEME.textColor);
    const accent = sanitizeHexColor(theme.accentColor, DEFAULT_THEME.accentColor);

    root.style.setProperty('--bg-base', bg);
    root.style.setProperty('--text-base', text);
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--font-size-base', `${theme.fontSize}px`);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', bg);
  }, [theme]);

  const toast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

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
        'As cores voltarão para o tema escuro padrão (#191919 fundo, #f0efed texto e destaque padrão).',
      confirmLabel: 'Restaurar padrão',
    });
    if (!ok) return;
    setTheme(DEFAULT_THEME);
    await setSettingValue(THEME_STORAGE_KEY, DEFAULT_THEME);
    toast('Tema padrão restaurado.', 'success');
  }, [confirm, toast]);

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
        toast(
          result.movedToTrash
            ? `"${params.label}" movido para a Lixeira.`
            : `"${params.label}" excluído.`,
          'info'
        );
      }
      return result;
    },
    [confirm, toast]
  );

  return (
    <AppContext.Provider
      value={{
        ready,
        dbMeta,
        route,
        setRoute,
        theme,
        updateTheme,
        resetTheme,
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
