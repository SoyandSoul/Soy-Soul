# Zufallstest: tippt minutenlang wild auf alle Knöpfe, läuft, angelt, reist, schläft. Sucht Abstürze, kaputte Zahlen und Fenster, die sich nicht schließen lassen.
# Aufruf: affe.py [Schritte] [Zufallszahl] [admin]
import sys,os,random; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
N=int(sys.argv[1]) if len(sys.argv)>1 else 400; SEED=int(sys.argv[2]) if len(sys.argv)>2 else 1; ADM='admin' in sys.argv
JS="""(N0)=>{const P=__play,rnd=Math.random,pick=a=>a[rnd()*a.length|0],vis=e=>{const r=e.getBoundingClientRect();if(!(r.width>2&&r.height>2)||e.disabled)return false;const t=document.elementFromPoint(Math.min(innerWidth-1,Math.max(0,r.left+r.width/2)),Math.min(innerHeight-1,Math.max(0,r.top+r.height/2)));return t&&(e===t||e.contains(t)||t.contains(e))};
 const B=[...document.querySelectorAll('button,input[type=checkbox],[data-trip],#lvl,#tk')].filter(e=>vis(e)&&!['sAdmin'].includes(e.id)&&e.dataset.x!=='reset');const log=[];
 for(let i=0;i<N0;i++){const e=pick(B);if(!e||!e.isConnected)break;log.push(e.id||[...Object.entries(e.dataset)].flat().join(':')||e.textContent.slice(0,14));const id=rnd()*1e6|0,o={pointerId:id,bubbles:true,cancelable:true,pointerType:'touch',clientX:innerWidth-40,clientY:innerHeight-60};e.dispatchEvent(new PointerEvent('pointerdown',o));setTimeout(()=>e.dispatchEvent(new PointerEvent('pointerup',o)),rnd()*700);e.click();break}
 if(!document.getElementById('pChar').classList.contains('hidden')&&rnd()<.25)document.getElementById('charOk').click(); if(rnd()<.12)document.querySelectorAll('#mTent,#mBait').forEach(m=>m.classList.add('hidden'));
 if(P.fishing.state==='off'&&rnd()<.25){const S=window.__ufer=window.__ufer?.m===P.map?window.__ufer:{m:P.map,a:[]};if(!S.a.length)for(let q=0;q<4000&&S.a.length<40;q++){const x=rnd()*P.map.w,z=rnd()*P.map.h;if(!P.player.canStand(x,z))continue;for(let r=0;r<6.3;r+=.5)if(P.world.castWater(x+Math.sin(r)*2.2,z+Math.cos(r)*2.2)){S.a.push([x,z,r]);break}}const q=pick(S.a);if(q&&!P.player.boat){[P.player.x,P.player.z,P.player.rot]=q;P.player.y=P.world.heightAt(q[0],q[1]);setTimeout(()=>dispatchEvent(new KeyboardEvent('keydown',{key:'f',bubbles:true})),250)}}
 if(P.fishing.state==='bite'&&rnd()<.8)P.fishing.press();if(P.fishing.state==='fight'&&P.fishing.fight&&rnd()<.5){const F=P.fishing.fight;F.progress=.99;F.bar=F.fish-F.len/2}
 if(rnd()<.5){const k=pick(['w','a','s','d','f','r','b',' ',' ','escape','shift']);dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true}));setTimeout(()=>dispatchEvent(new KeyboardEvent('keyup',{key:k,bubbles:true})),rnd()*900)}
 if(rnd()<.05)P.clock.time=(P.clock.time+rnd()*6)%24;if(rnd()<.03)P.clock.setWeather(pick(['sun','rain','fog','wind','thunder','storm','snow','cloud']),true);if(rnd()<.05){const L=P.world,p=P.player;for(let q=0;q<60;q++){const x=rnd()*L.map.w,z=rnd()*L.map.h;if(!p.boat&&P.fishing.state==='off'&&p.canStand(x,z)){p.x=x;p.z=z;p.y=L.heightAt(x,z);break}}}
 const s=P.save,bad=[];if(!Number.isFinite(s.money)||s.money<0)bad.push('Geld '+s.money);if(!Number.isFinite(P.player.x+P.player.y+P.player.z))bad.push('Figur weg');if(!Number.isFinite(P.camera.position.x))bad.push('Kamera');if(s.cooler.length>60)bad.push('Kühlbox '+s.cooler.length);if(s.pond.fish.length>14)bad.push('Teich');for(const k in s.baits)if(!(s.baits[k]>=0))bad.push('Köder '+k);
 return [log.join(','),P.fishing.state,[...document.querySelectorAll('.modal:not(.hidden),#pChar:not(.hidden)')].map(m=>m.id).join(),bad]}"""
async def f(pg):
    await pg.evaluate("s=>{let a=s;Math.random=()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}",SEED); await pg.wait_for_timeout(1200); last='';same=0;seen={}
    for i in range(N):
        try: l,st,mo,bad=await pg.evaluate(JS,1)
        except Exception as e: print('Schritt',i,'Abbruch',str(e)[:200]); await pg.wait_for_function("()=>window.__play"); continue
        seen[st]=seen.get(st,0)+1
        for m in (mo.split(',') if mo else []): seen[m]=seen.get(m,0)+1
        if bad: print('KAPUTT bei Schritt',i,l,bad); break
        same=same+1 if mo and mo==last else 0; last=mo
        if same==120: print('Fenster klemmt?',mo)
        await pg.wait_for_timeout(random.choice((30,60,120,300)))
    print('gesehen:',seen); print(await pg.evaluate("()=>{const s=__play.save;return {karte:__play.map.id,geld:s.money,arten:Object.keys(s.counts).length,tag:__play.clock.day,teich:s.pond.lv,troph:Object.keys(s.troph).length}}"))
random.seed(SEED); ow={'angelspiel.settings':'{"quality":"low"%s}'%(',"admin":true' if ADM else '')}
if not ADM: ow['angelspiel.save']='{"v":2,"tut":99,"story":1,"counts":{"roach":9,"perch":3},"medals":{"roach":2,"perch":2},"money":3000,"baits":{"worm":40,"maggot":40},"open":["waldteich","see","fluss","ostsee"],"cooler":[{"id":"roach","len":20,"weight":90,"t":1},{"id":"perch","len":20,"weight":90,"t":2}]}'
run(f,412,840,True,ls=ow)
