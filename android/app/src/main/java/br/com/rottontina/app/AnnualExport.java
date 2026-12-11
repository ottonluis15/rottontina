package br.com.rottontina.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Exportação local pelo seletor de arquivos e pelo serviço de impressão do Android. */
@CapacitorPlugin(name="AnnualExport")
public class AnnualExport extends Plugin {
    @PluginMethod public void markdown(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("text/markdown");
        intent.putExtra(Intent.EXTRA_TITLE, call.getString("name"));
        startActivityForResult(call, intent, "saveMarkdown");
    }

    @ActivityCallback private void saveMarkdown(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("Exportação cancelada.");
            return;
        }
        getBridge().execute(() -> {
            try (OutputStream out = getContext().getContentResolver().openOutputStream(result.getData().getData(), "wt")) {
                out.write(call.getString("text", "").getBytes(StandardCharsets.UTF_8));
                call.resolve();
            } catch (Exception e) { call.reject("Falha ao salvar o Markdown.", e); }
        });
    }

    @PluginMethod public void pdf(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            WebView page = new WebView(getActivity());
            page.getSettings().setBlockNetworkLoads(true);
            page.getSettings().setAllowFileAccess(false);
            page.getSettings().setAllowContentAccess(false);
            page.setWebViewClient(new WebViewClient() {
                @Override public void onPageFinished(WebView view, String url) {
                    page.setWebViewClient(new WebViewClient());
                    try {
                        String name = call.getString("name","Retrospectiva");
                        PrintManager manager = (PrintManager)getActivity().getSystemService(Context.PRINT_SERVICE);
                        PrintDocumentAdapter adapter = page.createPrintDocumentAdapter(name);
                        manager.print(name,adapter,new PrintAttributes.Builder().build());
                        call.resolve();
                    } catch(Exception e) {
                        page.destroy();
                        call.reject("Serviço de impressão indisponível.", e);
                    }
                }
            });
            page.loadDataWithBaseURL(null, call.getString("text",""), "text/html","UTF-8",null);
        });
    }
}
