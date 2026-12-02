import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { AppData, FontFamilyOption, NavRoute } from '../types';
import { createInitialAppData } from '../data/defaults';
import { loadAppData, saveAppData } from '../db/storage';
import { launchChaosControl } from '../services/chaosControl';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
}

export interface ConfirmOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface AppContextValue {
  data: AppData;
  loading: boolean;
  route: NavRoute;
  setRoute: (route: NavRoute) => void;
  updateData: (updater: (prev: AppData) => AppData) => void;
  replaceAllData: (next: AppData) => void;
  toast: (text: string, tone?: ToastMessage['tone']) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  confirmState: { options: ConfirmOptions; resolve: (value: boolean) => void } | null;
  handleOpenChaosControl: () => Promise<void>;
  chaosModalUrl: string | null;
  setChaosModalUrl: (url: string | null) => void;
  quickSearchOpen: boolean;
  setQuickSearchOpen: (open: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const FONT_STACKS: Record<FontFamilyOption, string> = {
  sans: "Inter, 'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
  serif: "Georgia, 'Merriweather', 'Times New Roman', serif",
  mono: "'JetBrains Mono', 'Cascadia Code', Consolas, ui-monospace, monospace",
  rounded: "'Nunito', 'Segoe UI Rounded', 'Quicksand', system-ui, sans-serif",
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<AppData>(() => createInitialAppData());
  const [loading, setLoading] = useState(true);
  const [route, setRoute] = useState<NavRoute>({ section: 'home' });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<{
    options: ConfirmOptions;
    resolve: (value: boolean) => void;
  } | null>(null);
  const [chaosModalUrl, setChaosModalUrl] = useState<string | null>(null);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);

  const hydratedRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  // Carrega estado salvo do IndexedDB na inicialização
  useEffect(() => {
    let mounted = true;
    loadAppData()
      .then((loaded) => {
        if (!mounted) return;
        setData(loaded);
        hydratedRef.current = true;
        setLoading(false);
      })
      .catch((err) => {
        console.error('Erro ao carregar banco local:', err);
        hydratedRef.current = true;
        setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Persiste alterações no IndexedDB com debounce suave
  useEffect(() => {
    if (!hydratedRef.current) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveAppData(data).catch((err) => console.error('Erro ao salvar dados locais:', err));
    }, 180);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [data]);

  // Aplica customização de tema em variáveis CSS globais
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--bg-base', data.theme.bgColor);
    root.style.setProperty('--text-base', data.theme.textColor);
    root.style.setProperty('--accent', data.theme.accentColor);
    root.style.setProperty('--font-family', FONT_STACKS[data.theme.fontFamily] || FONT_STACKS.sans);
    root.style.setProperty('--font-size-base', `${data.theme.fontSize}px`);
    root.style.setProperty('--bg-image-opacity', String(data.theme.backgroundOpacity ?? 0.16));

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', data.theme.bgColor);
  }, [data.theme]);

  // Atalho global Ctrl+K / Cmd+K para busca rápida e navegação
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      setConfirmState({ options, resolve });
    });
  }, []);

  const updateData = useCallback((updater: (prev: AppData) => AppData) => {
    setData((prev) => updater(prev));
  }, []);

  const replaceAllData = useCallback((next: AppData) => {
    setData(next);
    saveAppData(next).catch((err) => console.error('Erro ao salvar dados restaurados:', err));
  }, []);

  const handleOpenChaosControl = useCallback(async () => {
    const result = await launchChaosControl(data.chaosControl);
    if (result.openInternalUrl) {
      setChaosModalUrl(result.openInternalUrl);
      return;
    }
    if (result.ok) {
      toast(result.message, 'success');
      return;
    }
    toast(result.message, 'warning');
    if (result.needsSetup) {
      setRoute({ section: 'settings' });
    }
  }, [data.chaosControl, toast]);

  return (
    <AppContext.Provider
      value={{
        data,
        loading,
        route,
        setRoute,
        updateData,
        replaceAllData,
        toast,
        toasts,
        dismissToast,
        confirm,
        confirmState,
        handleOpenChaosControl,
        chaosModalUrl,
        setChaosModalUrl,
        quickSearchOpen,
        setQuickSearchOpen,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser usado dentro de AppProvider');
  return ctx;
}
