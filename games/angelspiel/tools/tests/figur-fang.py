# Figur mit Ausrüstung, Gang und Fangmoment prüfen. Bilder: /tmp/ff_*.png. Aufruf: figur-fang.py [h][g][f]  h = Hüte mit Stirnlampe, g = Gang messen, f = Fang in vier Bildformaten
import sys,os,asyncio; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from film import *
from PIL import Image
WAS=sys.argv[1] if len(sys.argv)>1 else 'hgf'
def ok(n,c,i=''): print('ok  ' if c else 'FEHLT',n,i)
def bogen(ims,sp,p,b):
    H=int(b*ims[0].size[1]/ims[0].size[0]); s=Image.new('RGB',(sp*b,-(-len(ims)//sp)*H)); [s.paste(im.resize((b,H)),((i%sp)*b,(i//sp)*H)) for i,im in enumerate(ims)]; s.save(p)
async def huete(pg):
    ims=[]; await pg.evaluate("async()=>{const P=window.__play,p=P.player;document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'));P.clock.time=23;P.clock.paused=true;P.save.own.tool=['lamp','net','thermos','waders'];p.mode='free';p.freeSide=0;p.freeYaw=0;p.lock=true;await window.__hand();window.__still(1/60,200)}")
    for h in ['bucket','cap','beanie','straw','captain','none','frog','pirate','viking','star','fish','crown']:
        await pg.evaluate("h=>{const P=window.__play,p=P.player;p.setChar({...P.design.char,hat:h});p.blinkT=9;window.__still(1/60,30)}",h); await shot(pg,'/tmp/x.png'); ims.append(Image.open('/tmp/x.png').convert('RGB'))
    bogen(ims,6,'/tmp/ff_huete.png',300)
async def gang(pg):
    r=await pg.evaluate("""async()=>{const P=window.__play,p=P.player,W=P.world;document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'));P.clock.time=11;P.clock.paused=true;const THREE=await import('three').catch(()=>null);
      await window.__hand();const I={x:0,z:0,run:false},inp={};for(const k in I)Object.defineProperty(inp,k,{get:()=>I[k],set(){}});Object.defineProperty(p,'input',{get:()=>inp,set(){}});const V=p.focus.clone();
      let out={};for(const run of [false,true]){p.spawn();p.lock=false;p.mode='walk';let n=0,t=0,rutsch=0,weg=0,tief=9;p.onStep=()=>n++;const w0=p.walkMove;p.walkMove=function(dt,x,z,s){const k=1-Math.exp(-dt*5);this.vx+=(x*s-this.vx)*k;this.vz+=(z*s-this.vz)*k;return Math.hypot(this.vx,this.vz)};I.run=run;I.z=-1;p.lock=false;
        window.__still(1/60,120);n=0;let old=null;for(let i=0;i<600;i++){const ph=p.phase;window.__still(1/60,1);t+=1/60;p.mesh.updateMatrixWorld(true);const q=p.phase-Math.floor(p.phase);const f=p.mesh.userData.legL.userData.knee.userData?.x||p.mesh.userData.legL.userData.foot;const y=f.localToWorld(V.set(0,-p.mesh.userData.LEG.ankle,.03));const l=p.mesh.worldToLocal(y.clone());tief=Math.min(tief,l.y);if(q>.1&&q<.4){if(old!=null){rutsch+=Math.abs(l.z-old+p.speed/60);weg+=p.speed/60}old=l.z}else old=null}
        p.walkMove=w0;out[run?'rennen':'gehen']={schritte:Math.round(n/t*60),tempo:+p.speed.toFixed(2),rutscht:+(rutsch/weg).toFixed(2),sohle:+tief.toFixed(3)}}return out}"""); print(r)
    ok('Gang: 115 bis 135 Schritte je Minute',115<=r['gehen']['schritte']<=135); ok('Fuß steht beim Gehen',r['gehen']['rutscht']<.25,r['gehen']['rutscht']); ok('Sohle bleibt am Boden',-.05<r['gehen']['sohle']<.05)
CATCH="""([id,len,full])=>{const P=window.__play,F=P.fishing,p=P.player,W=P.world;if(F.state==='off'){p.x=24;for(let z=14;z<30;z+=.2)if(W.isWaterPoint(24,z)){p.z=z-.5;break}p.y=W.heightAt(p.x,p.z);p.rot=0;p.snapCam=true;p.context='fish';window.__still(1/60,5);p.rot=0;F.start()}window.__still(1/60,40);
  F.from.set(p.x+F.dir.x*4,-.1,p.z+F.dir.z*4);F.bobPos.copy(F.from);F.fish={id,len,weight:Math.round(len*len*len*.011),size:.7,power:.5};F.setState('landed');F.show=null;F.emit('caught',F.fish);F.show.full=full;F._startShow()}"""
def fang(w,h,name):
    async def f(pg):
        await pg.evaluate("async()=>{const P=window.__play;P.clock.time=11;P.clock.paused=true;P.clock.setWeather('sun',true);document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'));P.save.stats=P.save.stats||{};for(const t of (await import('./shared/trophies.js')).TROPHIES)P.save.troph[t.id]=1;P.trophyQ.length=0;await window.__hand();window.__still(1/60,20)}"); ims=[]
        for i,c in enumerate((('perch',26,True),('pike',104,True),('carp',78,True))):
            await pg.evaluate(CATCH,list(c)); z=0
            for _ in range(200):
                z+=1; await pg.evaluate("()=>window.__still(1/60,1)")
                if await pg.evaluate("()=>window.__play.fishing.presented"): break
            r=await pg.evaluate("""()=>{window.__still(1/60,90);window.__step(1/60);const P=window.__play,F=P.fishing,m=F.fishM,V=m.position.clone();m.updateMatrixWorld();P.camera.updateMatrixWorld();const xs=[];for(const [a,b] of [[-.5,-.2],[.5,-.2],[-.5,.2],[.5,.2]]){V.set(a,b,0);m.localToWorld(V);V.project(P.camera);xs.push([V.x,V.y])}const u=P.player.mesh.userData,H=[u.armL,u.armR].map(a=>{const v=V.set(0,0,0);a.userData.hand.getWorldPosition(v);const q=m.worldToLocal(v.clone());return Math.hypot(Math.max(0,Math.abs(q.x)-.5)*F.vis,Math.max(0,Math.abs(q.y)-.16)*F.vis*.5,q.z)});return {xs,H,big:F.big}}""")
            ok(f'{name} {c[0]}: Fisch ganz im Bild, gezeigt nach {z/60:.2f} s',all(abs(x)<=1 and abs(y)<=1 for x,y in r['xs']),[round(min(x for x,_ in r['xs']),2),round(max(x for x,_ in r['xs']),2)]); 
            if r['big']: ok(f'{name} {c[0]}: beide Hände am Fisch',max(r['H'])<.16,[round(x,2) for x in r['H']])
            await pg.wait_for_timeout(1500); await pg.evaluate("()=>window.__step(1/60,3)"); await pg.screenshot(path='/tmp/x.png'); ims.append(Image.open('/tmp/x.png').convert('RGB'))
            await pg.evaluate("()=>{document.getElementById('cOk').click();window.__still(1/60,10)}"); ok(f'{name}: Rute wieder in der Hand',await pg.evaluate("()=>!window.__play.player.mesh.userData.stood"))
        bogen(ims,3,f'/tmp/ff_fang_{name}.png',600 if w>h else 420)
    go(f,w,h,'high' if name=='hoch' else 'mid')
if 'h' in WAS: go(huete,420,520,'high')
if 'g' in WAS: go(gang,400,400,'low')
if 'f' in WAS:
    for a in ((412,860,'hoch'),(860,412,'quer'),(760,740,'quadrat'),(700,800,'tablet')): fang(*a)
