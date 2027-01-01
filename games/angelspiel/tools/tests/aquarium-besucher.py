# Besucher laufen nie durch Wände, Figur bleibt im Gebäude, mehrmals rein und raus ohne Speicherwachstum
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from film import go,shot
S='{"v":2,"xp":0,"tut":99,"story":1,"tip2":1,"aqSeen":1,"finale":1,"counts":{%s},"records":{},"medals":{},"variants":{"roach":{"gold":1},"pike":{"koi":1}},"legends":{"see":{"len":134,"weight":9},"nordsee":{"len":318,"weight":9}},"folk":{"see":{"met":1,"n":3},"fluss":{"met":1,"n":3}},"open":["waldteich","see","fluss","nebelmoor","nordsee"],"sternV":1,"money":900,"baits":{"worm":20},"cooler":[]}'%','.join('"%s":12'%i for i in "roach rudd crucian gudgeon stickleback gibel bream carp perch pike zander silverbream bleak ide ruffe whitefish smelt chub dace nase barbel eel wels cod herring mackerel".split())
async def f(pg):
    E=pg.evaluate; await E("()=>__hand()"); M=[]
    for i in range(4):
        await E("()=>{__play.visit.enter()}"); await pg.wait_for_timeout(2400); await E("()=>{document.getElementById('mTalk').classList.add('hidden');__step(.03,3)}"); M.append(await E("()=>[__play.renderer.info.memory.geometries,__play.renderer.info.memory.textures,__play.visit.on]"))
        if i==0:
            r=await E("""()=>{const V=__play.visit,A=V.aq,p=__play.player;let bad=[],moved=0,kl=0,out=0;const wins=()=>{};for(let i=0;i<9000;i++){if(i%90===0){const a=Math.random()*6.28;V._ix=Math.sin(a);V._iz=Math.cos(a)}V.frame.call({...V,pix:{render(){}},__proto__:V.__proto__},.04,V._ix,V._iz,i%3===0);if(!A.free(p.x,p.z))out++;for(const g of V.guests){if(g.path&&g.path.length)moved++;if(!A.free(g.x,g.z)){if(bad.length<5)bad.push([g.x.toFixed(2),g.z.toFixed(2),g.spot.k])}else if(A.solids.some(s=>s.R>.3&&Math.hypot(s.x-g.x,s.z-g.z)<s.R*.55))kl++}}return {bad,out,moved,kl,pos:[p.x.toFixed(1),p.z.toFixed(1)],gaeste:V.guests.length}}"""); print('Besucher',r,'ok' if not r['bad'] and not r['out'] else 'FEHLER')
            for k,(x,z,rr) in {'gaeste-gang':(0,-9,3.14),'bruno':(7.2,-4.2,1.2)}.items(): await E("([x,z,r])=>{const p=__play.player;p.x=x;p.z=z;p.rot=r;p.snapCam=true;__still(.05,4)}",[x,z,rr]); await shot(pg,f'/tmp/{k}.png'); await pg.screenshot(path=f'/tmp/{k}.png')
        await E("()=>{__play.visit.leave()}"); await pg.wait_for_timeout(2600); await E("()=>__step(.03,3)")
    print('Speicher',M,'ok' if M[3][0]-M[1][0]<60 and M[3][1]-M[1][1]<20 else 'FEHLER')
go(f,860,420,'mid',S)
