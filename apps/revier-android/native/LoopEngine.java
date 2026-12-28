package de.soyandsoul.revier;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;

/**
 * Rundenerkennung – genaue Übersetzung von games/revier/shared/trail.js.
 * Änderungen immer in beiden Dateien; scripts/parity-test.mjs vergleicht die Ergebnisse.
 */
public class LoopEngine {

    public double maxAcc = 35, minStep = 8, closeR = 25, leaveR = 45, minLoop = 150, minArea = 500, minWidth = 9, maxKmh = 300, maxGapM = 3000;
    public long maxAgeMs = 86400000L, glitchMs = 180000L;

    static final double M = 111320;

    public static class Pt {
        public double lat, lon, x, y, s, c;
        public long t;
    }

    public ArrayList<Pt> pts = new ArrayList<>();
    public int claimIdx = 0;
    public boolean contact = false;
    int bad = 0;

    /** Spur von vor einem GPS-Sprung */
    static class Stash { ArrayList<Pt> pts; int claimIdx; boolean contact; double kx; }
    Stash stash = null;
    double kx = 0;

    /** Ergebnis der letzten add()-Runde: ok, weak, still, jump, break, back */
    public String status = "ok";

    public void reset() {
        stash = null;
        clear();
    }

    private void clear() {
        pts = new ArrayList<>();
        claimIdx = 0;
        contact = false;
        bad = 0;
        kx = 0;
    }

    public void push(double lat, double lon, long t) {
        if (pts.isEmpty()) kx = M * Math.cos(lat * Math.PI / 180);
        Pt p = new Pt();
        p.lat = lat; p.lon = lon; p.t = t; p.x = lon * kx; p.y = lat * M;
        if (!pts.isEmpty()) {
            Pt q = pts.get(pts.size() - 1), o = pts.get(0);
            p.s = q.s + hyp(p.x - q.x, p.y - q.y);
            p.c = q.c + (q.x - o.x) * (p.y - o.y) - (p.x - o.x) * (q.y - o.y);
        }
        pts.add(p);
    }

    /** Neuer GPS-Punkt. Gibt die geschlossene Runde als [[lon,lat],…] zurück oder null. */
    public List<double[]> add(double lat, double lon, double acc, long t) {
        if (acc > 60 || (acc > maxAcc && pts.isEmpty())) { status = "weak"; return null; }
        if (pts.isEmpty()) { push(lat, lon, t); status = "ok"; return null; }
        Pt q = pts.get(pts.size() - 1);
        double d = hyp(lon * kx - q.x, lat * M - q.y);
        if (acc > maxAcc && d < acc * 2.5) { status = "weak"; return null; }   // in Bus und Bahn: ungenauer, dafür große Schritte
        if (d < Math.max(minStep, Math.min(acc, 30) * 0.6)) { status = "still"; return null; }
        double kmh = d / Math.max((t - q.t) / 1000.0, 0.5) * 3.6;
        if (kmh > maxKmh || d > maxGapM) {
            if (resume(lat, lon, t)) { List<double[]> r = add(lat, lon, acc, t); status = "back"; return r; }
            if (kmh > maxKmh && ++bad < 4) { status = "jump"; return null; }
            if (stash == null || pts.size() >= 5) { stash = new Stash(); stash.pts = pts; stash.claimIdx = claimIdx; stash.contact = contact; stash.kx = kx; }
            clear(); push(lat, lon, t); status = "break"; return null;
        }
        bad = 0;
        expire(t);
        if (pts.isEmpty()) { reset(); push(lat, lon, t); status = "break"; return null; }
        push(lat, lon, t);
        status = "ok";
        return detect();
    }

    /** Passt der Punkt wieder ans Ende der Spur von vor dem Sprung? Dann dort weitermachen. */
    private boolean resume(double lat, double lon, long t) {
        if (stash == null) return false;
        Pt q = stash.pts.get(stash.pts.size() - 1);
        double d = hyp(lon * stash.kx - q.x, lat * M - q.y);
        if (t - q.t > glitchMs || d > maxGapM || d / Math.max((t - q.t) / 1000.0, 0.5) * 3.6 > maxKmh) return false;
        pts = stash.pts; claimIdx = stash.claimIdx; contact = stash.contact; kx = stash.kx; bad = 0; stash = null;
        return true;
    }

