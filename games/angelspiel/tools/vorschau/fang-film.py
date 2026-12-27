import sys,time,os; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from vor import *; import importlib; f1=importlib.import_module('fang')
os.system('mkdir -p /tmp/fang')
async def f(pg):
    await pg.add_style_tag(content='.modal{display:none!important}')
    await pg.evaluate("async()=>{const {GAITS}=await import('./shared/player.js');window.G=GAITS;window.__hand()}"); await pg.evaluate(f1.SETUP)
    for ci,(c,N) in enumerate(zip(f1.CASES,(0,150,150))):
        if N==0: continue
        t=time.time(); await pg.evaluate(f1.CATCH,list(c))
        for i in range(N):
            d=await pg.evaluate("()=>{window.__still(1/60,1);return window.__shot('image/jpeg',.93,1/60)}"); open(f'/tmp/fang/{ci}_{i:03d}.jpg','wb').write(base64.b64decode(d.split(',')[1]))
        await pg.evaluate("()=>{const F=window.__play.fishing;F.stop();window.__still(1/60,20)}"); print(ci,round(time.time()-t))
go(f,432,768,'high')
