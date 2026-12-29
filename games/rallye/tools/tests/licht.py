# Neues Licht: Stufen der Nachbearbeitung, Sparen bei zu wenig Tempo, Spiegelbild, Nahschatten, Nebel, Ausfall der Grafik, Regler im Fahrlabor. Mit Bildpfad werden Bilder abgelegt
import os, sys, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
import helfer
helfer.srv(); fehler = []; BILD = sys.argv[1] if len(sys.argv) > 1 else None
def ok(b, t, w=''):
    print('ok    ' if b else 'FEHLER', t, w)
    if not b: fehler.append(t)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    def seite(g, strecke, w=640, h=300):
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True); s = c.new_page(); s.set_default_timeout(150000); c.route('**/rest/v1/**', lambda r: r.abort()); s.add_init_script(f"""if(!localStorage.getItem('rallye.stand')){{localStorage.setItem('rallye.einstellungen','{{"grafik":"{g}","v":3}}');localStorage.setItem('rallye.stand','{{"v":2,"geld":9,"frei":true,"garage":[{{"spec":{{"modell":"schotterstern"}}}}],"aktiv":0}}')}}""")
        s.on('pageerror', lambda e: (print('ERR', e.stack[:900]), fehler.append('Seitenfehler'))); s.on('console', lambda m: 'GPU stall' not in m.text and 'does not belong' not in m.text and ('GL_' in m.text or 'INVALID' in m.text or 'Shader' in m.text or 'feedback' in m.text.lower()) and (print('GL', m.text[:700]), fehler.append('Grafikfehler')))
        s.goto(f'http://127.0.0.1:{helfer.PORT}/games/rallye/index.html?halt&strecke={strecke}'); s.wait_for_function('window.__spiel?.bereit'); s.evaluate("""()=>{document.getElementById('lade')?.remove();window.lauf=(n,m)=>{for(let i=0;i<n;i++)__spiel.schritt(1/60,!!m&&i%m===0)};
          window.hell=()=>{__spiel.schritt(1/60);const c=document.createElement('canvas');c.width=64;c.height=30;const k=c.getContext('2d',{willReadFrequently:true});k.drawImage(document.getElementById('bild'),0,0,64,30);const d=k.getImageData(0,0,64,30).data;let a=0,q=0;for(let i=0;i<d.length;i+=4){const v=(d[i]+d[i+1]+d[i+2])/3;a+=v;q+=v*v}a/=1920;return [Math.round(a),Math.round(Math.sqrt(q/1920-a*a))]}}"""); return s
    def foto(s, n):
        if BILD: open(f'{BILD}{n}.jpg', 'wb').write(base64.b64decode(s.evaluate("()=>{__spiel.schritt(1/60);return document.getElementById('bild').toDataURL('image/jpeg',.92)}").split(',')[1]))
    s = seite('auto', 'nebelforst'); ok(s.evaluate("()=>[__spiel.bild.nach.stufe,__spiel.U.uTiefe.value]") == [0, 0], 'ohne Grafikkarte bleibt es beim einfachen Bild'); s.close()
    s = seite('niedrig', 'nebelforst'); s.evaluate("()=>{__spiel.bild.schon=0;dispatchEvent(new Event('resize'))}"); ok(s.evaluate("()=>__spiel.bild.nach.stufe") == 0, 'Grafik niedrig: ohne Nachbearbeitung'); s.close()
    s = seite('mittel', 'nebelforst'); s.evaluate("()=>{__spiel.bild.schon=0;dispatchEvent(new Event('resize'))}"); ok(s.evaluate("()=>__spiel.bild.nach.stufe") == 2, 'Grafik mittel: ohne Kontaktschatten'); s.close()
    s = seite('hoch', 'birkenmoor'); J = s.evaluate; J("async()=>{__spiel.menue();await __spiel.starte();lauf(230);__spiel.versetze(318,8);lauf(20,5)}"); foto(s, 'moor')
    r = J("()=>{const G=__spiel,U=G.U;return [G.bild.nach.stufe,U.uSpA.value.x,U.uNahA.value,U.uRoh.value,U.uKarteM.value.z>0,!!G.bild.nach.E1]}"); ok(r == [3, 1, 1, 0, True, True], 'alles an: Spiegelbild der Straße, Nahschatten, Karte', r)
    r = J("()=>{const N=__spiel.bild.nach,z=N.Sp,px=new Uint16Array(z.width*z.height*4),f=v=>{const e=v>>10&31,m=v&1023;return e?2**(e-15)*(1+m/1024):m/1024/16384};N.r.readRenderTargetPixels(z,0,0,z.width,z.height,px);let a=0,q=0,n=0;for(let i=0;i<px.length;i+=400){const v=f(px[i+1]);a+=v;q+=v*v;n++}a/=n;return [+a.toFixed(2),+Math.sqrt(q/n-a*a).toFixed(2)]}"); ok(r[0] > .05 and r[1] > .05, 'im Spiegelbild ist etwas zu sehen', r)
    h = {}
    for st in (3, 2, 1, 0): h[st] = J("st=>{const N=__spiel.bild.nach;N.grenze=st;N.stelle(st);lauf(3,1);return hell()}", st)
    ok(all(60 < h[k][0] < 215 and h[k][1] > 15 for k in h) and abs(h[3][0] - h[0][0]) < 45, 'jede Stufe zeichnet ein Bild, ähnlich hell', h); J("()=>{const N=__spiel.bild.nach;N.grenze=3;N.stelle(3);lauf(3,1)}")
    n1 = hell1 = J("()=>hell()"); n2 = J("()=>{__spiel.labor.licht0.nebel=0;__spiel.labor.licht0.hell=.7;__spiel.labor.merke();return hell()}"); ok(n2[0] < n1[0] - 12, 'Lichtregler im Fahrlabor wirken', [n1, n2]); c = J("()=>{__spiel.labor.aufT();document.querySelector('#lpult [data-k=vorlagen]').click();return document.getElementById('lCode').value}"); ok('NSL1;' in c and 'nebel=0' in c, 'stehen im Code', c[-40:]); J("()=>{document.querySelector('#lpult [data-k=licht]').click()}"); BILD and s.screenshot(path=f'{BILD}pult.png'); J("()=>{document.querySelector('[data-l=lichtgrund]').click();document.querySelector('[data-l=zu]').click()}")
    ok(J("c=>{const L=__spiel.labor;L.aufT();L.tabT({dataset:{k:'vorlagen'}});document.getElementById('lCode').value=c;L.einfuegenT();const v=L.licht0.nebel;L.lichtgrundT();L.zuT();return v}", c) == 0, 'und kommen aus dem Code zurück')
    J("()=>{Object.defineProperty(document,'hidden',{get:()=>window._weg,configurable:true});window._weg=true;const x=__spiel.bild.r.getContext().getExtension('WEBGL_lose_context');window._x=x;x.loseContext()}"); s.wait_for_timeout(300); J('()=>_x.restoreContext()'); s.wait_for_timeout(1500); v = J("()=>{window._weg=false;lauf(40,4);return hell()}"); ok(abs(v[0] - n1[0]) < 30 and v[1] > 15, 'nach einem Ausfall der Grafik sieht es gleich aus', [n1, v])
    ok(J("()=>{const N=__spiel.bild.nach;const a=N.sparen(),b=N.stufe,c=N.sparen(),d=N.stufe;return [a,b,c,d,N.sparen(),JSON.parse(localStorage.getItem('rallye.nachbild')).g]}") == [True, 2, True, 1, False, 1], 'zu langsam: erst ohne Kontaktschatten, dann ohne Spiegelbild, gemerkt')
    J("()=>{const N=__spiel.bild.nach;N.grenze=3;N.stelle(3);__spiel.menue()}"); J("async()=>{await __spiel.waehle('nebelforst');await __spiel.starte();lauf(200);const S=__spiel.S;let b=0,m=99;for(let s=60;s<S.ziel;s+=10){const q=S.punkt(s),a=S.seeAbstand(q.x,q.z);if(a<m){m=a;b=s}}__spiel.versetze(b-25,10);lauf(8,4);return m}"); ok(J("()=>__spiel.U.uSpA.value.y") == 1, 'am Wasser spiegelt der See'); foto(s, 'see')
    J("()=>{__spiel.menue()}"); foto(s, 'menue'); s.locator('[data-geh=werk], [data-a=werk]').first.evaluate("e=>e.click()") if s.locator('[data-geh=werk], [data-a=werk]').count() else J("()=>__spiel.werkstatt?.()"); J("()=>lauf(20,10)"); foto(s, 'werk'); s.close()
    s = seite('hoch', 'nachtpass', 300, 640); J = s.evaluate; J("async()=>{__spiel.menue();await __spiel.starte();lauf(230);__spiel.versetze(420,14);lauf(20,5)}"); foto(s, 'nacht'); s.close(); b.close()
print('Alles gut' if not fehler else f'{len(fehler)} FEHLER'); sys.exit(len(fehler))
