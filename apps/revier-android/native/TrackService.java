package de.soyandsoul.revier;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.hardware.Sensor;
import android.hardware.SensorManager;
import android.hardware.TriggerEvent;
import android.hardware.TriggerEventListener;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.location.LocationRequest;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.PowerManager;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.FileReader;
import java.io.FileWriter;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.NumberFormat;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Zeichnet im Hintergrund auf, auch wenn die App geschlossen ist (Vordergrunddienst mit Hinweis in der Statusleiste).
 *
 * Akku: Wer länger als vier Minuten an einem Ort bleibt, wird nur noch grob einmal pro Minute geprüft.
 * Der Bewegungssensor schaltet beim Losgehen sofort wieder auf genaues GPS.
 *
 * Datenschutz: Übertragen werden fertige Runden. Strecken (als schmale Streifen) nur, wenn man das in der App eingeschaltet hat.
 */
public class TrackService extends Service {

    static final String TAG = "Revier", PREFS = "revier", CH_RUN = "run", CH_WIN = "win", ACTION_PAUSE = "de.soyandsoul.revier.PAUSE";
    static final long STILL_AFTER = 4 * 60000L;
    static final Object LOCK = new Object();

    interface Listener { void onChange(); }

    static volatile Listener listener;
    static volatile TrackService live;

    private HandlerThread thread;
    private Handler h;
    private LocationManager lm;
    private SensorManager sm;
    private Sensor motion;
    private SharedPreferences prefs;
    private final LoopEngine engine = new LoopEngine();
    private final StripBuffer strip = new StripBuffer();
    private boolean strips = false;
    private String mode = "wait";
    private Location last, anchor;
    private long anchorT;
    private int savedPts = 0;
    private boolean fresh = false;
    private boolean uploading = false;
    private long lastNote = 0;
    private String noteText = "";

