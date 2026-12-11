import { Capacitor, registerPlugin } from '@capacitor/core';
import type { FocusPhase } from '../types';

export interface WidgetTimer {
  phase: FocusPhase;
  seconds: number;
  end: number;
  changed: number;
  focusSeconds: number;
  breakSeconds: number;
}
export interface HabitMark {
  id: string;
  date: string;
  done: boolean;
  receipt: string;
}
interface WidgetPlugin {
  read(): Promise<{ timer?: WidgetTimer; marks: HabitMark[] }>;
  timer(value: WidgetTimer): Promise<void>;
  publish(value: {
    locked: boolean;
    date: string;
    rows: unknown[];
    habits: unknown[];
    ack: string[];
  }): Promise<void>;
}
export const widget =
  Capacitor.getPlatform() === 'android' ? registerPlugin<WidgetPlugin>('RoutineWidget') : null;
