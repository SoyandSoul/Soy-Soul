# Baut Nordsee, Bergsee und Nebelmoor aus karten.js neu. Achtung: überschreibt die Dateien in maps/, auch was Noah dort geändert hat!
import json
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
from PIL import Image
VIEWS={'nordsee':[([35,4,40],[33,0.5,25]),([62,5,47],[69,4,36])],'bergsee':[([34,4,46],[40,3.5,20]),([48,9,52],[62,4,34])],'ostsee':[([46,4,42],[46,1,24]),([33,5,18],[16,4,26]),([19,11.5,41],[30,2,20]),([57,4.5,31],[63,1.5,41]),([75,5,60],[66,1,50])],'nebelmoor':[([34,3.5,46],[34,1,28]),([46,5,40],[48,2.6,29])]}
names=sys.argv[1:]
if not names: sys.exit('Bitte Karte nennen: nordsee, bergsee, nebelmoor oder ostsee')
JS=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'karten.js')).read(); D=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../maps'))+'/'
CHK="""()=>{const P=window.__play,W=P.world,m=W.map,p=P.player;p.spawn();const S=[Math.floor(p.x),Math.floor(p.z)],seen=new Uint8Array(m.w*m.h),q=[S];seen[S[1]*m.w+S[0]]=1;let shore=0;
 while(q.length){const [x,z]=q.pop();for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+a,Z=z+b;if(X<0||Z<0||X>=m.w||Z>=m.h)continue;const i=Z*m.w+X;if(seen[i]||!W.walkable(X+.5,Z+.5))continue;seen[i]=1;q.push([X,Z]);}}
 let land=0,reach=0;for(let i=0;i<seen.length;i++){if(!m.water[i]){land++;reach+=seen[i]}else if(seen[i])shore++}
 const poi=m.objects.filter(o=>['leuchtturm','fischerhuette','almhuette','gipfelkreuz','steinmann','grabkreuz','bohlenweg','dock','buhne','strandkorb','bench','seebruecke','reetdachhaus','kutter'].includes(o.t)).map(o=>{let ok=0;for(let a=0;a<16;a++)for(const r of [0,1.5,3]){const X=Math.floor(o.x+Math.cos(a/16*6.28)*r),Z=Math.floor(o.z+Math.sin(a/16*6.28)*r);if(X>=0&&Z>=0&&X<m.w&&Z<m.h&&seen[Z*m.w+X])ok=1}return ok?null:o.t+'@'+[o.x|0,o.z|0]}).filter(Boolean);
 return {spawn:[p.x,p.y,p.z],land,reach,wasserBegehbar:shore,objekte:m.objects.length,nichtErreichbar:poi}}"""
async def f(pg):
    for n in names:
        s=await pg.evaluate(f"({JS})('{n}')"); open(D+n+'.json','w').write(s); print(n,len(s))
        await pg.evaluate("()=>{const P=window.__play;P.world.setMap(window.__M);P.clock.update=()=>false;P.clock.time=%s;P.clock.setWeather('sun',true);P.player.spawn();P._u=P._u||P.player.updateCam}"%(16 if n!='nebelmoor' else 18.8))
        await pg.wait_for_timeout(1500); print(json.dumps(await pg.evaluate(CHK),ensure_ascii=False))
        w,h=await pg.evaluate("()=>[window.__M.w,window.__M.h]"); k=0
        async def cam(a,b):
            nonlocal k
            await pg.evaluate(f"()=>{{const P=window.__play;P.player.updateCam=(d,c)=>{{c.position.set({a[0]},{a[1]},{a[2]});c.lookAt({b[0]},{b[1]},{b[2]});P.player.lookAt=P.player.camT.set({b[0]},{b[1]},{b[2]})}}}}"); await pg.wait_for_timeout(1900); await pg.screenshot(path=f'/tmp/n_{n}_{k}.png'); k+=1
        await pg.add_style_tag(content='.top,.prompt,.keys,.toast{display:none!important}')
        await cam([w/2,62,h+30],[w/2,0,h/2])
        for v in VIEWS[n]: await cam(*v)
        await pg.evaluate("()=>{const P=window.__play;P.player.updateCam=P._u.bind(P.player);P.player.spawn();P.player.snapCam=true}"); await pg.wait_for_timeout(2200); await pg.screenshot(path=f'/tmp/n_{n}_{k}.png')
        s=Image.new('RGB',(1500,480*((k+2)//2)))
        for q in range(k+1): s.paste(Image.open(f'/tmp/n_{n}_{q}.png').convert('RGB').resize((750,480),0),((q%2)*750,(q//2)*480))
        s.save(f'/tmp/v_{n}.png')
run(f,1000,640,ls={'angelspiel.settings':'{"admin":true,"quality":"high"}'})
