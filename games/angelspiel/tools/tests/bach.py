# Bach im Editor ziehen, einstellen, löschen; danach im Spiel in einem Becken angeln. Gespeichert wird nichts. Bilder in /tmp/k_*.png
import sys,os,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
def ok(n,c,i=''): print('ok  ' if c else 'FEHLT',n,i)
OUT={}
async def ed(pg):
    E=pg.evaluate; await pg.wait_for_timeout(1500); await E("()=>window.__editor.goWorld('bergsee')"); await pg.wait_for_timeout(2500)
    await pg.click('[data-tool=water]'); await pg.click('[data-b=bach]'); await pg.wait_for_timeout(300)
    while await pg.query_selector('[data-delbrook="0"]'): await pg.click('[data-delbrook="0"]'); await pg.wait_for_timeout(900) # der eingebaute Bach macht Platz
    P=lambda x,z:E("([x,z])=>{const e=window.__editor;e.camera.updateMatrixWorld();const v=e.camera.position.clone().set(x,Math.max(0,e.world.heightAt(x,z)),z).project(e.camera);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]}",[x,z])
    st=lambda:E("()=>{const e=window.__editor,b=e.world.brook;return [e.map.streams.length,b?b.pools.length:0,b?b.falls.length:0,b?+(b.runs[0].y[0]-b.runs[0].y[b.runs[0].N-1]).toFixed(1):0]}")
    path=await E('''()=>{const e=window.__editor,W=e.world,m=e.map,C=document.querySelector('canvas');e.camera.updateMatrixWorld();const see=(x,z)=>{const v=e.camera.position.clone().set(x,Math.max(0,W.heightAt(x,z)),z).project(e.camera),X=(v.x+1)/2*innerWidth,Y=(1-v.y)/2*innerHeight;return document.elementFromPoint(X,Y)?.tagName==='CANVAS'};
      let b=null,bs=-1;for(let x=3;x<m.w-3;x+=2)for(let z=3;z<m.h-3;z+=2){const h=W.heightAt(x,z);if(h<1.5||h>8||!see(x,z)||W.slopeAt(x,z)>1)continue;for(let a=0;a<6.28;a+=.3)for(let L=12;L<30;L+=2){const X=x+Math.cos(a)*L,Z=z+Math.sin(a)*L;if(X<2||Z<2||X>m.w-2||Z>m.h-2)break;if(!W.waterAt(X|0,Z|0)||W.dist[(Z|0)*m.w+(X|0)]<2)continue;let ok=0,p=h;for(let k=1;k<L;k++){const q=W.heightAt(x+(X-x)*k/L,z+(Z-z)*k/L);if(q<=p+.2)ok++;p=q}if(ok/L>.85&&see(X,Z)&&h+L*.1>bs){bs=h+L*.1;b=[[x,z],[X,Z]]}break}}
      const [p,q]=b;return [0,.25,.5,.75,1].map(k=>[p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k])}'''); print(path[0],path[-1])
    x,y=await P(*path[0]); await pg.mouse.move(x,y); await pg.mouse.down()
    for q in path[1:]: x,y=await P(*q); await pg.mouse.move(x,y,steps=6)
    await pg.screenshot(path='/tmp/k_0.png'); await pg.mouse.up(); await pg.wait_for_timeout(1200); a=await st(); ok('Bach gezogen',a[0]==1 and a[1]>=1,a); await pg.screenshot(path='/tmp/k_1.png')
    OUT['map']=await E("async()=>{const w=await import('../shared/world.js'),m=window.__editor.map,t=w.encodeMap(m),n=w.decodeMap(t);if(w.encodeMap(n)!==t)throw new Error('Laden ungleich');return t}")
    await E("()=>{const s=document.getElementById('bkw');s.value=3;s.dispatchEvent(new Event('input',{bubbles:true}))}"); await pg.wait_for_timeout(2500); ok('breiter',await E("()=>window.__editor.world.brook.runs[0].hw")==1.5)
    await E("()=>{document.getElementById('bkp').click()}"); await pg.wait_for_timeout(2500); ok('ohne Becken',(await st())[1]==0,await st())
    await pg.click('[data-delbrook="0"]'); await pg.wait_for_timeout(800); ok('gelöscht',(await st())[0]==0); await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(900); ok('Zurück holt ihn wieder',(await st())[0]==1)
    await E("()=>{const s=document.getElementById('wtone');s.value='moor';s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}))}"); await pg.wait_for_timeout(900); ok('Wasserfarbe',await E("()=>window.__editor.map.tone")=='moor'); await pg.screenshot(path='/tmp/k_2.png')
run(ed,1280,760,url='games/angelspiel/editor/')
async def sp(pg):
    E=pg.evaluate; await pg.context.route('**/maps/bergsee.json',lambda r:r.fulfill(status=200,content_type='application/json',body=OUT['map']))
    await E("()=>window.__play.travelTo('bergsee')"); await pg.wait_for_timeout(2500)
    r=await E("""()=>{document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'));const P=window.__play,p=P.player,W=P.world,q=W.brook.pools[0];P.clock.time=9;P.clock.paused=true;P.clock.setWeather('sun',true);
      let b=null;for(let a=0;a<6.28&&!b;a+=.2){const x=q.x+Math.cos(a)*(q.r+.9),z=q.z+Math.sin(a)*(q.r+.9);if(W.walkable(x,z)&&!W.isWaterPoint(x,z))b=[x,z]}p.x=b[0];p.z=b[1];p.y=W.heightAt(...b);p.rot=Math.atan2(q.x-b[0],q.z-b[1]);p.snapCam=true;
      const wade=[];for(let k=0;k<1;k+=.1)wade.push(+W.wadeDepth(q.x+(b[0]-q.x)*k,q.z+(b[1]-q.z)*k).toFixed(2));return {pool:[q.x,q.z,q.y,q.r],an:b,tiefe:wade,laut:W.brook.noise(...b)}}"""); print(r)
    ok('Becken tief genug',max(r['tiefe'])>.7); await pg.wait_for_timeout(900); await pg.screenshot(path='/tmp/k_3.png')
    r=await E("""async()=>{const P=window.__play,F=P.fishing,p=P.player,q=P.world.brook.pools[0];F.force={id:'char',quick:true,easy:true};p.startFish?p.startFish():0;document.querySelector('#bFish,#btnFish')?.click();await new Promise(r=>setTimeout(r,700));
      F.dir.set(q.x-p.x,0,q.z-p.z).normalize();if(F.state==='off')F.enter?.();const s=[F.state];const d=Math.hypot(q.x-p.x,q.z-p.z);F.power=Math.max(0,(d-2)/(F.rod.range-2));F.cast();for(let k=0;k<40&&F.state!=='wait';k++)await new Promise(r=>setTimeout(r,400));await new Promise(r=>setTimeout(r,300));s.push(F.state,+F.bobPos.y.toFixed(2),F.onWater);const c=F.context();return {s,poolY:+q.y.toFixed(2),tiefe:c.depth,strom:c.current}}"""); print(r)
    ok('Pose schwimmt im Becken',r['s'][3] and abs(r['s'][2]-r['poolY'])<.35 and r['strom']); await pg.screenshot(path='/tmp/k_4.png')
run(sp,1000,560,True,ls={'angelspiel.settings':'{"quality":"mid"}','angelspiel.save':'{"xp":0,"tut":99,"story":1,"counts":{"roach":9},"money":900,"baits":{"worm":20},"cooler":[]}'})
