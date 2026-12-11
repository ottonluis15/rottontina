package br.com.rottontina.app;

import java.util.Calendar;
import java.util.GregorianCalendar;
import java.util.Locale;

public class WidgetLogicTest {
    public static void main(String[] args) {
        Locale.setDefault(Locale.US);
        Calendar now = new GregorianCalendar(2026, Calendar.DECEMBER, 14, 10, 5);
        assert "seg".equals(WidgetLogic.day(now));
        int[] hours = {600, 630, 660};
        String[] tasks = {"Ler", "", "Caminhar"};
        WidgetLogic.Schedule s = WidgetLogic.schedule(now, hours, tasks);
        assert "Ler".equals(s.current);
        assert "11:00 · Caminhar".equals(s.next);
        assert s.refreshAt - now.getTimeInMillis() == 25 * 60000;
        now.add(Calendar.MINUTE, 25);
        assert WidgetLogic.schedule(now, hours, tasks).current.isEmpty();
        now.add(Calendar.MINUTE, 90);
        assert WidgetLogic.schedule(now, hours, tasks).current.isEmpty();
        now.set(Calendar.HOUR_OF_DAY, 23);
        s = WidgetLogic.schedule(now, hours, tasks);
        assert s.next.isEmpty() && s.refreshAt - now.getTimeInMillis() == 3600000;
        WidgetLogic.Clock c = new WidgetLogic.Clock("focus", 1500, 0);
        assert c.update(1000, true, 1500, 300) && c.end == 1501000;
        assert c.update(2200, true, 1500, 300) && c.seconds == 1499 && c.end == 0;
        assert c.update(3000, true, 1500, 300) && c.end == 1502000;
        assert !c.update(4000, false, 1500, 300);
        assert c.update(1502000, false, 1500, 300) && c.end == 0;
        assert "break".equals(c.phase) && c.seconds == 300;
        assert c.update(1503000, true, 1500, 300);
        assert c.update(1803001, true, 1500, 300) && "focus".equals(c.phase);
        System.out.println("Rotina e Pomodoro do widget verificados.");
    }
}
