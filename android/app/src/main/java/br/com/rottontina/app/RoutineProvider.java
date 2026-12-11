package br.com.rottontina.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.util.Log;
import android.view.View;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Pode executar sem uma Activity ou uma WebView em memória. */
public class RoutineProvider extends AppWidgetProvider {
    private static final String REFRESH = "br.com.rottontina.app.REFRESH";
    private static final String NEXT = "br.com.rottontina.app.NEXT";
    private static final String HABIT = "br.com.rottontina.app.HABIT";
    private static final String TIMER = "br.com.rottontina.app.TIMER";
    private static final int FLAGS = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;

    private static SharedPreferences preferences(Context context){
        return context.getSharedPreferences("routine-widget-v1",Context.MODE_PRIVATE);
    }

    static JSONObject read(Context context) throws JSONException {
        JSONObject state = new JSONObject(preferences(context).getString("state","{}"));
        if(!state.has("marks")) state.put("marks",new JSONArray());
        return state;
    }

    private static String today(Calendar now){
        return new SimpleDateFormat("yyyy-MM-dd",Locale.US).format(now.getTime());
    }

    private static PendingIntent action(Context context,String name,String habit){
        Intent intent = new Intent(context,RoutineProvider.class).setAction(name);
        if(habit!=null) intent.setData(android.net.Uri.fromParts("habit",habit,null)).putExtra("id",habit);
        return PendingIntent.getBroadcast(context,0,intent,FLAGS);
    }

    private static boolean done(JSONObject state,JSONObject habit,String day) throws JSONException {
        JSONArray marks = state.getJSONArray("marks");
        for(int i=marks.length()-1;i>=0;i--){
            JSONObject mark=marks.getJSONObject(i);
            if(day.equals(mark.getString("date")) && habit.getString("id").equals(mark.getString("id")))
                return mark.getBoolean("done");
        }
        return day.equals(state.optString("date")) && habit.optBoolean("done");
    }

    private static void updateClock(JSONObject clock,long now,boolean toggle) throws JSONException {
        WidgetLogic.Clock value = new WidgetLogic.Clock(clock.getString("phase"),
            clock.getInt("seconds"), clock.getLong("end"));
        if (value.update(now, toggle, clock.getInt("focusSeconds"), clock.getInt("breakSeconds"))) {
            clock.put("phase", value.phase);
            clock.put("seconds", value.seconds);
            clock.put("end", value.end);
            clock.put("changed", Math.max(now, clock.optLong("changed") + 1));
        }
    }

    @Override public void onReceive(Context context,Intent intent){
        String name=intent.getAction();
        if(!REFRESH.equals(name) && !NEXT.equals(name) && !HABIT.equals(name) && !TIMER.equals(name)
                && !Intent.ACTION_TIME_CHANGED.equals(name) && !Intent.ACTION_TIMEZONE_CHANGED.equals(name)
                && !Intent.ACTION_DATE_CHANGED.equals(name)){
            super.onReceive(context,intent);
            return;
        }
        synchronized(RoutineProvider.class){
            try {
                JSONObject state=read(context);
                Calendar now=Calendar.getInstance();
                if(!state.optBoolean("locked",true)){
                    JSONArray habits=state.getJSONArray("habits");
                    if(NEXT.equals(name) && habits.length()>0)
                        state.put("page",(state.optInt("page")+1)%habits.length());
                    if(HABIT.equals(name)){
                        for(int i=0;i<habits.length();i++){
                            JSONObject h=habits.getJSONObject(i);
                            if(!h.getString("id").equals(intent.getStringExtra("id")))continue;
                            String date=today(now);
                            JSONObject mark=new JSONObject().put("id",h.getString("id")).put("date",date)
                                .put("done",!done(state,h,date)).put("receipt",UUID.randomUUID().toString());
                            state.getJSONArray("marks").put(mark);
                            break;
                        }
                    }
                    if(state.has("timer"))updateClock(state.getJSONObject("timer"),now.getTimeInMillis(),TIMER.equals(name));
                }
                save(context,state);
                if(!NEXT.equals(name))RoutineWidget.signal();
            }catch(Exception e){Log.e("Rottontina","Falha ao atualizar widget",e);}
        }
    }

