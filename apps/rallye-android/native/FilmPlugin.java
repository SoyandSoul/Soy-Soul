package de.soyandsoul.rallye;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Speichert Videos und Fotos aus der Wiederholung in der Galerie (Album „Nordschotter“). Die Datei kommt in Stücken,
 * weil ein Video am Stück zu groß für die Brücke zur App ist. Aufruf im Spiel: shared/film.js
 */
@CapacitorPlugin(name = "Film")
public class FilmPlugin extends Plugin {

    private static class Datei {
        Uri uri;
        OutputStream aus;
    }

    private final Map<Integer, Datei> offen = new HashMap<>();
    private int nr = 0;

    @PluginMethod
    public synchronized void beginne(PluginCall call) {
        try {
            String name = call.getString("name", "Nordschotter.mp4").replaceAll("[\\\\/:*?\"<>|]", "-");
            String typ = call.getString("typ", "video/mp4");
            boolean film = typ.startsWith("video");
            Datei d = new Datei();
            if (Build.VERSION.SDK_INT >= 29) {
                ContentResolver r = getContext().getContentResolver();
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                v.put(MediaStore.MediaColumns.MIME_TYPE, typ);
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, (film ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES) + "/Nordschotter");
                v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                d.uri = r.insert(film ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (d.uri == null) throw new Exception("kein Platz in der Galerie");
                d.aus = r.openOutputStream(d.uri);
            } else {
                File o = getContext().getExternalFilesDir(film ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES);
                d.aus = new FileOutputStream(new File(o, name));
            }
            offen.put(++nr, d);
            JSObject o = new JSObject();
            o.put("id", nr);
            call.resolve(o);
        } catch (Exception e) {
            call.reject("Film: " + e.getMessage());
        }
    }

    @PluginMethod
    public synchronized void stueck(PluginCall call) {
        Datei d = offen.get(call.getInt("id", 0));
        try {
            if (d == null) throw new Exception("Datei nicht offen");
            d.aus.write(Base64.decode(call.getString("daten", ""), Base64.DEFAULT));
            call.resolve();
        } catch (Exception e) {
            call.reject("Film: " + e.getMessage());
        }
    }

    @PluginMethod
    public synchronized void fertig(PluginCall call) {
        Datei d = offen.remove(call.getInt("id", 0));
        try {
            if (d == null) throw new Exception("Datei nicht offen");
            d.aus.close();
            if (d.uri != null) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                getContext().getContentResolver().update(d.uri, v, null, null);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Film: " + e.getMessage());
        }
    }
}
