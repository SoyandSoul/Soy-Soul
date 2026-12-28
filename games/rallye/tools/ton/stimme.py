#!/usr/bin/env python3
"""Baut die Ansagen des Beifahrers: ton/stimme.mp3 (alle Sätze hintereinander) und ton/stimme.json (Anfang und Länge je Satz).

Stimme: Thorsten-Voice (männlich, CC0), gesprochen mit Piper. Beides wird nur zum Bauen gebraucht, nicht im Spiel.
  pip install piper-tts sherpa-onnx numpy scipy
  Modell: github.com/k2-fsa/sherpa-onnx, Release tts-models, vits-piper-de_DE-thorsten-high
  Prüfer: github.com/k2-fsa/sherpa-onnx, Release asr-models, sherpa-onnx-whisper-small (hört jeden Satz gegen)
Aufruf: python3 tools/ton/stimme.py <Ordner Stimme> <Ordner Prüfer>
"""
import sys, os, json, re, subprocess, wave, difflib
import numpy as np
from scipy.signal import butter, sosfilt, lfilter
from piper import PiperVoice, SynthesisConfig
import sherpa_onnx
HIER = os.path.dirname(os.path.abspath(__file__)); ZIEL = os.path.join(HIER, '..', '..', 'ton')

SEITE = {'l': 'links', 'r': 'rechts'}
ZAHL = {2: 'zwei', 3: 'drei', 4: 'vier', 5: 'fünf', 6: 'sechs'}
WORT = {2: 'Scharf', 3: 'Eng', 4: 'Normal', 5: 'Leicht', 6: 'Ganz leicht'}
ZUSATZ = {'': '', 'a': ', lang', 'z': ', wird enger', 'az': ', lang, wird enger'}
SATZ = {}
for s, S in SEITE.items():
    for z, Z in ZUSATZ.items():
        SATZ[f'z{s}1{z}'] = f'Spitzkehre {S}{Z}.'
        for g in range(2, 7):
            SATZ[f'z{s}{g}{z}'] = f'{S.capitalize()} {ZAHL[g]}{Z}.'
            SATZ[f'w{s}{g}{z}'] = f'{WORT[g]} {S}{Z}.' if g != 4 else f'{S.capitalize()}{Z}.'
SATZ.update(kuppe='Achtung, Kuppe!', sprung='Achtung, Sprung!', schmal='Vorsicht, eng.', gerade='Lange Gerade. Vollgas!',
    n50='Fünfzig.', n100='Hundert.', n150='Hundertfünfzig.', n200='Zweihundert.', n300='Dreihundert.',
    schotter=['Jetzt Schotter.', 'Achtung, Schotter.'], asphalt=['Asphalt.', 'Auf Asphalt.', 'Jetzt Asphalt.', 'Jetzt kommt Asphalt.'], matsch='Vorsicht, Matsch.', sand='Achtung, Sand.', schnee='Vorsicht, Schnee.', rasen='Achtung, Feldweg.',
    los='Los!', ziel='Gleich im Ziel!', gut='Gut gemacht!', rekord=['Neue Bestzeit!', 'Das ist neue Bestzeit!'])

def norm(t):
    t = t.lower(); z = {'50': 'fünfzig', '100': 'hundert', '150': 'hundertfünfzig', '200': 'zweihundert', '300': 'dreihundert', '1': 'eins', '2': 'zwei', '3': 'drei', '4': 'vier', '5': 'fünf', '6': 'sechs'}
    t = re.sub(r'\d+', lambda m: ' ' + z.get(m[0], m[0]) + ' ', t); return ' '.join(re.sub(r'[^a-zäöüß ]', ' ', t).split())

