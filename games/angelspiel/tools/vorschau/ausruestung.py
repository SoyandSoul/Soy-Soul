import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from vor import *
from PIL import Image
RODS=['bamboo','tele','ice','feeder','spin','carp','surf']; REEL=['r1','r2','r2','r3','r2','r4','r3']; BAITS=['bread','corn','maggot','worm','dough','lure','spinner','boilie','deadbait','lugworm','feather']
async def f(pg):
    await pg.evaluate("""async()=>{const P=window.__play,p=P.player;const {GAITS}=await import('./shared/player.js');P.clock.time=11;P.clock.paused=true;P.clock.setWeather('sun',true);document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'));p.mode='free';p.lock=true;p.gaitV=GAITS.b;p.freeSide=0;window.__hand();
      const U=p.updateCam.bind(p);window.cam=null;p.updateCam=function(dt,c,k,t){U(dt,c,k,t);if(window.cam){const [d,h,f,lx,ly]=window.cam,s=Math.sin(p.rot),q=Math.cos(p.rot);c.position.set(p.x+s*d+q*lx,p.y+h,p.z+q*d-s*lx);c.lookAt(p.x+q*lx,p.y+ly,p.z-s*lx);c.fov=f;c.updateProjectionMatrix()}};window.__still(1/60,40)}""")
    async def one(kit,cam,p,rest="",n=60):
        await pg.evaluate("([k,c,r,n])=>{const P=window.__play,p=P.player;p.kit=k;p.setChar(P.design.char);window.cam=c;p.blinkT=9;if(r)eval(r);window.__still(1/60,n);p.blinkT=9}",[kit,cam,rest,n]); await shot(pg,p)
    if 'r' in sys.argv[1]:
        for i,(r,l) in enumerate(zip(RODS,REEL)): await one({'model':'b','rod':r,'reel':l},[5.4,1.5,30,-.12,1.35],f'/tmp/rd_{i}.png')
        for i,(r,l) in enumerate(zip(RODS,REEL)): await one({'model':'b','rod':r,'reel':l},[2.1,1.2,27,-.4,1.08],f'/tmp/rz_{i}.png')
    if 'b' in sys.argv[1]:
        for i,b in enumerate(BAITS):
            await one({'model':'b','rod':'bamboo','reel':'r1','bait':b},None,f'/tmp/x.png')
            await pg.evaluate("()=>{const p=window.__play.player,g=p.dangle.position;const U=p.updateCam;p.uc=p.uc||U;p.updateCam=function(dt,c,k,t){p.uc(dt,c,k,t);const s=Math.sin(p.rot),q=Math.cos(p.rot),G=p.dangle.position;c.position.set(G.x+s*.75,G.y-.36,G.z+q*.75);c.lookAt(G.x,G.y-.4,G.z);c.fov=26;c.updateProjectionMatrix()};window.__still(1/60,90)}"); await shot(pg,f'/tmp/bt_{i}.png'); await pg.evaluate("()=>{const p=window.__play.player;p.updateCam=p.uc}")
    if 'n' in sys.argv[1]:
        await pg.evaluate("()=>{const P=window.__play;P.save.own.tool=['lamp','net','thermos','waders'];P.clock.time=23}"); await one({'model':'b','rod':'carp','reel':'r4','lamp':True,'lantern':True,'net':True,'thermos':True,'waders':True},[3.6,1.6,34,0,1.0],'/tmp/nt_0.png','',300)
        await pg.evaluate("()=>{window.__play.player.freeYaw=0}"); await one({'model':'b','rod':'carp','reel':'r4','lamp':True,'lantern':True,'net':True,'thermos':True,'waders':True},[-3.6,1.7,34,0,1.0],'/tmp/nt_1.png','',60)
        await pg.evaluate("()=>{const P=window.__play;P.clock.time=11}"); await one({'model':'b','rod':'carp','reel':'r4','lamp':True,'lantern':True,'net':True,'thermos':True,'waders':True},[-3.6,1.7,34,0,1.0],'/tmp/nt_2.png','',300)
        await one({'model':'b','rod':'carp','reel':'r4','lamp':True,'lantern':True,'net':True,'thermos':True,'waders':True},[3.6,1.6,34,0,1.0],'/tmp/nt_3.png','',60)
go(f,520,620,'high')
