# Strecken-Werkstatt mit dem eingebauten Beispieltisch: Dinge umfahren, Strecke vorschlagen, Rennen, speichern, neu laden.
# Aufruf: python3 games/tischdrift/tools/tests/strecken.py [Ordner für Bilder]
# Mit KONTO="Name:PIN" zusätzlich zwei Geräte gegen die echte Datenbank (nur ein Testkonto nehmen).
import sys,os;sys.path.insert(0,__file__.rsplit('/',1)[0])
import helfer as ui
BILD=sys.argv[1] if len(sys.argv)>1 else ''
gut=schlecht=0
def pruef(n,ok,t=''):
    global gut,schlecht;gut+=bool(ok);schlecht+=not ok;print('  ok  ' if ok else 'FEHLER',n,t)
def foto(g,n):
    if BILD:g.screenshot(path=f'{BILD}/{n}.png')
# Simulierter Fahrer, der die Linie abfährt
BOT="""()=>{const d=werkstatt.fahrt,o=d.update.bind(d);d.update=(dt,i)=>{const c=d.car,k=d.welt.kurve,L=d.lauf,N=k.p.length,g=j=>k.rund?k.p[(j+N)%N]:k.p[Math.max(0,Math.min(N-1,j))],v=Math.hypot(c.vx,c.vz)/d.params.tempo,z=g(L.i+6+Math.round(v*.12));let w=Math.atan2(-(z.z-c.z),z.x-c.x)-c.yaw;w=Math.atan2(Math.sin(w),Math.cos(w));let kr=0;for(let q=4;q<34;q++)kr=Math.max(kr,Math.abs(g(L.i+q).k));const s=Math.min(75,15+3.1/(kr+.035));o(dt,{throttle:v<s?1:0,brake:v>s+12?1:0,steer:Math.abs(w)<.06?0:Math.sign(w),handbrake:0})}}"""
SPUL="""()=>{const d=werkstatt.fahrt;let n=0;while(d.phase!=='ziel'&&n<60*180){d.update(1/60);n++}return {phase:d.phase,zeit:d.zeit,rekord:d.rekord,geist:d.geist?.length||0}}"""
def beispiel(g):
    g.click('[data-a=beispiel]');g.wait_for_function("werkstatt.karte.name==='Beispieltisch'&&werkstatt.welt",timeout=60000);g.wait_for_timeout(800)
def schirm(g,x,z): # Tischpunkt → Bildschirm
    return g.evaluate("""async([x,z])=>{const F=await import(performance.getEntriesByType('resource').map(r=>r.name).find(n=>n.includes('/shared/foto.js'))),w=werkstatt.welt,m=F.toImage(w.cal,x,0,z),s=werkstatt.sicht,r=document.querySelector('#stage').getBoundingClientRect();return [r.left+(m[0]-s.x)/s.s,r.top+(m[1]-s.y)/s.s]}""",[x,z])
def umfahre(g,x,z,r):
    import math
    p=[schirm(g,x+r*math.cos(a/12*6.283),z+r*math.sin(a/12*6.283)) for a in range(13)];g.mouse.move(*p[0]);g.mouse.down()
    for q in p[1:]:g.mouse.move(*q,steps=3)
    g.mouse.up();g.wait_for_timeout(250)
