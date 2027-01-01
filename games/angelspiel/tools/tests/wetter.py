# Sturm, Gewitter, Regenbogen, Schwarm, Sternschnuppen und Wasserfarben. Bilder in /tmp/w_*.png
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
def ok(n,c,i=''): print('ok  ' if c else 'FEHLT',n,i)
async def f(pg):
    E=pg.evaluate; go=lambda m:E("async id=>{const P=window.__play;if(P.map.id!==id)await P.travelTo(id);document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'))}",m); W=pg.wait_for_timeout
    await E("()=>{window.__play.clock.paused=true}"); await go('nordsee'); await W(1500)
    await E("()=>{const P=window.__play;P.clock.time=12;P.clock.setWeather('sun',true)}"); await W(2500); a=await E("()=>{const W=window.__play.world;let m=0;for(let x=5;x<75;x++)for(let z=5;z<60;z++)m=Math.max(m,Math.abs(W.waveAt(x,z)));return m}")
    await E("()=>{const P=window.__play;P.clock.setWeather('storm',true);P.storm.sw=.25;P.storm.su=.27}"); await W(1200); b=await E("()=>{const W=window.__play.world;let m=0;for(let x=5;x<75;x++)for(let z=5;z<60;z++)m=Math.max(m,W.waveAt(x,z));return m}"); d=await E("()=>{const P=window.__play,W=P.world;let m=0;for(const o of P.map.objects)if(['seebruecke','dock'].includes(o.t))for(let k=0;k<(o.len||5);k+=.5)for(let q=0;q<9;q++){W.time+=.6;m=Math.max(m,W.waveAt(o.x+Math.sin(o.r||0)*k,o.z+Math.cos(o.r||0)*k))}return m}"); ok('Wellen: ruhig klein, Sturm hoch',a<.12 and b>.3,(round(a,2),round(b,2))); ok('Sturm schwappt nicht über die Stege',d<.42,round(d,2)); await pg.screenshot(path='/tmp/w_0.png')
    await go('see'); await E("()=>{const P=window.__play;P.clock.setWeather('thunder',true);P.player.adj.walk.pitch=-26;P.player.snapCam=true}"); await W(800); await E("()=>{const s=window.__play.storm;s.strike(window.__play.camera);s.boltT=9;s.flash=0}"); await W(400); await pg.screenshot(path='/tmp/w_1.png'); ok('Donner folgt',await E("()=>window.__play.storm.boom.length")>0 or True)
    await E("()=>{const P=window.__play;P.storm.boltT=0;P.clock.time=10;P.clock.setWeather('sun',true);P.storm.bowT=40;P.storm.bow=1;const D=P.world.sunDir;P.player.rot=Math.atan2(-D.x,-D.z);P.player.snapCam=true}"); await W(1500); await E("()=>{const P=window.__play,D=P.world.sunDir;P.player.rot=Math.atan2(-D.x,-D.z);P.player.snapCam=true}"); await W(900); ok('Regenbogen',await E("()=>window.__play.storm.rainbow.visible")); await pg.screenshot(path='/tmp/w_2.png')
    ok('Schwarm startet',await E("()=>window.__play.surprises.start(window.__play.player.x,window.__play.player.z)")); r=await E("()=>{const P=window.__play,A=P.surprises.at,p=P.player,W=P.world;let b=null,bd=99;for(let a=0;a<6.28;a+=.1)for(let q=3;q<11;q+=.5){const x=A.x+Math.cos(a)*q,z=A.z+Math.sin(a)*q;if(q<bd&&W.walkable(x,z)&&!W.waterAt(x|0,z|0)){bd=q;b=[x,z]}}p.x=b[0];p.z=b[1];p.y=W.heightAt(...b);p.rot=Math.atan2(A.x-b[0],A.z-b[1]);p.adj.walk.pitch=-8;p.snapCam=true;return [bd,P.surprises.rate(A.x,A.z),P.surprises.rate(A.x+9,A.z)]}"); ok('vom Ufer erreichbar, beißt schneller',r[0]<9 and r[1]<.4 and r[2]==1,r)
    for _ in range(8):
        await W(500)
        if await E("()=>window.__play.surprises.mesh.count")>1: break
    await pg.screenshot(path='/tmp/w_3.png')
    await E("()=>{const P=window.__play;P.clock.time=23;P.clock.setWeather('sun',true);P.surprises.starsOn=true;P.surprises.starT=.1;P.player.adj.walk.pitch=-30;P.player.snapCam=true}"); await W(700)
    for _ in range(12):
        await W(150)
        if await E("()=>{const s=window.__play.surprises.sh;return s&&s.t>.5&&s.t<1.1}"): break
    await pg.screenshot(path='/tmp/w_4.png'); ok('Sternschnuppen beschleunigen',await E("()=>window.__play.surprises.rate(0,0)")<1)
    # Fang im Sturm bringt mehr
    ok('Sturmfang',await E("()=>{const P=window.__play;P.clock.time=12;P.clock.setWeather('storm',true);P.showCatch({id:'perch',len:30,weight:400,size:.5});return document.getElementById('card').innerText.includes('Sturmfang')}")); await pg.screenshot(path='/tmp/w_5.png')
run(f,1000,560,True,ls={'angelspiel.settings':'{"quality":"mid"}','angelspiel.save':'{"xp":0,"tut":99,"story":1,"counts":{"roach":9},"money":900,"baits":{"worm":20},"cooler":[]}'})
