# Drill, Fangkarte, Laden und Buch hoch und quer, Bilder in /tmp/a.png und /tmp/b.png
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
from PIL import Image
SAVE='{"xp":0,"tut":99,"story":1,"counts":{"roach":9,"rudd":2,"perch":3,"carp":2},"records":{"pike":{"len":70,"weight":2500}},"medals":{"roach":2,"carp":1},"money":900,"baits":{"lure":9,"worm":20},"cooler":[]}'
async def f(pg,L):
    n=0
    async def shot():
        nonlocal n; await pg.screenshot(path=f'/tmp/{L}_{n}.png'); n+=1
    await pg.wait_for_timeout(1500); await pg.evaluate("()=>{const P=window.__play;P.ask&&document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'));P.save.own.tool=['finder'];P.trophyQ.length=0;P.trophyQ.push=()=>0;P.clock.time=10;const p=P.player,W=P.world;p.x=24;for(let z=14;z<30;z+=.2)if(W.isWaterPoint(24,z)){p.z=z-.5;break}p.rot=0;p.y=W.heightAt(p.x,p.z)}"); await pg.wait_for_timeout(700)
    await pg.evaluate("()=>{window.__play.player.rot=0;document.getElementById('big').dispatchEvent(new PointerEvent('pointerdown',{pointerId:5,bubbles:true}));}"); await pg.wait_for_timeout(1200); await shot()
    # schwerer Fisch
    await pg.evaluate("()=>{const F=window.__play.fishing;F.force={id:'pike',quick:true};F.easy=false;F.press()}"); await pg.wait_for_timeout(900); await pg.evaluate("()=>window.__play.fishing.release()")
    for i in range(150):
        st=await pg.evaluate("()=>window.__play.fishing.state")
        if st=='bite': await pg.evaluate("()=>window.__play.fishing.press()")
        if st=='fight': break
        await pg.wait_for_timeout(60)
    await pg.evaluate("()=>{const f=window.__play.fishing.fight;f.load=1.6;f.progress=.6;f.strain=.7}"); await pg.wait_for_timeout(250); await shot()
    await pg.evaluate("()=>{const f=window.__play.fishing.fight;f.load=1.6;f.strain=.999;f.run=1;window.__play.fishing.input.hold=true}"); await pg.wait_for_timeout(700); await shot()
    print(await pg.evaluate("()=>window.__play.fishing.state")); await pg.wait_for_timeout(1500); print(await pg.evaluate("()=>window.__play.fishing.state"))
    await pg.evaluate("()=>{const P=window.__play;P.showCatch({id:'carp',len:104,weight:21400,size:1,power:1,legend:'waldteich'},true)}"); await pg.wait_for_timeout(3600); await shot(); await pg.evaluate("()=>document.getElementById('cOk').click()"); await pg.wait_for_timeout(400)
    await pg.evaluate("()=>{const P=window.__play;P.showCatch({id:'perch',len:31.5,weight:480,size:.6,power:.5},false)}"); await pg.wait_for_timeout(3600); await shot(); await pg.evaluate("()=>document.getElementById('cOk').click()"); await pg.wait_for_timeout(400)
    await pg.evaluate("()=>{window.__play.openTent('book')}"); await pg.wait_for_timeout(900); await shot(); await pg.evaluate("()=>[...document.querySelectorAll('.enc-card')].find(b=>b.textContent.includes('Barsch')).click()"); await pg.wait_for_timeout(500); await shot(); await pg.evaluate("()=>document.querySelector('[data-bk=leg]').click()"); await pg.wait_for_timeout(500); await shot()
    await pg.evaluate("()=>{window.__play.openTent('shop');document.querySelector('[data-sec=rig]').click()}"); await pg.wait_for_timeout(400); await shot()
    await pg.evaluate("()=>{document.getElementById('mTent').classList.add('hidden');window.__play.duskAsk()}"); await pg.wait_for_timeout(400); await shot()
for L,w,h in (('p',400,820),('q',820,380)):
    run(lambda pg:f(pg,L),w,h,True,ls={'angelspiel.settings':'{"quality":"mid"}','angelspiel.save':SAVE})
s=Image.new('RGB',(2000,1640)); [s.paste(Image.open(f'/tmp/p_{i}.png').convert('RGB'),((i%5)*400,(i//5)*820)) for i in range(10)]; s.save('/tmp/a.png')
s=Image.new('RGB',(1640,1900)); [s.paste(Image.open(f'/tmp/q_{i}.png').convert('RGB'),((i%2)*820,(i//2)*380)) for i in range(10)]; s.save('/tmp/b.png')
