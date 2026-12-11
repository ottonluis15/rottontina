package br.com.rottontina.app;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

@CapacitorPlugin(name="SyncFiles")
public class SyncFiles extends Plugin {
    private static final String DIR="Rottontina-Sync", FILE="[a-f0-9-]{36}\\.rot";
    @Override protected void handleOnPause(){
        super.handleOnPause();
        getBridge().triggerWindowJSEvent("rottontina-sync-pause","{}");
    }
    @PluginMethod public void pick(PluginCall call){
        Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        i.addFlags(3|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        startActivityForResult(call,i,"picked");
    }
    @ActivityCallback private void picked(PluginCall call,ActivityResult r){
        if(call==null)return;
        if(r.getResultCode()!=Activity.RESULT_OK){call.resolve(new JSObject());return;}
        try{
            Uri tree=r.getData().getData();
            getContext().getContentResolver().takePersistableUriPermission(tree,3);
            getContext().getSharedPreferences("sync-folders",0).edit().putBoolean(tree.toString(),true).apply();
            JSObject o=new JSObject();o.put("folder",tree.toString());o.put("label",Uri.decode(tree.getLastPathSegment())+"/"+DIR);call.resolve(o);
        }catch(Exception e){call.reject("Falha ao autorizar a pasta.",e);}
    }
    private Map<String,Uri> children(Uri parent)throws IOException{
        Uri list=DocumentsContract.buildChildDocumentsUriUsingTree(parent,DocumentsContract.getDocumentId(parent));
        Map<String,Uri> result=new HashMap<>();
        try(Cursor c=getContext().getContentResolver().query(list,new String[]{Document.COLUMN_DISPLAY_NAME,Document.COLUMN_DOCUMENT_ID},null,null,null)){
            if(c==null)throw new IOException("Pasta inacessível.");
            while(c.moveToNext())result.put(c.getString(0),DocumentsContract.buildDocumentUriUsingTree(parent,c.getString(1)));
        }
        return result;
    }
    private void execute(PluginCall call,String action){getBridge().execute(()->{
        Uri temp=null;
        try{
            String folder=call.getString("folder","");
            if(!getContext().getSharedPreferences("sync-folders",0).getBoolean(folder,false))throw new IOException("Pasta sem autorização.");
            Uri tree=Uri.parse(folder);
            Uri root=DocumentsContract.buildDocumentUriUsingTree(tree,DocumentsContract.getTreeDocumentId(tree));
            Uri dir=children(root).get(DIR);
            if(dir==null)dir=DocumentsContract.createDocument(getContext().getContentResolver(),root,Document.MIME_TYPE_DIR,DIR);
            Map<String,Uri> docs=children(dir);
            JSObject result=new JSObject();
            if(action.equals("list")){
                JSArray names=new JSArray();for(String name:docs.keySet())if(name.matches(FILE))names.put(name);
                result.put("names",names);
            }else{
                String name=call.getString("name","");
                if(!name.matches(FILE))throw new IOException("Nome inválido.");
                if(action.equals("read")){
                    try(InputStream in=getContext().getContentResolver().openInputStream(docs.get(name));ByteArrayOutputStream out=new ByteArrayOutputStream()){
                        byte[] buf=new byte[8192];int n;while((n=in.read(buf))!=-1){if(out.size()+n>134217728)throw new IOException("Arquivo muito grande.");out.write(buf,0,n);}
                        result.put("text",out.toString("UTF-8"));
                    }
                }else{
                    String text=call.getString("text","");
                    if(text.length()>134217728||docs.containsKey(name))throw new IOException("Arquivo excedido ou existente.");
                    temp=DocumentsContract.createDocument(getContext().getContentResolver(),dir,"application/octet-stream",UUID.randomUUID()+".tmp");
                    try(OutputStream out=getContext().getContentResolver().openOutputStream(temp,"wt")){out.write(text.getBytes(StandardCharsets.UTF_8));}
                    if(DocumentsContract.renameDocument(getContext().getContentResolver(),temp,name)==null)throw new IOException("Renomeação indisponível.");
                    temp=null;
                    if(!children(dir).containsKey(name))throw new IOException("Provedor incompatível com o nome do arquivo.");
                }
            }
            call.resolve(result);
        }catch(Exception e){call.reject("Falha na pasta de sincronização. Confira as permissões e a disponibilidade local.",e);}
        finally{if(temp!=null)try{DocumentsContract.deleteDocument(getContext().getContentResolver(),temp);}catch(Exception ignored){}}
    });}
    @PluginMethod public void list(PluginCall c){execute(c,"list");}
    @PluginMethod public void read(PluginCall c){execute(c,"read");}
    @PluginMethod public void write(PluginCall c){execute(c,"write");}
}
