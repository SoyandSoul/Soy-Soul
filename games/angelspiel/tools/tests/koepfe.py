# Sonderköpfe (alle acht): Auswahl im Testmodus und unter „Figur“, Speichern, Stirnlampe, Fangpose, im normalen Spiel nicht vorhanden. Bilder /tmp/kp_*.png
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from film import *
from PIL import Image
def ok(n,c,i=''): print('ok  ' if c else 'FEHLT',n,i)
FANG="""([id,len])=>{const P=window.__play,F=P.fishing,p=P.player,W=P.world;document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'));if(F.state==='off'){p.x=24;for(let z=14;z<30;z+=.2)if(W.isWaterPoint(24,z)){p.z=z-.5;break}p.y=W.heightAt(p.x,p.z);p.rot=0;p.snapCam=true;p.context='fish';__still(1/60,5);p.rot=0;F.start()}__still(1/60,40);
  F.from.set(p.x+F.dir.x*4,-.1,p.z+F.dir.z*4);F.bobPos.copy(F.from);F.fish={id,len,weight:Math.round(len*len*len*.011),size:.7,power:.5};F.setState('landed');F.show=null;F.emit('caught',F.fish);F.show.full=true;F._startShow();for(let i=0;i<200&&!F.presented;i++)__still(1/60,1);__still(1/60,90)}"""
async def admin(pg,an):
    await pg.evaluate("an=>{const s=JSON.parse(localStorage.getItem('angelspiel.settings')||'{}');s.admin=an;localStorage.setItem('angelspiel.settings',JSON.stringify(s))}",an); await pg.reload(); await pg.wait_for_function("()=>window.__play"); await pg.wait_for_timeout(1500)
async def f(pg):
    kopf=lambda:pg.evaluate("()=>window.__play.player.mask||''")
    ok('Normales Spiel: keine Auswahl',await pg.evaluate("()=>!document.querySelector('#adK')") and await kopf()=='')
    await admin(pg,True); ims=[]
    KP=('fisch','wurm','tukan','hammer','frosch','katze','eule','kueken')
    for k in KP:
        await pg.evaluate("()=>document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'))"); await pg.click('#bAdmin'); await pg.click(f'#adK [data-k={k}]'); ok(k+': im Testmodus gewählt',await kopf()==k and await pg.locator(f'#adK [data-k={k}].on').count()==1)
        if k=='fisch': await pg.locator('#adK').scroll_into_view_if_needed(); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/kp_auswahl.png')
        await pg.reload(); await pg.wait_for_function("()=>window.__play"); await pg.wait_for_timeout(1500); ok(k+': nach dem Neustart noch da',await kopf()==k)
        await pg.evaluate("async()=>{const P=__play,p=P.player;document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'));P.save.own.tool=['lamp','net','thermos'];for(const t of (await import('./shared/trophies.js')).TROPHIES)P.save.troph[t.id]=1;P.trophyQ.length=0;P.clock.time=11;P.clock.setWeather('sun',true);P.clock.paused=true;p.mode='free';p.freeSide=0;p.freeYaw=25;p.lock=true;await __hand();__still(1/60,200)}"); await shot(pg,'/tmp/x.png'); ims.append(Image.open('/tmp/x.png').convert('RGB'))
        ok(k+': Ausrüstungswechsel behält den Kopf',await kopf()==k); await pg.evaluate("()=>{const P=__play;P.clock.time=22.9;__still(1/60,30)}"); await shot(pg,'/tmp/x.png'); ims.append(Image.open('/tmp/x.png').convert('RGB')); await pg.evaluate("()=>{const P=__play;P.clock.time=11;P.player.mode='walk';P.player.lock=false;__still(1/60,60)}")
        for c in (('perch',26),('pike',104)):
            await pg.evaluate(FANG,list(c)); await pg.wait_for_timeout(900); await pg.evaluate("()=>{document.getElementById('mAsk').classList.add('hidden');__step(1/60,3)}"); await pg.screenshot(path='/tmp/x.png'); ims.append(Image.open('/tmp/x.png').convert('RGB')); await pg.evaluate("()=>{document.getElementById('cOk').click();__still(1/60,10)}")
        await pg.reload(); await pg.wait_for_function("()=>window.__play"); await pg.wait_for_timeout(1500)
    b=240;h=int(b*ims[0].size[1]/ims[0].size[0]); s=Image.new('RGB',(8*b,4*h)); [s.paste(m.resize((b,h)),((i%8)*b,(i//8)*h)) for i,m in enumerate(ims)]; s.save('/tmp/kp_szenen.png')
    await pg.evaluate("()=>{document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'));document.querySelector('#tabs [data-tab=char]').click()}"); await pg.wait_for_timeout(600)
    if await pg.locator('#charBody [data-mask]').count()==0: print('     Knöpfe:',await pg.evaluate("()=>[...document.querySelectorAll('button')].filter(b=>/figur|aussehen/i.test(b.textContent)).map(b=>[b.id,b.textContent])"))
    else:
        await pg.screenshot(path='/tmp/kp_figur.png'); await pg.locator('#charBody [data-mask=""]').evaluate('e=>e.click()'); ok('Unter Figur zurück zum Menschen',await kopf()==''); await pg.locator('#charBody [data-mask=fisch]').evaluate('e=>e.click()'); ok('Unter Figur Fischkopf',await kopf()=='fisch')
    ok('Aussehen selbst unverändert',await pg.evaluate("()=>!('mask' in __play.player.char)&&!/fisch|wurm|tukan|hammer|frosch|katze|eule|kueken/.test(JSON.stringify(__play.player.char))"))
    await admin(pg,False); ok('Testmodus aus: wieder der Mensch',await kopf()==''); await shot2(pg)
async def shot2(pg): await pg.screenshot(path='/tmp/kp_normal.png')
go(f,412,860,'high')