FREI="""()=>{const d=werkstatt.fahrt,o=d.update.bind(d);d.update=(dt,i)=>{const c=d.car,t=d.welt.frei.tore[d.lauf.naechstes],v=Math.hypot(c.vx,c.vz)/d.params.tempo;let w=Math.atan2(-(t.z-c.z),t.x-c.x)-(v>12?Math.atan2(-c.vz,c.vx):c.yaw);w=Math.atan2(Math.sin(w),Math.cos(w));o(dt,{throttle:v<34?1:0,brake:Math.abs(w)>1&&v>26?1:0,steer:Math.max(-1,Math.min(1,w/.5)),handbrake:0})}}"""
def frei(g): # freie Strecke: Tore antippen, Checkpoint einfügen, fahren
    beispiel(g);g.click('.tabs [data-tab=strecke]');g.click('[data-frei="1"]');g.wait_for_timeout(200)
    for x,z in [(-60,40),(70,-35)]:g.mouse.click(*schirm(g,x,z));g.wait_for_timeout(250)
    pruef('Start und Ziel getippt',g.evaluate('werkstatt.karte.linie.length')==2 and not g.evaluate('werkstatt.karte.rund'))
    for x,z in [(-60,-35),(15,-35)]:g.mouse.click(*schirm(g,x,z));g.wait_for_timeout(250)
    r=g.evaluate("()=>werkstatt.welt.frei.tore.map(t=>[Math.round(t.x),Math.round(t.z)])");pruef('Checkpoints liegen dazwischen',len(r)==4 and r[0][0]<-50 and r[3][0]>60 and r[1][1]<-25,r);foto(g,'f1-tore')
    g.mouse.click(*schirm(g,15,-35));g.wait_for_timeout(250);pruef('Tor gewählt',g.locator('[data-s=tdreh]').count()==1);g.evaluate("()=>{const i=document.querySelector('[data-s=tdreh]');i.value=30;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))}");g.wait_for_timeout(300);pruef('Tor gedreht',g.evaluate('werkstatt.karte.tore[2][0]')==30);foto(g,'f2-gewaehlt')
    g.click('#drive');g.wait_for_timeout(500);g.evaluate(FREI);g.evaluate("()=>{const d=werkstatt.fahrt;while(d.phase!=='los')d.update(1/60);for(let i=0;i<70;i++)d.update(1/60)}");g.wait_for_timeout(300);foto(g,'f3-fahrt');q=g.evaluate(SPUL);pruef('Vom Start durch alle Tore ins Ziel',q['phase']=='ziel' and q['zeit']<30,f"{q['zeit']:.1f} s");pruef('Bestzeit mit Geist',q['rekord'] and q['geist']>40);g.wait_for_timeout(300);foto(g,'f4-ziel')
    g.keyboard.press('Escape');g.click('[data-p=ende]');g.wait_for_timeout(500);g.click('[data-a=speichern]');g.wait_for_function("document.querySelector('#toast').textContent.includes('gespeichert')");k=g.evaluate("()=>JSON.parse(localStorage['tischdrift.strecken'])[0]");pruef('Gespeichert mit Toren',k.get('frei') is True and len(k['tore'])==4)
    g.click('[data-frei="0"]');g.wait_for_timeout(400);pruef('Zurück zur Strecke mit Linien',g.evaluate("()=>!werkstatt.karte.frei&&!!werkstatt.welt.kurve"))
def ablauf(g):
    foto(g,'1-leer');beispiel(g);k=g.evaluate('werkstatt.welt.k');pruef('Beispieltisch vermessen',abs(k-1)<.02,f'k={k:.3f}');foto(g,'2-dinge')
    g.click('[data-w=umfahren]')
    for x,z,r in [(-20,-6,9),(30,14,9),(0,28,7)]:umfahre(g,x,z,r)
    n=g.evaluate('werkstatt.karte.dinge.length');pruef('Dinge umfahren',n==3,f'{n} von 3');foto(g,'3-umfahren')
    g.click('.tabs [data-tab=strecke]');g.click('[data-a=vorschlag]');g.wait_for_function('werkstatt.karte.linie.length>0&&werkstatt.welt.kurve',timeout=60000);g.wait_for_timeout(500);L=g.evaluate('werkstatt.welt.kurve.laenge');pruef('Strecke vorgeschlagen',L>150,f'{L:.0f} cm');foto(g,'4-strecke')
    g.click('#undo');pruef('Rückgängig',g.evaluate('werkstatt.karte.linie.length')==0);g.click('#redo');g.wait_for_timeout(300);pruef('Wiederholen',g.evaluate('werkstatt.karte.linie.length')>0)
    g.click('#drive');g.wait_for_timeout(500);foto(g,'5-start');g.evaluate(BOT);r=g.evaluate(SPUL);pruef('Rennen bis ins Ziel',r['phase']=='ziel' and r['rekord'],f"{r['zeit']:.1f} s, Geist {r['geist']} Punkte");g.wait_for_timeout(500);foto(g,'6-ziel')
    v=g.evaluate("""()=>{const f=werkstatt.fahrt,v=f.sicht,[W,H]=f.masse;return v.x>=-1&&v.y>=-1&&v.x+v.w<=W+1&&v.y+v.h<=H+1}""");pruef('Ausschnitt bleibt im Foto',v)
    g.keyboard.press('Escape');g.click('[data-p=ende]');g.wait_for_timeout(600);g.click('[data-a=speichern]');g.wait_for_function("document.querySelector('#toast').textContent.includes('gespeichert')",timeout=30000)
    ids=g.evaluate('()=>{const l=JSON.parse(localStorage["tischdrift.strecken"]);return [l.length,l[0].id,werkstatt.karte.id]}');pruef('Strecke hat eine eigene Kennung',ids[0]==1 and ids[1]==ids[2] and bool(ids[1]),str(ids))
    g.reload();g.wait_for_function('window.werkstatt');g.wait_for_timeout(2000);pruef('Nach dem Neuladen noch da',g.evaluate("werkstatt.karte.name==='Beispieltisch'&&werkstatt.karte.dinge.length===3&&!!werkstatt.welt?.kurve"));foto(g,'7-neu-geladen')