    // ---------- Start / Stopp ----------

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, MODE_PRIVATE); }

    static boolean hasFine(Context c) { return ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED; }

    static boolean hasAlways(Context c) {
        return Build.VERSION.SDK_INT < 29 ? hasFine(c) : ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    static void start(Context c) {
        prefs(c).edit().putBoolean("on", true).apply();
        ContextCompat.startForegroundService(c, new Intent(c, TrackService.class));
    }

    static void stop(Context c) {
        prefs(c).edit().putBoolean("on", false).apply();
        TrackService s = live;
        if (s != null) { s.sendStrips(true); s.dropTrail(); } else trailFile(c).delete();
        c.stopService(new Intent(c, TrackService.class));
    }

    @Override
    public void onCreate() {
        super.onCreate();
        prefs = prefs(this);
        lm = (LocationManager) getSystemService(LOCATION_SERVICE);
        sm = (SensorManager) getSystemService(SENSOR_SERVICE);
        motion = sm == null ? null : sm.getDefaultSensor(Sensor.TYPE_SIGNIFICANT_MOTION);
        channels(this);
        thread = new HandlerThread("revier");
        thread.start();
        h = new Handler(thread.getLooper());
        live = this;
        applyConfig();
        loadTrail();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_PAUSE.equals(intent.getAction())) {
            stop(this);
            changed();
            return START_NOT_STICKY;
        }
        if (!hasFine(this) || !prefs.getBoolean("on", false)) { stopSelf(); return START_NOT_STICKY; }
        try {
            Notification n = note("Aufzeichnung läuft");
            if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            else startForeground(1, n);
        } catch (Exception e) {
            Log.w(TAG, "Start im Hintergrund nicht erlaubt", e);
            stopSelf();
            return START_NOT_STICKY;
        }
        h.post(() -> { if (anchorT == 0) { anchorT = System.currentTimeMillis(); request("wait"); h.removeCallbacks(tick); h.postDelayed(tick, 30000); } upload(); });
        changed();
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        live = null;
        try { lm.removeUpdates(loc); } catch (Exception ignored) {}
        if (motion != null) sm.cancelTriggerSensor(trigger, motion);
        h.removeCallbacksAndMessages(null);
        thread.quitSafely();
        changed();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent i) { return null; }

    void applyConfig() {
        synchronized (LOCK) {
            engine.maxKmh = prefs.getFloat("maxKmh", 300);
            engine.minArea = prefs.getFloat("minArea", 500);
            boolean on = prefs.getBoolean("strips", false);
            if (on != strips) { strips = on; strip.reset(); }
        }
    }

    // ---------- Standort ----------

    private void request(String m) {
        mode = m;
        try {
            lm.removeUpdates(loc);
            boolean still = m.equals("still");
            if (still) sendStrips(true);
            long every = still ? 60000 : 4000;
            boolean fused = Build.VERSION.SDK_INT >= 31 && lm.hasProvider(LocationManager.FUSED_PROVIDER);
            if (fused) {
                LocationRequest r = new LocationRequest.Builder(every).setQuality(still ? LocationRequest.QUALITY_BALANCED_POWER_ACCURACY : LocationRequest.QUALITY_HIGH_ACCURACY).build();
                lm.requestLocationUpdates(LocationManager.FUSED_PROVIDER, r, h::post, loc);
            } else {
                String p = still && lm.getAllProviders().contains(LocationManager.NETWORK_PROVIDER) ? LocationManager.NETWORK_PROVIDER : LocationManager.GPS_PROVIDER;
                lm.requestLocationUpdates(p, every, 0, loc, thread.getLooper());
            }
            if (motion != null) {
                sm.cancelTriggerSensor(trigger, motion);
                if (still) sm.requestTriggerSensor(trigger, motion);
            }
        } catch (SecurityException e) {
            Log.w(TAG, "Standort nicht mehr erlaubt", e);
            stopSelf();
        } catch (Exception e) {
            Log.w(TAG, "Standort-Abfrage fehlgeschlagen", e);
        }
        updateNote();
        changed();
    }

    private final TriggerEventListener trigger = new TriggerEventListener() {
        @Override public void onTrigger(TriggerEvent e) { h.post(() -> wake()); }
    };

    private void wake() {
        if (!mode.equals("still")) return;
        anchorT = System.currentTimeMillis();
        request("move");
    }

    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (!mode.equals("still") && System.currentTimeMillis() - anchorT > STILL_AFTER) request("still");
            sendStrips(false);
            upload();
            h.postDelayed(this, 60000);
        }
    };

    private final LocationListener loc = new LocationListener() {
        @Override public void onLocationChanged(Location l) { point(l); }
        @Override public void onProviderEnabled(String p) {}
        @Override public void onProviderDisabled(String p) {}
        @Override public void onStatusChanged(String p, int s, Bundle b) {}
    };

    private void point(Location l) {
        long now = System.currentTimeMillis();
        double acc = l.hasAccuracy() ? l.getAccuracy() : 20;
        last = l;
        if (anchor == null) { if (acc <= 60) { anchor = l; anchorT = now; } }
        else {
            float d = anchor.distanceTo(l);
            if (mode.equals("still")) {
                if (d > Math.max(60, acc * 1.5)) wake(); else return;
            } else if (d > Math.max(35, acc)) { anchor = l; anchorT = now; }
            else if (now - anchorT > STILL_AFTER) { request("still"); return; }
        }
        List<double[]> ring;
        String st;
        synchronized (LOCK) {
            ring = engine.add(l.getLatitude(), l.getLongitude(), acc, l.getTime() > 0 ? l.getTime() : now);
            st = engine.status;
            if (strips) strip.push(st, l.getLatitude(), l.getLongitude(), l.getTime() > 0 ? l.getTime() : now);
        }
        if (mode.equals("wait") && !st.equals("weak")) { mode = "move"; }
        if (!st.equals("ok") && !st.equals("break") && !st.equals("back")) { changed(); return; }
        // Nach einem GPS-Sprung die gesicherte Spur erst überschreiben, wenn die neue Spur Bestand hat
        if (st.equals("break")) { Log.i(TAG, "GPS-Sprung, neue Spur begonnen"); fresh = true; }
        if (st.equals("back")) { Log.i(TAG, "GPS-Sprung vorbei, alte Spur geht weiter"); fresh = false; }
        if (fresh && engine.pts.size() >= 5) { fresh = false; saveTrail(true); }
        else if (!fresh) saveTrail(ring != null || st.equals("back"));
        sendStrips(ring != null);
        if (ring != null) enqueue(ring, now, false);
        updateNote();
        changed();
    }

    // ---------- Spur auf dem Gerät sichern (überlebt Neustart) ----------

    static File trailFile(Context c) { return new File(c.getFilesDir(), "trail.csv"); }

    private void saveTrail(boolean full) {
        try {
            synchronized (LOCK) {
                int n = engine.pts.size();
                if (full || n <= savedPts) {
                    FileWriter w = new FileWriter(trailFile(this), false);
                    for (LoopEngine.Pt p : engine.pts) w.write(p.lat + "," + p.lon + "," + p.t + "\n");
                    w.close();
                } else {
                    FileWriter w = new FileWriter(trailFile(this), true);
                    for (int i = savedPts; i < n; i++) { LoopEngine.Pt p = engine.pts.get(i); w.write(p.lat + "," + p.lon + "," + p.t + "\n"); }
                    w.close();
                }
                savedPts = n;
                long ct = engine.pts.get(engine.claimIdx).t;
                prefs.edit().putLong("claimT", ct).putBoolean("contact", engine.contact).apply();
            }
        } catch (Exception e) { Log.w(TAG, "Spur nicht gespeichert", e); }
    }

    private void loadTrail() {
        File f = trailFile(this);
        if (!f.exists()) return;
        synchronized (LOCK) {
            try (BufferedReader r = new BufferedReader(new FileReader(f))) {
                long lt = prefs.getLong("lineT", Long.MAX_VALUE);   // Strecke, die beim Beenden noch nicht abgegeben war
                long min = System.currentTimeMillis() - engine.maxAgeMs, ct = prefs.getLong("claimT", 0);
                String line;
                while ((line = r.readLine()) != null) {
                    String[] a = line.split(",");
                    if (a.length != 3) continue;
                    long t = Long.parseLong(a[2]);
                    if (t < min) continue;
                    engine.push(Double.parseDouble(a[0]), Double.parseDouble(a[1]), t);
                    if (t <= ct) engine.claimIdx = engine.pts.size() - 1;
                    if (strips && t >= lt) strip.push("ok", Double.parseDouble(a[0]), Double.parseDouble(a[1]), t);
                }
                engine.contact = prefs.getBoolean("contact", false);
            } catch (Exception e) { Log.w(TAG, "Spur nicht lesbar", e); engine.reset(); }
            savedPts = 0;
        }
    }

    void dropTrail() {
        synchronized (LOCK) { engine.reset(); strip.reset(); savedPts = 0; }
        trailFile(this).delete();
    }

    // ---------- Fertige Runden einreichen ----------

    static JSONArray readQueue(Context c) {
        synchronized (LOCK) {
            File f = new File(c.getFilesDir(), "queue.json");
            if (!f.exists()) return new JSONArray();
            try (FileInputStream in = new FileInputStream(f)) { return new JSONArray(slurp(in)); } catch (Exception e) { return new JSONArray(); }
        }
    }

    static void writeQueue(Context c, JSONArray q) {
        synchronized (LOCK) {
            File f = new File(c.getFilesDir(), "queue.json"), t = new File(c.getFilesDir(), "queue.tmp");
            try (FileOutputStream o = new FileOutputStream(t)) { o.write(q.toString().getBytes(StandardCharsets.UTF_8)); } catch (Exception e) { Log.w(TAG, "Warteschlange", e); return; }
            t.renameTo(f);
        }
    }

    static boolean online(Context c) { return !prefs(c).getString("url", "").isEmpty() && !prefs(c).getString("token", "").isEmpty(); }

    void sendStrips(boolean force) {
        if (!strips) return;
        List<List<double[]>> parts;
        long now = System.currentTimeMillis();
        synchronized (LOCK) {
            parts = strip.take(now, force);
            if (parts.isEmpty()) return;
            long t = strip.cur.isEmpty() ? now : strip.cur.get(strip.cur.size() - 1).t;
            prefs.edit().putLong("lineT", t).apply();
        }
        for (List<double[]> p : parts) enqueue(p, now, true);
    }

    private void enqueue(List<double[]> ring, long at, boolean line) {
        try {
            JSONArray r = new JSONArray();
            for (double[] p : ring) r.put(new JSONArray().put(p[0]).put(p[1]));
            synchronized (LOCK) { JSONArray q = readQueue(this); q.put(new JSONObject().put("uid", UUID.randomUUID().toString()).put("at", at).put("line", line).put("strips", strips).put("ring", r)); writeQueue(this, q); }
        } catch (Exception e) { Log.w(TAG, "Runde nicht gemerkt", e); }
        upload();
    }

    private void upload() {
        if (uploading || !online(this) || readQueue(this).length() == 0) return;
        uploading = true;
        PowerManager.WakeLock wl = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "revier:upload");
        wl.acquire(90000);
        new Thread(() -> {
            try {
                while (true) {
                    JSONArray q = readQueue(this);
                    if (q.length() == 0) break;
                    JSONObject l = q.getJSONObject(0);
                    JSONObject res = post(l);
                    if (!res.optBoolean("ok") && "auth".equals(res.optString("err"))) break;
                    synchronized (LOCK) { JSONArray n = readQueue(this); n.remove(0); writeQueue(this, n); }
                    res.put("ring", l.getJSONArray("ring"));
                    res.put("line", l.optBoolean("line"));
                    result(res);
                }
            } catch (Exception e) { Log.i(TAG, "Runde wartet auf Internet: " + e.getMessage()); }
            uploading = false;
            if (wl.isHeld()) wl.release();
            changed();
        }).start();
    }

    private JSONObject post(JSONObject l) throws Exception {
        String url = prefs.getString("url", ""), key = prefs.getString("key", "");
        while (url.endsWith("/")) url = url.substring(0, url.length() - 1);
        boolean line = l.optBoolean("line");
        HttpURLConnection c = (HttpURLConnection) new URL(url + "/rest/v1/rpc/" + (line ? "revier_track" : "revier_claim")).openConnection();
        try {
            c.setRequestMethod("POST"); c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json"); c.setRequestProperty("apikey", key);
            java.text.SimpleDateFormat iso = new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US);
            iso.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
            JSONObject b = new JSONObject().put("p_token", prefs.getString("token", "")).put(line ? "p_line" : "p_ring", l.getJSONArray("ring")).put("p_uid", l.getString("uid")).put("p_at", iso.format(new java.util.Date(l.getLong("at"))));
            if (!line && l.optBoolean("strips")) b.put("p_strips", true);
            try (OutputStream o = c.getOutputStream()) { o.write(b.toString().getBytes(StandardCharsets.UTF_8)); }
            int code = c.getResponseCode();
            if (code != 200) throw new Exception("HTTP " + code + " " + (c.getErrorStream() == null ? "" : slurp(c.getErrorStream())));
            return new JSONObject(slurp(c.getInputStream()));
        } finally { c.disconnect(); }
    }

    static String slurp(InputStream in) throws Exception {
        java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
        byte[] b = new byte[8192];
        int n;
        while ((n = in.read(b)) > 0) o.write(b, 0, n);
        return o.toString("UTF-8");
    }

    /** Ergebnis für die App merken; ist sie nicht offen, kommt eine Benachrichtigung. */
    private void result(JSONObject r) {
        if (listener != null && TrackerPlugin.visible) {
            synchronized (LOCK) {
                try { JSONArray a = new JSONArray(prefs.getString("results", "[]")); a.put(r); prefs.edit().putString("results", a.toString()).apply(); } catch (Exception ignored) {}
            }
        } else if (!r.optBoolean("line") && r.optDouble("gained", 0) >= 100) {   // Strecken melden sich nicht einzeln
            double lost = 0;
            JSONArray s = r.optJSONArray("stolen");
            for (int i = 0; s != null && i < s.length(); i++) lost += s.optJSONObject(i).optDouble("m2", 0);
            String text = lost >= 100 ? "Davon " + area(lost) + " von anderen Spielern." : "Das Gebiet gehört jetzt dir.";
            NotificationCompat.Builder b = new NotificationCompat.Builder(this, CH_WIN).setSmallIcon(icon()).setContentTitle("Erobert: " + area(r.optDouble("gained"))).setContentText(text).setContentIntent(open()).setAutoCancel(true);
            try { ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(2, b.build()); } catch (SecurityException ignored) {}
        }
    }

    // ---------- Hinweis in der Statusleiste ----------

    static String area(double m2) {
        NumberFormat f = NumberFormat.getNumberInstance(Locale.GERMANY);
        if (m2 >= 1e6) { f.setMinimumFractionDigits(2); f.setMaximumFractionDigits(2); return f.format(m2 / 1e6) + " km²"; }
        if (m2 >= 1e4) { f.setMinimumFractionDigits(1); f.setMaximumFractionDigits(1); return f.format(m2 / 1e4) + " ha"; }
        f.setMaximumFractionDigits(0);
        return f.format(m2) + " m²";
    }

    private int icon() { int i = getResources().getIdentifier("ic_stat_revier", "drawable", getPackageName()); return i != 0 ? i : getApplicationInfo().icon; }

    static void channels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager m = (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE);
        NotificationChannel a = new NotificationChannel(CH_RUN, "Aufzeichnung", NotificationManager.IMPORTANCE_LOW);
        a.setShowBadge(false);
        m.createNotificationChannel(a);
        m.createNotificationChannel(new NotificationChannel(CH_WIN, "Eroberungen", NotificationManager.IMPORTANCE_DEFAULT));
    }

    private PendingIntent open() {
        Intent i = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(this, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private Notification note(String text) {
        PendingIntent p = PendingIntent.getService(this, 1, new Intent(this, TrackService.class).setAction(ACTION_PAUSE), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new NotificationCompat.Builder(this, CH_RUN).setSmallIcon(icon()).setContentTitle("Revier").setContentText(text).setOngoing(true).setOnlyAlertOnce(true).setSilent(true).setContentIntent(open()).addAction(0, "Pausieren", p).build();
    }

    private void updateNote() {
        String t;
        double len;
        synchronized (LOCK) { len = engine.openLength(); }
        if (mode.equals("still")) t = "Bereit, wenn du losgehst";
        else if (len < 100) t = "Aufzeichnung läuft";
        else t = "Unterwegs, " + (len >= 1000 ? String.format(Locale.GERMANY, "%.1f km", len / 1000) : Math.round(len / 50) * 50 + " m");
        long now = System.currentTimeMillis();
        if (t.equals(noteText) || (now - lastNote < 15000 && !mode.equals("still"))) return;
        noteText = t; lastNote = now;
        try { ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(1, note(t)); } catch (Exception ignored) {}
    }

    // ---------- Zustand für die App ----------

    static void changed() { Listener l = listener; if (l != null) l.onChange(); }

    JSONObject state() throws Exception {
        JSONObject o = new JSONObject();
        o.put("mode", mode);
        Location l = last;
        if (l != null) { o.put("lat", l.getLatitude()); o.put("lon", l.getLongitude()); o.put("acc", l.getAccuracy()); }
        synchronized (LOCK) {
            o.put("openLen", engine.openLength());
            JSONArray t = new JSONArray();
            int n = engine.pts.size(), from = engine.claimIdx, step = Math.max(1, (n - from) / 1500);
            for (int i = from; i < n; i += step) t.put(new JSONArray().put(LoopEngine.r6(engine.pts.get(i).lon)).put(LoopEngine.r6(engine.pts.get(i).lat)));
            if (n > from && (n - 1 - from) % step != 0) t.put(new JSONArray().put(LoopEngine.r6(engine.pts.get(n - 1).lon)).put(LoopEngine.r6(engine.pts.get(n - 1).lat)));
            o.put("trail", t);
        }
        return o;
    }
}
