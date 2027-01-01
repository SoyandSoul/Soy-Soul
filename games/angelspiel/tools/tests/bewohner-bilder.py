# Alle sieben Bewohner auf ihren Karten: Platz gefunden, ansprechbar, Bild
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from film import go,shot
OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp/be'; os.makedirs(OUT,exist_ok=True)
S='{"v":2,"xp":0,"tut":99,"story":1,"tip2":1,"counts":{"roach":9},"open":["waldteich","see","fluss","nebelmoor","nordsee","bergsee","ostsee"],"sternV":1,"money":900,"baits":{"worm":20},"cooler":[],"clock":{"time":11},"own":{"camp":["smoker","bed","lights","board"]}}'
async def f(pg):
    E=pg.evaluate; await E("()=>__hand()")
    for m in ['waldteich','see','fluss','nebelmoor','nordsee','bergsee','ostsee']:
        if m!='waldteich': await E("m=>{__play.travelTo(m)}",m); await pg.wait_for_timeout(2600)
        await E("()=>{document.getElementById('mAsk').classList.add('hidden');__play.clock.time=11;__step(.03,2)}")
        r=await E("""()=>{const f=__play.story.fig,p=__play.player;if(!f)return null;const t=__play.map.objects.find(o=>o.t==='tent');let ok=0;for(let i=0;i<16;i++){const a=f.rot+i/16*6.283;p.x=f.x+Math.sin(a)*1.3;p.z=f.z+Math.cos(a)*1.3;if(!p.canStand(p.x,p.z))continue;p.rot=Math.atan2(f.x-p.x,f.z-p.z);p.update(.01,__play.camera,__play.cam);if(p.context==='folk')ok++}
          const a=f.rot+.5;p.x=f.x+Math.sin(a)*2.6;p.z=f.z+Math.cos(a)*2.6;p.rot=Math.atan2(f.x-p.x,f.z-p.z)+.25;p.snapCam=true;p.adj.walk.zoom=.62;p.adj.walk.pitch=-17;__still(.05,8);return {d:+Math.hypot(f.x-t.x,f.z-t.z).toFixed(1),seiten:ok,mark:f._mk}}"""); print(m,r,'ok' if r and r['seiten']>5 else 'FEHLER'); await shot(pg,f'{OUT}/{m}.png')
go(f,640,420,'mid',S)
