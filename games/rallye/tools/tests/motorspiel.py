"""Motorklang im Spiel: gerechneter Klang läuft in der Fahrt, eigener Klang kommt an, Umschalten auf Aufnahmen, Abgleich zweier Geräte. python3 tools/tests/motorspiel.py"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from helfer import srv, PORT
from playwright.async_api import async_playwright
ok = True
def pruef(n, b, t=''):
    global ok; ok &= bool(b); print('gut   ' if b else 'FEHLER', n, t)
MESS = """async(o)=>{const G=__spiel,k=G.klang;if(!k.ohr){k.ohr=k.ctx.createAnalyser();k.ohr.fftSize=2048;(k.syn?k.synG:k.motor).connect(k.ohr);k.fuer=k.syn}const d=new Float32Array(2048);let e=0,n=0;const a=G.auto();for(let i=0;i<50;i++){a.u=o.u;a.gas=o.gas;a.lader=1;a.druck=a.P.motor.turbo;k.fahrt.gain.value=1;k.takt(1/60,a,!!o.innen);await new Promise(r=>setTimeout(r,16));if(i>14){k.ohr.getFloatTimeDomainData(d);for(const v of d){e+=v*v;n++}}}return Math.sqrt(e/n)}"""
async def main():
    srv()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']); c = await b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True); f = []
        async def auf(init=''):
            pg = await c.new_page(); pg.set_default_timeout(120000); pg.on('pageerror', lambda e: f.append('ERR ' + (e.stack or str(e))[:500])); pg.on('console', lambda m: m.type in ('error', 'warning') and 'GPU stall' not in m.text and 'THREE.WebGLRenderer: KHR' not in m.text and 'ERR_FAILED' not in m.text and f.append(m.text[:400])); await pg.route('**/rest/v1/**', lambda r: r.abort())
            if init: await pg.add_init_script(init)
            await pg.goto(f'http://127.0.0.1:{PORT}/games/rallye/index.html?halt'); await pg.wait_for_function('()=>window.__spiel?.bereit', timeout=90000); await pg.evaluate("()=>{__spiel.klang.wecke()}"); await pg.wait_for_function("()=>__spiel.klang.buf&&(__spiel.klang.kannSynth!==undefined)"); return pg
        pg = await auf(); await pg.evaluate("async()=>{await __spiel.starte()}"); await pg.wait_for_timeout(500); pruef('Gerechneter Motor läuft', await pg.evaluate("()=>!!__spiel.klang.syn&&!__spiel.klang.last"))
        l = await pg.evaluate(MESS, {'u': 900, 'gas': 0}); v = await pg.evaluate(MESS, {'u': 5600, 'gas': 1}); i = await pg.evaluate(MESS, {'u': 5600, 'gas': 1, 'innen': 1}); pruef('Leerlauf leiser als Vollgas, innen zu hören', 0 < l < v * .7 and i > v * .4, f'{l:.3f} {v:.3f} innen {i:.3f}'); neu = v
        await pg.wait_for_timeout(900); st = await pg.evaluate("async()=>{const k=__spiel.klang,d=new Float32Array(2048);k.ohr.getFloatTimeDomainData(d);return Math.max(...d.map(Math.abs))}"); pruef('Ohne Fahrt still', st < .001, f'{st:.4f}')
        await pg.evaluate("()=>{const k=__spiel.klang;k.ohr=null;__spiel.einst.motorton='alt';k.setze(k.m)}"); pruef('Umschalten auf Aufnahmen', await pg.evaluate("()=>!__spiel.klang.syn&&!!__spiel.klang.last")); v = await pg.evaluate(MESS, {'u': 5600, 'gas': 1}); pruef('Aufnahmen etwa gleich laut', .4 < v / neu < 2.5, f'{v:.3f} zu {neu:.3f}')
        # Eigener Klang und Abgleich über das Konto
        r = await pg.evaluate("""async()=>{const S=await import('/games/rallye/shared/speicher.js?v='+(await import('/games/rallye/shared/version.js')).VERSION),L=await import('/games/rallye/shared/klanglager.js?v='+(await import('/games/rallye/shared/version.js')).VERSION);const id='r4a',vor=L.tonVon(id).daempfer;L.sichereTon(id,{...L.tonVon(id),daempfer:.9});const n=L.tonVon(id).daempfer;const alt=JSON.parse(JSON.stringify(S.stand));alt.toene={r5t:{t:5,ton:L.werksTon('r5t')}};alt.zeit=Date.now()+9e6;S.uebernimm(alt);const e={vor,n,bleibt:L.tonVon(id).daempfer,dazu:!!S.stand.toene.r5t};L.sichereTon(id,null);e.weg=L.tonVon(id).daempfer;return e}"""); pruef('Eigener Klang, alter Stand löscht ihn nicht', r['n'] == .9 and r['bleibt'] == .9 and r['dazu'] and r['weg'] == r['vor'], str(r))
        await pg.evaluate("()=>{__spiel.menue()}"); await pg.evaluate("()=>document.getElementById('bBauen').click()"); await pg.wait_for_timeout(200); await pg.screenshot(path='/tmp/me/spiel-editoren.png'); pruef('Knopf unter Editoren', await pg.locator('[data-geh="motor-editor.html"]').count() == 1); await pg.evaluate("()=>{document.getElementById('bEin').click();document.querySelector('[data-et=ton]').click()}"); pruef('Einstellung Motorklang', await pg.locator('[data-e=motorton]').count() == 2)
        await pg.close(); pg = await auf("delete window.AudioWorkletNode"); await pg.evaluate("async()=>{await __spiel.starte()}"); await pg.wait_for_timeout(300); pruef('Browser ohne Tonfaden: Aufnahmen springen ein', await pg.evaluate("()=>!__spiel.klang.syn&&!!__spiel.klang.last")); pruef('Keine Meldungen', not f, str(f[:4])); await b.close()
    print('Alles gut' if ok else 'Es gibt Fehler'); sys.exit(0 if ok else 1)
asyncio.run(main())
