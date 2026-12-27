# Das Spiel mit zwei Browsern: Raum öffnen, per Link beitreten, Rennen, Ergebnis, Revanche, Streckenwechsel, Abbruch.
# Datenbank und Live-Kanal laufen hier lokal (datenbank.mjs, siehe dort), die Verzögerung der Leitung ist einstellbar.
# Aufruf: python3 games/tischdrift/tools/tests/spiel.py [Ordner für Bilder]     Mit HANDY=1 fährt der Gast in Handygröße.
import sys,os,json,time,subprocess,pathlib,urllib.request;sys.path.insert(0,__file__.rsplit('/',1)[0])
import helfer as ui
from playwright.sync_api import sync_playwright
BILD=sys.argv[1] if len(sys.argv)>1 else '';PORT=8765;VERZ=.06;gut=schlecht=0
def pruef(n,ok,t=''):
    global gut,schlecht;gut+=bool(ok);schlecht+=not ok;print('  ok  ' if ok else 'FEHLER',n,t,flush=True)
class Hub: # Live-Kanal wie Supabase Realtime, verteilt Nachrichten mit Verzögerung
    def __init__(s):s.enden=[];s.post=[];s.zahl=0;s.zu=False
    def an(s,ws): # Kanal eines Geräts
        if s.zu:return ws.close(code=3001,reason='Test')
        e={'ws':ws,'topic':None};s.enden.append(e);ws.on_message(lambda m:s.nachricht(e,m));ws.on_close(lambda *a:s.enden.remove(e) if e in s.enden else None)
    def nachricht(s,e,m):
        j,r,t,ev,d=json.loads(m)
        if ev=='phx_join':e['topic']=t;e['ws'].send(json.dumps([j,r,t,'phx_reply',{'status':'ok','response':{}}]))
        elif ev=='heartbeat':e['ws'].send(json.dumps([None,r,'phoenix','phx_reply',{'status':'ok','response':{}}]))
        elif ev=='broadcast':
            s.zahl+=1
            for o in s.enden:
                if o is not e and o['topic']==t:s.post.append((time.time()+VERZ,o,json.dumps([None,None,t,'broadcast',d])))
    def trage(s):
        n=time.time();da=[p for p in s.post if p[0]<=n];s.post=[p for p in s.post if p[0]>n]
        for _,o,m in da:
            if o in s.enden:
                try:o['ws'].send(m)
                except Exception:pass
    def trenne(s):
        for e in list(s.enden):
            s.enden.remove(e);e['ws'].close(code=3001,reason='Test')
