import type { ThemeConfig } from '../types';

export const APP_NAME = 'Rottontina';

// Versão sincronizada automaticamente com o package.json via Vite
export const APP_VERSION: string = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.17.0';

// Versão estrutural do esquema local no IndexedDB (usada para migrações futuras)
export const SCHEMA_VERSION = 1;

// Tema escuro padrão definido nos requisitos do projeto
export const DEFAULT_THEME: ThemeConfig = {
  bgColor: '#191919',
  textColor: '#f0efed',
  accentColor: '#7c6af7',
  fontSize: 15,
  density: 'comfortable',
};

type ThemeColors = Pick<ThemeConfig, 'bgColor' | 'textColor' | 'accentColor'>;

export const THEME_PRESETS: Array<{ name: string; colors: ThemeColors }> = [
  { name: 'Escuro padrão', colors: { bgColor: '#191919', textColor: '#f0efed', accentColor: '#7c6af7' } },
  { name: 'Claro', colors: { bgColor: '#fafafa', textColor: '#24262c', accentColor: '#5749c7' } },
  { name: 'Sépia', colors: { bgColor: '#f4ecd8', textColor: '#453727', accentColor: '#80552f' } },
  { name: 'AMOLED', colors: { bgColor: '#000000', textColor: '#f5f5f5', accentColor: '#a396ff' } },
  { name: 'Nord', colors: { bgColor: '#2e3440', textColor: '#eceff4', accentColor: '#88c0d0' } },
];

/** Gera identificadores únicos legíveis para novas entidades locais */
export function createEntityId(prefix = 'item'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
