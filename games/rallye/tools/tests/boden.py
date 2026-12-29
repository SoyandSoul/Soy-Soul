# Bodentexturen und Rillen: Stufen, Spurkarte läuft beim Fahren sauber mit (vor dem Auto leer), Einsinken je Boden und Regler, nach einem Ausfall der Grafik alles wieder da
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
import helfer
helfer.srv(); fehler = []
def ok(b, t, w=''):
    print('ok    ' if b else 'FEHLER', t, w)
    if not b: fehler.append(t)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    def seite(g, strecke):
        c = b.new_context(viewport={'width': 640, 'height': 300}, has_touch=True, is_mobile=True); s = c.new_page(); s.set_default_timeout(150000); c.route('**/rest/v1/**', lambda r: r.abort()); s.add_init_script(f"""localStorage.setItem('rallye.einstellungen','{{"grafik":"{g}","v":4}}');localStorage.setItem('rallye.stand','{{"v":2,"geld":9,"frei":true,"garage":[{{"spec":{{"modell":"schotterstern"}}}}],"aktiv":0}}')""")
        s.on('pageerror', lambda e: (print('ERR', e.stack[:900]), fehler.append('Seitenfehler'))); s.on('console', lambda m: m.type == 'error' and ('GL_' in m.text or 'Shader' in m.text) and (print('GL', m.text[:600]), fehler.append('Grafikfehler')))
        s.goto(f'http://127.0.0.1:{helfer.PORT}/games/rallye/index.html?halt&strecke={strecke}'); s.wait_for_function('window.__spiel?.bereit'); s.evaluate("()=>{document.getElementById('lade')?.remove();window.lauf=(n,m)=>{for(let i=0;i<n;i++)__spiel.schritt(1/60,m&&i%m===0)}}"); return s
    s = seite('auto', 'nebelforst'); ok(s.evaluate("()=>[__spiel.bild.schon,__spiel.U.uBoQ.value,!!__spiel.bild.boden]") == [2, 0, False], 'ohne Grafikkarte: keine Texturen gerechnet'); s.close()
    s = seite('niedrig', 'nebelforst'); s.evaluate("()=>{__spiel.bild.schon=0;dispatchEvent(new Event('resize'))}"); ok(s.evaluate("()=>__spiel.U.uBoQ.value") == 1, 'Grafik niedrig: Texturen ohne Relief'); s.close()
    s = seite('hoch', 'schneetal'); J = s.evaluate; ok(J("()=>__spiel.U.uBoQ.value") == 2, 'Grafik hoch: mit Relief')
    J("async()=>{__spiel.bild.nach.grenze=0;__spiel.bild.nach.stelle(0);__spiel.menue();await __spiel.starte();lauf(230);const st=__spiel.st.takt.bind(__spiel.st);__spiel.st.takt=(a,b,c)=>{const G=__spiel,A=G.auto(),l=A.lage,V=Math.hypot(A.v[0],A.v[2]),e=G.S.punkt(l.s+8+V*.5),k=V>3?Math.atan2(A.v[0],A.v[2]):A.yaw;let w=Math.atan2(e.x-A.p[0],e.z-A.p[2])-k;while(w>Math.PI)w-=2*Math.PI;while(w<-Math.PI)w+=2*Math.PI;return {...st(a,b,c),gas:V<16?1:0,bremse:0,hand:0,lenk:Math.max(-1,Math.min(1,w*4))}};lauf(1500,3)}")
    r = J("""()=>{const G=__spiel,A=G.auto(),K=G.bild.spuren,N=1024,M=51.2,px=new Uint8Array(N*N*4);G.bild.r.readRenderTargetPixels(K.t,0,0,N,N,px);const f=[Math.sin(A.yaw),Math.cos(A.yaw)],sum=(a,b)=>{let n=0;for(let l=a;l<b;l+=.1)for(let q=-4;q<=4;q+=.05){const x=A.p[0]+f[0]*l+f[1]*q,z=A.p[2]+f[1]*l-f[0]*q,i=((Math.floor(x/M*N)%N)+N)%N,j=((Math.floor(z/M*N)%N)+N)%N;n+=px[(j*N+i)*4]>40}return n};return {s:A.lage.s,vorn:sum(4,19),hinten:sum(-14,-3),tief:A.raeder.map(r=>+r.tief.toFixed(3)),boden:A.raeder[2].belag.i}}"""); ok(r['s'] > 150 and r['vorn'] == 0 and r['hinten'] > 500, 'vor dem Auto frischer Schnee, dahinter Rillen', r); ok(all(.02 < t < .12 for t in r['tief']) and r['boden'] == 8, 'im Schnee eingesunken', r['tief'])
    J("()=>{__spiel.labor.a.w.sinken=0;__spiel.labor.wirke();lauf(60)}"); ok(max(J("()=>__spiel.auto().raeder.map(r=>r.tief)")) < .002, 'Regler auf null: kein Einsinken'); J("()=>{__spiel.labor.a.w.sinken=1;__spiel.labor.wirke()}")
    J("()=>{Object.defineProperty(document,'hidden',{get:()=>window._weg,configurable:true});window._weg=true;const x=__spiel.bild.r.getContext().getExtension('WEBGL_lose_context');window._x=x;x.loseContext()}"); s.wait_for_timeout(300); J('()=>_x.restoreContext()'); s.wait_for_timeout(1500); J("()=>{window._weg=false;lauf(40,2)}"); h = J("()=>{const G=__spiel;G.schritt(1/60);const c=document.createElement('canvas');c.width=64;c.height=30;const k=c.getContext('2d');k.drawImage(document.getElementById('bild'),0,0,64,30);const d=k.getImageData(0,20,64,10).data;let a=0,m=0,x=255;for(let i=0;i<d.length;i+=4){a+=d[i];m=Math.max(m,d[i]);x=Math.min(x,d[i])}return [a/640,m-x,G.U.uBoQ.value]}"); ok(h[0] > 40 and h[1] > 10 and h[2] == 2, 'nach einem Ausfall der Grafik ist der Boden wieder da', h); s.close()
    s = seite('hoch', 'schaerenkueste'); J = s.evaluate; J("async()=>{__spiel.menue();await __spiel.starte();lauf(300,20)}"); ok(max(J("()=>__spiel.auto().raeder.map(r=>r.tief)")) < .002, 'auf Asphalt sinkt nichts ein'); b.close()
print('Alles gut' if not fehler else f'{len(fehler)} FEHLER'); sys.exit(len(fehler))
