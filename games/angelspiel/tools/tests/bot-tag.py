# Ein Bot angelt einen ganzen Tag und in die Nacht, mit echtem Anschlag und Drill
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
import time
BOT="""()=>{const P=window.__play,F=P.fishing;window.__log=[];const L=x=>window.__log.push(x);let last='',t0=0;const oe=F.emit;F.emit=(e,d)=>{if(['early','late','lost','snapped','caught','strike'].includes(e))L(e+(e==='caught'?':'+d.id+' '+d.weight:''));oe(e,d)};
 window.__bot=setInterval(()=>{const c=document.getElementById('cOk');if(!document.getElementById('mCard').classList.contains('hidden')){c&&c.click();return}
  const a=document.getElementById('mAsk');if(!a.classList.contains('hidden')){L('Fenster: '+a.querySelector('h2').textContent);const b=[...a.querySelectorAll('button')];b.at(-1).click();return}
  const s=F.state;if(s!==last){last=s;t0=0}t0++;
  if(s==='off'&&P.player.context==='fish'){document.getElementById('big').dispatchEvent(new PointerEvent('pointerdown',{pointerId:7+Math.random()*1e6|0,bubbles:true}));document.getElementById('big').dispatchEvent(new PointerEvent('pointerup',{pointerId:7}))}
  if(s==='ready'){P.player.rot=0;F.dir.set(0,0,1);if(t0===3)F.press();if(t0===17)F.release();if(t0>22)t0=0}
  if(s==='bite'&&t0>3)F.press();
  if(s==='fight'){const f=F.fight;F.input.hold=f.fish-(f.bar+f.len/2)-f.barV*.32>0&&f.strain<.7}
 },50)}"""
async def f(pg):
    await pg.wait_for_timeout(1500); await pg.evaluate("()=>{const P=window.__play;P.clock.time=6;const p=P.player,W=P.world;p.x=24;for(let z=14;z<30;z+=.2)if(W.isWaterPoint(24,z)){p.z=z-.5;break}p.rot=0;p.y=W.heightAt(p.x,p.z);P.save.tasks.day=-1}"); await pg.wait_for_timeout(600); await pg.evaluate(BOT)
    await pg.wait_for_timeout(75000); await pg.evaluate("()=>{window.__play.clock.time=20.9}"); await pg.wait_for_timeout(25000); await pg.evaluate("()=>{window.__play.nightMode.mut=100;window.__play.clock.time=4.9}"); await pg.wait_for_timeout(12000)
    print('\n'.join(await pg.evaluate("()=>window.__log"))); print(await pg.evaluate("()=>{const P=window.__play,s=P.save;return [s.money,s.streak,s.cooler.length,s.cooler.map(c=>c.bonus),JSON.stringify(s.tasks.list.map(t=>[t.text,t.have,t.need,t.paid])),P.clock.day,P.clock.time]}"))
run(f,400,760,True,ls={'angelspiel.settings':'{"quality":"low"}','angelspiel.save':'{"xp":0,"tut":99,"story":1,"counts":{"roach":9},"records":{"roach":{"len":20,"weight":100}},"medals":{},"money":0,"baits":{"maggot":60},"bait":"maggot","cooler":[]}'})
