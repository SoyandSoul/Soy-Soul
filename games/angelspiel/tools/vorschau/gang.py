import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from vor import *
import os,time
OUT='/tmp/gang'; os.system('rm -rf /tmp/gang; mkdir -p /tmp/gang'); STILL=len(sys.argv)>1
async def f(pg):
    print(await pg.evaluate("""async()=>{const P=window.__play,p=P.player,W=P.world;await P.travelTo('nordsee');await new Promise(r=>setTimeout(r,2500));P.clock.time=10.5;P.clock.paused=true;P.clock.setWeather('sun',true);document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'));
      const m=P.map;let b=null,bs=-1;for(let x=4;x<m.w-4;x+=1.5)for(let z=4;z<m.h-4;z+=1.5)for(let a=0;a<6.28;a+=.2){let k=0,h0=W.heightAt(x,z);for(;k<30;k+=.5){const X=x+Math.sin(a)*k,Z=z+Math.cos(a)*k;if(X<3||Z<3||X>m.w-3||Z>m.h-3||!W.walkable(X,Z)||W.waterAt(X|0,Z|0)||W.groundAt(X|0,Z|0)!==3||W.heightAt(X,Z)<.12||Math.abs(W.heightAt(X,Z)-h0)>.8||m.objects.some(o=>Math.hypot(o.x-X,o.z-Z)<1.3))break}if(k>bs){bs=k;b=[x,z,a]}}
      window.L=b;p.canStand;P.fishing.school&&0;window.__hand();window.__still(1/60,30);return [b,bs]}"""))
    for m in ['0','a','b','c']:
        await pg.evaluate("""m=>{const P=window.__play,p=P.player,[x,z,a]=window.L;p.kit=m==='0'?null:{model:'b',rod:'spin',reel:'r2',lantern:true,bait:'worm'};p.gaitV=null;p.setChar(P.design.char);if(m!=='0')p.gaitV=window.G[m];p.x=x;p.z=z;p.rot=a;p.vx=p.vz=p.speed=0;p.phase=0;p.J=null;p.mode='walk';p.snapCam=true;window.t=0;
          window.fr=(dt)=>{const t=window.t+=dt,A=a*180/Math.PI+180,Y=t<4.2?A-88:t<4.9?A-88+88*(t-4.2)/.7:A;p.manual=9;p.view.yaw=Y;p.view.vYaw=0;p.view.pitch=9;const go=t>.4&&t<9.3,r=t>7;const y=Y*Math.PI/180,D=[Math.sin(a),Math.cos(a)];p.input={x:go?D[0]*Math.cos(y)-D[1]*Math.sin(y):0,z:go?D[0]*Math.sin(y)+D[1]*Math.cos(y):0,run:r};p.adj.walk.zoom=.43;p.adj.walk.pitch=-9}}""",m) if m=='x' else None
        await pg.evaluate("""async m=>{const {GAITS}=await import('./shared/player.js');window.G=GAITS;const P=window.__play,p=P.player,[x,z,a]=window.L;p.kit=m==='0'?null:{model:'b',rod:'spin',reel:'r2',lantern:true,bait:'worm'};p.gaitV=m==='0'?null:GAITS[m];p.setChar(P.design.char);p.x=x;p.z=z;p.rot=a;p.vx=p.vz=p.speed=0;p.phase=0;p.J=null;p.mode='walk';p.adj.walk.zoom=.43;p.adj.walk.pitch=-9;p.snapCam=true;window.t=0;window.steps=0;window.slip=[];p.onStep=()=>{if(window.t>1.5&&window.t<4)window.steps++};window.I={x:0,z:0,run:false};const inp={};for(const k of ['x','z','run'])Object.defineProperty(inp,k,{get:()=>window.I[k],set(){}});Object.defineProperty(p,'input',{configurable:true,get:()=>inp,set(){}});p.lock=false;
          const A=a*180/Math.PI+180;window.fr=(dt,n)=>{for(let i=0;i<n;i++){const t=window.t+=dt,Y=t<4.2?A-88:t<4.9?A-88+88*(t-4.2)/.7:A;p.manual=9;p.view.yaw=Y;p.view.vYaw=0;const go=t>.4&&t<9.2,y=Y*Math.PI/180,D=[Math.sin(a),Math.cos(a)];window.I.x=go?D[0]*Math.cos(y)-D[1]*Math.sin(y):0;window.I.z=go?D[0]*Math.sin(y)+D[1]*Math.cos(y):0;window.I.run=t>7;if(t>2&&t<4)window.slip.push(p.slip||0);if(i<n-1)window.__still(dt,1);else return window.__shot('image/jpeg',.92,dt)}}}""",m)
        t0=time.time()
        for i in range(240):
            if STILL and i not in(40,43,46,49,52,55,130,136,190,194): await pg.evaluate("()=>{const s=window.__shot;window.__shot=(a,b,d)=>window.__still(d,1);window.fr(1/48,2);window.__shot=s}"); continue
            d=await pg.evaluate("()=>window.fr(1/48,2)"); open(f'{OUT}/{m}_{i:03d}.jpg','wb').write(base64.b64decode(d.split(',')[1]))
            if i==84: pass
        print(m,round(time.time()-t0),await pg.evaluate("()=>[window.steps/2.5*60,window.__play.player.speed.toFixed(2),(window.slip.reduce((a,b)=>a+b,0)/window.slip.length).toFixed(2)]"))
go(f,540,500,'high')
