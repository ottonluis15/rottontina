import { Capacitor } from '@capacitor/core';
import { AppLauncher } from '@capacitor/app-launcher';
import { createRepository, getSettingValue, setSettingValue } from '../db/repository';
import type {
  ChaosControlConfig,
  ChaosCustomFieldMapping,
  ChaosLaunchOutcome,
  ChaosSnapshotEntity,
} from '../types';
import { DEFAULT_CHAOS_MAPPING } from '../utils/chaosControlParser';

export const CHAOS_ANDROID_PACKAGE = 'br.com.chaoscontrol.financeiro';
export const CHAOS_LOCAL_SERVER_URL = 'http://localhost:4173';

export const CHAOS_SNAPSHOT_COLLECTION = 'chaos_snapshots';
export const CHAOS_SNAPSHOT_SINGLETON_ID = 'chaos_latest_snapshot';

const CHAOS_CONFIG_KV_KEY = 'chaos_control_config_v1';
const CHAOS_MAPPING_KV_KEY = 'chaos_control_mapping_v1';

export const chaosSnapshotRepo = createRepository<ChaosSnapshotEntity>(CHAOS_SNAPSHOT_COLLECTION);

export function getRuntimeEnvironment(): 'electron' | 'android' | 'web' {
  if (typeof window !== 'undefined' && window.rottontinaDesktop?.isElectron) {
    return 'electron';
  }
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
    return 'android';
  }
  return 'web';
}

export function getDefaultChaosConfig(): ChaosControlConfig {
  const env = getRuntimeEnvironment();
  return {
    target: env === 'android' ? CHAOS_ANDROID_PACKAGE : '',
    fallbackUrl: CHAOS_LOCAL_SERVER_URL,
    preferInternalWebView: true,
  };
}

export function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}

export function isCustomSchemeUrl(value: string): boolean {
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(value.trim()) && !isHttpUrl(value);
}

export function isAndroidPackageName(value: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+){2,}$/.test(value.trim());
}

export async function loadChaosConfig(): Promise<ChaosControlConfig> {
  const defaults = getDefaultChaosConfig();
  const saved = await getSettingValue<Partial<ChaosControlConfig>>(CHAOS_CONFIG_KV_KEY, defaults);
  return {
    target: typeof saved?.target === 'string' ? saved.target : defaults.target,
    fallbackUrl: typeof saved?.fallbackUrl === 'string' ? saved.fallbackUrl : defaults.fallbackUrl,
    preferInternalWebView:
      typeof saved?.preferInternalWebView === 'boolean'
        ? saved.preferInternalWebView
        : defaults.preferInternalWebView,
  };
}

export async function saveChaosConfig(config: ChaosControlConfig): Promise<void> {
  await setSettingValue(CHAOS_CONFIG_KV_KEY, config);
}

export async function loadChaosMapping(): Promise<ChaosCustomFieldMapping> {
  const saved = await getSettingValue<Partial<ChaosCustomFieldMapping>>(
    CHAOS_MAPPING_KV_KEY,
    DEFAULT_CHAOS_MAPPING
  );
  return { ...DEFAULT_CHAOS_MAPPING, ...saved };
}

export async function saveChaosMapping(mapping: ChaosCustomFieldMapping): Promise<void> {
  await setSettingValue(CHAOS_MAPPING_KV_KEY, mapping);
}

export async function loadChaosSnapshot(): Promise<ChaosSnapshotEntity | null> {
  const saved = await chaosSnapshotRepo.getById(CHAOS_SNAPSHOT_SINGLETON_ID);
  return saved;
}

export async function saveChaosSnapshot(
  snapshot: ChaosSnapshotEntity
): Promise<ChaosSnapshotEntity> {
  return chaosSnapshotRepo.save({
    ...snapshot,
    id: CHAOS_SNAPSHOT_SINGLETON_ID,
  });
}

/**
 * Tenta abrir o Chaos Control na plataforma atual (Desktop Electron, Android Capacitor ou Web/PWA).
 * Caso não consiga abrir nativamente, retorna instrução de fallback (WebView interna ou link externo).
 */
