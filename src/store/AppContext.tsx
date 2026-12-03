import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { AppData, FontFamilyOption, NavRoute } from '../types';
import { createInitialAppData } from '../data/defaults';
import { loadAppData, saveAppData } from '../db/storage';
import { launchChaosControl } from '../services/chaosControl';
import { sanitizeHexColor } from '../utils/format';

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
  sans: "'Segoe UI Variable', Inter, 'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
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
  const latestDataRef = useRef<AppData>(data);
  const saveTimerRef = useRef<number | null>(null);

  latestDataRef.current = data;

  // Carrega estado salvo do IndexedDB na inicialização
  useEffect(() => {
    let mounted = true;
    loadAppData()
      .then((loaded) => {
        if (!mounted) return;
        setData(loaded);
        latestDataRef.current = loaded;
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

  // Persiste alterações no IndexedDB com debounce suave e flush seguro ao ocultar/fechar aba
  useEffect(() => {
    if (!hydratedRef.current) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      saveAppData(latestDataRef.current).catch((err) =>
        console.error('Erro ao salvar dados locais:', err)
      );
    }, 150);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [data]);

  useEffect(() => {
    const flushNow = () => {
      if (!hydratedRef.current) return;
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      saveAppData(latestDataRef.current).catch(() => {});
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  // Aplica customização de tema em variáveis CSS globais com validação segura de cor
  useEffect(() => {
    const root = document.documentElement;
    const safeBg = sanitizeHexColor(data.theme.bgColor, '#191919');
    const safeText = sanitizeHexColor(data.theme.textColor, '#f0efed');
    const safeAccent = sanitizeHexColor(data.theme.accentColor, '#7c6af7');

    root.style.setProperty('--bg-base', safeBg);
    root.style.setProperty('--text-base', safeText);
    root.style.setProperty('--accent', safeAccent);
    root.style.setProperty('--font-family', FONT_STACKS[data.theme.fontFamily] || FONT_STACKS.sans);
    root.style.setProperty('--font-size-base', `${data.theme.fontSize}px`);
    root.style.setProperty('--bg-image-opacity', String(data.theme.backgroundOpacity ?? 0.16));

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', safeBg);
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
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Corrigido: fecha o diálogo (setConfirmState(null)) sempre que o usuário confirmar ou cancelar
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

  const updateData = useCallback((updater: (prev: AppData) => AppData) => {
    setData((prev) => updater(prev));
  }, []);

  const replaceAllData = useCallback((next: AppData) => {
    setData(next);
    latestDataRef.current = next;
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