    @Override public void onUpdate(Context context,AppWidgetManager manager,int[] ids){
        synchronized(RoutineProvider.class){
            try{save(context,read(context));}
            catch(Exception e){Log.e("Rottontina","Falha ao abrir widget",e);}
        }
    }

    @Override public void onDisabled(Context context){
        context.getSystemService(AlarmManager.class).cancel(action(context,REFRESH,null));
    }

    static void save(Context context,JSONObject state) throws JSONException {
        if(!preferences(context).edit().putString("state",state.toString()).commit())
            throw new IllegalStateException("Não foi possível salvar o widget.");
        AppWidgetManager manager=AppWidgetManager.getInstance(context);
        int[] ids=manager.getAppWidgetIds(new ComponentName(context,RoutineProvider.class));
        if(ids.length==0)return;
        RemoteViews view=new RemoteViews(context.getPackageName(),R.layout.routine_widget);
        PendingIntent open=PendingIntent.getActivity(context,0,new Intent(context,MainActivity.class),FLAGS);
        view.setOnClickPendingIntent(R.id.widget_title,open);
        view.setOnClickPendingIntent(R.id.widget_now,open);
        view.setOnClickPendingIntent(R.id.widget_next,open);
        boolean locked=state.optBoolean("locked",true);
        for(int id:new int[]{R.id.widget_habit,R.id.widget_cycle,R.id.widget_timer})
            view.setViewVisibility(id,locked?View.GONE:View.VISIBLE);
        AlarmManager alarms=context.getSystemService(AlarmManager.class);
        if(locked){
            view.setTextViewText(R.id.widget_now,"Abra o Rottontina para continuar");
            view.setTextViewText(R.id.widget_next,"");
            alarms.cancel(action(context,REFRESH,null));
        }else{
            Calendar now=Calendar.getInstance();
            long next=renderSchedule(view,state.getJSONArray("rows"),now);
            JSONArray habits=state.getJSONArray("habits");
            if(habits.length()>0){
                int page=state.optInt("page")%habits.length();
                JSONObject habit=habits.getJSONObject(page);
                String label=(done(state,habit,today(now))?"✓ ":"○ ")+habit.getString("name");
                view.setTextViewText(R.id.widget_habit,label);
                view.setOnClickPendingIntent(R.id.widget_habit,action(context,HABIT,habit.getString("id")));
                view.setOnClickPendingIntent(R.id.widget_cycle,action(context,NEXT,null));
                view.setTextViewText(R.id.widget_cycle,(page+1)+"/"+habits.length()+" ›");
                if(habits.length()==1)view.setViewVisibility(R.id.widget_cycle,View.GONE);
            }else{
                view.setTextViewText(R.id.widget_habit,"Cadastrar hábitos no app");
                view.setOnClickPendingIntent(R.id.widget_habit,open);
                view.setViewVisibility(R.id.widget_cycle,View.GONE);
            }
            JSONObject timer=state.optJSONObject("timer");
            if(timer!=null){
                long end=timer.getLong("end");
                boolean running=end>now.getTimeInMillis();
                if(running)next=Math.min(next,end);
                String phase="focus".equals(timer.getString("phase"))?"Foco":"Pausa";
                view.setTextViewText(R.id.widget_timer,(running?"Pausar":"Iniciar")+" Pomodoro · "+phase);
                view.setOnClickPendingIntent(R.id.widget_timer,action(context,TIMER,null));
            }else view.setViewVisibility(R.id.widget_timer,View.GONE);
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next,action(context,REFRESH,null));
        }
        manager.updateAppWidget(ids,view);
    }

    private static long renderSchedule(RemoteViews view, JSONArray rows, Calendar now) throws JSONException {
        String day = WidgetLogic.day(now);
        int[] starts = new int[rows.length()];
        String[] activities = new String[rows.length()];
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.getJSONObject(i);
            starts[i] = row.getInt("minutes");
            activities[i] = row.getJSONObject("days").optString(day);
        }
        WidgetLogic.Schedule s = WidgetLogic.schedule(now, starts, activities);
        view.setTextViewText(R.id.widget_now, "Agora · " + (s.current.isEmpty() ? "Sem atividade" : s.current));
        view.setTextViewText(R.id.widget_next, "A seguir · " + (s.next.isEmpty() ? "Sem atividade hoje" : s.next));
        return s.refreshAt;
    }
}