def geraete():
    from playwright.sync_api import sync_playwright
    name,pin=os.environ['KONTO'].split(':')
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
        def dev():
            c=b.new_context(viewport={'width':1300,'height':820});c.route('**/*supabase.co/**',ui.rt);g=c.new_page();g.on('pageerror',lambda e:print('ERR',e));g.goto(ui.U+'strecken.html');g.wait_for_function('window.werkstatt');g.wait_for_timeout(1200);return g
        def rein(g):
            g.click('.cloud');g.fill('#kname',name);g.fill('#kpin',pin);g.click('#konto .p');g.wait_for_selector('#konto [data-k=leave],#konto .err',timeout=30000)
            if g.query_selector('#konto [data-new].p'):g.click('#konto [data-new]')
            g.wait_for_selector('#konto [data-k=leave]',timeout=30000);da(g);g.click('#dclose')
        def da(g):g.wait_for_function("document.querySelector('.cloud').textContent==='Online gespeichert'",timeout=60000)
        A=dev();rein(A);beispiel(A);A.fill('#name','Probe');A.keyboard.press('Enter');A.click('.tabs [data-tab=strecke]');A.click('[data-a=vorschlag]');A.wait_for_function('werkstatt.karte.linie.length>0&&werkstatt.welt.kurve',timeout=60000);A.wait_for_timeout(500);A.click('[data-a=speichern]');A.wait_for_timeout(2500);da(A);nameA=A.evaluate('werkstatt.karte.name');A.wait_for_timeout(500)
        B=dev();rein(B);B.click('#garage');B.wait_for_timeout(300);foto(B,'8-zweites-geraet');B.click(f'.carc:has-text("{nameA}") >> nth=0 >> button >> nth=0');B.wait_for_function("n=>werkstatt.karte.name===n&&!!werkstatt.welt?.kurve",arg=nameA,timeout=60000);B.wait_for_timeout(800);foto(B,'9-geoeffnet')
        gl=[g.evaluate("JSON.stringify([werkstatt.karte.linie,werkstatt.karte.foto.id])") for g in (A,B)];pruef('Zweites Gerät zeigt dieselbe Strecke samt Foto',gl[0]==gl[1],nameA)
        # Neu gespeichert ohne Strecke daneben: Foto fehlt online und wird nachgeladen
        A.click('#garage');A.click(f'.carc:has-text("{nameA}") .del');A.click('#dclose');A.wait_for_timeout(2500);da(A);A.click('.tabs [data-tab=strecke]');A.click('[data-a=speichern]');A.wait_for_timeout(3000);da(A);A.wait_for_timeout(500)
        C=dev();rein(C);C.click('#garage');C.click(f'.carc:has-text("{nameA}") >> nth=0 >> button >> nth=0');C.wait_for_function("n=>werkstatt.karte.name===n&&!!werkstatt.welt?.kurve",arg=nameA,timeout=60000);pruef('Gelöscht und neu gespeichert, Foto ist wieder da',True)
        B.reload();B.wait_for_function('window.werkstatt');da(B);B.wait_for_timeout(500)
        B.click('#garage');B.click(f'.carc:has-text("{nameA}") .del');B.click('#dclose');B.wait_for_timeout(2500);da(B);A.reload();A.wait_for_function('window.werkstatt');da(A);A.wait_for_timeout(500);pruef('Gelöscht auf beiden',not A.evaluate("n=>JSON.parse(localStorage['tischdrift.strecken']||'[]').some(s=>s.name===n)",nameA))
        b.close()
if __name__=='__main__':
    for f in (ablauf,frei):
        if os.environ.get('NUR','') in ('',f.__name__):ui.go(f,1400,860,False,'strecken.html')
    if os.environ.get('KONTO'):geraete()
    print(f'{gut} von {gut+schlecht} Prüfungen bestanden');sys.exit(schlecht>0)
