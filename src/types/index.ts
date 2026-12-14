// Tipos centrais da arquitetura do Rottontina (Etapa 1 - v0.1.0)

export type RouteGroup = 'geral' | 'dia-a-dia' | 'vida' | 'financas' | 'sistema';

export type RouteKey =
  | 'home'
  | 'weekly'
  | 'habits'
  | 'diary'
  | 'goals'
  | 'reflection'
  | 'bucket'
  | 'capsules'
  | 'retrospective'
  | 'life-summary'
  | 'shopping'
  | 'calculator'
  | 'gestor'
  | 'hobbies'
  | 'trash'
  | 'settings';

export interface RouteDefinition {
  key: RouteKey;
  title: string;
  subtitle: string;
  group: RouteGroup;
  plannedStage: string;
}

export interface ThemeConfig {
  bgColor: string;
  textColor: string;
  accentColor: string;
  fontSize: number;
  density: 'compact' | 'comfortable';
}

/** Contrato base de toda entidade persistida nos repositórios genéricos */
export interface EntityBase {
  id: string;
  createdAt: string;
  updatedAt: string;
}

/** Registro armazenado na object store unificada `entities` do IndexedDB */
export interface StoredEntityRecord<T extends EntityBase = EntityBase> {
  key: string; // Formato `${collection}:${id}`
  collection: string;
  id: string;
  data: T;
  updatedAt: string;
}

/** Registro preparado para a Lixeira futura (soft-delete) */
export interface TrashRecord<T extends EntityBase = EntityBase> {
  id: string;
  collection: string;
  label: string;
  data: T;
  deletedAt: string;
}

/** Metadados de versionamento do banco local para suportar migrações */
export interface DatabaseMeta {
  key: 'schema';
  schemaVersion: number;
  appVersion: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConfirmOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
  actionLabel?: string;
  onAction?: () => void;
}

declare global {
  interface Window {
    rottontinaDesktop?: {
      isElectron: boolean;
      tray?: import('../services/quickActions').TrayBridge;
      syncFiles?: import('../services/sync').SyncFiles;
      exchange?: import('../services/exchange').ExchangeBridge;
      pickShortcut: () => Promise<string | null>;
      openShortcut: (target: string) => Promise<boolean>;
      openShortcutWeb: (url: string) => Promise<boolean>;
      platform: string;
      openChaosControl?: (target: string) => Promise<{
        ok: boolean;
        mode: 'executable' | 'project' | 'external' | 'none';
        message?: string;
      }>;
      pickChaosTarget?: (kind: 'file' | 'directory') => Promise<string | null>;
      showNotification?: (payload: { title: string; body: string }) => Promise<boolean>;
      exportHtmlToPdf?: (payload: {
        html: string;
        defaultFileName: string;
      }) => Promise<{ ok: boolean; filePath?: string; canceled?: boolean; message?: string }>;
    };
  }
}

export * from './table';
export * from './weekly';
export * from './habits';
export * from './diary';
export * from './life';
export * from './hobbies';
export * from './finance';
export * from './chaosControl';
export * from './system';
export * from './quickNotes';
export * from './focusStats';
