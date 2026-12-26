# Editor: gestreute Pflanzen anklicken und löschen, "Alle dieser Art", Zurück, Löschpinsel im Meer. Bilder in /tmp/m_*.png
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
POS="""(k)=>{const E=window.__editor,W=E.world,V=E.camera.position.constructor,c=[...document.querySelectorAll('canvas')].sort((a,b)=>b.clientWidth-a.clientWidth)[0],r=c.getBoundingClientRect(),o=[];
 for(const im of Object.values(W.inst))if(im.userData.model===k)for(const it of im.userData.items||[]){const v=new V(it[0],it[1]+.05,it[2]).project(E.camera),x=r.left+(v.x+1)/2*r.width,y=r.top+(1-v.y)/2*r.height;if(x>420&&x<980&&y>180&&y<560)o.push([x,y])}return o}"""
CNT="(k)=>Object.values(window.__editor.world.inst).filter(i=>i.userData.model===k).reduce((a,i)=>a+i.userData.items.length,0)"
async def f(pg):
    await pg.wait_for_timeout(2500); await pg.click('[data-tool=select]'); await pg.wait_for_timeout(400)
    for k in ('wleaf','lily','reeds','flower','shoreRock'):
        L=await pg.evaluate(POS,k); n=await pg.evaluate(CNT,k); got=''
        for x,y in L[:8]:
            await pg.mouse.click(x,y); await pg.wait_for_timeout(120); got=await pg.evaluate("()=>window.__editor.S.deco?.k||(window.__editor.S.selected&&'Objekt '+window.__editor.S.selected.t)||''")
            if got==k: break
        if k=='lily': await pg.screenshot(path='/tmp/m_0.png')
        if got==k: await pg.keyboard.press('Delete'); await pg.wait_for_timeout(500)
        print(k,'sichtbar',len(L),'getroffen',got,'Anzahl',n,'->',await pg.evaluate(CNT,k))
    print('gespeichert',await pg.evaluate("()=>window.__editor.map.gone.size")); await pg.click('#undo2'); await pg.wait_for_timeout(900); print('nach Zurück',await pg.evaluate("()=>window.__editor.map.gone.size"))
    L=await pg.evaluate(POS,'wleaf')
    for x,y in L[:10]:
        await pg.mouse.click(x,y); await pg.wait_for_timeout(120)
        if await pg.evaluate("()=>window.__editor.S.deco?.k")=='wleaf': await pg.click('[data-act=decoAll]'); await pg.wait_for_timeout(700); break
    print('alle Schwimmblätter weg:',await pg.evaluate(CNT,'wleaf'))
    await pg.evaluate("()=>window.__editor.goWorld('nordsee')"); await pg.wait_for_timeout(3500); print('Nordsee Schwimmblätter',await pg.evaluate(CNT,'wleaf'),await pg.evaluate(CNT,'wup'),'Muscheln',await pg.evaluate(CNT,'shell'))
    s=await pg.evaluate("()=>window.__editor.map.objects.length"); await pg.evaluate("()=>window.__editor.goWorld('ostsee')"); await pg.wait_for_timeout(3500); await pg.click('[data-tool=region]'); await pg.wait_for_timeout(300); await pg.click('[data-region=baltic]'); await pg.wait_for_timeout(900); await pg.screenshot(path='/tmp/m_1.png')
    await pg.click('[data-tool=ground]'); await pg.wait_for_timeout(500); await pg.screenshot(path='/tmp/m_2.png')
run(f,1280,760,url='games/angelspiel/editor/')
