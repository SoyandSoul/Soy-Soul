# Leichtes Bild auf dem Handy (v0.19): richtige Wahl beim Laden, alle Schattierer übersetzen, kein neues Licht, keine Nachbearbeitung, Umstellen lädt neu, Ton mit großem Puffer.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import helfer
from playwright.sync_api import sync_playwright
helfer.srv(); W = f'http://127.0.0.1:{helfer.PORT}/games/rallye/'; fehl = 0
def ok(b, n, *w):
    global fehl; fehl += not b; print('ok    ' if b else 'FEHLER', n, *w)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
    def seite(einst=None, handy=True):
        c = b.new_context(viewport={'width': 640, 'height': 300}, has_touch=handy, is_mobile=handy); s = c.new_page(); s.set_default_timeout(150000); c.route('**/rest/v1/**', lambda r: r.abort()); s.on('pageerror', lambda e: ok(False, 'Fehler auf der Seite', (e.stack or str(e))[:300])); s.on('console', lambda m: 'Shader Error' in m.text and ok(False, 'Schattierer', m.text[:400]))
        if einst: s.add_init_script("if(!localStorage.getItem('rallye.einstellungen'))localStorage.setItem('rallye.einstellungen','" + einst + "')")
        s.goto(W + '?halt&strecke=nebelforst'); s.wait_for_function('window.__spiel?.bereit'); return s
    s = seite('{"grafik":"hoch","v":3}'); ok(s.evaluate("()=>__spiel.einst.grafik") == 'auto', 'alte Wahl „Hoch“ geht einmal zurück auf Automatisch')
    s.evaluate("()=>{__spiel.bild.schon=0;dispatchEvent(new Event('resize'))}"); ok(s.evaluate("()=>[__spiel.bild.nach.stufe,__spiel.U.uTiefe.value,__spiel.U.uNahA.value,__spiel.bild.licht==null].join()") == '0,0,0,true', 'kein neues Licht, keine Nachbearbeitung, keine Lichtkarte')
    ok(s.evaluate("()=>__spiel.bild.r.getContext().getContextAttributes().antialias") in (True, False), 'Leinwand da')
    for t in ('nebelforst', 'schneetal', 'platz'):
        n = s.evaluate("""async t=>{const G=__spiel;document.getElementById('lade')?.remove();G.menue();G.stand.medaillen.nebelforst=0;const id=t==='platz'?'testgelaende':t;if(G.d.id!==id)await G.waehle(id);await G.starte();for(let i=0;i<200;i++)G.schritt(1/60,i%40===0);const c=document.createElement('canvas');c.width=64;c.height=30;const x=c.getContext('2d');G.schritt(1/60);x.drawImage(G.bild.r.domElement,0,0,64,30);const d=x.getImageData(0,0,64,30).data,S=new Set();for(let i=0;i<d.length;i+=4)S.add((d[i]>>4)*256+(d[i+1]>>4)*16+(d[i+2]>>4));return [G.d.id,S.size]}""", t); ok(n[1] > 40, 'Bild hat Inhalt', n)
    neu = s.evaluate("""()=>{const G=__spiel,R=G.bild.r,n=R.info.programs.length,S=G.S;for(let i=0;i<60;i++)G.schritt(1/60,i%6===0);return R.info.programs.length-n}"""); ok(neu == 0, 'beim Fahren wird nichts mehr übersetzt', neu)
    ok(s.evaluate("()=>{const k=__spiel.klang;k.wecke();return k.ctx.baseLatency}") > .03, 'Ton mit großem Puffer')
    s.evaluate("()=>{__spiel.menue();document.getElementById('bEin').click();document.querySelector('[data-et=grafik]').click()}"); s.evaluate("()=>{window.__alt=1;document.querySelector('[data-e=grafik][data-w2*=mittel]').click()}"); s.wait_for_function('window.__spiel?.bereit&&!window.__alt'); s.evaluate("()=>{__spiel.bild.schon=0;dispatchEvent(new Event('resize'))}"); ok(s.evaluate("()=>__spiel.bild.nach.stufe") == 2, '„Mittel“ lädt neu und bringt das neue Licht'); s.context.close()
    s = seite(None, False); ok(s.evaluate("async()=>(await import('./shared/tempo.js')).SCHLICHT") is False, 'am PC bleibt das neue Licht'); s.context.close()
    b.close()
print('Alles gut' if not fehl else f'{fehl} FEHLER'); sys.exit(bool(fehl))
