# Baut ton/boden.mp3 und shared/bodenplan.js: Rollen, Rutschen und Steinschlag je Untergrund aus echten, gemeinfreien Aufnahmen (ton/QUELLEN.md).
# Aufruf: python3 tools/ton/boden.py <Ordner mit den Aufnahmen als Nummer.wav, 44,1 kHz mono>. Jede Schleife steht mit 80 ms Vor- und Nachlauf in der Datei, damit der Versatz beim Entpacken von MP3 nicht zu hören ist.
import sys, os, json, subprocess, numpy as np, scipy.signal as s, scipy.io.wavfile as w
Q = sys.argv[1]; R = 44100; Z = np.random.default_rng(7); HIER = os.path.dirname(os.path.abspath(__file__)); ZIEL = os.path.join(HIER, '..', '..')
def lade(n, a=0, b=None): r, x = w.read(f'{Q}/{n}.wav'); assert r == R; x = x.astype(float) / 32768; return x[int(a * R):int(b * R) if b else None]
def band(x, tief=None, hoch=None, o=2):
    if tief: x = s.sosfiltfilt(s.butter(o, tief, 'hp', fs=R, output='sos'), x)
    if hoch: x = s.sosfiltfilt(s.butter(o, hoch, 'lp', fs=R, output='sos'), x)
    return x
def kerbe(x, f, q=12): b, a = s.iirnotch(f, q, R); return s.filtfilt(b, a, x)
def eben(x, t=.35):  # langsame Lautstärkeschwankungen ausgleichen, das Knistern bleibt
    n = int(t * R); e = np.sqrt(s.fftconvolve(x * x, np.hanning(n) / np.hanning(n).sum(), 'same').clip(1e-9)); return x / e * np.median(e)
def eben_ring(x, t): n = len(x); return eben(np.tile(x, 3), t)[n:2 * n]
def ring(x, L, X=.45):  # Schleife mit weicher Überblendung an der Naht
    n, k = int(L * R), int(X * R); y = x[:n].copy(); t = np.linspace(0, np.pi / 2, k); y[:k] = x[:k] * np.sin(t) + x[n:n + k] * np.cos(t); return y