    private void expire(long t) {
        long min = t - maxAgeMs;
        if (pts.get(0).t >= min) return;
        int k = 0;
        while (k < pts.size() && pts.get(k).t < min) k++;
        List<Pt> rest = new ArrayList<>(pts.subList(k, pts.size()));
        int claim = Math.max(0, claimIdx - k);
        pts = new ArrayList<>();
        for (Pt p : rest) push(p.lat, p.lon, p.t);
        claimIdx = claim;
    }

    private List<double[]> detect() {
        int n = pts.size() - 1;
        if (n < 1) return null;
        Pt P = pts.get(n), Q = pts.get(n - 1), O = pts.get(0);
        double minD = Double.POSITIVE_INFINITY;
        int hit = -1;
        for (int i = n - 2; i >= 0; i--) {
            Pt B = pts.get(i + 1);
            if (P.s - B.s < minLoop) continue;
            Pt A = pts.get(i);
            double d = crosses(Q, P, A, B) ? 0 : segDist(P, A, B);
            if (d < minD) minD = d;
            if (d <= closeR && (!contact || i >= claimIdx)) {
                double area = Math.abs(P.c - B.c + (P.x - O.x) * (B.y - O.y) - (B.x - O.x) * (P.y - O.y)) / 2;
                double per = P.s - B.s + hyp(P.x - B.x, P.y - B.y);
                if (area >= minArea && 2 * area / per >= minWidth) { hit = i + 1; break; }
            }
        }
        if (hit >= 0) {
            List<double[]> ring = simplify(hit, n, 2.5);
            claimIdx = n;
            contact = true;
            return ring;
        }
        if (minD <= closeR) contact = true;
        else if (minD > leaveR) contact = false;
        return null;
    }

    public double openLength() {
        return pts.isEmpty() ? 0 : pts.get(pts.size() - 1).s - pts.get(claimIdx).s;
    }

    private List<double[]> simplify(int from, int to, double eps) { return simplify(pts, from, to, eps); }

    static List<double[]> simplify(List<Pt> pts, int from, int to, double eps) {
        boolean[] keep = new boolean[to - from + 1];
        keep[0] = keep[to - from] = true;
        ArrayDeque<int[]> st = new ArrayDeque<>();
        st.push(new int[] { from, to });
        while (!st.isEmpty()) {
            int[] r = st.pop();
            double best = 0;
            int bi = -1;
            for (int i = r[0] + 1; i < r[1]; i++) {
                double d = segDist(pts.get(i), pts.get(r[0]), pts.get(r[1]));
                if (d > best) { best = d; bi = i; }
            }
            if (best > eps) {
                keep[bi - from] = true;
                st.push(new int[] { r[0], bi });
                st.push(new int[] { bi, r[1] });
            }
        }
        List<double[]> out = new ArrayList<>();
        for (int i = from; i <= to; i++) if (keep[i - from]) out.add(new double[] { r6(pts.get(i).lon), r6(pts.get(i).lat) });
        return out;
    }

    static double r6(double v) { return Math.round(v * 1e6) / 1e6; }

    static double hyp(double a, double b) { return Math.sqrt(a * a + b * b); }

    static double segDist(Pt p, Pt a, Pt b) {
        double dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
        double t = l == 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / l;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        return hyp(p.x - a.x - t * dx, p.y - a.y - t * dy);
    }

    static double side(Pt a, Pt b, Pt c) { return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); }

    static boolean crosses(Pt a, Pt b, Pt c, Pt d) {
        return ((side(a, b, c) > 0) != (side(a, b, d) > 0)) && ((side(c, d, a) > 0) != (side(c, d, b) > 0));
    }
}
