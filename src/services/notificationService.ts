import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { getSettingValue, setSettingValue } from '../db/repository';
import { diaryRepository } from './diaryService';
import { loadTimeCapsules } from './lifeService';
import { tableRowsRepository } from './tableService';
import type { FocusPhase, NotificationSettings } from '../types';
import { getTodayIso } from '../utils/tableUtils';

const NOTIFICATION_SETTINGS_KV_KEY = 'notification_settings_v1';
const NOTIFICATION_SENT_LOG_KV_KEY = 'notification_sent_log_v1';

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  upcomingEnabled: true,
  diaryReminderEnabled: true,
  diaryReminderTime: '21:00',
  pomodoroEnabled: true,
  capsulesEnabled: true,
};

function stableNumericId(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (Math.imul(hash, 31) + seed.charCodeAt(i)) | 0;
  }
  return (Math.abs(hash) % 2_000_000_000) + 1;
}

export async function loadNotificationSettings(): Promise<NotificationSettings> {
  const saved = await getSettingValue<Partial<NotificationSettings>>(
    NOTIFICATION_SETTINGS_KV_KEY,
    DEFAULT_NOTIFICATION_SETTINGS
  );
  return {
    enabled: typeof saved?.enabled === 'boolean' ? saved.enabled : true,
    upcomingEnabled: typeof saved?.upcomingEnabled === 'boolean' ? saved.upcomingEnabled : true,
    diaryReminderEnabled:
      typeof saved?.diaryReminderEnabled === 'boolean' ? saved.diaryReminderEnabled : true,
    diaryReminderTime:
      typeof saved?.diaryReminderTime === 'string' && /^\d{2}:\d{2}$/.test(saved.diaryReminderTime)
        ? saved.diaryReminderTime
        : DEFAULT_NOTIFICATION_SETTINGS.diaryReminderTime,
    pomodoroEnabled: typeof saved?.pomodoroEnabled === 'boolean' ? saved.pomodoroEnabled : true,
    capsulesEnabled: typeof saved?.capsulesEnabled === 'boolean' ? saved.capsulesEnabled : true,
  };
}

export async function saveNotificationSettings(
  settings: NotificationSettings
): Promise<NotificationSettings> {
  await setSettingValue(NOTIFICATION_SETTINGS_KV_KEY, settings);
  await syncAndroidScheduledNotifications(settings).catch(() => {});
  return settings;
}

export async function getNotificationPermissionState(): Promise<
  'granted' | 'denied' | 'default' | 'unsupported'
> {
  if (typeof window !== 'undefined' && window.rottontinaDesktop?.isElectron) {
    return 'granted';
  }
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await LocalNotifications.checkPermissions();
      if (res.display === 'granted') return 'granted';
      if (res.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'unsupported';
    }
  }
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export async function requestLocalNotificationPermission(): Promise<
  'granted' | 'denied' | 'default' | 'unsupported'
> {
  if (typeof window !== 'undefined' && window.rottontinaDesktop?.isElectron) {
    return 'granted';
  }
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await LocalNotifications.requestPermissions();
      return res.display === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'unsupported';
    }
  }
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.requestPermission();
}

/** Dispara notificação local offline no Android (Capacitor), Desktop (Electron) ou Web */
export async function dispatchLocalNotification(
  title: string,
  body: string,
  onFallbackToast?: (message: string) => void
): Promise<boolean> {
  // 1. Desktop Electron
  if (typeof window !== 'undefined' && window.rottontinaDesktop?.showNotification) {
    const shown = await window.rottontinaDesktop.showNotification({ title, body }).catch(() => false);
    if (shown) return true;
  }

  // 2. Android nativo via @capacitor/local-notifications
  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display === 'granted') {
        await LocalNotifications.schedule({
          notifications: [
            {
              id: stableNumericId(`${title}:${Date.now()}`),
              title,
              body,
              schedule: { at: new Date(Date.now() + 500) },
            },
          ],
        });
        return true;
      }
    } catch {
      // Cai no fallback abaixo
    }
  }

  // 3. Web Notification API
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(title, { body, icon: '/icon-192.png' });
      return true;
    } catch {
      // Fallback para toast
    }
  }

  onFallbackToast?.(`${title}: ${body}`);
  return false;
}

