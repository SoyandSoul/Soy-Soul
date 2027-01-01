# Fangpose (Fisch hängt an der Rute) und Fischformen im Wasser. Bilder /tmp/fs_*.png; prüft Wurftempo und Vibrationsweg
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
SAVE='{"xp":0,"tut":99,"story":1,"tip2":1,"counts":{"roach":9,"pike":1},"records":{"pike":{"len":130,"weight":2500}},"medals":{"roach":2},"money":900,"baits":{"worm":20},"cooler":[]}'
def ok(n,c,i=''): print('ok  ' if c else 'FEHLT',n,i)
UFER="()=>{const P=window.__play,p=P.player,W=P.world;p.x=24;for(let z=14;z<30;z+=.2)if(W.isWaterPoint(24,z)){p.z=z-.5;break}p.rot=0;p.y=W.heightAt(p.x,p.z);p.snapCam=true;P.clock.time=11}"
async def f(pg,L):
    async def gt(s): await pg.evaluate("s=>new Promise(r=>{const p=window.__play.player,t=p.t;const f=()=>p.t-t>=s?r():setTimeout(f,15);f()})",s)
    # App nachstellen: die Vibration muss über Android laufen
    await pg.evaluate("()=>{window.__v=[];window.Capacitor={isNativePlatform:()=>true,nativePromise:async(a,b,c)=>{__v.push([a,b,c]);return{vibrator:true}}};document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'));const q=__play.trophyQ;q.length=0;q.push=()=>0}")
    await pg.evaluate(UFER); await gt(.5); await pg.evaluate("()=>window.__play.fishing.start()"); await gt(.6)
    if L=='p':
        await pg.evaluate("()=>window.__play.fishing.press()"); await gt(.3); a=await pg.evaluate("()=>window.__play.fishing.power"); await gt(.9); b=await pg.evaluate("()=>window.__play.fishing.power"); ok('Wurf lädt langsam',a<.22 and .35<b<.65,(round(a,2),round(b,2))); await pg.evaluate("()=>{window.__play.fishing.charging=false}")
    for i,(id,ln,full) in enumerate((('perch',24,False),('carp',62,True),('pike',118,True),('eel',80,False),('flounder',40,False),('wels',190,True))):
        if L=='q' and i not in (1,2): continue
        await pg.evaluate("""([id,len,full])=>{const P=window.__play,F=P.fishing,p=P.player;F.from.set(p.x+F.dir.x*4,-.1,p.z+F.dir.z*4);F.fish={id,len,weight:len*20,size:.7,power:.5};F.setState('landed');F.show=null;F.emit('caught',F.fish);F.show.full=full;F._startShow()}""",[id,ln,full])
        if i==1: await gt(.45); await pg.screenshot(path=f'/tmp/fs_{L}_flug.png')
        await pg.wait_for_function("()=>window.__play.fishing.presented",timeout=60000); await gt(.7); await pg.screenshot(path=f'/tmp/fs_{L}_{i}b.png'); await gt(2); await pg.screenshot(path=f'/tmp/fs_{L}_{i}.png')
        if i<1: # nur kleine Fische hängen an der Rute, große siehe figur-fang.py
            d=await pg.evaluate("()=>{const F=window.__play.fishing,m=F.fishM,a=F.line.geometry.attributes.position,V=m.position.clone().set(F.mouth[0],F.mouth[1],0);m.updateMatrixWorld();m.localToWorld(V);const n=F.lineN-1;return [Math.hypot(V.x-a.getX(n),V.y-a.getY(n),V.z-a.getZ(n)),m.rotation.z,F.tip.y-V.y]}"); ok(f'{id}: hängt mit dem Maul am Haken, Kopf oben',d[0]<.02 and abs(d[1]-1.571)<.2 and d[2]>.1,[round(x,2) for x in d])
        await pg.evaluate("()=>document.getElementById('cOk').click()"); await gt(.3)
    if L=='p':
        v=await pg.evaluate("()=>__v"); ok('Vibration geht an Android',len(v)>3 and all(x[0]=='Vibration' and min(x[2]['pattern'][::2])>=22 for x in v),v[0])
        await pg.evaluate("()=>{bSet.click();vibTest.click();vibTest.scrollIntoView({block:'center'})}"); await gt(.3); await pg.screenshot(path='/tmp/fs_p_set.png'); await pg.evaluate("()=>bSet.click()")
        # alle Arten nebeneinander ins Wasser legen
        await pg.set_viewport_size({'width':1100,'height':620})
        await pg.evaluate("""()=>{const P=window.__play,F=P.fishing,S=F.school,p=P.player;F.stop();S.update=()=>{};const T=P.world.map,ids=['roach','rudd','bleak','carp','bream','tench','pike','browntrout','salmon','perch','zander','wels','burbot','eel','flounder','turbot','sturgeon','garfish','mackerel','char'];
          S.list.length=0;const cx=24,cz=24;let i=0;for(const id of ids){const x=cx-4.5+(i%5)*2.2,z=cz-2+Math.floor(i/5)*1.7;S.spawn(x,z,{id,len:{pike:90,wels:110,sturgeon:120,salmon:80,eel:70}[id]||42});i++}
          for(const f of S.list){f.h=Math.PI/2;f.a=1}
          S.count=0;const U=Object.getPrototypeOf(S).update;const free=S.free;S.free=()=>false;S.update=(dt)=>{for(const f of S.list){f.state='hooked'}U.call(S,dt,cx,cz)};document.querySelectorAll('.top,.tk,.stick,.big').forEach(e=>e.style.display='none')}""")
        await pg.evaluate("()=>{const P=window.__play;P.world.map&&0;P.player.updateCam=function(dt,c){c.position.set(23.9,9.5,26.6);c.fov=50;c.updateProjectionMatrix();c.lookAt(23.9,0,24.4)}}"); await gt(1); await pg.screenshot(path='/tmp/fs_wasser.png')
for L,w,h in (('p',390,844),('q',844,390)): run(lambda pg:f(pg,L),w,h,True,ls={'angelspiel.settings':'{"quality":"mid"}','angelspiel.save':SAVE})
