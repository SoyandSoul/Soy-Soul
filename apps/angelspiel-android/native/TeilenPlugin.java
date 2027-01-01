package de.soyandsoul.angelspiel;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/**
 * Teilen-Fenster von Android und "Speichern unter": Beides kennt der Browser-Baustein der App nicht.
 * Aufruf im Spiel: shared/backup.js. Dateien kommen als Base64 in "data".
 */
@CapacitorPlugin(name = "Teilen")
public class TeilenPlugin extends Plugin {

    /** title, text, dazu wahlweise eine Datei: name, mime, data */
    @PluginMethod
    public void share(PluginCall call) {
        try {
            Intent i = new Intent(Intent.ACTION_SEND);
            String title = call.getString("title", "Angelspiel");
            i.putExtra(Intent.EXTRA_SUBJECT, title);
            i.putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
            String data = call.getString("data");
            if (data != null && !data.isEmpty()) {
                File dir = new File(getContext().getCacheDir(), "teilen");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("Ordner fehlt");
                File f = new File(dir, safe(call.getString("name", "Angelspiel.jpg")));
                try (FileOutputStream o = new FileOutputStream(f)) {
                    o.write(Base64.decode(data, Base64.DEFAULT));
                }
                Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
                i.setType(call.getString("mime", "application/octet-stream"));
                i.putExtra(Intent.EXTRA_STREAM, u);
                i.setClipData(ClipData.newRawUri("", u));
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } else {
                i.setType("text/plain");
            }
            getActivity().startActivity(Intent.createChooser(i, title));
            call.resolve();
        } catch (Exception e) {
            call.reject("Teilen: " + e.getMessage());
        }
    }

    /** Android fragt nach dem Speicherort. Ergebnis: saved */
    @PluginMethod
    public void save(PluginCall call) {
        try {
            Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType(call.getString("mime", "application/octet-stream"));
            i.putExtra(Intent.EXTRA_TITLE, safe(call.getString("name", "Angelspiel.json")));
            startActivityForResult(call, i, "saved");
        } catch (Exception e) {
            call.reject("Speichern: " + e.getMessage());
        }
    }

    @ActivityCallback
    private void saved(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject out = new JSObject();
        Uri u = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || u == null) {
            out.put("saved", false);
            call.resolve(out);
            return;
        }
        try (OutputStream o = getContext().getContentResolver().openOutputStream(u, "wt")) {
            if (o == null) throw new Exception("Datei nicht beschreibbar");
            o.write(Base64.decode(call.getString("data", ""), Base64.DEFAULT));
            out.put("saved", true);
            call.resolve(out);
        } catch (Exception e) {
            call.reject("Speichern: " + e.getMessage());
        }
    }

    private static String safe(String n) {
        return n.replaceAll("[^\\p{L}\\p{N} ._-]", "_");
    }
}
