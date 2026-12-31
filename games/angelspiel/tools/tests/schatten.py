# Wie unruhig sind die Schatten? Aufruf: schatten.py [low|mid|high] [karte]. Reiner Schattenanteil über die Zeit. A: Kamera folgt, Ausschnitt um die Figur samt Schatten. B: Kamera steht, Uhr läuft (Sonne wandert)
import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from film import *
import numpy as np, io
from PIL import Image
Q=sys.argv[1] if len(sys.argv)>1 else 'mid'; MAP=sys.argv[2] if len(sys.argv)>2 else 'waldteich'
async def f(pg):
    await pg.evaluate("""async()=>{const P=__play,p=P.player,W=P.world;document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'));P.clock.time=9;P.clock.setWeather('sun',true);await __hand();__still(1/60,30);p.spawn();p.lock=false;p.mode='walk';
      const I={x:0,z:0,run:false},inp={};for(const k in I)Object.defineProperty(inp,k,{get:()=>I[k],set(){}});Object.defineProperty(p,'input',{get:()=>inp,set(){}});window.I=I;__still(1/60,60);
      const L=W.sun.shadow;window.__M=()=>{const a=__shot('image/png',1,1/60);L.intensity=0;P.pix.render(W.scene,P.camera);const b=P.renderer.domElement.toDataURL('image/png');L.intensity=1;return [a,b]}}""")
    g=lambda u:np.asarray(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('L'),dtype=float)
    async def seq(n):
        R=[]
        for i in range(n): a,b=await pg.evaluate("()=>__M()"); R.append(1-g(a)/np.maximum(g(b),8))
        return np.clip(np.stack(R),0,1)
    def rep(name,m):
        d=np.diff(m,axis=0); rv=(np.minimum(np.abs(d[1:]),np.abs(d[:-1]))*(d[1:]*d[:-1]<0)); s=(m.max(0)>.15).sum()
        print(f'{name:28s} hin-und-her {rv.sum()/len(rv)/s*1000:.2f}   Ungleichmäßigkeit {np.abs(np.diff(np.abs(d).sum((1,2)))).mean()/s*1000:.1f}',flush=True)
    await pg.evaluate("()=>{I.z=.9;I.x=.2;I.run=true;__still(1/60,20)}"); m=await seq(24); rep('laeuft, um die Figur',m[:,150:380,140:380])
    await pg.evaluate("()=>{I.x=I.z=0;__still(1/60,60)}"); m=await seq(24); rep('steht, Sonne wandert',m)
go(f,520,440,Q,save=SAVE.replace('"v":2','"v":2,"mapId":"%s","open":["waldteich","see","fluss"]'%MAP))
