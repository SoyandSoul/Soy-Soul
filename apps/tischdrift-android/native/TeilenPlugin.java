package de.soyandsoul.tischdrift;

import android.content.Intent;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Teilen-Menü von Android. Im eingebauten Browser der App fehlt navigator.share. Aufruf im Spiel: spiel/app.js */
@CapacitorPlugin(name = "Teilen")
public class TeilenPlugin extends Plugin {

    @PluginMethod
    public void text(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_SEND);
        i.setType("text/plain");
        i.putExtra(Intent.EXTRA_SUBJECT, call.getString("title", "Tischdrift"));
        i.putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
        getActivity().startActivity(Intent.createChooser(i, call.getString("title", "Tischdrift")));
        call.resolve();
    }
}
