# Zwei Daumen: Laufen + Kamera-Stick mit echten Berührungen, Doppeltipp, Zoom, Neigung, Wischen. Bilder /tmp/cam_*.png
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
SAVE='{"xp":0,"tut":99,"story":1,"counts":{"roach":9},"money":900,"baits":{"worm":20},"cooler":[]}'
def ok(n,c,i=''): print('ok  ' if c else 'FEHLT',n,i)
async def f(pg,L,w,h):
    c=await pg.context.new_cdp_session(pg); P={}
    async def T(t): await c.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in P.items()]})
    async def down(i,x,y): P[i]=(x,y); await T('touchStart')
    async def move(i,x,y): P[i]=(x,y); await T('touchMove')
    async def up(i): del P[i]; await T('touchEnd')
    # Spielzeit statt Wanduhr, der Testrechner rendert langsam
    async def gt(s): await pg.evaluate("s=>new Promise(r=>{const p=window.__play.player,t=p.t;const f=()=>p.t-t>=s?r():setTimeout(f,15);f()})",s)
    S=lambda: pg.evaluate("()=>{const p=window.__play.player;return{x:p.x,z:p.z,yaw:p.view.yaw,tilt:p.tilt||0,zoom:p.adj.walk.zoom,adj:p.adj.walk.pitch,rot:p.rot*180/Math.PI,ctx:p.context}}")
    D=lambda a,b:(a-b+540)%360-180
    vis=lambda q: pg.evaluate("q=>{const r=document.querySelector(q).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}",q)
    await pg.evaluate("()=>{document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'));window.__play.clock.time=10}"); await gt(.6); await pg.screenshot(path=f'/tmp/cam_{L}0.png')
    lx,rx,y=w*.2,w*.8,h*.8
    a=await S(); await down(1,rx,y); await move(1,rx+52,y); await gt(.6); b=await S(); ok('Stick rechts dreht nach rechts',D(b['yaw'],a['yaw'])<-50,round(D(b['yaw'],a['yaw']))); await up(1); await gt(.4)
    a=await S(); await gt(.5); b=await S(); ok('losgelassen steht still',abs(D(b['yaw'],a['yaw']))<1)
    a=await S(); await down(1,lx,y); await down(2,rx,y); await move(1,lx,y-50); await move(2,rx-30,y); await gt(.7); await pg.screenshot(path=f'/tmp/cam_{L}1.png'); b=await S()
    ok('beide Daumen gleichzeitig: läuft und dreht, kein Zoom',abs(b['x']-a['x'])+abs(b['z']-a['z'])>.3 and D(b['yaw'],a['yaw'])>5 and b['zoom']==a['zoom'],round(D(b['yaw'],a['yaw'])))
    await up(2); await up(1); await gt(.3)
    await down(1,rx,y); await move(1,rx,y+52); await gt(.6); await up(1); b=await S(); ok('Neigung vorübergehend',b['tilt']>8 and b['adj']==0,round(b['tilt'],1))
    # Zeitstempel fest vorgeben, sonst entscheidet das Tempo des Testrechners
    TAP='''([x,y,gap])=>{const c=document.querySelector('canvas'),t=performance.now();for(const [ty,d] of [['pointerdown',0],['pointerup',70],['pointerdown',70+gap],['pointerup',140+gap]]){const e=new PointerEvent(ty,{pointerId:77,pointerType:'touch',clientX:x,clientY:y,bubbles:true});Object.defineProperty(e,'timeStamp',{value:t+d});c.dispatchEvent(e)}}'''
    await pg.evaluate(TAP,[rx,y,600]); await gt(.6); b=await S(); ok('zwei langsame Tipper tun nichts',b['tilt']>8)
    await pg.evaluate(TAP,[rx,y,120]); await gt(1); b=await S(); ok('Doppeltipp: hinter der Figur',abs(D(b['rot']+180,b['yaw']))<3 and abs(b['tilt'])<1,(round(D(b['rot']+180,b['yaw']),1),round(b['tilt'],2)))
    # Mitdrehen: erst Pause, dann sanft
    await pg.evaluate("()=>{const p=window.__play.player,W=window.__play.world;let B=[0];for(let z=6;z<W.map.h-6;z++)for(let x=6;x<W.map.w-6;x++){let n=0;for(let a=0;a<16;a++)for(let r=1;r<8;r++){if(!W.tileOK(x+Math.cos(a*Math.PI/8)*r,z+Math.sin(a*Math.PI/8)*r)||W.map.objects.some(o=>Math.hypot(o.x-x-Math.cos(a*Math.PI/8)*r,o.z-z-Math.sin(a*Math.PI/8)*r)<1))break;n++}if(n>B[0])B=[n,x,z]}p.x=B[1];p.z=B[2];p.y=W.heightAt(p.x,p.z);p.snapCam=true}"); await gt(.3)
    await down(1,rx,y); await move(1,rx,y+52); await gt(.4); await up(1); await down(2,lx,y); await move(2,lx+45,y); await gt(1); a=await S(); await gt(.8); b=await S(); await gt(3); e=await S(); sp=await pg.evaluate('()=>window.__play.player.speed'); await up(2)
    ok('Pause nach Umsehen, dann Mitdrehen und Neigung zurück',abs(D(b['yaw'],a['yaw']))<2 and abs(D(e['yaw'],b['yaw']))>8 and e['tilt']<b['tilt']*.7,(round(D(b['yaw'],a['yaw']),1),round(D(e['yaw'],b['yaw'])),round(b['tilt'],1),round(e['tilt'],1),'Tempo',round(sp,2)))
    a=await S(); q=h*.25; P[1]=(w*.4,q); await down(2,w*.6,q); await move(1,w*.3,q); await move(2,w*.7,q); await gt(.1); await up(1); await up(2); b=await S(); ok('Zwei Finger oben zoomen',b['zoom']<a['zoom']*.9,round(b['zoom'],2))
    await pg.evaluate("()=>{const p=window.__play.player;p.adj.walk.zoom=1}")
    # Knopf über dem Stick, Angeln startet, Stick weg
    await pg.evaluate("()=>{const P=window.__play,p=P.player,W=P.world;p.x=24;for(let z=14;z<30;z+=.2)if(W.isWaterPoint(24,z)){p.z=z-.5;break}p.rot=0;p.y=W.heightAt(p.x,p.z);p.snapCam=true}"); await gt(.6); await pg.screenshot(path=f'/tmp/cam_{L}2.png')
    g,r=await vis('#big'),await vis('#stickR'); ok('Knopf überdeckt den Stick nicht',g[3]<=r[1]+1 and g[1]>50,(g,r))
    await down(1,(g[0]+g[2])/2,(g[1]+g[3])/2); await up(1); await gt(.8); ok('Angeln startet, Kamera-Stick weg',await pg.evaluate("()=>window.__play.fishing.state=='ready'&&stickR.classList.contains('hidden')")); await pg.screenshot(path=f'/tmp/cam_{L}3.png')
    await pg.evaluate("()=>window.__play.fishing.stop()"); await gt(.5)
    await pg.evaluate("()=>{bSet.click();document.querySelector('[data-c=wipe]').scrollIntoView({block:'center'})}"); await gt(.3); await pg.screenshot(path=f'/tmp/cam_{L}4.png')
    await pg.evaluate("()=>{document.querySelector('[data-c=wipe]').click();bSet.click()}"); a=await S(); await down(1,rx,y); await move(1,rx-60,y); await gt(.1); b=await S(); await up(1)
    ok('Wischen statt Stick',D(b['yaw'],a['yaw'])>15 and await pg.evaluate("()=>getComputedStyle(stickR).display=='none'&&JSON.parse(localStorage.getItem('angelspiel.settings')).camCtl=='wipe'"),round(D(b['yaw'],a['yaw'])))
for L,w,h in (('p',390,844),('q',844,390)):
    print('Hochformat' if L=='p' else 'Querformat'); run(lambda pg:f(pg,L,w,h),w,h,True,ls={'angelspiel.settings':'{"quality":"low"}','angelspiel.save':SAVE})
