import type { ThemeConfig } from '../types';

export const APP_NAME = 'Rottontina';

// Versão sincronizada automaticamente com o package.json via Vite
export const APP_VERSION: string = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.10.0';

// Versão estrutural do esquema local no IndexedDB (usada para migrações futuras)
export const SCHEMA_VERSION = 1;

// Tema escuro padrão definido nos requisitos do projeto
export const DEFAULT_THEME: ThemeConfig = {
  bgColor: '#191919',
  textColor: '#f0efed',
  accentColor: '#7c6af7',
  fontSize: 15,
};

/** Gera identificadores únicos legíveis para novas entidades locais */
export function createEntityId(prefix = 'item'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
