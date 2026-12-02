import { Capacitor } from '@capacitor/core';
import { AppLauncher } from '@capacitor/app-launcher';
import type { ChaosControlSettings } from '../types';

export interface ChaosLaunchResult {
  ok: boolean;
  /** Se preenchido, a UI pode abrir essa URL em um modal WebView/iframe interno como fallback */
  openInternalUrl?: string;
  message: string;
  needsSetup?: boolean;
}

const DEFAULT_ANDROID_PACKAGE = 'br.com.chaoscontrol.financeiro';

/**
 * Integração multiplataforma com o Chaos Control:
 * - Desktop (Electron): executa o binário local (.exe / .AppImage), abre a pasta www/ ou URL configurada.
 * - Android (Capacitor): abre nativamente pelo package name `br.com.chaoscontrol.financeiro` (ou URL).
 * - Web / PWA (fallback): abre a URL em nova aba ou modal iframe interno.
 */
export async function launchChaosControl(settings: ChaosControlSettings): Promise<ChaosLaunchResult> {
  const target = (settings.target || '').trim();
  const isUrl = /^https?:\/\//i.test(target);

  // 1. Ambiente Desktop (Electron)
  if (typeof window !== 'undefined' && window.rottontinaDesktop?.isElectron) {
    const res = await window.rottontinaDesktop.launchChaosControl(target, settings.preferInternalView);
    if (res.ok) {
      return { ok: true, message: res.message };
    }
    return {
      ok: false,
      message: res.message,
      needsSetup: true,
    };
  }

  // 2. Ambiente Nativo Android / iOS (Capacitor)
  if (Capacitor.isNativePlatform()) {
    const launchTarget = target || DEFAULT_ANDROID_PACKAGE;
    try {
      const canOpen = await AppLauncher.canOpenUrl({ url: launchTarget });
      if (canOpen.value) {
        await AppLauncher.openUrl({ url: launchTarget });
        return { ok: true, message: 'Chaos Control aberto no dispositivo.' };
      }
      // Se o alvo configurado era uma URL http/https, oferece fallback interno
      if (isUrl) {
        return {
          ok: true,
          openInternalUrl: target,
          message: 'Abrindo Chaos Control em visualização interna.',
        };
      }
      return {
        ok: false,
        needsSetup: true,
        message: `O aplicativo "${launchTarget}" não foi encontrado neste aparelho. Instale o APK do Chaos Control ou informe a URL PWA dele nas Configurações.`,
      };
    } catch (err) {
      if (isUrl) {
        return {
          ok: true,
          openInternalUrl: target,
          message: 'Abrindo Chaos Control em visualização interna.',
        };
      }
      return {
        ok: false,
        needsSetup: true,
        message:
          err instanceof Error
            ? `Não foi possível abrir o Chaos Control: ${err.message}`
            : 'Não foi possível abrir o Chaos Control nativamente.',
      };
    }
  }

  // 3. Ambiente Web / PWA (Navegador)
  if (isUrl) {
    if (settings.preferInternalView) {
      return {
        ok: true,
        openInternalUrl: target,
        message: 'Abrindo Chaos Control na janela interna.',
      };
    }
    window.open(target, '_blank', 'noopener,noreferrer');
    return { ok: true, message: 'Chaos Control aberto em nova aba.' };
  }

  return {
    ok: false,
    needsSetup: true,
    message:
      'No navegador web/PWA não é possível abrir executáveis locais ou pacotes Android diretamente. Configure a URL do Chaos Control (ex.: http://localhost:4173 ou link hospedado) nas Configurações, ou use o app Desktop/Android instalado.',
  };
}
