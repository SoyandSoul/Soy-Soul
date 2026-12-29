# Fahrgeräusch: ein leises, gleichmäßiges Rollen für alle Untergründe. Mit Ordnerpfad werden die Proben als WAV abgelegt
import os, sys, base64, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
import numpy as np, helfer
helfer.srv(); fehler = []; ZIEL = sys.argv[1] if len(sys.argv) > 1 else None
def ok(b, t, w=''):
    print('ok    ' if b else 'FEHLER', t, w)
    if not b: fehler.append(t)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']); c = b.new_context(viewport={'width': 640, 'height': 300}); s = c.new_page(); s.set_default_timeout(150000); c.route('**/rest/v1/**', lambda r: r.abort()); s.on('pageerror', lambda e: (print('ERR', e.stack[:900]), fehler.append('Seitenfehler')))
    s.goto(f'http://127.0.0.1:{helfer.PORT}/games/rallye/index.html?halt&strecke=nebelforst'); s.wait_for_function('window.__spiel?.bereit'); J = s.evaluate
    J("""()=>{window.probe=async(i,v,ru,innen,sek=4)=>{const {Bodenklang}=await import('./shared/bodenklang.js');const c=new OfflineAudioContext(1,44100*(sek+1),44100),B=c.createBuffer(1,88200,44100),x=B.getChannelData(0);let z=77;for(let j=0;j<88200;j++)x[j]=(z=z*16807%2147483647)/1073741823-1;const K=new Bodenklang(c,c.destination,B),R=[0,1,2,3].map(()=>({boden:true,rutsch:ru,belag:{i}}));for(let t=1/50;t<sek+.95;t+=1/50)c.suspend(t).then(()=>{K.takt(v,R,innen);c.resume()});K.takt(v,R,innen);const d=(await c.startRendering()).getChannelData(0).slice(44100),q=new Int16Array(d.length);for(let j=0;j<d.length;j++)q[j]=Math.max(-1,Math.min(1,d[j]))*32767;let t='';const u=new Uint8Array(q.buffer);for(let j=0;j<u.length;j+=8192)t+=String.fromCharCode(...u.subarray(j,j+8192));return btoa(t)}}""")
    def probe(name, *a):
        x = np.frombuffer(base64.b64decode(J("a=>probe(...a)", list(a))), np.int16) / 32768
        if ZIEL: w = wave.open(f'{ZIEL}/{name}.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(44100); w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()
        P = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2; f = np.fft.rfftfreq(len(x), 1 / 44100); B = np.array([P[(f >= u) & (f < o)].sum() for u, o in ((60, 300), (300, 900), (900, 2500), (2500, 7000), (7000, 16000))]); n = len(x) // 2205; e = np.sqrt((x[:n * 2205].reshape(n, 2205) ** 2).mean(1)); r = float(np.sqrt((x ** 2).mean()))
        print(f'       {name:9s} laut {r:.4f} Spitze {abs(x).max():.3f} Schwankung {e.std() / max(e.mean(), 1e-9):.3f} Bänder', ' '.join(f'{v:.2f}' for v in B / max(B.sum(), 1e-12))); return r, float(e.std() / max(e.mean(), 1e-9)), float(abs(x).max())
    a, l, m, h = probe('steht', 0, 0, 0, False), probe('langsam', 0, 5, .2, False), probe('mittel', 0, 20, .4, False), probe('schnell', 0, 40, .8, False); q, i, t = probe('quer', 0, 20, 9, False), probe('innen', 0, 20, .4, True), probe('asphalt', 1, 20, .4, False)
    ok(a[0] < .0005 < l[0] < m[0] < h[0], 'steht: still, dann mit dem Tempo lauter'); ok(.008 < m[0] < .026 and h[0] < .036, 'leise: höchstens gut ein Drittel von v0.15'); ok(m[1] < .15 and h[1] < .15 and m[2] < m[0] * 6, 'gleichmäßig: kein Blubbern, keine Schläge'); ok(m[0] < q[0] < m[0] * 1.7, 'beim Rutschen nur etwas kräftiger'); ok(i[0] < m[0], 'im Auto leiser'); ok(abs(t[0] - m[0]) < .0005, 'auf jedem Untergrund gleich')
    J("async()=>{document.getElementById('lade')?.remove();__spiel.menue();await __spiel.starte();__spiel.klang?.wecke?.();document.body.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}))}"); s.wait_for_timeout(2500); ok(J("()=>{const k=__spiel.klang;for(let i=0;i<300;i++)__spiel.schritt(1/60,false);return !!k?.boden?.g}"), 'läuft im Spiel mit'); b.close()
print('Alles gut' if not fehler else f'{len(fehler)} FEHLER'); sys.exit(len(fehler))
