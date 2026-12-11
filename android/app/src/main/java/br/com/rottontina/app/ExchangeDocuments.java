package br.com.rottontina.app;

import android.database.Cursor;
import android.database.MatrixCursor;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.provider.DocumentsProvider;
import android.provider.DocumentsContract.Document;
import android.provider.DocumentsContract.Root;
import android.system.Os;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;

/** Pasta local selecionável pelos dois aplicativos no SAF, com substituição por rename POSIX. */
public class ExchangeDocuments extends DocumentsProvider {
    private static final String ROOT = "exchange";
    private static final String[] DOC_COLS = {Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME,
        Document.COLUMN_MIME_TYPE, Document.COLUMN_FLAGS, Document.COLUMN_SIZE, Document.COLUMN_LAST_MODIFIED};
    private static final String[] ROOT_COLS = {Root.COLUMN_ROOT_ID,Root.COLUMN_DOCUMENT_ID,Root.COLUMN_TITLE,Root.COLUMN_FLAGS,Root.COLUMN_ICON};
    private File directory() {
        File dir = new File(getContext().getFilesDir(), "exchange");
        dir.mkdirs();
        return dir;
    }
    private File file(String id) throws FileNotFoundException {
        if (ROOT.equals(id)) return directory();
        if (id == null || !id.matches("[A-Za-z0-9_.-]{1,160}") || id.equals(".") || id.equals("..")) throw new FileNotFoundException();
        return new File(directory(),id);
    }
    @Override public boolean onCreate() {return true;}
    @Override public Cursor queryRoots(String[] cols) {
        MatrixCursor c = new MatrixCursor(cols == null ? ROOT_COLS : cols);
        MatrixCursor.RowBuilder row = c.newRow();
        row.add(Root.COLUMN_ROOT_ID,ROOT).add(Root.COLUMN_DOCUMENT_ID,ROOT).add(Root.COLUMN_TITLE,"Integração Rottontina")
           .add(Root.COLUMN_ICON,getContext().getApplicationInfo().icon).add(Root.COLUMN_FLAGS,Root.FLAG_LOCAL_ONLY | Root.FLAG_SUPPORTS_CREATE | Root.FLAG_SUPPORTS_IS_CHILD);
        return c;
    }
    private void add(MatrixCursor c,String id) throws FileNotFoundException {
        File f=file(id);
        if (!f.exists()) throw new FileNotFoundException();
        boolean dir=ROOT.equals(id);
        c.newRow().add(Document.COLUMN_DOCUMENT_ID,id).add(Document.COLUMN_DISPLAY_NAME,dir?"Integração Rottontina":id)
          .add(Document.COLUMN_FLAGS,dir?Document.FLAG_DIR_SUPPORTS_CREATE:Document.FLAG_SUPPORTS_WRITE|Document.FLAG_SUPPORTS_RENAME|Document.FLAG_SUPPORTS_DELETE)
          .add(Document.COLUMN_MIME_TYPE,dir?Document.MIME_TYPE_DIR:"application/json").add(Document.COLUMN_SIZE,f.length())
          .add(Document.COLUMN_LAST_MODIFIED,f.lastModified());
    }
    @Override public Cursor queryDocument(String id,String[] cols) throws FileNotFoundException {
        MatrixCursor c=new MatrixCursor(cols==null?DOC_COLS:cols); add(c,id); return c;
    }
    @Override public Cursor queryChildDocuments(String parent,String[] cols,String order) throws FileNotFoundException {
        if (!ROOT.equals(parent)) throw new FileNotFoundException();
        MatrixCursor c=new MatrixCursor(cols==null?DOC_COLS:cols);
        String[] names=directory().list();
        if(names!=null) for(String name:names) {
            // O outro aplicativo pode ter acabado de publicar um temporário por rename.
            try {add(c,name);} catch(FileNotFoundException ignored){}
        }
        return c;
    }
    @Override public boolean isChildDocument(String parent,String child) {
        try {return ROOT.equals(parent) && !ROOT.equals(child) && file(child).isFile();}
        catch(FileNotFoundException e){return false;}
    }
    @Override public ParcelFileDescriptor openDocument(String id,String mode,CancellationSignal signal) throws FileNotFoundException {
        if(ROOT.equals(id)) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(file(id),ParcelFileDescriptor.parseMode(mode));
    }
    @Override public String createDocument(String parent,String mime,String name) throws FileNotFoundException {
        if(!ROOT.equals(parent) || ROOT.equals(name) || Document.MIME_TYPE_DIR.equals(mime)) throw new FileNotFoundException();
        try {if(file(name).createNewFile()) return name;} catch(IOException ignored){}
        throw new FileNotFoundException("Nome já usado ou indisponível.");
    }
    @Override public String renameDocument(String id,String name) throws FileNotFoundException {
        if(ROOT.equals(id)||ROOT.equals(name)) throw new FileNotFoundException();
        try {Os.rename(file(id).getPath(),file(name).getPath());return name;}
        catch(android.system.ErrnoException e){throw new FileNotFoundException(e.getMessage());}
    }
    @Override public void deleteDocument(String id) throws FileNotFoundException {
        if(ROOT.equals(id)||!file(id).delete()) throw new FileNotFoundException();
    }
}
