# Einführung, Abendfrage und Nacht, Bilder in /tmp/m_*.png
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
S='()=>window.__play'
async def shot(pg,n): await pg.screenshot(path=f'/tmp/m_{n}.png')
async def f(pg):
    await pg.wait_for_timeout(2500); await shot(pg,0)
    print('tut',await pg.evaluate("()=>window.__play.save.tut"))
    await pg.evaluate("()=>{const P=window.__play,a=P.tutorial.at;P.player.x=a[0];P.player.z=a[1]-1.5;P.player.rot=0;}"); await pg.wait_for_timeout(700); print(await pg.evaluate("()=>[window.__play.player.context,window.__play.save.tut]"))
    for i in range(12):
        if await pg.evaluate("()=>window.__play.player.context")=='fish': break
        await pg.evaluate("()=>{window.__play.player.z+=.25}"); await pg.wait_for_timeout(200)
    await pg.wait_for_timeout(300); await pg.evaluate('()=>{window.__play.player.rot=0}'); await pg.tap('#big'); await pg.wait_for_timeout(500)
    await pg.evaluate("()=>window.__play.fishing.press()"); await pg.wait_for_timeout(1500); await pg.evaluate("()=>window.__play.fishing.release()"); await pg.wait_for_timeout(1500); await shot(pg,1)
    st=''
    for i in range(400):
        st=await pg.evaluate("()=>window.__play.fishing.state")
        if st=='bite': await pg.evaluate("()=>window.__play.fishing.press()"); await pg.wait_for_timeout(400); await shot(pg,2)
        if st=='fight': await pg.evaluate("()=>{const f=window.__play.fishing.fight;f.progress=0.98;f.bar=f.fish-f.len/2}")
        if st in('landed','ready'): break
        await pg.wait_for_timeout(90)
    print(st); await pg.wait_for_timeout(4200); await shot(pg,3); await pg.evaluate("()=>document.getElementById('cOk')?.click()"); await pg.wait_for_timeout(500); print('tut',await pg.evaluate("()=>[window.__play.save.tut,JSON.stringify(window.__play.save.cooler)]"))
    await pg.evaluate("()=>{const P=window.__play;P.fishing.stop();P.openTent('cool')}"); await pg.wait_for_timeout(900); await pg.evaluate("()=>document.getElementById('closeTent').click()"); await pg.wait_for_timeout(500); print(await pg.evaluate("()=>[window.__play.save.tut,JSON.stringify(window.__play.save.tasks)]")); await shot(pg,4)
    await pg.evaluate("()=>window.__play.openTent('tasks')"); await pg.wait_for_timeout(500); await shot(pg,5)
    await pg.evaluate("()=>{const P=window.__play;document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'));P.save.own.tool.push('lamp');P.clock.time=20.98}"); await pg.wait_for_function("()=>/Nacht/.test(document.querySelector('#mAsk h2')?.textContent||'')"); await pg.wait_for_timeout(300); await shot(pg,6)
    await pg.evaluate("()=>{[...document.querySelectorAll('#mAsk button')].at(-1).click();const P=window.__play;P.clock.time=23.2;P.player.x=30;P.player.z=14;P.nightMode.mut=62}"); await pg.wait_for_timeout(2500)
    for k in (7,8):
        await pg.evaluate("(k)=>{const N=window.__play.nightMode;N.mut=k==7?55:28;for(let i=0;i<14;i++)N.event(k==7?.5:.8,false,'off')}",k); await pg.wait_for_timeout(1100); await shot(pg,k)
    print(await pg.evaluate("()=>{const N=window.__play.nightMode;return [N.eyes.map(e=>e.life),N.shades.map(s=>s.life),N.mut,N.k]}"))
    await pg.evaluate("()=>{const P=window.__play;for(let i=0;i<5;i++)P.save.cooler.push({id:'eel',len:60,weight:500+i,t:1,water:'waldteich',night:1});P.nightMode.mut=0.1}"); await pg.wait_for_timeout(8200); await shot(pg,9); print(await pg.evaluate("()=>[window.__play.save.cooler.length,window.__play.clock.time,JSON.stringify(window.__play.save.tasks).slice(0,160)]"))
run(f,400,820,True,ls={'angelspiel.settings':'{"quality":"mid"}'})