def klar(x, sr):
    """Verständlich machen: Rumpeln weg, Sprachbereich anheben, Lautheit gleichmäßig"""
    x = sosfilt(butter(2, 110, 'high', fs=sr, output='sos'), x)
    def glocke(x, f, q, db):
        A = 10 ** (db / 40); w = 2 * np.pi * f / sr; a = np.sin(w) / 2 / q; c = np.cos(w); b0, b1, b2, a0, a1, a2 = 1 + a * A, -2 * c, 1 - a * A, 1 + a / A, -2 * c, 1 - a / A
        return lfilter([b0 / a0, b1 / a0, b2 / a0], [1, a1 / a0, a2 / a0], x)
    x = glocke(x, 280, .9, -3); x = glocke(x, 2700, .8, 5); x = glocke(x, 5200, 1, 2.5)
    n = int(sr * .004); h = np.sqrt(np.convolve(x * x, np.ones(n * 4) / n / 4, 'same')) + 1e-5; ziel = .17; k = np.where(h > .02, (ziel / h) ** .45, 1); k = np.minimum(k, 3); m = np.ones(n * 3) / n / 3; x = x * np.convolve(k, m, 'same')
    return np.tanh(x * 1.25 * .17 / max(1e-4, np.sqrt(np.mean(x[h > .03] ** 2)) if (h > .03).any() else .17) * 1.35) * .93

def rand(x, sr):
    h = np.sqrt(np.convolve(x * x, np.ones(220) / 220, 'same')); w = np.where(h > .012)[0]; a, b = max(0, w[0] - int(.012 * sr)), min(len(x), w[-1] + int(.05 * sr)); x = x[a:b].copy(); f = int(.006 * sr); x[:f] *= np.linspace(0, 1, f); e = int(.04 * sr); x[-e:] *= np.linspace(1, 0, e); return x

def main(stimme, pruefer):
    V = PiperVoice.load([os.path.join(stimme, f) for f in os.listdir(stimme) if f.endswith('.onnx')][0]); sr = V.config.sample_rate
    P = lambda e: os.path.join(pruefer, e); R = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=P('small-encoder.int8.onnx'), decoder=P('small-decoder.int8.onnx'), tokens=P('small-tokens.txt'), language='de', num_threads=2)
    def hoer(x):
        s = R.create_stream(); y = np.interp(np.arange(0, len(x), sr / 16000), np.arange(len(x)), x); s.accept_waveform(16000, np.pad(y, 6000).astype(np.float32)); R.decode_stream(s); return norm(s.result.text)
    teile, plan, t, schlecht = [], {}, 0, []; luft = np.zeros(int(.06 * sr))
    for k, saetze in SATZ.items():
        best = None; L = saetze if isinstance(saetze, list) else [saetze]
        for v in range(max(6, len(L) * 2)):
            satz = L[v % len(L)]; x = np.concatenate([c.audio_float_array for c in V.synthesize(satz, syn_config=SynthesisConfig(length_scale=[1.14, 1.18, 1.1, 1.22, 1.26, 1.14, 1.2, 1.3][v], noise_scale=[.35, .3, .5, .3, .4, .66, .1, .5][v], noise_w_scale=[.35, .2, .4, .3, .3, .6, .1, .5][v]))])
            x = klar(rand(x, sr), sr); was = hoer(x); g = difflib.SequenceMatcher(None, norm(satz), was).ratio()
            if best is None or g > best[0] + .04: best = (g, x, was, satz)
            if g > .93: break
        g, x, was, satz = best
        if g < .9: schlecht.append((k, satz, was, round(g, 2)))
        plan[k] = [round(t / sr, 4), round(len(x) / sr, 4)]; teile += [x, luft]; t += len(x) + len(luft)
    x = np.concatenate(teile); p = '/tmp/stimme_alles.wav'; w = wave.open(p, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((x * 32767).clip(-32767, 32767).astype('<i2').tobytes()); w.close()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-c:a', 'libmp3lame', '-b:a', '48k', '-ac', '1', os.path.join(ZIEL, 'stimme.mp3')], check=True)
    json.dump({'lang': round(len(x) / sr, 4), 'satz': plan}, open(os.path.join(ZIEL, 'stimme.json'), 'w'), separators=(',', ':'))
    print(len(plan), 'Sätze,', round(len(x) / sr, 1), 's,', os.path.getsize(os.path.join(ZIEL, 'stimme.mp3')) // 1024, 'KB'); print('Prüfer unsicher bei:'); [print('  ', *q) for q in schlecht]
main(*sys.argv[1:3])
