import { AppLauncher } from '@capacitor/app-launcher';
import { createRepository } from '../db/repository';
import type { EntityBase } from '../types';
import { getRuntimeEnvironment } from './chaosControlService';

export interface AppShortcut extends EntityBase {
  name: string;
  icon: string;
  mediaId: string | null;
  android: string;
  desktop: string;
  web: string;
}
export const shortcuts = createRepository<AppShortcut>('app_shortcuts');

function validWeb(value: string) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
  } catch { return false; }
}
function validAndroid(value: string) {
  if (/^[a-z][\w]*(\.[a-z][\w]*)+$/i.test(value)) return true;
  return /^[a-z][a-z0-9+.-]*:[^\s]*$/i.test(value) &&
    !/^(file|content|intent|javascript|data|blob|about):/i.test(value);
}
export function validateShortcut(s: AppShortcut) {
  if (!s.name.trim()) return 'Informe o nome do aplicativo.';
  if (!(s.android || s.desktop || s.web)) return 'Informe pelo menos um destino.';
  if (s.android && !validAndroid(s.android)) return 'Informe um pacote Android ou um deep link válido.';
  if (s.web && !validWeb(s.web)) return 'Use uma URL web completa com http ou https.';
  if (s.desktop && !/^(?:[a-z]:[\\/]|\/|\\\\)/i.test(s.desktop) && (!/^[a-z][a-z0-9+.-]{1,62}:(?:\/\/)?$/i.test(s.desktop) ||
      /^(file|http|https|data|javascript|shell|blob|about|intent):/i.test(s.desktop)))
    return 'Use um caminho absoluto ou a raiz do protocolo do aplicativo, como spotify:.';
  return '';
}

/** Valida também no momento da abertura, inclusive para registros importados. */
export async function launchShortcut(s: AppShortcut): Promise<string> {
  const env = getRuntimeEnvironment();
  try {
    if (env === 'electron' && s.desktop && await window.rottontinaDesktop?.openShortcut(s.desktop)) return '';
    if (env === 'android' && s.android && validAndroid(s.android) &&
      (await AppLauncher.openUrl({ url: s.android })).completed) return '';
  } catch { /* O destino web cobre aplicativos ausentes ou indisponíveis. */ }
  if (!s.web || !validWeb(s.web)) throw new Error('Aplicativo indisponível. Configure um destino web em Atalhos.');
  if (env === 'android') {
    if (!(await AppLauncher.openUrl({ url: s.web })).completed) throw new Error('Não foi possível abrir o navegador.');
  } else if (env === 'electron') {
    if (!await window.rottontinaDesktop?.openShortcutWeb(s.web)) throw new Error('Não foi possível abrir o navegador.');
  } else {
    const link = document.createElement('a');
    link.href = s.web;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.click();
  }
  return env === 'web' ? 'Abrindo o destino web.' : 'Aplicativo indisponível aqui. Abrindo o destino web de reserva.';
}
