package de.soyandsoul.revier;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.Iterator;
import org.json.JSONArray;
import org.json.JSONObject;

/** Brücke zwischen der Spiel-Oberfläche (shared/tracker.js) und dem TrackService. */
@CapacitorPlugin(
    name = "RevierTracker",
    permissions = {
        @Permission(alias = "fine", strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }),
        @Permission(alias = "always", strings = { "android.permission.ACCESS_BACKGROUND_LOCATION" }),
        @Permission(alias = "notify", strings = { "android.permission.POST_NOTIFICATIONS" })
    }
)
public class TrackerPlugin extends Plugin {

    static volatile boolean visible = false;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private boolean queued = false;

    @Override
    public void load() {
        TrackService.listener = () -> {
            if (queued || !visible) return;
            queued = true;
            ui.postDelayed(() -> { queued = false; notifyListeners("change", new JSObject()); }, 700);
        };
        // War die Aufzeichnung an, aber der Dienst ist weg (z. B. vom System beendet): wieder starten
        if (TrackService.prefs(getContext()).getBoolean("on", false) && TrackService.live == null && TrackService.hasFine(getContext())) {
            try { TrackService.start(getContext()); } catch (Exception ignored) {}
        }
    }

    @Override protected void handleOnResume() { visible = true; TrackService.changed(); }

    @Override protected void handleOnPause() { visible = false; }

    @Override protected void handleOnDestroy() { visible = false; TrackService.listener = null; }

    @PluginMethod
    public void configure(PluginCall c) {
        TrackService.prefs(getContext()).edit()
            .putString("url", c.getString("url", "")).putString("key", c.getString("key", "")).putString("token", c.getString("token", ""))
            .putFloat("maxKmh", c.getFloat("maxKmh", 300f)).putFloat("minArea", c.getFloat("minArea", 500f)).apply();
        // Strecken zählen erst ab dem Moment, in dem sie eingeschaltet werden, nie rückwirkend
        boolean strips = Boolean.TRUE.equals(c.getBoolean("strips", false)), before = TrackService.prefs(getContext()).getBoolean("strips", false);
        if (strips != before) TrackService.prefs(getContext()).edit().putBoolean("strips", strips).putLong("lineT", System.currentTimeMillis()).commit();
        if (TrackService.live != null) TrackService.live.applyConfig();
        c.resolve();
    }

    @PluginMethod
    public void forget(PluginCall c) {
        TrackService.stop(getContext());
        TrackService.writeQueue(getContext(), new JSONArray());
        TrackService.prefs(getContext()).edit().clear().apply();
        c.resolve();
    }

    @PluginMethod
    public void start(PluginCall c) {
        if (!TrackService.hasFine(getContext())) { c.reject("Der genaue Standort ist noch nicht erlaubt."); return; }
        try { TrackService.start(getContext()); c.resolve(); } catch (Exception e) { c.reject("Die Aufzeichnung lässt sich gerade nicht starten."); }
    }

    @PluginMethod
    public void stop(PluginCall c) { TrackService.stop(getContext()); c.resolve(); }

    @PluginMethod
    public void getState(PluginCall c) {
        try {
            Context x = getContext();
            JSObject o = new JSObject();
            TrackService s = TrackService.live;
            boolean on = TrackService.prefs(x).getBoolean("on", false) && s != null;
            o.put("running", on);
            o.put("mode", "off");
            if (on) { JSONObject st = s.state(); for (Iterator<String> i = st.keys(); i.hasNext();) { String k = i.next(); o.put(k, st.get(k)); } }
            synchronized (TrackService.LOCK) {
                JSONArray q = TrackService.readQueue(x);
                if (TrackService.prefs(x).getString("url", "").isEmpty()) {   // Demo-Modus: die Oberfläche verarbeitet die Runden selbst
                    o.put("loops", q);
                    if (q.length() > 0) TrackService.writeQueue(x, new JSONArray());
                } else o.put("pending", q.length());
                o.put("results", new JSONArray(TrackService.prefs(x).getString("results", "[]")));
                TrackService.prefs(x).edit().remove("results").apply();
            }
            o.put("perms", perms());
            o.put("build", x.getPackageManager().getPackageInfo(x.getPackageName(), 0).versionCode);
            c.resolve(o);
        } catch (Exception e) { c.reject(e.getMessage()); }
    }

    private JSObject perms() {
        Context x = getContext();
        JSObject p = new JSObject();
        p.put("fine", TrackService.hasFine(x));
        p.put("always", TrackService.hasAlways(x));
        p.put("notify", NotificationManagerCompat.from(x).areNotificationsEnabled());
        p.put("battery", ((PowerManager) x.getSystemService(Context.POWER_SERVICE)).isIgnoringBatteryOptimizations(x.getPackageName()));
        return p;
    }

    @PluginMethod
    public void checkPerms(PluginCall c) { c.resolve(perms()); }

    @SuppressLint("BatteryLife")
    @PluginMethod
    public void requestPerm(PluginCall c) {
        String w = c.getString("what", "");
        Uri pkg = Uri.parse("package:" + getContext().getPackageName());
        if ("battery".equals(w)) {
            try { getActivity().startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, pkg)); }
            catch (Exception e) { getActivity().startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); }
            c.resolve();
            return;
        }
        if ("always".equals(w) && !TrackService.hasFine(getContext())) w = "fine";
        boolean none = ("always".equals(w) && Build.VERSION.SDK_INT < 29) || ("notify".equals(w) && Build.VERSION.SDK_INT < 33);
        if (none || getPermissionState(w) == PermissionState.DENIED) {      // schon abgelehnt: Android fragt nicht noch einmal
            getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg));
            c.resolve();
            return;
        }
        requestPermissionForAlias(w, c, "permDone");
    }

    @PermissionCallback
    private void permDone(PluginCall c) { c.resolve(perms()); }
}
