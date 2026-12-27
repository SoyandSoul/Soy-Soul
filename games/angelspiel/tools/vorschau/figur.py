import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from vor import *
from PIL import Image
async def f(pg):
    print(await pg.evaluate("""async()=>{const P=window.__play,p=P.player,W=P.world;P.clock.time=11;P.clock.paused=true;P.clock.setWeather('sun',true);document.querySelectorAll('.modal').forEach(m=>m.classList.add('hidden'));
      const {makeAngler}=await import('./shared/player.js');const t0=performance.now();p.mode='free';p.lock=true;window.__hand();window.__still(1/60,40);return [p.x,p.z,p.rot,P.renderer.info.render.triangles]}"""))
    ims=[]
    for m,yaw in [(None,0),('a',0),('b',0),('c',0),(None,150),('a',150),('b',150),('c',150)]:
        r=await pg.evaluate("""([m,y])=>{const p=window.__play.player;p.kit=m?{model:m,rod:'spin',reel:'r2',bait:'worm',lantern:true}:null;p.setChar(window.__play.design.char);p.freeSide=0;p.freeYaw=y;p.snapCam=true;p.blinkT=9;window.__still(1/60,60);p.blinkT=9;let n=0;p.mesh.traverse(o=>{if(o.isMesh)n+=o.geometry.attributes.position.count/(o.geometry.index?1:1)/3});return Math.round(n)}""",[m,yaw]); print(m,yaw,r)
        await shot(pg,'/tmp/m.png'); Image.open('/tmp/m.png').save(f'/tmp/fig_{m or 0}_{yaw}.png'); ims.append(Image.open('/tmp/m.png').convert('RGB'))
    w,h=ims[0].size; c=ims[0].crop; W=int(h*.62); s=Image.new('RGB',(W*4,h*2)); [s.paste(im.crop(((w-W)//2,0,(w+W)//2,h)),((i%4)*W,(i//4)*h)) for i,im in enumerate(ims)]; s.save('/tmp/m_all.png'); print(s.size)
go(f,900,640,'high')
