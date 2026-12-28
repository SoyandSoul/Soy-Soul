package de.soyandsoul.revier;

import java.util.ArrayList;
import java.util.List;

/** Sammelt die Strecke und gibt sie stückweise als Linien ab. Genaue Übersetzung von StripBuffer in shared/trail.js. */
public class StripBuffer {

    List<List<LoopEngine.Pt>> done = new ArrayList<>();
    List<LoopEngine.Pt> cur = new ArrayList<>();
    List<LoopEngine.Pt> hold = null;
    long t0 = 0;

    public void reset() { done = new ArrayList<>(); cur = new ArrayList<>(); hold = null; t0 = 0; }

    static double dist(LoopEngine.Pt a, LoopEngine.Pt b) { return LoopEngine.hyp((b.lon - a.lon) * LoopEngine.M * Math.cos(a.lat * Math.PI / 180), b.y - a.y); }

    static double len(List<LoopEngine.Pt> a) { double s = 0; for (int i = 1; i < a.size(); i++) s += dist(a.get(i - 1), a.get(i)); return s; }

    public void push(String status, double lat, double lon, long t) {
        if (!status.equals("ok") && !status.equals("break") && !status.equals("back")) return;
        LoopEngine.Pt p = new LoopEngine.Pt();
        p.lat = lat; p.lon = lon; p.t = t; p.x = lon * (LoopEngine.M * Math.cos(lat * Math.PI / 180)); p.y = lat * LoopEngine.M;
        if (status.equals("break")) { hold = new ArrayList<>(); hold.add(p); return; }   // GPS-Sprung: erst abwarten
        if (status.equals("back")) hold = null;
        List<LoopEngine.Pt> a = hold != null ? hold : cur;
        if (!a.isEmpty()) {
            LoopEngine.Pt q = a.get(a.size() - 1);
            double d = dist(q, p);
            if ((t - q.t > 30000 && d > 120) || d > 400) {                                   // Lücke: nicht quer durch die Stadt verbinden
                if (hold != null) { hold = new ArrayList<>(); hold.add(p); } else { close(); cur.add(p); }
                return;
            }
        }
        a.add(p);
        if (t0 == 0) t0 = t;
        if (hold != null && hold.size() >= 5 && t - hold.get(0).t > 180000) { close(); cur = hold; hold = null; }
    }

    private void close() { if (cur.size() > 1) done.add(cur); cur = new ArrayList<>(); }

    /** Fertige Stücke: alle 400 m, spätestens alle 3 Minuten, oder sofort mit force. */
    public List<List<double[]>> take(long now, boolean force) {
        List<List<double[]>> out = new ArrayList<>();
        long age = t0 != 0 ? now - t0 : 0;
        double l = len(cur);
        for (List<LoopEngine.Pt> d : done) l += len(d);
        if (l == 0 || !(force || (l >= 400 && age >= 45000) || age >= 180000)) return out;
        List<List<LoopEngine.Pt>> parts = done;
        done = new ArrayList<>();
        t0 = 0;
        if (cur.size() > 1 && len(cur) >= 15) { parts.add(cur); LoopEngine.Pt e = cur.get(cur.size() - 1); cur = new ArrayList<>(); cur.add(e); }
        for (List<LoopEngine.Pt> a : parts) if (len(a) >= 15) out.add(LoopEngine.simplify(a, 0, a.size() - 1, 2));
        return out;
    }
}
