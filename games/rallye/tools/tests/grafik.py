# Was passiert, wenn der Browser die 3D-Grafik abbricht: Schonstufen, Neustart am selben Ort, Hinweis ohne 3D. Bilder nach BILDER.
import os,sys,pathlib
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import helfer
from playwright.sync_api import sync_playwright
Z=pathlib.Path(os.environ.get('BILDER','/tmp/grafik-rallye'));Z.mkdir(exist_ok=True);fehl=0
def ok(n,b):
    global fehl;fehl+=not b;print('ok    ' if b else 'FEHLER',n)
helfer.srv();W=f'http://127.0.0.1:{helfer.PORT}/games/rallye/'
AUS="b=>{window.__x=b.r.getContext().getExtension('WEBGL_lose_context');__x.loseContext()}"
HELL="()=>{const G=window.__spiel||__editor,c=document.getElementById('bild');window.__spiel?G.schritt(.05):G.male(.1);const k=document.createElement('canvas');k.width=64;k.height=40;const x=k.getContext('2d');x.drawImage(c,0,0,64,40);const d=x.getImageData(0,0,64,40).data;let s=new Set();for(let i=0;i<d.length;i+=4)s.add((d[i]>>4)+','+(d[i+1]>>4)+','+(d[i+2]>>4));return s.size}"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    def seite(init='',u=''):
        c=b.new_context(viewport={'width':1536,'height':990});g=c.new_page();g.set_default_timeout(90000);c.route('**/rest/v1/**',lambda r:r.abort());g.on('pageerror',lambda e:'WebGL context' in str(e) or ok('Fehler auf der Seite: '+(e.stack or str(e))[:300],False))
        if init:g.add_init_script(init)
        g.goto(W+u);return c,g
    da=lambda g:g.wait_for_function('window.__spiel?.bereit||window.__editor?.bereit')
    c,g=seite("if(!localStorage.getItem('rallye.einstellungen'))localStorage.setItem('rallye.einstellungen','{\"grafik\":\"hoch\",\"v\":2}')",'?halt');da(g);ok('„Hoch“ übergeht die Schätzung',g.evaluate('__spiel.bild.schon')==0);c.close()
    c,g=seite(u='?halt');da(g);ok('Softwaregrafik erkannt, sparsamste Stufe',g.evaluate('__spiel.bild.schon')==2);ok('Bildpunkte begrenzt',g.evaluate("(q=>q.width*q.height)(document.getElementById('bild'))")<=510000)
    g.evaluate("__spiel.menue();__spiel.werkstatt('motor')");ok('Werkstatt zeigt etwas',g.evaluate(HELL)>12);g.screenshot(path=str(Z/'werkstatt.png'))
    g.evaluate("("+AUS+")(__spiel.bild)");g.wait_for_selector('#grafikweg');g.screenshot(path=str(Z/'ausfall.png'));g.wait_for_url('**/rallye/?werk*',timeout=9000) if False else g.wait_for_timeout(1800);da(g)
    ok('nach dem Ausfall wieder in der Werkstatt, gleicher Reiter',g.evaluate("__spiel.phase=='werkstatt'") and 'Motor' in (g.locator('#wTafel .an').first.inner_text() if g.locator('#wTafel .an').count() else g.locator('#wTafel').inner_text()));ok('und das Auto ist zu sehen',g.evaluate(HELL)>12)
    # Im Hintergrund verloren: gleiche Seite, Schatten neu
    g.evaluate("()=>{window.__gleich=1;Object.defineProperty(document,'hidden',{value:true,configurable:true})}");g.evaluate("("+AUS+")(__spiel.bild)");g.wait_for_timeout(300);g.evaluate("__x.restoreContext()");g.wait_for_timeout(600);ok('im Hintergrund verloren: läuft ohne Neuladen weiter',g.evaluate("window.__gleich==1&&!__spiel.bild.aus&&!document.getElementById('grafikweg')") and g.evaluate(HELL)>12);g.evaluate("__spiel.menue()");ok('auch die Landschaft',g.evaluate(HELL)>25);g.screenshot(path=str(Z/'landschaft.png'));g.evaluate("delete document.hidden")
    for i in range(2):
        g.evaluate("("+AUS+")(__spiel.bild)");g.wait_for_timeout(1900)
        if i==0:da(g)
    ok('dritter Ausfall in Folge: Erklärung statt Schleife',g.locator('#grafikweg button').count()==1);g.screenshot(path=str(Z/'erklaerung.png'));c.close()
    c,g=seite(u='auto-editor.html?halt');da(g);g.evaluate("()=>{for(let i=0;i<4;i++)__editor.male(.1)}");ok('Auto-Editor zeigt etwas',g.evaluate(HELL)>8);c.close()
    NIX="HTMLCanvasElement.prototype.getContext=(o=>function(a,...r){return /webgl/.test(a)?null:o.call(this,a,...r)})(HTMLCanvasElement.prototype.getContext)"
    for u in('','auto-editor.html'):
        c,g=seite(NIX,u);g.wait_for_selector('#grafikweg button');ok('ganz ohne 3D: Erklärung '+(u or 'Spiel'),True);c.close()
    # Ungebremst: sehr lahme Rechner werden sofort sparsamer
    c,g=seite("localStorage.setItem('rallye.einstellungen','{\"grafik\":\"auto\",\"v\":2}')");da(g);g.evaluate('__spiel.menue()');g.wait_for_timeout(9000);print('       Bild:',g.evaluate("({pr:__spiel.bild.r.getPixelRatio(),schon:__spiel.bild.schon})"));c.close();b.close()
sys.exit(bool(fehl))
