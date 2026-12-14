import { createEntityId } from '../config/appInfo';
import { createRepository } from '../db/repository';
import type {
  FocusDailyBar,
  FocusLinkedTarget,
  FocusSessionEntity,
  FocusStatsSummary,
} from '../types';
import { getTodayIso } from '../utils/tableUtils';

export const FOCUS_SESSIONS_COLLECTION = 'focus_sessions';

export const focusSessionsRepository =
  createRepository<FocusSessionEntity>(FOCUS_SESSIONS_COLLECTION);

const SHORT_WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

function shortWeekdayLabel(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return SHORT_WEEKDAYS[dt.getDay()] || isoDate.slice(8);
}

/** Registra uma sessão de foco concluída no repositório local */
export async function recordFocusSession(
  minutes: number,
  linkedTarget: FocusLinkedTarget | null,
  dateIso: string = getTodayIso()
): Promise<FocusSessionEntity> {
  const now = new Date().toISOString();
  const safeMinutes = Math.max(1, Math.round(minutes));
  return focusSessionsRepository.save({
    id: createEntityId('fsess'),
    date: dateIso,
    minutes: safeMinutes,
    targetKind: linkedTarget ? linkedTarget.kind : 'free',
    targetLabel: linkedTarget?.label || null,
    completedAt: now,
    createdAt: now,
    updatedAt: now,
  });
}

export async function listFocusSessions(): Promise<FocusSessionEntity[]> {
  const list = await focusSessionsRepository.list();
  return list.sort((a, b) => b.completedAt.localeCompare(a.completedAt));
}

/** Calcula estatísticas agregadas de foco (hoje, 7 dias, histórico e distribuição) */
export function computeFocusStats(
  sessions: FocusSessionEntity[],
  dailyGoalMinutes = 60,
  todayIso: string = getTodayIso()
): FocusStatsSummary {
  const safeGoal = Math.max(10, Math.min(600, Math.round(dailyGoalMinutes || 60)));
  const perDay = new Map<string, number>();

  let todayMinutes = 0;
  let todayCycles = 0;
  let totalMinutes = 0;
  const byKind = { routine: 0, weekly: 0, free: 0 };

  for (const s of sessions) {
    const mins = Number.isFinite(s.minutes) && s.minutes > 0 ? s.minutes : 0;
    totalMinutes += mins;
    perDay.set(s.date, (perDay.get(s.date) || 0) + mins);

    if (s.date === todayIso) {
      todayMinutes += mins;
      todayCycles += 1;
    }

    if (s.targetKind === 'routine') byKind.routine += mins;
    else if (s.targetKind === 'weekly') byKind.weekly += mins;
    else byKind.free += mins;
  }

  const last7Days: FocusDailyBar[] = [];
  let weekMinutes = 0;
  for (let offset = -6; offset <= 0; offset++) {
    const date = shiftIsoDate(todayIso, offset);
    const minutes = perDay.get(date) || 0;
    weekMinutes += minutes;
    last7Days.push({
      date,
      label: offset === 0 ? 'Hoje' : shortWeekdayLabel(date),
      minutes,
    });
  }

  return {
    todayMinutes,
    todayCycles,
    dailyGoalMinutes: safeGoal,
    goalPct: Math.min(100, Math.round((todayMinutes / safeGoal) * 100)),
    weekMinutes,
    totalMinutes,
    totalCycles: sessions.length,
    last7Days,
    byKind,
  };
}