export async function launchChaosControl(
  config: ChaosControlConfig,
  options?: { forceWebView?: boolean }
): Promise<ChaosLaunchOutcome> {
  const target = config.target.trim();
  const fallbackUrl = config.fallbackUrl.trim();
  const webUrlCandidate = isHttpUrl(target) ? target : isHttpUrl(fallbackUrl) ? fallbackUrl : '';

  if (options?.forceWebView && webUrlCandidate) {
    return {
      status: 'open-webview',
      url: webUrlCandidate,
      message: 'Abrindo Chaos Control na WebView interna.',
    };
  }

  const env = getRuntimeEnvironment();

  if (env === 'web' && !options?.forceWebView) {
    window.location.href = 'chaoscontrol://sync';
    return {
      status: 'opened-external',
      url: 'chaoscontrol://sync',
      message: 'Pedido enviado ao sistema. Se o Chaos Control não abrir, use a opção WebView interna no Gestor.',
    };
  }

  if (!options?.forceWebView) {
    try {
      const sync = 'chaoscontrol://sync';
      if ((env === 'android' && (await AppLauncher.openUrl({url:sync})).completed) ||
          (env === 'electron' && (await window.rottontinaDesktop?.openChaosControl?.(sync))?.ok))
        return {status:'opened-native',message:'Pedido de atualização enviado ao Chaos Control.'};
    } catch { /* Versões antigas continuam acessíveis pelo destino configurado. */ }
  }
  // 1. Desktop (Electron): executável local, pasta do projeto ou URL
  if (env === 'electron' && window.rottontinaDesktop?.openChaosControl) {
    if (isHttpUrl(target) && config.preferInternalWebView) {
      return {
        status: 'open-webview',
        url: target,
        message: 'Abrindo Chaos Control na WebView interna.',
      };
    }

    const res = await window.rottontinaDesktop.openChaosControl(target);
    if (res.ok) {
      return {
        status: res.mode === 'external' ? 'opened-external' : 'opened-native',
        message: res.message || 'Chaos Control aberto com sucesso.',
      };
    }

    if (webUrlCandidate) {
      if (config.preferInternalWebView) {
        return {
          status: 'open-webview',
          url: webUrlCandidate,
          message:
            res.message ||
            'Não foi possível abrir nativamente. Usando WebView interna como fallback.',
        };
      }
      window.open(webUrlCandidate, '_blank', 'noopener,noreferrer');
      return {
        status: 'opened-external',
        url: webUrlCandidate,
        message: 'Abertura nativa indisponível; aberto via link externo de fallback.',
      };
    }

    return {
      status: 'fallback-needed',
      message:
        res.message ||
        'Não foi possível localizar o Chaos Control. Configure o caminho/URL nas Configurações.',
    };
  }

  // 2. Android (Capacitor): package name (br.com.chaoscontrol.financeiro), deep link ou URL/PWA
  if (env === 'android') {
    const candidates: string[] = [];
    if (target) candidates.push(target);
    if (!candidates.includes(CHAOS_ANDROID_PACKAGE)) {
      candidates.push(CHAOS_ANDROID_PACKAGE);
    }

    for (const candidate of candidates) {
      // Ignora caminhos de arquivo Windows no Android
      if (/^[a-zA-Z]:\\/.test(candidate)) continue;
      if (isHttpUrl(candidate) && config.preferInternalWebView) {
        return {
          status: 'open-webview',
          url: candidate,
          message: 'Abrindo Chaos Control na WebView interna.',
        };
      }
      try {
        const check = await AppLauncher.canOpenUrl({ url: candidate });
        if (check.value) {
          await AppLauncher.openUrl({ url: candidate });
          return {
            status: 'opened-native',
            message: `Chaos Control aberto no Android (${candidate}).`,
          };
        }
      } catch {
        // Continua tentando próximo candidato / fallback
      }
    }

    if (webUrlCandidate) {
      if (config.preferInternalWebView) {
        return {
          status: 'open-webview',
          url: webUrlCandidate,
          message: 'App Android não detectado. Abrindo na WebView interna.',
        };
      }
      await AppLauncher.openUrl({ url: webUrlCandidate }).catch(() => {
        window.open(webUrlCandidate, '_blank', 'noopener,noreferrer');
      });
      return {
        status: 'opened-external',
        url: webUrlCandidate,
        message: 'Abrindo Chaos Control via URL/PWA externa.',
      };
    }

    return {
      status: 'fallback-needed',
      message:
        'Chaos Control (br.com.chaoscontrol.financeiro) não encontrado no aparelho. Configure uma URL/PWA nas Configurações.',
    };
  }

  // 3. Navegador Web / PWA
  if (isCustomSchemeUrl(target)) {
    window.location.href = target;
    return {
      status: 'opened-external',
      url: target,
      message: 'Tentando abrir Chaos Control via deep link.',
    };
  }

  if (webUrlCandidate) {
    if (config.preferInternalWebView) {
      return {
        status: 'open-webview',
        url: webUrlCandidate,
        message:
          target && !isHttpUrl(target)
            ? 'Caminho/pacote nativo requer Desktop ou Android. Abrindo URL de fallback na WebView interna.'
            : 'Abrindo Chaos Control na WebView interna.',
      };
    }
    window.open(webUrlCandidate, '_blank', 'noopener,noreferrer');
    return {
      status: 'opened-external',
      url: webUrlCandidate,
      message: 'Chaos Control aberto em nova aba.',
    };
  }

  return {
    status: 'fallback-needed',
    message: isAndroidPackageName(target)
      ? 'O pacote Android só pode ser aberto no app Android. Configure também uma URL/PWA de fallback nas Configurações.'
      : 'Configure o caminho local (no Desktop), pacote Android ou URL/PWA do Chaos Control nas Configurações.',
  };
}