/** Agenda notificações futuras no Android (Capacitor) para disparar mesmo com o app fechado */
export async function syncAndroidScheduledNotifications(
  overrideSettings?: NotificationSettings
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  const settings = overrideSettings || (await loadNotificationSettings());
  const perm = await LocalNotifications.checkPermissions().catch(() => ({ display: 'denied' }));
  if (perm.display !== 'granted') return;

  // Limpa agendamentos pendentes antes de reagendar
  const pending = await LocalNotifications.getPending().catch(() => ({ notifications: [] }));
  if (pending.notifications.length > 0) {
    await LocalNotifications.cancel({
      notifications: pending.notifications.map((n) => ({ id: n.id })),
    }).catch(() => {});
  }

  if (!settings.enabled) return;

  const toSchedule: Array<{
    id: number;
    title: string;
    body: string;
    schedule: { at?: Date; on?: { hour: number; minute: number }; repeats?: boolean };
  }> = [];

  const now = Date.now();

  // 1. Lembrete noturno recorrente do Diário
  if (settings.diaryReminderEnabled) {
    const [hour, minute] = settings.diaryReminderTime.split(':').map(Number);
    if (Number.isInteger(hour) && Number.isInteger(minute)) {
      toSchedule.push({
        id: 1001,
        title: 'Hora do Diário — Rottontina',
        body: 'Reserve um minuto para registrar como foi o seu dia, humor e energia.',
        schedule: { on: { hour, minute }, repeats: true },
      });
    }
  }

  // 2. Itens futuros de "O que vem por aí" com reminderAt
  if (settings.upcomingEnabled) {
    const rows = await tableRowsRepository.list();
    for (const row of rows) {
      if (!row.reminderAt) continue;
      const atMs = Date.parse(row.reminderAt);
      if (!Number.isFinite(atMs) || atMs <= now) continue;
      const itemTitle = String(row.values?.name || 'Compromisso agendado');
      toSchedule.push({
        id: stableNumericId(`upcoming:${row.id}`),
        title: 'Lembrete — O que vem por aí',
        body: itemTitle,
        schedule: { at: new Date(atMs) },
      });
    }
  }

  // 3. Cápsulas do tempo futuras (09:00 na data de desbloqueio)
  if (settings.capsulesEnabled) {
    const capsules = await loadTimeCapsules();
    for (const cap of capsules) {
      if (cap.openedAt || !cap.unlockDate) continue;
      const atDate = new Date(`${cap.unlockDate}T09:00:00`);
      if (Number.isNaN(atDate.getTime()) || atDate.getTime() <= now) continue;
      toSchedule.push({
        id: stableNumericId(`capsule:${cap.id}`),
        title: 'Cápsula do tempo desbloqueada!',
        body: `"${cap.title}" já pode ser aberta no Rottontina.`,
        schedule: { at: atDate },
      });
    }
  }

  if (toSchedule.length > 0) {
    await LocalNotifications.schedule({ notifications: toSchedule }).catch(() => {});
  }
}

