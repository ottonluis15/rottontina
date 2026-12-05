// Tipos de sistema da Etapa 10 (v1.10.0): Segurança, Notificações, Backup e Lixeira

export type SecurityLockScope = 'off' | 'app' | 'diary';

/** Configuração de bloqueio local (PIN guardado apenas em hash PBKDF2-SHA256 com salt) */
export interface SecurityLockConfig {
  scope: SecurityLockScope;
  pinHash: string | null;
  pinSalt: string | null;
  biometricEnabled: boolean;
  biometricCredentialId: string | null;
}

/** Configuração das notificações locais offline (Android e Desktop) */
export interface NotificationSettings {
  enabled: boolean;
  upcomingEnabled: boolean;
  diaryReminderEnabled: boolean;
  diaryReminderTime: string; // Formato HH:MM (ex.: "21:00")
  pomodoroEnabled: boolean;
  capsulesEnabled: boolean;
}

/** Configuração do lembrete discreto de backup */
export interface BackupReminderConfig {
  reminderDays: 0 | 15 | 30;
  lastBackupAt: string | null;
}

/** Configuração de retenção da Lixeira local (7 a 30 dias) */
export interface TrashConfig {
  enabled: boolean;
  retentionDays: number; // 7..30
}

export interface BackupZipPreview {
  fileName: string;
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  entitiesCount: number;
  kvCount: number;
  trashCount: number;
  mediaCount: number;
}
