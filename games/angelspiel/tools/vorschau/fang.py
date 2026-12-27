import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from vor import *
import os,time
from PIL import Image
CASES=[('perch',26,'brust',False),('pike',96,'brust',True),('carp',78,'hoch',True)]
KIT="{model:'b',rod:'spin',reel:'r2',lantern:true}"
SETUP="""()=>{const P=window.__play,p=P.player,W=P.world;P.clock.time=11;P.clock.paused=true;P.clock.setWeather('sun',true);document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'));p.kit=%s;p.gaitV=window.G.b;p.setChar(P.design.char);
  p.x=24;for(let z=14;z<30;z+=.2)if(W.isWaterPoint(24,z)){p.z=z-.5;break}p.rot=0;p.y=W.heightAt(p.x,p.z);p.snapCam=true}"""%KIT
CATCH="""([id,len,h,full])=>{const P=window.__play,F=P.fishing,p=P.player;p.rot=0;p.pose=null;if(F.state==='off'){p.context='fish';F.start()}F.dir.set(0,0,1);p.rot=0;F.bigHold=h;window.__still(1/60,50);F.from.set(p.x+F.dir.x*4,-.1,p.z+F.dir.z*4);F.bobPos.copy(F.from);F.fish={id,len,weight:len*len*len*.011,size:.7,power:.5};F.setState('landed');F.show=null;F.emit('caught',F.fish);F.show.full=full;F._startShow()}"""
if __name__=='__main__':
    async def f(pg):
        await pg.evaluate("async()=>{const {GAITS}=await import('./shared/player.js');window.G=GAITS;window.__hand()}"); await pg.evaluate(SETUP)
        w=h=0; ims=[]
        for c in CASES:
            await pg.evaluate(CATCH,list(c)); t=0
            for T in (.15,.3,.45,.6,.8,1.1,2.4):
                n=max(1,round((T-t)*60)); t=T; await pg.evaluate("n=>window.__still(1/60,n)",n); await shot(pg,'/tmp/m.png'); ims.append(Image.open('/tmp/m.png').convert('RGB'))
            await pg.evaluate("()=>{const F=window.__play.fishing;F.stop();document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'));window.__still(1/60,20)}")
        w,h=ims[0].size; s=Image.new('RGB',(7*280,3*int(280*h/w))); H=int(280*h/w)
        for i,im in enumerate(ims): s.paste(im.resize((280,H)),((i%7)*280,(i//7)*H))
        s.save('/tmp/f_all.png'); print(s.size)
    go(f,560,620,'high')