hub=Hub()
def rest(route):
    q=route.request
    if q.method=='OPTIONS':return route.fulfill(status=204,headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'})
    try:r=urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{PORT}/rpc/{q.url.rsplit('/',1)[1]}",data=(q.post_data or '{}').encode(),method='POST'),timeout=60);c,b=r.status,r.read()
    except urllib.error.HTTPError as e:c,b=e.code,e.read();print('SQL',q.url.rsplit('/',1)[1],b[:200])
    route.fulfill(status=c,headers={'access-control-allow-origin':'*','content-type':'application/json'},body=b)
def warte(seiten,ms):
    e=time.time()+ms/1000
    while time.time()<e:
        hub.trage()
        for g in seiten:g.wait_for_timeout(8)
def bis(seiten,g,js,ms=30000,arg=None):
    e=time.time()+ms/1000
    while time.time()<e:
        warte(seiten,60)
        try:
            if g.evaluate(js,arg):return True
        except Exception as x:
            if 'navigation' not in str(x):raise
    return False
BOT=open(__file__.rsplit('/',1)[0]+'/strecken.py').read().split('BOT="""')[1].split('"""')[0].replace('werkstatt.fahrt','spiel.fahrt')
def geraet(b,url,handy=False,name='',warte='window.spiel',**k):
    c=b.new_context(viewport={'width':390,'height':844} if handy else {'width':900,'height':560},has_touch=handy,is_mobile=handy,**k);c.route('**/rest/v1/rpc/**',rest);c.route_web_socket('**/realtime/v1/websocket**',hub.an)
    g=c.new_page();g.on('pageerror',lambda e:print('ERR',name,e));g.on('console',lambda m:m.type=='error' and print('LOG',name,m.text[:300]));g.goto(url);g.wait_for_function(warte,timeout=60000)
    if name:g.evaluate("n=>{localStorage['tischdrift.fahrer']=JSON.stringify(n)}",name)
    return g
def foto(g,n):
    if BILD:g.screenshot(path=f'{BILD}/{n}.png')
Z="""()=>{const r=spiel.raum,q=r?.rennen;return {steht:r?.steht,gegner:r?.gegner?.name,klar:r?.startklar,rtt:r?.rtt,laeuft:q?.laeuft,t:r?.rennzeit,meine:q?.meine,seine:q?.seine,sieger:q?.sieger,stand:r?.stand,phase:spiel.fahrt.phase,aktiv:spiel.run.active}}"""
def ablauf(b):
    U=ui.U.replace('/werkstatt/','/');A=geraet(b,U,name='Noah');A.reload();A.wait_for_function('window.spiel');S=[A];warte(S,1500);foto(A,'1-start')
    A.click('[data-a=rennen]');A.click('[data-strecke=kaffeepause]');pruef('Strecke geladen',bis(S,A,"()=>spiel.ansicht==='strecke'"));warte(S,500);foto(A,'2-strecke')
    A.click('[data-a=weniger]');A.click('[data-a=weniger]');A.click('[data-a=einladen]');pruef('Raum offen',bis(S,A,"()=>spiel.raum?.steht&&spiel.raum.geladen===1"));warte(S,400);foto(A,'3-raum');code=A.evaluate('spiel.raum.code')
    B=geraet(b,U,handy=bool(os.environ.get('HANDY')),name='Max');B.goto(U+'?r='+code);B.wait_for_function('window.spiel');S=[A,B];pruef('Gast tritt über den Link bei',bis(S,B,"()=>spiel.raum?.gegner?.name==='Noah'"),code);pruef('Beide bereit',bis(S,A,'()=>spiel.raum.startklar'));warte(S,1200);foto(A,'4-bereit');foto(B,'5-gast')
    C=geraet(b,U+'?r='+code);pruef('Dritter bleibt draußen',bis([A,B,C],C,"()=>document.querySelector('#toast').textContent.includes('schon zwei')",8000));C.context.close()
    MALE="()=>{spiel.renderer.render=window.malen}";STILL="()=>{window.malen??=spiel.renderer.render;spiel.renderer.render=()=>{}}"
    for g in S:g.evaluate(STILL)
    warte(S,5000);A.click('[data-a=los]');pruef('Start auf beiden',bis(S,B,'()=>spiel.run.active&&spiel.raum.rennen.laeuft'));a,c=A.evaluate(Z),B.evaluate(Z);pruef('Countdown',a['phase']=='bereit' and c['phase']=='bereit' and a['t']<0);warte(S,700)
    t=[g.evaluate("()=>[performance.timeOrigin+performance.now(),spiel.raum.rennzeit]") for g in S];pruef('Rennuhren gleich',abs((t[1][0]-t[0][0])/1000-(t[1][1]-t[0][1]))<.03,f"{((t[1][0]-t[0][0])/1000-(t[1][1]-t[0][1]))*1000:.0f} ms")
    for g in S:g.evaluate(MALE)
    warte(S,300);foto(A,'6-countdown')
    for g in S:g.evaluate(BOT)
    n0=hub.zahl;pruef('Rennen läuft',bis(S,A,"()=>spiel.fahrt.phase==='los'"));t0=time.time();warte(S,2500);foto(A,'7-rennen');foto(B,'8-rennen-gast')
    # Zeigt jeder das andere Auto dort, wo es wirklich ist? Beide schreiben je Bild mit, verglichen wird zur selben Rennzeit
    for g in S:g.evaluate("()=>{const f=spiel.fahrt,o=f.update.bind(f);window.spur=[];f.update=(d,i)=>{o(d,i);const p=f.anderer?.modell.group.position;if(p&&!f.fall)window.spur.push([f.duell.uhr(),f.car.x,f.car.z,p.x,p.z])}}")
    for g in S:g.evaluate(STILL) # ohne Zeichnen laufen beide Testbrowser flüssig
    warte(S,6000);sp=[g.evaluate('window.spur') for g in S];f=[]
    for m,o in ((sp[0],sp[1]),(sp[1],sp[0])):
        for t,_,_,x,z in m:
            i=next((i for i in range(1,len(o)) if o[i][0]>=t>=o[i-1][0]),None)
            if i:u=(t-o[i-1][0])/max(1e-6,o[i][0]-o[i-1][0]);f.append(((o[i-1][1]+(o[i][1]-o[i-1][1])*u-x)**2+(o[i-1][2]+(o[i][2]-o[i-1][2])*u-z)**2)**.5)
    f.sort();pruef('Das andere Auto steht am richtigen Platz',f[len(f)//2]<3,f'Mitte {f[len(f)//2]:.1f} cm, 90 % unter {f[len(f)*9//10]:.1f} cm bei {len(sp[0])/6:.0f} Bildern je Sekunde');pruef('Meldungen je Sekunde',(hub.zahl-n0)/(time.time()-t0)<24,f'{(hub.zahl-n0)/(time.time()-t0):.1f} von beiden zusammen')
    pruef('Beide im Ziel',bis(S,A,"()=>spiel.raum.rennen.meine&&spiel.raum.rennen.seine",90000) and bis(S,B,"()=>spiel.raum.rennen.seine&&!spiel.raum.rennen.laeuft",20000));warte(S,500);a,c=A.evaluate(Z),B.evaluate(Z);foto(A,'9-ergebnis');foto(B,'10-ergebnis-gast')
    pruef('Zeiten und Sieger stimmen überein',a['meine']==c['seine'] and a['seine']==c['meine'] and {a['sieger'],c['sieger']}=={'ich','er'} and a['stand']==c['stand'],f"{a['meine']} / {a['seine']} ms, Stand {a['stand']}")
    for g in S:g.evaluate(MALE)
    B.click('[data-e=noch]');warte(S,400);A.click('[data-e=noch]');pruef('Revanche',bis(S,B,"()=>spiel.fahrt.phase==='bereit'&&spiel.raum.rennen.laeuft"))
    pruef('Zweites Rennen',bis(S,A,"()=>spiel.fahrt.phase==='los'"));hub.trenne();warte(S,300);pruef('Leitung kommt nach einem Abbruch wieder',bis(S,A,'()=>spiel.raum.steht') and bis(S,B,'()=>spiel.raum.steht'));warte(S,800);pruef('Meldungen laufen weiter',B.evaluate('spiel.fahrt.anderer.g.da'))
    B.evaluate('spiel.run.ende()');warte(S,600);pruef('Gast gibt auf und ist wieder im Raum',B.evaluate("()=>!spiel.run.active&&spiel.ansicht==='raum'") and A.evaluate("()=>spiel.raum.rennen.erAuf"));A.evaluate('spiel.run.ende()');warte(S,800)
    A.click('[data-a=andere]');A.click('#dinhalt [data-strecke=feierabend]');pruef('Strecke gewechselt, Gast lädt nach',bis(S,B,"()=>spiel.karte?.name==='Feierabend'&&spiel.raum.geladen===spiel.raum.v") and bis(S,A,'()=>spiel.raum.startklar'));warte(S,500);foto(B,'11-neue-strecke');print('      ',A.evaluate(Z),A.evaluate('[spiel.raum.v,spiel.raum.geladen,spiel.raum.gegner?.v]'),B.evaluate('[spiel.raum.v,spiel.raum.geladen,spiel.karte?.name]'))
    B.reload();B.wait_for_function('window.spiel');pruef('Gast lädt die Seite neu und kommt zurück',bis(S,A,'()=>spiel.raum.startklar') and bis(S,B,"()=>spiel.raum?.gegner?.name==='Noah'"))
    B.click('[data-a=raus]');pruef('Gast geht',bis(S,A,'()=>!spiel.raum.gegner'));warte(S,500);B.click('#leiste [data-n=freund]');B.fill('#code',code.lower());B.click('#rein button');pruef('und kommt mit dem Code wieder',bis(S,A,"()=>spiel.raum.gegner?.name==='Max'"));A.click('[data-a=raus]');pruef('Gastgeber schließt, Gast ist wieder am Anfang',bis(S,B,"()=>spiel.ansicht==='start'&&!spiel.raum"))
    A.click('[data-a=rennen]');A.click('[data-strecke=kaffeepause]');bis(S,A,"()=>spiel.ansicht==='strecke'");A.click('[data-a=allein]');A.evaluate(BOT);A.evaluate("()=>{const d=spiel.fahrt;let n=0;while(d.phase!=='ziel'&&n++<60*180)d.update(1/60)}");warte(S,300);pruef('Allein fahren mit Bestzeit',A.evaluate("()=>spiel.fahrt.phase==='ziel'&&spiel.fahrt.rekord"));foto(A,'12-allein');A.evaluate('spiel.run.ende()');warte(S,500);pruef('Bestzeit steht in der Anzeige',' s' in A.inner_text('.medaillen b'))
def eigene(b): # Eigene Strecke aus der Werkstatt: speichern, anmelden, einladen, der Gast bekommt Foto und Strecke
    A=geraet(b,ui.U+'strecken.html',warte='window.werkstatt',name='Noah');S=[A];A.click('[data-a=beispiel]');bis(S,A,"()=>werkstatt.karte.name==='Beispieltisch'&&!!werkstatt.welt",60000);A.fill('#name','Büro');A.keyboard.press('Enter');A.click('.tabs [data-tab=strecke]');A.click('[data-a=vorschlag]');bis(S,A,'()=>werkstatt.karte.linie.length>0&&!!werkstatt.welt.kurve',60000);warte(S,400);A.click('[data-a=einladen]')
    pruef('Aus der Werkstatt direkt ins Spiel',bis(S,A,"()=>window.spiel?.ansicht==='strecke'&&spiel.karte.name==='Büro'",40000));A.click('[data-a=einladen]');pruef('Ohne Konto kommt die Anmeldung',bis(S,A,"()=>document.querySelector('#kdlg').open"));A.fill('#kname','Noah');A.fill('#kpin','2468');A.click('#konto [data-new]');pruef('Konto angelegt',bis(S,A,"()=>!!document.querySelector('#konto [data-k=leave]')"));warte(S,2500);foto(A,'20-konto');A.click('#kclose')
    A.click('[data-a=einladen]');pruef('Raum mit eigener Strecke',bis(S,A,'()=>spiel.raum?.steht&&spiel.raum.geladen===1'));code=A.evaluate('spiel.raum.code');B=geraet(b,ui.U.replace('/werkstatt/','/')+'?r='+code,handy=True);S=[A,B];pruef('Gast ohne Konto bekommt Strecke und Foto',bis(S,A,'()=>spiel.raum.startklar') and B.evaluate("()=>spiel.karte.name")=='Büro');warte(S,900);foto(B,'21-gast-eigene')
    x=[g.evaluate("()=>{const i=spiel.fahrt.tex.image,c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d');x.drawImage(i,0,0,8,8);return [i.width,i.height,...x.getImageData(0,0,8,8).data]}") for g in S];pruef('Gleiches Bild auf beiden',max(abs(a-b) for a,b in zip(*x))<9,f'{x[1][0]} × {x[1][1]}')
    B.fill('#fname','<b>Max</b>');B.keyboard.press('Enter');pruef('Name kommt an und bleibt Text',bis(S,A,"()=>document.querySelector('.fahrer .n')?.textContent==='<b>Max</b>'"));B.click('[data-a=auto]');B.click('[data-auto="3"]');n=B.evaluate("()=>spiel.fahrt.spec.name");pruef('Autowechsel kommt an',bis(S,A,'n=>spiel.raum.gegner.auto.name===n&&spiel.fahrt.anderer',arg=n),n);A.click('[data-a=raus]');bis(S,B,'()=>!spiel.raum');A.context.close();B.context.close()
SOLO="()=>{const d=spiel.fahrt;let n=0;while(d.phase!=='ziel'&&n++<60*180)d.update(1/60);return d.zeit}"
def zeitfahren(b): # Strecke teilen, jeder fährt für sich, gemeinsame Rangliste, gegen den Geist des anderen
    A=geraet(b,ui.U+'strecken.html',warte='window.werkstatt',name='Noah');S=[A];A.click('[data-a=beispiel]');bis(S,A,"()=>werkstatt.karte.name==='Beispieltisch'&&!!werkstatt.welt",60000);A.fill('#name','Küche');A.keyboard.press('Enter');A.click('.tabs [data-tab=strecke]');A.click('[data-a=vorschlag]');bis(S,A,'()=>werkstatt.karte.linie.length>0&&!!werkstatt.welt.kurve',60000);warte(S,400);A.click('[data-a=einladen]');bis(S,A,"()=>window.spiel?.ansicht==='strecke'",40000);warte(S,400)
    A.click('[data-k=rang] summary');A.click('[data-a=strecketeilen]');bis(S,A,"()=>document.querySelector('#kdlg').open");A.fill('#kname','Noah R');A.fill('#kpin','2468');A.click('#konto [data-new]');bis(S,A,"()=>!!document.querySelector('#konto [data-k=leave]')");warte(S,2500);A.click('#kclose');A.click('[data-a=strecketeilen]');pruef('Eigene Strecke geteilt',bis(S,A,"()=>!!document.querySelector('.code6')"));code=A.inner_text('.code6').replace('\n','').replace(' ','')
    A.click('[data-a=allein]');A.evaluate(BOT);ta=A.evaluate(SOLO);pruef('Zeit steht in der Rangliste',bis(S,A,"()=>/Platz 1 von 1/.test(document.querySelector('#fertig').textContent)"),f'{ta:.2f} s');foto(A,'30-ziel');A.evaluate('spiel.run.ende()');pruef('Liste zeigt den eigenen Eintrag',bis(S,A,"()=>document.querySelector('.rang li.ich')?.textContent.includes('Noah')"));foto(A,'31-rangliste')
    B=geraet(b,ui.U.replace('/werkstatt/','/')+'?t='+code,handy=True);S=[A,B];pruef('Freund öffnet den Link ohne Konto',bis(S,B,"()=>spiel.ansicht==='strecke'&&spiel.karte.name==='Küche'&&!!document.querySelector('.rang li')"),code);warte(S,500);foto(B,'32-freund');B.click('[data-k=rang] summary');B.fill('#fname','<i>Max</i>');B.click('#name-rein button');warte(S,600)
    B.click('.rang li button');pruef('Gegen den Geist',bis(S,B,"()=>spiel.run.active&&spiel.fahrt.jagd?.name==='Noah'&&!!spiel.fahrt.geistModell"));B.evaluate(BOT.replace('Math.min(75','Math.min(45'));bis(S,B,"()=>spiel.fahrt.phase==='los'");warte(S,1200);foto(B,'33-geist');tb=B.evaluate(SOLO);pruef('Freund steht auf Platz 2',bis(S,B,"()=>/Platz 2 von 2/.test(document.querySelector('#fertig').textContent)"),f'{tb:.2f} s');foto(B,'34-ziel-freund')
    B.tap('[data-f=neu]');pruef('Noch einmal per Tippen',bis(S,B,"()=>spiel.fahrt.phase==='bereit'"));B.evaluate('spiel.run.ende()');warte(S,600);x=B.evaluate("()=>[...document.querySelectorAll('.rang li span')].map(e=>e.textContent)");pruef('Beide in der Liste, Name bleibt Text',x==['Noah','<i>Max</i>'],str(x));A.click('#back');A.click('[data-strecke]');pruef('Noah sieht den Freund',bis(S,A,"()=>document.querySelectorAll('.rang li').length===2"))
    B.tap('#back');pruef('Strecke liegt beim Freund in der Liste',bis(S,B,"()=>[...document.querySelectorAll('.strecken small')].some(e=>e.textContent.includes('von Noah R'))"));foto(B,'35-start-freund');B.reload();B.wait_for_function('window.spiel');B.tap('[data-a=rennen]');B.tap('[data-strecke^=f-]');bis(S,B,"()=>spiel.ansicht==='strecke'");B.tap('[data-a=einladen]');pruef('Freund öffnet einen Raum mit der geteilten Strecke',bis(S,B,'()=>spiel.raum?.steht&&spiel.raum.geladen===1'));A.click('#back');A.click('#back');A.click('#leiste [data-n=freund]');A.fill('#code',B.evaluate('spiel.raum.code'));A.click('#rein button');pruef('Noah fährt dort mit',bis(S,B,'()=>spiel.raum.startklar'))
    B.click('[data-a=raus]');bis(S,A,'()=>!spiel.raum');A.click('[data-a=rennen]');A.click('[data-strecke=kaffeepause]');bis(S,A,"()=>spiel.ansicht==='strecke'");pruef('Rangliste der eingebauten Strecke',bis(S,A,"()=>/Fahr die erste|Tipp auf/.test(document.querySelector('.rang').textContent)"));pruef('Zurück-Taste',A.evaluate("()=>zurueckTaste()&&spiel.ansicht==='strecken'&&zurueckTaste()&&spiel.ansicht==='start'&&!zurueckTaste()"));A.context.close();B.context.close()
DRIFTER="""()=>{const d=spiel.fahrt,o=d.update.bind(d);let hb=0;d.update=(dt,i)=>{const c=d.car,K=d.welt.kurve,L=d.lauf,N=K.p.length,g=j=>K.p[((L.i+Math.round(j))%N+N)%N],v=Math.hypot(c.vx,c.vz)/d.params.tempo||1,T=.05,px=c.x+c.vx*T,pz=c.z+c.vz*T,v0=v*T,z=g(v0+7+v*.3),fa=v>12?Math.atan2(-c.vz,c.vx)+c.path*T:c.yaw;let e=Math.atan2(-(z.z-pz),z.x-px)-fa;e=Math.atan2(Math.sin(e),Math.cos(e));let kr=0,kn=0;for(let q=2;q<8+v*.45;q++)kr=Math.max(kr,Math.abs(g(v0+q).k));for(let q=3;q<8+v*.12;q++)kn+=g(v0+q).k;kn=Math.abs(kn/(5+v*.12));hb=v>24&&(hb?kn>.02||Math.abs(e)>.25:kn>.035&&Math.abs(e)>.1)?1:0;const vz=17*Math.sqrt(1/(kr+.012));o(dt,{throttle:v<vz?1:0,brake:v>vz*1.3?1:0,steer:Math.abs(e)<.06?0:Math.sign(e),handbrake:hb})}}""" # hält in Kurven die Drift-Taste
def drift(b): # Drift-Modus: allein mit eigener Rangliste, dann zu zweit, wer zuerst die Punkte hat
    U=ui.U.replace('/werkstatt/','/');A=geraet(b,U,handy=True,name='Noah');A.reload();A.wait_for_function('window.spiel');S=[A];A.tap('[data-a=drift]');A.tap('[data-strecke=kaffeepause]');bis(S,A,"()=>spiel.ansicht==='strecke'&&!!document.querySelector('.rang')");A.tap('[data-a=weniger]');warte(S,900);pruef('Drift-Modus gewählt',A.evaluate('spiel.karte.drift')==3000 and 'Zeit bis 3.000 Driftpunkte' in A.text_content('.rang'));foto(A,'40-drift-wahl')
    A.tap('[data-a=allein]');A.evaluate(DRIFTER);t=A.evaluate("()=>{const d=spiel.fahrt;let n=0;while(d.phase!=='ziel'&&n++<60*400)d.update(1/60);return [d.zeit,d.punkte.stand]}");pruef('Allein bis 3.000 Punkte',t[1]==3000,f'{t[0]:.1f} s');pruef('Eigene Rangliste für den Drift-Modus',bis(S,A,"()=>/bis 3.000 Driftpunkte[^]*Platz 1 von 1/.test(document.querySelector('#fertig').textContent)"));foto(A,'41-drift-ziel');A.evaluate('spiel.run.ende()');warte(S,900);A.tap('#back');A.tap('#back');A.tap('[data-a=rennen]');A.tap('[data-strecke=kaffeepause]');pruef('Rennen hat eine andere Liste',bis(S,A,"()=>/Noch keine Zeit/.test(document.querySelector('.rang').textContent)"));A.tap('#back');A.tap('#back');A.tap('[data-a=drift]');A.tap('[data-strecke=kaffeepause]');pruef('Zurück im Drift-Modus steht die Zeit noch da',bis(S,A,"()=>document.querySelector('.rang li.ich')&&spiel.karte.drift===3000"))
    A.tap('[data-a=einladen]');bis(S,A,'()=>spiel.raum?.steht&&spiel.raum.geladen===1');B=geraet(b,U+'?r='+A.evaluate('spiel.raum.code'),name='Max');S=[A,B];pruef('Gast sieht den Drift-Modus',bis(S,A,'()=>spiel.raum.startklar') and B.evaluate('spiel.karte.drift')==3000 and 'Wer zuerst 3.000 Punkte hat' in B.inner_text('#panel'));foto(B,'42-gast')
    A.tap('[data-a=mehr]');pruef('Neues Ziel kommt beim Gast an',bis(S,B,'()=>spiel.karte?.drift===5000&&spiel.raum.geladen===spiel.raum.v') and bis(S,A,'()=>spiel.raum.startklar'));A.tap('[data-a=weniger]');bis(S,B,'()=>spiel.karte?.drift===3000&&spiel.raum.geladen===spiel.raum.v');bis(S,A,'()=>spiel.raum.startklar');warte(S,600)
    A.tap('[data-a=los]');pruef('Start auf beiden',bis(S,B,'()=>spiel.run.active&&spiel.raum.rennen.laeuft'));A.evaluate(DRIFTER);B.evaluate(DRIFTER.replace('hb=v>24&&(','hb=v>24&&c.x<-20&&('));bis(S,A,"()=>spiel.fahrt.phase==='los'");warte(S,9000);foto(A,'43-drift-duell');foto(B,'44-drift-duell-gast')
    for g in S:g.evaluate("()=>{spiel.renderer.render=()=>{}}")
    pruef('Punkte des anderen kommen an',bis(S,B,"()=>spiel.fahrt.anderer.punkte>100",40000),str(B.evaluate('spiel.fahrt.anderer.punkte')));pruef('Schluss auf beiden',bis(S,B,"()=>spiel.raum.rennen.sieger&&spiel.fahrt.phase==='ziel'",200000) and bis(S,A,"()=>!!spiel.raum.rennen.sieger",5000));a,c=A.evaluate(Z),B.evaluate(Z);warte(S,300);pruef('Sieger einig',a['sieger']=='ich' and c['sieger']=='er' and a['stand']==c['stand']==[1,0],f"{a['meine']} ms, {A.inner_text('#ergebnis h2')} / {B.inner_text('#ergebnis h2')}");x=B.inner_text('#ergebnis ol');pruef('Ergebnis nennt Punkte','3.000 Punkte' in x,x.replace(chr(10),' '));foto(A,'45-drift-ergebnis');foto(B,'46-drift-ergebnis-gast')
    A.tap('[data-e=noch]');B.click('[data-e=noch]');pruef('Revanche',bis(S,B,"()=>spiel.fahrt.phase==='bereit'&&spiel.raum.rennen.laeuft&&spiel.fahrt.punkte.stand===0"));A.context.close();B.context.close()
TORBOT="""()=>{const d=spiel.fahrt,o=d.update.bind(d);d.update=(dt,i)=>{const c=d.car,t=d.welt.frei.tore[d.lauf.naechstes],v=Math.hypot(c.vx,c.vz)/d.params.tempo;let w=Math.atan2(-(t.z-c.z),t.x-c.x)-(v>12?Math.atan2(-c.vz,c.vx):c.yaw);w=Math.atan2(Math.sin(w),Math.cos(w));o(dt,{throttle:v<TEMPO?1:0,brake:Math.abs(w)>1&&v>26?1:0,steer:Math.max(-1,Math.min(1,w/.5)),handbrake:0})}}"""
def tore(b): # Freie Strecke mit Toren zu zweit: der Gast bekommt die Tore, beide fahren, einer gewinnt
    A=geraet(b,ui.U+'strecken.html',warte='window.werkstatt',name='Noah');S=[A];A.click('[data-a=beispiel]');bis(S,A,"()=>werkstatt.karte.name==='Beispieltisch'&&!!werkstatt.welt",60000);A.fill('#name','Tore');A.keyboard.press('Enter');A.click('.tabs [data-tab=strecke]');A.click('[data-frei="1"]');A.click('[data-a=vorschlag]');bis(S,A,'()=>werkstatt.karte.linie.length>2&&!!werkstatt.welt.frei',60000);n=A.evaluate('werkstatt.karte.linie.length');pruef('Tore vorgeschlagen',3<=n<=9 and not A.evaluate('werkstatt.welt.engen.length'),n);warte(S,400);foto(A,'50-tore-werkstatt');A.click('[data-a=einladen]')
    pruef('Freie Strecke im Spiel',bis(S,A,"()=>window.spiel?.ansicht==='strecke'&&spiel.karte.frei&&!!spiel.welt?.frei",40000) and bool(A.inner_text('#titel')));warte(S,600);foto(A,'51-tore-spiel');A.click('[data-a=einladen]');bis(S,A,"()=>document.querySelector('#kdlg').open");A.fill('#kname','Noah T');A.fill('#kpin','2468');A.click('#konto [data-new]');bis(S,A,"()=>!!document.querySelector('#konto [data-k=leave]')");warte(S,2500);A.click('#kclose');A.click('[data-a=einladen]');bis(S,A,'()=>spiel.raum?.steht&&spiel.raum.geladen===1')
    B=geraet(b,ui.U.replace('/werkstatt/','/')+'?r='+A.evaluate('spiel.raum.code'),handy=True,name='Max');S=[A,B];pruef('Gast hat dieselben Tore',bis(S,A,'()=>spiel.raum.startklar',40000) and A.evaluate('JSON.stringify(spiel.karte.tore)')==B.evaluate('JSON.stringify(spiel.karte.tore)'));A.click('[data-a=los]');bis(S,B,'()=>spiel.run.active&&spiel.raum.rennen.laeuft');A.evaluate(TORBOT.replace('TEMPO','34'));B.evaluate(TORBOT.replace('TEMPO','24'));bis(S,A,"()=>spiel.fahrt.phase==='los'");warte(S,3500);foto(A,'52-tore-duell');foto(B,'53-tore-duell-gast')
    for g in S:g.evaluate("()=>{spiel.renderer.render=()=>{}}")
    pruef('Schluss auf beiden',bis(S,A,"()=>!!spiel.raum.rennen.sieger",120000) and bis(S,B,"()=>!!spiel.raum.rennen.sieger",120000));a,c=A.evaluate(Z),B.evaluate(Z);pruef('Sieger einig',a['sieger']=='ich' and c['sieger']=='er',f"{a['meine']} ms");A.context.close();B.context.close()
def modi(b): # Tandem allein, Medaillen, Wiederholung, Übungsplatz, dann Abhängen zu zweit
    U=ui.U.replace('/werkstatt/','/');A=geraet(b,U,handy=True,name='Noah');A.reload();A.wait_for_function('window.spiel');S=[A];A.tap('[data-a=rennen]');A.tap('[data-strecke=kaffeepause]');bis(S,A,"()=>spiel.ansicht==='strecke'");pruef('Medaillenzeiten kommen',bis(S,A,"()=>document.querySelectorAll('.medaillen .med').length===4",60000),A.inner_text('.medaillen').replace('\n',' '))
    A.tap('#back');A.tap('#back');A.tap('[data-a=drift]');A.tap('[data-strecke=kaffeepause]');A.tap('[data-art=tandem]');A.tap('[data-a=allein]');pruef('Vorfahrer steht vorn',bis(S,A,"()=>spiel.run.active&&!!spiel.fahrt.geistModell?.group.visible&&spiel.fahrt.jagd.name==='Vorfahrer'",60000));A.evaluate(BOT);A.evaluate(SOLO);p=A.evaluate('spiel.fahrt.tandem.stand');pruef('Tandem gewertet',bis(S,A,"()=>document.querySelector('#fertig')?.textContent.includes('%')") and 0<p<=100,f'{p} %');A.tap('[data-f=ende]');warte(S,500);pruef('Bestwert gemerkt',f'{p} %' in A.inner_text('.medaillen b'))
    A.tap('#back');A.tap('#back');A.tap('[data-a=rennen]');A.tap('[data-strecke=kaffeepause]');A.tap('[data-a=allein]');pruef('Rennen ohne Handbremse',A.evaluate("()=>spiel.fahrt.fahrart==='rennen'&&!document.querySelector('.tk.hand').offsetParent"));A.evaluate(BOT);t=A.evaluate(SOLO);pruef('Medaille auf der Zielkarte',bis(S,A,"()=>!!document.querySelector('#fertig .fz .med')"),f"{t:.1f} s, {A.inner_text('#fertig p >> nth=0')}");A.tap('[data-f=film]');pruef('Wiederholung läuft',bis(S,A,"()=>spiel.fahrt.filmLaeuft&&spiel.fahrt.spielt.i>5"));foto(A,'60-film');A.tap('#filmaus');pruef('Karte ist wieder da',bis(S,A,"()=>!document.querySelector('#fertig').hidden&&spiel.fahrt.phase==='ziel'"));A.tap('[data-f=ende]');warte(S,500);A.evaluate('zurueckTaste()');pruef('Medaille auf der Kachel',A.locator('[data-strecke=kaffeepause] .med').count()==1);A.evaluate('zurueckTaste()')
    A.tap('[data-a=drift]');A.tap('[data-a=ueben]');pruef('Übungsplatz',bis(S,A,"()=>spiel.run.drive.uebt&&/Übung 1 von/.test(document.querySelector('#uhr').textContent)"));A.evaluate("()=>{const d=spiel.run.drive,o=d.update.bind(d);d.update=(dt,i)=>{const r=d.lauf2.aufgabe?.ringe?.[d.lauf2.z.n||0]||[60,0],c=d.car,w=Math.atan2(-(r[1]-c.z),r[0]-c.x)-c.yaw;o(dt,{throttle:c.speed<32?1:0,brake:0,handbrake:0,steer:Math.max(-1,Math.min(1,Math.atan2(Math.sin(w),Math.cos(w))*2))})}}");pruef('Erste Übung geschafft',bis(S,A,"()=>JSON.parse(localStorage['tischdrift.uebung']||'0')>=1",60000));foto(A,'61-uebung');A.evaluate("spiel.run.ende()");warte(S,400);pruef('Stand in der Liste','1 von 6' in A.inner_text('#panel'))
    A.tap('#leiste [data-n=freund]');A.tap('[data-strecke=kaffeepause]');pruef('Von „Mit Freund“ direkt in den Raum',bis(S,A,'()=>spiel.raum?.steht&&spiel.raum.geladen===1',60000));A.tap('[data-art=rennen]') if A.evaluate('spiel.karte.drift') else None;A.tap('[data-art=abhaengen]');B=geraet(b,U+'?r='+A.evaluate('spiel.raum.code'),name='Max');S=[A,B];pruef('Gast sieht Abhängen',bis(S,A,"()=>spiel.raum.startklar&&spiel.raum.v>1",40000) and bis(S,B,"()=>spiel.karte?.art==='abhaengen'") and 'Abhängen' in B.inner_text('#panel'));warte(S,500);A.tap('[data-a=los]');bis(S,B,'()=>spiel.run.active&&spiel.raum.rennen.laeuft');A.evaluate(BOT);B.evaluate(BOT.replace('Math.min(75','Math.min(26'));pruef('Erste Runde entschieden, auf beiden gleich',bis(S,A,"()=>spiel.fahrt.ab.er===1&&spiel.fahrt.phase==='bereit'",90000) and bis(S,B,"()=>spiel.fahrt.ab.ich===1",3000));foto(A,'62-abhaengen');foto(B,'63-abhaengen-gast')
    a,c=[g.evaluate("[spiel.fahrt.ab.neu,spiel.fahrt.ab.weg0]") for g in S];pruef('Neustart am selben Ort zur selben Zeit',a==c,a);bis(S,A,"()=>spiel.fahrt.phase==='los'");warte(S,2500);foto(A,'64-abhaengen-los')
    for g in S:g.evaluate("()=>{spiel.renderer.render=()=>{}}")
    pruef('Drei Runden, dann Schluss',bis(S,A,"()=>!!spiel.raum.rennen.sieger",150000) and bis(S,B,"()=>!!spiel.raum.rennen.sieger",6000));a,c=A.evaluate(Z),B.evaluate(Z);warte(S,500);pruef('Sieger einig',a['sieger']=='ich' and c['sieger']=='er' and a['stand']==c['stand']==[1,0],A.inner_text('#ergebnis').replace('\n',' ')[:90]+' | '+B.inner_text('#ergebnis').replace('\n',' ')[:60]);foto(A,'65-abhaengen-ergebnis')
    A.tap('[data-e=noch]');B.click('[data-e=noch]');pruef('Revanche beginnt bei null',bis(S,B,"()=>spiel.fahrt.phase==='bereit'&&spiel.raum.rennen.laeuft&&spiel.fahrt.ab.runden===0"));A.context.close();B.context.close()
def main():
    db=subprocess.Popen(['node',__file__.rsplit('/',1)[0]+'/datenbank.mjs',str(PORT)],stdout=subprocess.PIPE,text=True);print(db.stdout.readline().strip())
    try:
        with sync_playwright() as p:
            b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows']);[f(b) for f in (drift,ablauf,eigene,zeitfahren,tore,modi) if not os.environ.get('NUR') or f.__name__ in os.environ['NUR']];b.close()
    finally:db.terminate()
    print(f'{gut} von {gut+schlecht} Prüfungen bestanden');sys.exit(schlecht>0)
if __name__=='__main__':main()
