# Vorschaubilder der seltenen Varianten: Tafel, im Wasser, Fang bei Tag und Nacht. Bilder /tmp/var_*.png
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
SAVE='{"xp":0,"tut":99,"tip2":1,"counts":{"roach":9},"money":900,"baits":{"worm":20},"cooler":[]}'
KINDS=['gold','albino','mond','koi','sturm','tinte']
# Nachtfenster und Hinweise ausblenden, die Fangkarte bleibt
HIDE="()=>{document.querySelectorAll('.modal').forEach(m=>{if(/Es wird Nacht|Tag \\d/.test(m.textContent))m.style.display='none'});document.querySelectorAll('body>*').forEach(e=>{if(/laufen ·|Angel auspacken/.test(e.textContent)&&!e.classList.contains('modal')&&!e.querySelector('canvas'))e.style.display='none'})}"
async def f(pg):
    async def gt(s): await pg.evaluate("s=>new Promise(r=>{const p=window.__play.player,t=p.t;const f=()=>p.t-t>=s?r():setTimeout(f,15);f()})",s)
    await pg.evaluate("()=>document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'))")
    # Tafel
    await pg.evaluate("""async K=>{const V=await import('./shared/variants.js'),D=await import('./shared/fishdata.js');await new Promise(r=>D.whenSprites(r));window.V=V;
      const o=document.createElement('div');o.id='tafel';o.style.cssText='position:fixed;inset:0;z-index:9999;background:#2b1c12;color:#f7ecd6;display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:34px repeat(7,1fr);gap:4px;padding:14px;font:700 20px Bricolage Grotesque,sans-serif';
      const ids=['carp','perch','pike'],cell=e=>{e.style.placeSelf='center';o.append(e)};const t=s=>{const e=document.createElement('div');e.textContent=s;cell(e)};t('');for(const i of ids)t(D.FISH_BY_ID[i].name);
      for(const k of [null,...K]){t(k?V.VARIANTS[k].name:'Normal');for(const i of ids){const c=document.createElement('canvas');D.drawFish(c,i);if(k)V.paintVariant(c,k,i.length*3+1);c.style.cssText='height:96px;image-rendering:pixelated';cell(c)}}document.body.append(o)}""",KINDS)
    await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/var_tafel.png'); await pg.evaluate("()=>tafel.remove()")
    # Fang
    await pg.set_viewport_size({'width':1000,'height':470})
    await gt(.4)
    await pg.evaluate("()=>{const P=window.__play,p=P.player,W=P.world;p.x=24;for(let z=14;z<30;z+=.2)if(W.isWaterPoint(24,z)){p.z=z-.5;break}p.rot=0;p.y=W.heightAt(p.x,p.z);p.snapCam=true;P.clock.time=11}"); await gt(.5); await pg.evaluate("()=>window.__play.fishing.start()"); await gt(.5)
    for id,ln,k,h in (('carp',62,'gold',11),('perch',38,'mond',4.2),('pike',95,'koi',13)):
        await pg.evaluate("""([id,len,k,h])=>{const P=window.__play,F=P.fishing,p=P.player;P.clock.time=h;F.from.set(p.x+F.dir.x*4,-.1,p.z+F.dir.z*4);F.fish={id,len,weight:len*20,size:.7,power:.5};F.setState('landed');F.show=null;F.emit('caught',F.fish);F._startShow();V.paintVariant(F.fishCv,k,5);F.fishTex.needsUpdate=true}""",[id,ln,k,h])
        await pg.wait_for_function("()=>window.__play.fishing.presented",timeout=60000); await gt(1.6); await pg.evaluate(HIDE); await pg.screenshot(path=f'/tmp/var_fang_{k}.png'); await pg.evaluate("()=>document.getElementById('cOk').click()"); await gt(.3)
    # im Wasser: normale Fische, dazwischen Varianten
    await pg.set_viewport_size({'width':1000,'height':700})
    for h in (11,4.2):
        await pg.evaluate("""([K,h])=>{const P=window.__play,F=P.fishing,S=F.school,p=P.player;P.clock.time=h;if(F.state!='off')F.stop();const U=Object.getPrototypeOf(S).update;S.list.length=0;const ids=['roach','carp','perch','rudd','carp','pike','perch','tench','bream','carp','pike','roach'],kk=[null,'gold',null,'albino',null,'mond','koi',null,null,'sturm','tinte',null];let i=0;
          for(const id of ids){S.spawn(24-3.9+(i%4)*2.5,24-1.7+Math.floor(i/4)*1.6,{id,len:id=='pike'?80:id=='roach'?24:48});const f=S.list[S.list.length-1];f.h=Math.PI/2+(i%3-1)*.35;f.a=1;const v=kk[i]&&V.VARIANTS[kk[i]];if(v){f.back.set(v.back);f.side.set(v.side);f.vv=v}i++}
          S.free=()=>false;S.update=dt=>{for(const f of S.list)f.state='hooked';U.call(S,dt,24,24);for(const f of S.list)if(f.vv&&Math.random()<dt*16)F._burst(f.x+(Math.random()-.5)*.7,.06,f.z+(Math.random()-.5)*.5,1,[f.vv.side,'#ffffff'],.05,.25)};
          document.querySelectorAll('.top,.tk,.stick,.big,.toast,.hud').forEach(e=>e.style.display='none');P.player.updateCam=function(dt,c){c.position.set(23.9,8,26.4);c.fov=50;c.updateProjectionMatrix();c.lookAt(23.9,0,24.1)}}""",[KINDS,h]); await gt(1.5); await pg.evaluate(HIDE); await pg.screenshot(path=f'/tmp/var_wasser_{int(h)}.png')
run(f,900,900,False,ls={'angelspiel.settings':'{"quality":"mid"}','angelspiel.save':SAVE})
