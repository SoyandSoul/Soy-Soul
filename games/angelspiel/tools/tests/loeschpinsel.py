# Löschpinsel und Zurück im Editor
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
async def f(pg):
    await pg.wait_for_timeout(2500)
    q="()=>{const E=window.__editor,m=E.map;const g={};m.ground.forEach(v=>g[v]=(g[v]||0)+1);return [m.objects.length,JSON.stringify(g),m.plants?m.plants.reduce((a,b)=>a+(b?1:0),0):0]}"
    pos="""(o)=>{const E=window.__editor,V=E.camera.position.clone().constructor,c=[...document.querySelectorAll('canvas')].sort((a,b)=>b.clientWidth-a.clientWidth)[0],r=c.getBoundingClientRect();
      const v=new V(o.x,E.world.heightAt?E.world.heightAt(o.x,o.z):0,o.z).project(E.camera);return [r.left+(v.x+1)/2*r.width,r.top+(1-v.y)/2*r.height]}"""
    obs=await pg.evaluate("()=>window.__editor.map.objects.map(o=>({t:o.type||o.t,x:o.x,z:o.z}))"); print(obs[:3])
    print('start',await pg.evaluate(q)); n=0
    for o in obs:
        x,y=await pg.evaluate(pos,o)
        if 420<x<1200 and 160<y<620:
            n+=1; await pg.mouse.move(x-12,y); await pg.mouse.down(button='right'); await pg.mouse.move(x+12,y,steps=4); 
            if n==1: await pg.screenshot(path='/tmp/e_0.png')
            await pg.mouse.up(button='right'); await pg.wait_for_timeout(300); print(o['t'],await pg.evaluate(q))
            if n==3: break
    for i in range(n): await pg.click('#undo2'); await pg.wait_for_timeout(400)
    print('zurück',await pg.evaluate(q))
run(f,1280,760,url='games/angelspiel/editor/')
async def g(pg):
    await pg.wait_for_timeout(2500); await pg.screenshot(path='/tmp/m_0.png')
run(g,360,740,True,ls={'angelspiel.settings':'{"admin":true,"quality":"mid"}'})
