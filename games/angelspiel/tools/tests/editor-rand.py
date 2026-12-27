# Kartenrand und eigene Styles im Editor. Bilder in /tmp/r_*.png
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
def ok(n,c,i=''): print('ok  ' if c else 'FEHLT',n,i)
async def f(pg):
    E=pg.evaluate; await pg.wait_for_timeout(1500); await E("()=>window.__editor.goWorld('nordsee')"); await pg.wait_for_timeout(2500)
    # Weltpunkt -> Bildschirm
    P=lambda x,z:E("([x,z])=>{const e=window.__editor,v=e.camera.position.clone().set(x,Math.max(0,e.world.heightAt(x,z)),z).project(e.camera);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]}",[x,z])
    st=lambda:E("()=>{const m=window.__editor.map;return [m.rim.own,m.rim.objects.length,m.objects.length]}")
    a=await st(); ok('Rand automatisch gefüllt',not a[0] and a[1]>5,a); await pg.screenshot(path='/tmp/r_0.png')
    await pg.click('[data-tool=rim]'); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/r_1.png')
    # rechts neben der Karte Wald malen
    await pg.click('[data-tool=ground]'); await pg.click('[data-b=pines]'); x,y=await P(84,50); await pg.mouse.move(x,y); await pg.mouse.down(); await pg.mouse.move(x+12,y+6,steps=4); await pg.mouse.up(); await pg.wait_for_timeout(900)
    b=await st(); ok('Malen im Rand',b[0] and b[1]==0 and b[2]==a[1]+a[2] and await E("()=>window.__editor.world.groundAt(84,50)===6"),b)
    enc=await E("async()=>{const w=await import('../shared/world.js'),m=window.__editor.map,t=w.encodeMap(m),n=w.decodeMap(t);return [t.length,w.encodeMap(n)===t,n.rim.own]}"); ok('Speichern und Laden gleich',enc[1] and enc[2],enc)
    await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(900); c=await st(); ok('Rückgängig: wieder automatisch',c==a,c)
    # Zaun im Rand löschen
    o=await E("()=>{const o=window.__editor.map.rim.objects.find(o=>o.t==='duenenzaun');return [o.x,o.z]}"); x,y=await P(*o); await pg.mouse.move(x,y); await pg.mouse.down(button='right'); await pg.mouse.up(button='right'); await pg.wait_for_timeout(700); d=await st(); ok('Zaun im Rand gelöscht',d[0] and d[2]<a[1]+a[2],d); await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(700)
    # Höhe über die Grenze hinweg
    await pg.click('[data-tool=height]'); h0=await E("()=>[window.__editor.world.heightAt(78.5,46.5),window.__editor.world.heightAt(81.5,46.5)]"); x,y=await P(80,46); await pg.mouse.move(x,y); await pg.mouse.down(); await pg.wait_for_timeout(5000); await pg.mouse.up(); await pg.wait_for_timeout(700); h1=await E("()=>[window.__editor.world.heightAt(78.5,46.5),window.__editor.world.heightAt(81.5,46.5)]"); ok('Hügel auf beiden Seiten der Grenze',h1[0]>h0[0]+.12 and h1[1]>h0[1]+.12,(h0,h1)); await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(700)
    # Zelt darf nicht in den Rand
    await pg.click('[data-tool=camp]'); await pg.click('[data-b=tent]'); x,y=await P(84,50); await pg.mouse.click(x,y); await pg.wait_for_timeout(200); ok('Zelt im Rand abgelehnt','Spielbereich' in await pg.inner_text('#toast'),await pg.inner_text('#toast'))
    # neu füllen
    await pg.click('[data-tool=rim]')
    for i,k in enumerate(('forest','baltic','mountain')): await pg.click(f'[data-b={k}]'); await pg.wait_for_timeout(1200); await pg.screenshot(path=f'/tmp/r_{i+2}.png'); ok('Füllen '+k,await E("k=>window.__editor.map.rimKind===k&&!window.__editor.map.rim.own",k))
    # Styles
    await pg.click('[data-tool=look]'); ok('keine Vorlagen mehr',await pg.locator('[data-style],[data-look]').count()==0); await pg.click('[data-act=saveOwn]'); await pg.fill('#nmIn','Warmer <Abend>'); await pg.keyboard.press('Enter')
    await E("()=>{const s=document.getElementById('s_sat');s.value=1.6;s.dispatchEvent(new Event('input',{bubbles:true}))}"); await pg.wait_for_timeout(300); t=await pg.inner_text('.own'); ok('aktueller und gesicherter Style','Aktueller Style' in t and 'Warmer <Abend>' in t,t.replace('\n',' | ')); await pg.screenshot(path='/tmp/r_5.png')
    await pg.click('[data-ren="0"]'); await pg.fill('#nmIn','Sommer'); await pg.keyboard.press('Enter'); await pg.click('[data-own="0"]'); await pg.wait_for_timeout(200); t=await pg.inner_text('.own'); ok('umbenannt und angewendet','Sommer' in t and 'Aktueller' not in t and await E("()=>window.__editor.style.sat<1.5"),t.replace('\n',' | '))
    await pg.click('[data-delown="0"]'); await pg.wait_for_timeout(200); ok('gelöscht',await pg.locator('[data-own]').count()==0)
run(f,1280,760,url='games/angelspiel/editor/')
