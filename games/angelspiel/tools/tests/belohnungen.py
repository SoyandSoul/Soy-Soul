# Hüte, Rutenfarben und Camp-Deko der Trophäen von Nahem. Bilder /tmp/bel_*.png
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
async def f(pg):
    async def gt(s): await pg.evaluate("s=>new Promise(r=>{const p=window.__play.player,t=p.t;const f=()=>p.t-t>=s?r():setTimeout(f,15);f()})",s)
    c=await pg.evaluate("()=>{const e=[...document.querySelectorAll('.eco-btn.gold .eco-l')];return 0}")
    await pg.evaluate("""()=>{const P=__play,p=P.player,m=P.map;P.clock.time=11;P.clock.setWeather('sun',true);P.clock.paused=true;document.querySelectorAll('.modal,.top,.tk,.stick,.big,#prompt,#keys,.hud').forEach(e=>e.style.display='none');P.save.troph={k15:1,kall:1,jobs:1};
      window.__at=(x,y,z,tx,ty,tz)=>{p.updateCam=(dt,c)=>{c.position.set(x,y,z);c.fov=32;c.updateProjectionMatrix();c.lookAt(tx,ty,tz)}}}""")
    for h in ('frog','pirate','viking','star','fish','crown'):
        await pg.evaluate("h=>{const p=__play.player;p.setChar({...p.char,hat:h});p.rot=.45;__at(p.x+1.1,p.y+1.75,p.z+2.6,p.x,p.y+1.25,p.z)}",h); await gt(.5); await pg.screenshot(path=f'/tmp/bel_hut_{h}.png',clip={'x':150,'y':0,'width':400,'height':400})
    for k in ('gold','albino','mond','koi','sturm','rubin','regen'):
        await pg.evaluate("async k=>{const T=await import('./shared/trophies.js'),p=__play.player;p.skin=T.SKINS[k];p.setChar({...p.char,hat:'bucket'});p.rot=-.5;__at(p.x-1.5,p.y+1.6,p.z+4.6,p.x-.3,p.y+1.1,p.z+.3)}",k); await gt(.5); await pg.screenshot(path=f'/tmp/bel_rute_{k}.png',clip={'x':150,'y':0,'width':400,'height':400})
    for t in ('karpfenfahne','pokalregal','goldfisch'):
        await pg.evaluate("t=>{const P=__play;P.placeCamp(P.map);P.world.rebuildProps();const o=P.map.objects.find(o=>o.t==t),H=P.world.heightAt(o.x,o.z),d=t=='karpfenfahne'?7.5:4.6,h=t=='karpfenfahne'?2:1;__at(o.x+Math.sin(o.r+.45)*d,H+h+1.3,o.z+Math.cos(o.r+.45)*d,o.x,H+h,o.z)}",t); await gt(.5); await pg.screenshot(path=f'/tmp/bel_camp_{t}.png',clip={'x':150,'y':0,'width':400,'height':400})
run(f,700,400,False,ls={'angelspiel.settings':'{"quality":"high"}','angelspiel.save':'{"xp":0,"tut":99,"story":1,"money":900,"cooler":[]}'})