/** Verifica lembretes vencidos (O que vem por aí, Diário noturno e Cápsulas do tempo) */
export async function checkDueLocalNotifications(
  onFallbackToast?: (message: string) => void
): Promise<number> {
  const settings = await loadNotificationSettings();
  if (!settings.enabled) return 0;

  const sentLog = await getSettingValue<Record<string, string>>(NOTIFICATION_SENT_LOG_KV_KEY, {});
  const nextLog = { ...sentLog };
  let firedCount = 0;

  const now = new Date();
  const nowMs = now.getTime();
  const todayIso = getTodayIso();

  // 1. Itens de "O que vem por aí" na data/hora marcada (janela de 48h para trás)
  if (settings.upcomingEnabled) {
    const rows = await tableRowsRepository.list();
    const minWindowMs = nowMs - 48 * 60 * 60 * 1000;
    for (const row of rows) {
      if (!row.reminderAt) continue;
      const atMs = Date.parse(row.reminderAt);
      if (!Number.isFinite(atMs) || atMs > nowMs || atMs < minWindowMs) continue;
      const key = `upcoming:${row.id}:${row.reminderAt}`;
      if (nextLog[key]) continue;

      const label = String(row.values?.name || 'Item agendado');
      await dispatchLocalNotification('O que vem por aí', `Lembrete: ${label}`, onFallbackToast);
      nextLog[key] = now.toISOString();
      firedCount++;
    }
  }

  // 2. Lembrete noturno do Diário no horário configurado (se ainda não escreveu hoje)
  if (settings.diaryReminderEnabled) {
    const diaryKey = `diary:${todayIso}:${settings.diaryReminderTime}`;
    if (!nextLog[diaryKey]) {
      const [h, m] = settings.diaryReminderTime.split(':').map(Number);
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      const targetMinutes = (h || 21) * 60 + (m || 0);
      if (currentMinutes >= targetMinutes) {
        const todayEntry = await diaryRepository.getById(todayIso);
        const alreadyWrote = Boolean(
          todayEntry &&
            (todayEntry.mood !== null ||
              todayEntry.energy !== null ||
              todayEntry.blocks.some((b) => b.html.replace(/<[^>]+>/g, '').trim().length > 0))
        );
        if (!alreadyWrote) {
          await dispatchLocalNotification(
            'Lembrete do Diário',
            'Que tal registrar seu dia, humor e energia no Diário antes de dormir?',
            onFallbackToast
          );
          firedCount++;
        }
        nextLog[diaryKey] = now.toISOString();
      }
    }
  }

  // 3. Desbloqueio de Cápsulas do tempo
  if (settings.capsulesEnabled) {
    const capsules = await loadTimeCapsules();
    for (const cap of capsules) {
      if (cap.openedAt || !cap.unlockDate) continue;
      if (todayIso < cap.unlockDate) continue;
      const key = `capsule:${cap.id}:${cap.unlockDate}`;
      if (nextLog[key]) continue;

      await dispatchLocalNotification(
        'Cápsula do tempo pronta!',
        `Sua cápsula "${cap.title}" foi desbloqueada hoje e já pode ser aberta.`,
        onFallbackToast
      );
      nextLog[key] = now.toISOString();
      firedCount++;
    }
  }

  if (Object.keys(nextLog).length !== Object.keys(sentLog).length) {
    // Mantém histórico compacto com os últimos 200 registros
    const entries = Object.entries(nextLog).slice(-200);
    await setSettingValue(NOTIFICATION_SENT_LOG_KV_KEY, Object.fromEntries(entries));
  }

  return firedCount;
}

/** Dispara notificação local ao fim de cada ciclo do Pomodoro */
export async function notifyPomodoroCycleComplete(
  endedPhase: FocusPhase,
  targetLabel: string | null
): Promise<void> {
  const settings = await loadNotificationSettings();
  if (!settings.enabled || !settings.pomodoroEnabled) return;

  const title =
    endedPhase === 'focus' ? 'Pomodoro: ciclo de foco concluído!' : 'Pomodoro: pausa encerrada!';
  const body =
    endedPhase === 'focus'
      ? targetLabel
        ? `Foco finalizado em "${targetLabel}". Hora de descansar!`
        : 'Hora de fazer uma pausa merecida.'
      : 'Pronto para iniciar o próximo ciclo de foco.';

  await dispatchLocalNotification(title, body);
}