def ruhig(x, L, X=.45):  # gleichmäßigste Stelle der Aufnahme
    n = int((L + X) * R) + 8; best = min(range(0, max(1, len(x) - n), R // 4), key=lambda a: np.std(np.log([np.sqrt((x[a + i:a + i + R // 5] ** 2).mean()) + 1e-6 for i in range(0, n - R // 5, R // 5)]))); return x[best:best + n]
def koerner(x, L, dichte, lang, hub=(.8, 1.25), schwelle=.45, art=None):  # viele kurze Stücke der lauten Stellen übereinander, rundherum geschlossen
    n = int(L * R); y = np.zeros(n); e = s.fftconvolve(x * x, np.ones(900) / 900, 'same').clip(0); gut = np.flatnonzero(e > np.quantile(e, 1 - schwelle * .3)); gut = gut[gut < len(x) - int(lang[1] * R * 1.6) - 2]
    for _ in range(int(L * dichte)):
        a = int(Z.choice(gut)); l = int(Z.uniform(*lang) * R); f = Z.uniform(*hub); g = np.interp(np.arange(l) * f, np.arange(int(l * f) + 2), x[max(0, a - 300):][:int(l * f) + 2]); h = np.minimum(1, np.arange(l) / (R * .004)) * np.cos(np.linspace(0, np.pi / 2, l)) ** 1.3; i = (int(Z.integers(n)) + np.arange(l)) % n; np.add.at(y, i, g * h * Z.uniform(.35, 1) ** 1.5)
    return y
def dicht(x, t=.06): n = int(t * R); y = np.concatenate([x[-n:], x, x[:n]]); e = np.sqrt(s.fftconvolve(y * y, np.hanning(n) / np.hanning(n).sum(), 'same').clip(1e-12)); return (y / (e + np.median(e) * .6) ** .72)[n:-n]  # laute Stücke zähmen
def fertig(x, rms=.13): x = x - x.mean(); x = x / np.sqrt((x * x).mean()) * rms; return np.tanh(x * 1.1) / 1.1
def faerbe(x, *P):  # sanfte Klangregler: (Frequenz, dB, Breite in Oktaven)
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / R).clip(20); g = sum(d * np.exp(-(np.log2(f / m) / b) ** 2) for m, d, b in P); return np.fft.irfft(X * 10 ** (g / 20), len(x))
S = {}
S['kies'] = faerbe(ring(ruhig(eben(band(lade('251662', 1.5, 18.5), 130)), 4.2), 4.2), (3000, 8, 1.3), (6500, 6, 1.0), (230, -3, .8))
S['kies2'] = faerbe(ring(ruhig(eben(band(lade('251661', .8, 12), 420)), 3.6), 3.6), (3400, 9, 1.3), (7000, 8, 1.0))
S['erde'] = ring(faerbe(ruhig(eben(band(lade('685233', 40, 170), 70)), 4.4), (1800, 13, 1.7), (90, -9, .9), (180, -4, .7)), 3.9)
t = band(lade('817389', 1, 34), 160); t = kerbe(kerbe(t, 1720, 9), 1420, 9); S['teer'] = faerbe(eben_ring(koerner(eben(t, .08), 3.6, 34, (.5, 1.1), (.9, 1.12), 3), .1), (200, -8, .9), (1100, 7, 1.3), (3500, 4, 1.2))
S['nass'] = ring(ruhig(eben(band(np.concatenate([lade('66048', 32.5, 37.5), lade('66048', 45.2, 49.6)]), 350), .25), 2.8), 2.8)
m = np.concatenate([band(lade('543775'), 220), band(lade('563155', 22, 39), 220) * 1.4]); m = dicht(koerner(m, 4.1, 60, (.07, .26), (.68, 1.05))); bett = np.resize(S['nass'], len(m)); S['matsch'] = faerbe(m / m.std() + .55 * bett / bett.std(), (420, 5, 1.0), (6000, -7, 1.2))
sand = band(np.concatenate([lade('199397', .9, 3.4), lade('199397', 12.3, 14.3)]), 500); S['sand'] = ring(eben(np.concatenate([sand, sand[::-1]]), .3), 3.4); S['sand'] = faerbe(S['sand'], (900, 6, 1.1), (9000, -8, 1.1)) + .35 * fertig(koerner(band(lade('328937'), 500), 3.4, 40, (.05, .2), (.6, .9)), S['sand'].std() if 'sand' in S else .1)[:len(S['sand'])]
sch = band(lade('751706', .2, 13.5), 260); S['schnee'] = faerbe(eben_ring(dicht(koerner(sch, 4.3, 170, (.05, .22), (.62, .95))), .09), (700, 6, 1.0), (2400, 2, .9), (8000, -9, 1.2))
eis = band(lade('420392'), 300); S['eis'] = eben_ring(koerner(eis, 3.1, 40, (.35, .8), (.88, 1.1), 1.6), .12)
gr = koerner(band(lade('199397', .9, 3.4), 700, 6500), 3.7, 40, (.2, .5), (.55, .8), 3); ra = dicht(koerner(band(lade('328937'), 900, 6500), 3.7, 90, (.03, .14), (.7, 1.1))); S['gras'] = faerbe(eben_ring(gr / gr.std() + .8 * ra / ra.std(), .15), (1200, 5, 1.2), (7000, -8, 1))
S['quietsch'] = ring(band(lade('76804', 7.15, 8.75), 420), 1.15, .35); S['quietsch2'] = ring(band(lade('71741', 5.98, 6.95), 420), .66, .25)
bk = band(lade('637161', .12, .98), 200); S['rutsch'] = koerner(bk, 3.1, 24, (.18, .5), (.86, 1.12), 3); S['rutsch'] = faerbe(S['rutsch'], (2800, 9, 1.3), (6500, 7, 1.0), (260, -3, .8)) # Schotter unter blockierten und durchdrehenden Rädern
# Steinschlag am Unterboden: einzelne Treffer aus der Aufnahme
x = lade('637192'); h = band(x, 1800); e = np.abs(s.hilbert(h)); e = s.fftconvolve(e, np.ones(60) / 60, 'same'); P, _ = s.find_peaks(e, distance=int(.18 * R), height=np.quantile(e, .996)); P = sorted(P, key=lambda i: -e[i])[:14]; hits = []
for i in sorted(P):
    g = band(x[max(0, i - 6000):i + 12000], 420)[6000 - 260:6000 + int(.16 * R)]; g = g * np.minimum(1, np.arange(len(g)) / 120) * np.exp(-np.arange(len(g)) / (R * .045)); hits.append(g / np.abs(g).max() * .8)
aus, plan, pos, V = [np.zeros(2205)], {}, 2205, int(.08 * R)
def leg(name, y, schleife):
    global pos
    y = np.concatenate([y[-V:], y, y[:V]]) if schleife else y; aus.append(np.clip(y, -1, 1)); aus.append(np.zeros(1323)); plan.setdefault(name, []).append([round((pos + (V if schleife else 0)) / R, 5), round((len(y) - (2 * V if schleife else 0)) / R, 5)]); pos += len(y) + 1323
for k, y in S.items(): leg(k, fertig(y, .11 if k.startswith('quietsch') else .13), True)
for g in hits: leg('steine', g, False)
a = np.concatenate(aus); w.write('/tmp/boden.wav', R, (a * 32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/boden.wav', '-ac', '1', '-codec:a', 'libmp3lame', '-b:a', '128k', os.path.join(ZIEL, 'ton', 'boden.mp3')], check=True)
open(os.path.join(ZIEL, 'shared', 'bodenplan.js'), 'w').write('// Erzeugt von tools/ton/boden.py: Anfang und Länge in Sekunden in ton/boden.mp3\nexport const BODENPLAN = ' + json.dumps(plan) + ';\n')
for k, y in S.items():
    f, P2 = s.welch(y, R, nperseg=4096); c = (f * P2).sum() / P2.sum(); fl = np.exp(np.log(P2[8:1400] + 1e-14).mean()) / P2[8:1400].mean(); q = y / np.sqrt((y * y).mean()); print(f'{k:10s} {len(y)/R:4.2f} s  Schwerpunkt {c:5.0f} Hz  Ebenheit {fl:.2f}  Spitze/Mittel {np.abs(q).max():4.1f}')
print(len(hits), 'Steine', round(len(a) / R, 1), 's', os.path.getsize(os.path.join(ZIEL, 'ton', 'boden.mp3')) // 1000, 'KB')
