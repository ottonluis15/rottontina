package br.com.rottontina.app;

import java.util.Calendar;
import java.util.Locale;

/** Regras locais testáveis na JVM, mesmo se a WebView estiver fechada. */
final class WidgetLogic {
    private static final String[] DAYS = {"dom", "seg", "ter", "qua", "qui", "sex", "sab"};

    static String day(Calendar now) {
        return DAYS[now.get(Calendar.DAY_OF_WEEK) - 1];
    }

    static final class Schedule {
        String current = "";
        String next = "";
        long refreshAt;
    }

    // Mesmos intervalos de computeCurrentRoutineStatus. O último bloco dura 60 minutos.
    static Schedule schedule(Calendar now, int[] starts, String[] activities) {
        Schedule result = new Schedule();
        int minute = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);
        int boundary = 1440;
        boolean found = false;
        for (int i = 0; i < starts.length; i++) {
            int start = starts[i];
            int end = i + 1 < starts.length ? starts[i + 1] : start + 60;
            if (!found && start <= minute && minute < end) {
                found = true;
                result.current = activities[i];
                boundary = Math.min(boundary, end);
            }
            if (start > minute) {
                boundary = Math.min(boundary, start);
                if (result.next.isEmpty() && !activities[i].isEmpty()) {
                    result.next = String.format(Locale.getDefault(), "%02d:%02d · %s",
                        start / 60, start % 60, activities[i]);
                }
            }
        }
        Calendar alarm = (Calendar) now.clone();
        alarm.set(Calendar.HOUR_OF_DAY, boundary / 60);
        alarm.set(Calendar.MINUTE, boundary % 60);
        alarm.set(Calendar.SECOND, 0);
        alarm.set(Calendar.MILLISECOND, 0);
        result.refreshAt = Math.max(now.getTimeInMillis() + 1000, alarm.getTimeInMillis());
        return result;
    }

    static final class Clock {
        String phase;
        int seconds;
        long end;

        Clock(String phase, int seconds, long end) {
            this.phase = phase;
            this.seconds = seconds;
            this.end = end;
        }

        boolean update(long now, boolean toggle, int focusSeconds, int breakSeconds) {
            boolean expired = end > 0 && end <= now;
            if (expired) {
                boolean focus = "focus".equals(phase);
                phase = focus ? "break" : "focus";
                seconds = focus ? breakSeconds : focusSeconds;
                end = 0;
            }
            if (toggle) {
                if (end > 0) {
                    seconds = (int) ((end - now + 999) / 1000);
                    end = 0;
                } else {
                    end = now + 1000L * seconds;
                }
            }
            return expired || toggle;
        }
    }
}
