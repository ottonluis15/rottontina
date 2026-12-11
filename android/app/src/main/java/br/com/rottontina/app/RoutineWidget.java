package br.com.rottontina.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.lang.ref.WeakReference;
import org.json.JSONArray;
import org.json.JSONObject;

/** A WebView envia apenas a projeção da rotina, dos hábitos e do relógio. */
@CapacitorPlugin(name="RoutineWidget")
public class RoutineWidget extends Plugin {
    private static volatile WeakReference<RoutineWidget> active = new WeakReference<>(null);

    @Override public void load() { active = new WeakReference<>(this); }
    @Override protected void handleOnResume() { signal(); }
    @Override protected void handleOnDestroy() {
        if (active.get() == this) active.clear();
    }

    static void signal() {
        RoutineWidget plugin = active.get();
        if (plugin != null) plugin.getBridge().triggerWindowJSEvent("rottontina-widget","{}");
    }

    @PluginMethod public void read(PluginCall call) {
        try {
            synchronized (RoutineProvider.class) {
                JSONObject state = RoutineProvider.read(getContext());
                JSObject result = new JSObject();
                result.put("marks",state.getJSONArray("marks"));
                if (state.has("timer")) result.put("timer",state.getJSONObject("timer"));
                call.resolve(result);
            }
        } catch(Exception e) { call.reject("Falha ao ler o widget.",e); }
    }

    @PluginMethod public void timer(PluginCall call) {
        try {
            synchronized (RoutineProvider.class) {
                JSONObject state = RoutineProvider.read(getContext());
                JSONObject timer = state.optJSONObject("timer");
                if(timer == null || timer.getLong("changed") < call.getData().getLong("changed")){
                    state.put("timer",call.getData());
                    RoutineProvider.save(getContext(),state);
                }
            }
            call.resolve();
        } catch(Exception e) { call.reject("Falha ao salvar o temporizador.",e); }
    }

    @PluginMethod public void publish(PluginCall call) {
        try {
            synchronized (RoutineProvider.class) {
                JSONObject state = RoutineProvider.read(getContext());
                JSONObject data = call.getData();
                state.put("locked",data.getBoolean("locked"));
                state.put("date",data.getString("date"));
                state.put("rows",data.getJSONArray("rows"));
                state.put("habits",data.getJSONArray("habits"));
                // Só remove recibos que já foram aplicados ao IndexedDB.
                JSONArray ack = data.getJSONArray("ack");
                JSONArray marks = state.getJSONArray("marks");
                for(int i=marks.length()-1;i>=0;i--){
                    String id = marks.getJSONObject(i).getString("receipt");
                    for(int j=0;j<ack.length();j++) if(id.equals(ack.getString(j))){
                        marks.remove(i);
                        break;
                    }
                }
                RoutineProvider.save(getContext(),state);
            }
            call.resolve();
        } catch(Exception e) { call.reject("Falha ao atualizar o widget.",e); }
    }
}
