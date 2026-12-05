import { getSettingValue, setSettingValue } from '../db/repository';
import type { SecurityLockConfig, SecurityLockScope } from '../types';

const SECURITY_CONFIG_KV_KEY = 'security_lock_config_v1';

export const DEFAULT_SECURITY_CONFIG: SecurityLockConfig = {
  scope: 'off',
  pinHash: null,
  pinSalt: null,
  biometricEnabled: false,
  biometricCredentialId: null,
};

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64: string): Uint8Array {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const normalized = (b64 + pad).replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(normalized);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/** Gera salt criptográfico aleatório de 16 bytes em hexadecimal */
function generateSaltHex(): string {
  const buf = new Uint8Array(16);
  crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

/**
 * Fallback determinístico com múltiplas rodadas caso `crypto.subtle` esteja indisponível
 * em contextos HTTP de rede local (ainda com salt — nunca guarda o PIN em texto puro).
 */
function fallbackSaltedHash(pin: string, saltHex: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const input = `${saltHex}::rottontina_pin::${pin}`;
  for (let round = 0; round < 4096; round++) {
    const step = `${round}:${input}:${h1}:${h2}`;
    for (let i = 0; i < step.length; i++) {
      const ch = step.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (ch + (round & 0xff)), 0x85ebca6b) >>> 0;
    }
  }
  return `fb_${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

/** Deriva hash seguro do PIN usando PBKDF2-HMAC-SHA256 (120.000 iterações) via Web Crypto API */
export async function hashPinWithSalt(pin: string, saltHex: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      enc.encode(pin),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const saltBytes = hexToBytes(saltHex);
    const bits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBytes.buffer as ArrayBuffer,
        iterations: 120_000,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return `pbkdf2_${bytesToHex(new Uint8Array(bits))}`;
  }

  return fallbackSaltedHash(pin, saltHex);
}

/** Comparação em tempo constante para evitar vazamento por temporização */
function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function loadSecurityConfig(): Promise<SecurityLockConfig> {
  const saved = await getSettingValue<Partial<SecurityLockConfig>>(
    SECURITY_CONFIG_KV_KEY,
    DEFAULT_SECURITY_CONFIG
  );
  return {
    scope:
      saved?.scope === 'app' || saved?.scope === 'diary' || saved?.scope === 'off'
        ? saved.scope
        : 'off',
    pinHash: typeof saved?.pinHash === 'string' ? saved.pinHash : null,
    pinSalt: typeof saved?.pinSalt === 'string' ? saved.pinSalt : null,
    biometricEnabled: Boolean(saved?.biometricEnabled),
    biometricCredentialId:
      typeof saved?.biometricCredentialId === 'string' ? saved.biometricCredentialId : null,
  };
}

export async function saveSecurityConfig(config: SecurityLockConfig): Promise<SecurityLockConfig> {
  await setSettingValue(SECURITY_CONFIG_KV_KEY, config);
  return config;
}

/** Define ou altera o PIN (4 a 8 dígitos) salvando apenas o hash + salt */
export async function configureSecurityPin(
  pin: string,
  scope: Exclude<SecurityLockScope, 'off'>
): Promise<SecurityLockConfig> {
  const trimmed = pin.trim();
  if (!/^\d{4,8}$/.test(trimmed)) {
    throw new Error('O PIN deve conter entre 4 e 8 dígitos numéricos.');
  }

  const current = await loadSecurityConfig();
  const saltHex = generateSaltHex();
  const pinHash = await hashPinWithSalt(trimmed, saltHex);

  const next: SecurityLockConfig = {
    ...current,
    scope,
    pinHash,
    pinSalt: saltHex,
  };
  return saveSecurityConfig(next);
}

export async function verifySecurityPin(
  candidatePin: string,
  config: SecurityLockConfig
): Promise<boolean> {
  if (!config.pinHash || !config.pinSalt) return false;
  const computed = await hashPinWithSalt(candidatePin.trim(), config.pinSalt);
  return constantTimeEquals(computed, config.pinHash);
}

export async function updateSecurityLockScope(
  scope: SecurityLockScope
): Promise<SecurityLockConfig> {
  const current = await loadSecurityConfig();
  if (scope !== 'off' && !current.pinHash) {
    throw new Error('Defina um PIN antes de ativar o bloqueio.');
  }
  const next: SecurityLockConfig = {
    ...current,
    scope,
  };
  return saveSecurityConfig(next);
}

export async function clearSecurityLock(): Promise<SecurityLockConfig> {
  return saveSecurityConfig(DEFAULT_SECURITY_CONFIG);
}

// ---------- Biometria local (WebAuthn Platform Authenticator) ----------

export async function isBiometricAvailable(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials) {
    return false;
  }
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/** Registra credencial biométrica local do dispositivo (Windows Hello, Touch ID, Android Biometria) */
export async function enableBiometricLock(): Promise<SecurityLockConfig> {
  const available = await isBiometricAvailable();
  if (!available) {
    throw new Error(
      'Biometria do dispositivo indisponível neste ambiente. O bloqueio continuará protegido pelo PIN.'
    );
  }

  const current = await loadSecurityConfig();
  if (!current.pinHash) {
    throw new Error('Configure um PIN primeiro como alternativa de recuperação.');
  }

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);
  const userId = new Uint8Array(16);
  crypto.getRandomValues(userId);

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: 'Rottontina' },
      user: {
        id: userId,
        name: 'usuario@rottontina.local',
        displayName: 'Rottontina Local',
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
      },
      timeout: 60_000,
      attestation: 'none',
    },
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error('Cadastro biométrico cancelado.');
  }

  const credentialId = bytesToBase64Url(new Uint8Array(credential.rawId));
  return saveSecurityConfig({
    ...current,
    biometricEnabled: true,
    biometricCredentialId: credentialId,
  });
}

export async function disableBiometricLock(): Promise<SecurityLockConfig> {
  const current = await loadSecurityConfig();
  return saveSecurityConfig({
    ...current,
    biometricEnabled: false,
    biometricCredentialId: null,
  });
}

export async function verifyBiometricLock(config: SecurityLockConfig): Promise<boolean> {
  if (!config.biometricEnabled || !config.biometricCredentialId) return false;
  const available = await isBiometricAvailable();
  if (!available) return false;

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);
  const rawId = base64UrlToBytes(config.biometricCredentialId);

  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [
          {
            type: 'public-key',
            id: rawId.buffer as ArrayBuffer,
          },
        ],
        userVerification: 'required',
        timeout: 60_000,
      },
    });
    return Boolean(assertion);
  } catch {
    return false;
  }
}
