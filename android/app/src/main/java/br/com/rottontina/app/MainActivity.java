package br.com.rottontina.app;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle state) {
        registerPlugin(RoutineWidget.class);
        registerPlugin(SharedExchange.class);
        registerPlugin(SyncFiles.class);
        registerPlugin(AnnualExport.class);
        super.onCreate(state);
    }
    @Override protected void onNewIntent(android.content.Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (getBridge()!=null) getBridge().triggerWindowJSEvent("rottontina-link","{}");
    }
}
