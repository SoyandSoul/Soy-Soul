# Was kostet welcher Teil des Bildes? Ausgabe in ms mit Softwaregrafik, nur zum Vergleichen vor und nach einer Änderung
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import helfer
from playwright.sync_api import sync_playwright
helfer.srv()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader']); c=b.new_context(viewport={'width':915,'height':412},device_scale_factor=1); g=c.new_page(); g.set_default_timeout(280000); c.route('**/rest/v1/**',lambda r:r.abort()); g.on('pageerror',lambda e:print('ERR',e.stack[:500]))
    g.add_init_script("""localStorage.setItem('rallye.einstellungen','{"grafik":"hoch","v":3}');localStorage.setItem('rallye.stand','{"v":2,"geld":90000,"garage":[{"spec":{"modell":"schotterstern"}}],"aktiv":0}')""")
    g.goto(f'http://127.0.0.1:{helfer.PORT}/games/rallye/index.html?halt&strecke=nebelforst'); g.wait_for_function('window.__spiel?.bereit')
    g.evaluate("""async()=>{const G=__spiel;await G.starte();G.versetze(500,18);for(let i=0;i<3;i++)G.schritt(1/60);const gl=G.bild.r.getContext(),px=new Uint8Array(4);G.phase='pause';window.mess=(n=6)=>{const f=()=>{G.weitesBild(G.wagen.g.position);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)};f();const t=performance.now();for(let i=0;i<n;i++)f();return +((performance.now()-t)/n).toFixed(0)}}""")
    def m(n,js,zur='()=>{}'):
        g.evaluate(js); print(f'{n:34s}',g.evaluate('()=>mess()'),flush=True); g.evaluate(zur)
    m('alles, Stufe 3','()=>{}'); 
    m('ohne Spiegelbild','()=>{const W=__spiel.W;W._s=W.spiegel;W.spiegel=()=>null}','()=>{const W=__spiel.W;W.spiegel=W._s}')
    m('ohne Gras','()=>{__spiel.W.arten.forEach(a=>{if(a.gras){a.M.scale.set(1,1,1);a._w=a.w1;a.w1=0}});__spiel.W.sichte(__spiel.cam)}','()=>{__spiel.W.arten.forEach(a=>{if(a.gras)a.w1=a._w});__spiel.W.sichte(__spiel.cam)}')
    m('ohne Baeume usw','()=>{__spiel.W.arten.forEach(a=>{a._w=a.w1;a.w1=0});__spiel.W.sichte(__spiel.cam)}','()=>{__spiel.W.arten.forEach(a=>{a.w1=a._w});__spiel.W.sichte(__spiel.cam)}')
    m('ohne Boden','()=>{__spiel.W.kacheln.forEach(k=>k.scale.x=0);__spiel.W.weit=0;__spiel.W.sichte(__spiel.cam)}','()=>{__spiel.W.weit=290;__spiel.W.sichte(__spiel.cam)}')
    m('ohne dinge','()=>{__spiel.W.dinge.visible=false}','()=>{__spiel.W.dinge.visible=true}')
    m('ohne Auto','()=>{__spiel.wagen.g.visible=false}','()=>{__spiel.wagen.g.visible=true}')
    m('ohne Himmel+Berge','()=>{__spiel.W.weitweg.forEach(o=>o.visible=false)}','()=>{__spiel.W.weitweg.forEach(o=>o.visible=true)}')
    m('ohne Schwaden+Strahlen','()=>{__spiel.W.schwaden.visible=__spiel.W.strahlen.visible=false}','()=>{__spiel.W.schwaden.visible=__spiel.W.strahlen.visible=true}')
    m('Bodenstufe 1','()=>{__spiel.bild.bodenStufe(1)}'); m('Bodenstufe 0','()=>{__spiel.bild.bodenStufe(0)}','()=>{__spiel.bild.bodenStufe(2)}')
    m('ohne Nebel','()=>{__spiel.bild.nach.werte.nebel=0}','()=>{__spiel.bild.nach.werte.nebel=1}')
    m('Stufe 2','()=>{__spiel.bild.nach.stelle(2)}'); m('Stufe 1','()=>{__spiel.bild.nach.stelle(1)}'); m('Stufe 0','()=>{__spiel.bild.nach.stelle(0)}')
    m('Stufe 0, ohne neues Licht','()=>{const b=__spiel.bild;b.licht=null;b.lichtStufe()}')
    b.close()
