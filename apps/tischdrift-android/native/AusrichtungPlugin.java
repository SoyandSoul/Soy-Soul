package de.soyandsoul.tischdrift;

import android.content.pm.ActivityInfo;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Beim Fahren quer (beide Richtungen, auch bei gesperrter Drehung), sonst frei. Aufruf im Spiel: werkstatt/quer.js */
@CapacitorPlugin(name = "Ausrichtung")
public class AusrichtungPlugin extends Plugin {

    @PluginMethod
    public void quer(PluginCall call) {
        final boolean an = Boolean.TRUE.equals(call.getBoolean("an", false));
        getActivity().runOnUiThread(() -> {
            getActivity().setRequestedOrientation(an ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_FULL_USER);
            call.resolve();
        });
    }
}
