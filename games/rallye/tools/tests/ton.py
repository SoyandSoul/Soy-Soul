# Fahrgeräusche je Untergrund: Mischung in Zahlen, dann im Browser gerechnet. Mit Ordnerpfad werden die Proben als WAV abgelegt
import os, sys, base64, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
import numpy as np, helfer
helfer.srv(); fehler = []; ZIEL = sys.argv[1] if len(sys.argv) > 1 else None; NAMEN = ['Schotter', 'Asphalt', 'Matsch', 'Rand', 'Wald', 'Wasser', 'Sand', 'Rasen', 'Schnee', 'Tiefschnee', 'Düne', 'Wiese', 'Feldweg']
def ok(b, t, w=''):
    print('ok    ' if b else 'FEHLER', t, w)
    if not b: fehler.append(t)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']); c = b.new_context(viewport={'width': 640, 'height': 300}); s = c.new_page(); s.set_default_timeout(150000); c.route('**/rest/v1/**', lambda r: r.abort()); s.on('pageerror', lambda e: (print('ERR', e.stack[:900]), fehler.append('Seitenfehler')))
    s.goto(f'http://127.0.0.1:{helfer.PORT}/games/rallye/index.html?halt&strecke=nebelforst'); s.wait_for_function('window.__spiel?.bereit'); J = s.evaluate
    J("""()=>{window.probe=async(i,v,ru,innen,nass,sek=2.5)=>{const {Bodenklang}=await import('./shared/bodenklang.js');const c=new OfflineAudioContext(1,44100*(sek+.5),44100);window._b??=await(await fetch('./ton/boden.mp3')).arrayBuffer();const K=new Bodenklang(c,c.destination);K.baue(await c.decodeAudioData(_b.slice(0)));const R=[0,1,2,3].map(()=>({boden:true,rutsch:ru,belag:{i}}));for(let t=1/50;t<sek+.45;t+=1/50)c.suspend(t).then(()=>{K.takt(1/50,v,R,innen,nass);c.resume()});K.takt(1/50,v,R,innen,nass);const d=(await c.startRendering()).getChannelData(0).slice(22050),q=new Int16Array(d.length);let m=0;for(let j=0;j<d.length;j++){m=Math.max(m,Math.abs(d[j]));q[j]=Math.max(-1,Math.min(1,d[j]))*32767}let t='';const u=new Uint8Array(q.buffer);for(let j=0;j<u.length;j+=8192)t+=String.fromCharCode(...u.subarray(j,j+8192));return [m,btoa(t)]}}""")
    def probe(name, *a):
        m, t = J("a=>probe(...a)", list(a)); x = np.frombuffer(base64.b64decode(t), np.int16) / 32768
        if ZIEL: w = wave.open(f'{ZIEL}/{name}.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(44100); w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()
        P = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2; f = np.fft.rfftfreq(len(x), 1 / 44100); B = np.array([P[(f >= u) & (f < o)].sum() for u, o in ((60, 300), (300, 900), (900, 2500), (2500, 7000), (7000, 16000))]); return m, float(np.sqrt((x ** 2).mean())), (B / B.sum())
    E = {}
    for i, n in enumerate(NAMEN):
        r, q = probe(n, i, 20, .4, False, 0), probe(n + ' quer', i, 20, 9, False, 0); E[n] = r; print(f'       {n:11s} Rollen {r[1]:.3f} Spitze {r[0]:.2f} Bänder', ' '.join(f'{v:.2f}' for v in r[2]), f' Rutschen {q[1]:.3f} Spitze {q[0]:.2f}'); ok(.012 < r[1] < .12 and q[1] > r[1] * 1.02 and q[0] < 1, n + ': hörbar, quer lauter, nicht übersteuert')
    d = lambda a, b: float(np.abs(E[a][2] - E[b][2]).sum()); ok(min(d('Schotter', k) for k in ('Asphalt', 'Matsch', 'Sand', 'Rasen', 'Schnee')) > .12, 'Schotter klingt anders als die anderen', {k: round(d('Schotter', k), 2) for k in ('Asphalt', 'Matsch', 'Sand', 'Rasen', 'Schnee', 'Feldweg')})
    a, z, h = probe('steht', 0, 0, 0, False, 0), probe('langsam', 0, 5, .2, False, 0), probe('schnell', 0, 38, .8, False, 0); ok(a[1] < .003 < z[1] < h[1], 'steht: still, dann mit dem Tempo lauter', [round(q[1], 3) for q in (a, z, h)]); i = probe('innen', 0, 20, .4, True, 0); ok(i[2][3] + i[2][4] < E['Schotter'][2][3] + E['Schotter'][2][4], 'im Auto dumpfer'); n = probe('nass', 1, 20, .4, False, .6); ok(n[1] > E['Asphalt'][1] * 1.02 or n[2][2] > E['Asphalt'][2][2], 'nasser Asphalt zischt')
    J("async()=>{document.getElementById('lade')?.remove();__spiel.menue();await __spiel.starte();__spiel.klang?.wecke?.();document.body.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}))}"); s.wait_for_timeout(2500); ok(J("()=>{const k=__spiel.klang;for(let i=0;i<300;i++)__spiel.schritt(1/60,false);return !!k?.boden?.S&&Object.values(k.boden.S).some(q=>q.w>=0)}"), 'läuft im Spiel mit'); b.close()
print('Alles gut' if not fehler else f'{len(fehler)} FEHLER'); sys.exit(len(fehler))
