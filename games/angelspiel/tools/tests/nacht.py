# Nacht auf drei Karten, Flucht ins Zelt, Camp-Ausbauten, Bilder in /tmp/m_*.png
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
async def shot(pg,n): await pg.screenshot(path=f'/tmp/m_{n}.png')
async def f(pg):
    await pg.wait_for_timeout(1500); await pg.evaluate("()=>{const P=window.__play;P.nightMode.audio.unlock?.();P.save.own.tool=['lamp','net'];P.clock.time=23.2;P.save.today={day:P.clock.day,n:2,night:1}}"); await pg.wait_for_timeout(500)
    await pg.evaluate("()=>{[...document.querySelectorAll('#mAsk button')].at(-1)?.click()}")
    n=0
    for m,x,z,r in (('waldteich',13,26,1.57),('nebelmoor',34,42.5,3.14),('nordsee',26,33,3.14)):
        await pg.evaluate("m=>window.__play.travelTo(m)",m); await pg.wait_for_timeout(4500)
        for q in range(2):
            await pg.evaluate("([x,z,r,q])=>{const P=window.__play,p=P.player,N=P.nightMode;p.x=x;p.z=z;p.rot=r;p.y=P.world.heightAt(x,z);if(!q)p.view.yaw=(r*180/Math.PI+180)%360;N.mut=q?26:60;N.clear();for(let i=0;i<40;i++)N.event(q?.85:.5,m=0,'off')}".replace(',m=0',',false'),[x,z,r,q]); await pg.wait_for_timeout(1300); await shot(pg,n); n+=1
    print(await pg.evaluate("()=>window.__play.nightMode.eyes.map(e=>[e.x,e.z,e.life])"))
    await pg.evaluate("()=>{const P=window.__play;P.save.cooler=[];for(let i=0;i<5;i++)P.save.cooler.push({id:'eel',len:60,weight:500+i,t:1,water:'waldteich',night:P.clock.day});P.nightMode.mut=0.4}"); await pg.wait_for_timeout(2400); await shot(pg,6); await pg.wait_for_timeout(5200); await shot(pg,7); print(await pg.evaluate("()=>[window.__play.save.cooler.length,window.__play.clock.time]"))
    await pg.evaluate("()=>{[...document.querySelectorAll('#mAsk button')].at(-1)?.click();const P=window.__play;P.save.own.camp=['bed','lights','smoker','board'];const M=P.map;P.placeCamp(M);P.world.rebuildProps();P.save.hints.waldteich=2;P.save.legends.see={len:134,weight:21800,day:3};P.player.spawn()}"); await pg.wait_for_timeout(1200); print(await pg.evaluate("()=>window.__play.map.objects.filter(o=>o.camp).map(o=>[o.t,o.x|0,o.z|0])")); await shot(pg,8)
    await pg.evaluate("()=>{const P=window.__play;P.openTent('travel')}"); await pg.wait_for_timeout(600); await shot(pg,9)
run(f,400,820,True,ls={'angelspiel.settings':'{"quality":"mid"}','angelspiel.save':'{"xp":900,"counts":{"roach":5,"rudd":2,"perch":3},"records":{},"medals":{"roach":1},"rodsOwned":["bamboo","tele"],"rod":"tele","money":300,"baits":{},"cooler":[]}'})
