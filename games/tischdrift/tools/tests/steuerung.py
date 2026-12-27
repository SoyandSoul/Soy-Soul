# Steuerung mit echten Fingern (mehrere zugleich): Pfeile, Lenkrad, Joystick, Pedale, Seitentausch, Verschieben, nur Querformat, Drehen in der App.
# Aufruf: python3 games/tischdrift/tools/tests/steuerung.py [Ordner für Bilder]
import sys;sys.path.insert(0,__file__.rsplit('/',1)[0])
import helfer as ui
from playwright.sync_api import sync_playwright
BILD=sys.argv[1] if len(sys.argv)>1 else '';gut=schlecht=0
def pruef(n,ok,t=''):
    global gut,schlecht;gut+=bool(ok);schlecht+=not ok;print('  ok  ' if ok else 'FEHLER',n,t,flush=True)
def lauf(b,app):
    c=b.new_context(viewport={'width':844,'height':390},has_touch=True,is_mobile=True)
    if app:c.add_init_script("window.rufe=[];window.Capacitor={isNativePlatform:()=>true,nativePromise:(p,m,o)=>{rufe.push([p,m,o?.an]);return Promise.resolve({})}}")
    g=c.new_page();g.on('pageerror',lambda e:pruef('Kein Fehler im Browser',False,str(e)));g.route('**/rest/v1/**',lambda r:r.abort());g.goto(ui.U.replace('/werkstatt/','/')+'index.html');g.wait_for_function('window.spiel',timeout=60000)
    cdp=c.new_cdp_session(g);F={}
    def sende(t):cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in F.items()]});g.wait_for_timeout(120)
    def ab(i,x,y):F[i]=(x,y);sende('touchStart')
    def zu(i,x,y,n=8):
        x0,y0=F[i]
        for k in range(1,n+1):F[i]=(x0+(x-x0)*k/n,y0+(y-y0)*k/n);cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':a,'y':d,'id':j} for j,(a,d) in F.items()]})
        g.wait_for_timeout(120)
    def hoch(i=None):
        if i is None:F.clear()
        else:F.pop(i)
        sende('touchEnd')
    ort=lambda s:(lambda q:(q['x']+q['width']/2,q['y']+q['height']/2))(g.locator(s).bounding_box())
    ein=lambda:g.evaluate("()=>({...spiel.run.inp,r:document.querySelector('#t-brems span').textContent})")
    foto=lambda n:BILD and g.screenshot(path=f'{BILD}/{n}.png')
    waehle=lambda a:(g.evaluate("document.getElementById('pause').click()"),g.tap(f'[data-lenkung={a}]'),g.tap('[data-p=weiter]'),g.wait_for_timeout(150))
    g.tap('[data-a=drift]');g.tap('[data-strecke=kaffeepause]');g.wait_for_function("spiel.ansicht==='strecke'");g.tap('[data-a=allein]')
    if app:
        pruef('App stellt quer',g.evaluate("rufe.some(r=>r[0]==='Ausrichtung'&&r[2]===true)"));g.evaluate('spiel.run.ende()');pruef('danach wieder frei',g.evaluate("rufe.filter(r=>r[0]==='Ausrichtung').at(-1)[2]===false"));c.close();return
    g.wait_for_function("spiel.fahrt.phase==='los'",timeout=60000);L,R,GAS,BR,HA=ort('#t-links'),ort('#t-rechts'),ort('#t-gas'),ort('#t-brems'),ort('#t-hand');pruef('Pfeile sind Standard',g.locator('#t-links').is_visible() and not g.locator('#lenkrad').is_visible());pruef('Bremse heißt im Stand Rückwärts',ein()['r']=='Rückwärts')
    ab(1,*GAS);e=ein();pruef('Gas ist volles Gas, auch unten',e['throttle']==1);hoch();ab(1,GAS[0],GAS[1]+50);pruef('… egal wo der Daumen liegt',ein()['throttle']==1);ab(2,*L);e=ein();pruef('links + Gas',e['steer']==1 and e['throttle']==1);w=g.evaluate("async()=>{let s=0;for(let i=0;i<12;i++){s=Math.max(s,spiel.fahrt.car.yawRate);await new Promise(f=>setTimeout(f,60))}return s}");foto('s1-pfeil');pruef('Auto dreht nach links',w>.3,f'{w:.2f}');pruef('Beschriftung wieder Bremse',ein()['r']=='Bremse')
    zu(2,*R);pruef('ohne Absetzen nach rechts',ein()['steer']==-1);zu(1,*HA);e=ein();pruef('vom Gas auf die Handbremse: beides',e['handbrake']==1 and e['throttle']==1);foto('s2-hand');zu(1,*BR,12);e=ein();pruef('auf der Bremse kein Gas',e['brake']==1 and not e['throttle'] and not e['handbrake'],str(e));hoch();e=ein();pruef('alles los',not any(e[k] for k in ('steer','throttle','brake','handbrake')))
    ab(1,*HA);e=ein();pruef('Handbremse allein ohne Gas',e['handbrake']==1 and not e['throttle']);hoch();ab(1,L[0]-20,170);pruef('auch neben dem Pfeil lenkt es',ein()['steer']==1);hoch()
    waehle('rad');x,y=ort('#lenkrad');ab(1,x-60,y);zu(1,x-42,y-42);e=ein()['steer'];pruef('Lenkrad etwas rechts',-.75<e<-.4,f'{e:.2f}');zu(1,x,y-60);zu(1,x+42,y-42);e=ein()['steer'];pruef('ganz rechts',e==-1,f'{e:.2f}');zu(1,x,y-60);zu(1,x-42,y-42);zu(1,x-60,y);zu(1,x-42,y+42);e=ein()['steer'];pruef('und zurück nach links',e>.1,f'{e:.2f}');foto('s3-rad');hoch();pruef('Loslassen stellt gerade',ein()['steer']==0)
    waehle('stick');g.evaluate('spiel.fahrt.car.yaw=0');ab(1,120,250);zu(1,120,200);pruef('Joystick: nach oben zeigen lenkt links',ein()['steer']>.3);hoch();waehle('pfeile')
    g.evaluate("document.getElementById('pause').click()");foto('s4-pause');g.locator('[data-o=links]').evaluate('e=>e.click()');g.tap('[data-p=weiter]');g.wait_for_timeout(100);pruef('Seiten getauscht',ort('#t-gas')[0]<200 and ort('#t-links')[0]>600);ab(1,*ort('#t-links'));ab(2,*ort('#t-gas'));e=ein();pruef('getauscht fahrbar',e['steer']==1 and e['throttle']==1);hoch();foto('s5-links')
    g.evaluate("document.getElementById('pause').click()");g.locator('[data-o=links]').evaluate('e=>e.click()');g.locator('[data-o=profi]').evaluate('e=>e.click()');g.tap('[data-p=umbau]');a=ort('.pfeile');ab(1,*a);zu(1,a[0]+60,a[1]-50);hoch();b2=ort('.pfeile');pruef('Pfeile verschoben',abs(b2[0]-a[0]-60)<6 and abs(b2[1]-a[1]+50)<6,str((a,b2)));a=ort('#t-brems');ab(1,*a);zu(1,a[0]-30,a[1]-40);hoch();pruef('Bremse verschoben',ort('#t-brems')[0]<a[0]-20);w=g.locator('#t-gas').bounding_box()['width'];g.tap('#baugross');pruef('Größer',g.locator('#t-gas').bounding_box()['width']>w*1.05);foto('s6-bau');g.tap('#baulage');g.wait_for_timeout(100);pruef('Zurückgesetzt',abs(ort('.pfeile')[0]-(L[0]+R[0])/2)<4);g.tap('#baufertig');g.tap('[data-p=weiter]')
    ab(1,GAS[0],GAS[1]+45);e=ein()['throttle'];pruef('Profi: unten weniger Gas',.4<e<.8,f'{e:.2f}');zu(1,GAS[0],GAS[1]-45);pruef('Profi: oben Vollgas',ein()['throttle']==1);hoch()
    g.set_viewport_size({'width':390,'height':844});g.wait_for_timeout(400);t=g.inner_text('#uhr b');g.wait_for_timeout(600);pruef('Hochformat: Spiel wartet',g.locator('#drehen').is_visible() and g.inner_text('#uhr b')==t);foto('s7-hoch');g.set_viewport_size({'width':844,'height':390});g.wait_for_timeout(600);pruef('Quer: weiter',not g.locator('#drehen').is_visible() and g.inner_text('#uhr b')!=t)
    g.evaluate('()=>{Object.assign(spiel.fahrt.car,{x:0,z:0,vx:0,vz:0})}');g.wait_for_selector('#abseits',timeout=8000);foto('s7b-abseits');g.tap('#abseits');g.wait_for_timeout(300);pruef('Knopf bringt zurück auf die Strecke',not g.locator('#abseits').is_visible() and g.evaluate('Math.hypot(spiel.fahrt.car.x,spiel.fahrt.car.z)')>10)
    # Verdecken die Knöpfe das Auto? An den unteren Ecken des Tischs
    for n,s in (('links',"q=>q.x-q.z"),('rechts',"q=>-q.x-q.z")):
        q=g.evaluate("f=>{f=eval(f);const p=spiel.fahrt.welt.kurve.p.reduce((a,b)=>f(b)<f(a)?b:a);Object.assign(spiel.fahrt.car,{x:p.x,z:p.z,vx:0,vz:0,yaw:Math.atan2(-p.tz,p.tx)});return [p.x,p.z]}",s);g.wait_for_timeout(2500);o=g.evaluate("()=>{const c=spiel.fahrt.car,q=spiel.fahrt.imBild(c.x,1,c.z);return [q.x*844,q.y*390]}");frei=not g.evaluate("o=>[...document.querySelectorAll('.tk,.pfeile i')].some(e=>{const r=e.getBoundingClientRect();return r.width&&o[0]>r.left-14&&o[0]<r.right+14&&o[1]>r.top-10&&o[1]<r.bottom+10})",o);pruef(f'Auto unten {n} nicht verdeckt',frei,str([round(v) for v in o]));foto('s8-'+n)
    g.set_viewport_size({'width':640,'height':320});g.wait_for_timeout(300);B=[g.locator(s).bounding_box() for s in ('.pfeile','#t-brems','#t-gas','#t-hand','#pause','#neu')];pruef('Kleines Handy: nichts überlappt',all(a['x']+a['width']<=b['x']+1 or b['x']+b['width']<=a['x']+1 or a['y']+a['height']<=b['y']+1 or b['y']+b['height']<=a['y']+1 for i,a in enumerate(B) for b in B[i+1:]));foto('s9-klein');c.close()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']);lauf(b,False);lauf(b,True);b.close()
print(f'{gut} von {gut+schlecht} Prüfungen bestanden');sys.exit(schlecht>0)
