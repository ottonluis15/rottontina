import { APP_VERSION } from '../config/appInfo';

const repository = 'ottonluis15/rottontina';
export const releaseApi = 'https://api.github.com/repos/' + repository + '/releases/latest';
export const releasePage = (tag: string) => 'https://github.com/' + repository + '/releases/tag/' + tag;

export function availableVersion(tag: unknown, installed = APP_VERSION): string | null {
  // Só aceitamos tags estáveis. O endereço da página nunca vem do JSON remoto.
  if (typeof tag !== 'string' || !/^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(tag)) return null;
  const next = tag.slice(1).split('.').map(Number);
  const current = installed.split('.').map(Number);
  if (!next.every(Number.isSafeInteger)) return null;
  const delta = next.findIndex((v, i) => v !== current[i]);
  return delta !== -1 && next[delta] > current[delta] ? tag : null;
}

export async function latestVersion(signal: AbortSignal) {
  const response = await fetch(releaseApi, {
    method: 'GET',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    cache: 'no-store',
    signal,
  });
  if (!response.ok) throw Error('Consulta de versões indisponível.');
  const release = await response.json();
  if (release?.draft !== false || release?.prerelease !== false || typeof release.tag_name !== 'string')
    throw Error('Resposta de versão inválida.');
  return availableVersion(release.tag_name);
}
