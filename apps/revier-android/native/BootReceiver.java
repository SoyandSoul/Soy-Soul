package de.soyandsoul.revier;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

/** Setzt die Aufzeichnung nach einem Neustart des Handys oder einem App-Update fort (braucht „Immer zulassen“). */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        if (!TrackService.prefs(c).getBoolean("on", false) || !TrackService.hasAlways(c)) return;
        try { TrackService.start(c); } catch (Exception e) { Log.w(TrackService.TAG, "Neustart nicht möglich", e); }
    }
}
