# Geschichte von Anfang bis Ende: Brief, Frieda, Aufgaben, Aquarium, Feier, Abspann, Nachfahren. Aufruf: geschichte.py [Ordner] [breit]
import sys,os,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from film import go,shot
OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp/ge'; W,H=(860,400) if len(sys.argv)>2 else (412,860); os.makedirs(OUT,exist_ok=True); R=[]
def ok(n,b,x=''): R.append(b); print('ok ' if b else 'FEHLER',n,x)
J="""()=>{window.T={vis:i=>!document.getElementById(i).classList.contains('hidden'),txt:()=>document.querySelector('#mTalk .tk-t').innerText,
 async step(n=10){for(let i=0;i<n;i++){__still(.05,1);await new Promise(r=>setTimeout(r,1))}},
 async until(f,ms=9000){const t=Date.now();while(!f()){if(Date.now()-t>ms)return false;__still(.033,1);await new Promise(r=>setTimeout(r,30))}return true},
 async talk(k=0){const L=[];await T.until(()=>T.vis('mTalk'),6000);for(let i=0;i<60&&T.vis('mTalk');i++){__play.story.skip._;const b=document.querySelectorAll('#mTalk .tk-b button');if(b.length){L.push(T.txt());b[Math.min(k,b.length-1)].click();await new Promise(r=>setTimeout(r,40));break}const a=T.txt();__play.story.skip();await new Promise(r=>setTimeout(r,15));if(T.txt()!==a)L.push(T.txt());}return L},
 to(f,d=1.3){const p=__play.player;p.x=f.x+Math.sin(f.rot)*d;p.z=f.z+Math.cos(f.rot)*d;p.rot=Math.atan2(f.x-p.x,f.z-p.z);p.vx=p.vz=p.speed=0;p.snapCam=true}};}"""
async def f(pg):
    await pg.evaluate(J); E=pg.evaluate
    await E("()=>__hand()"); await E("()=>{__play.save.story=0}"); await E("()=>T.step(4)") # der Brief war beim Laden schon da und wurde weggeklickt
    ok('Brief kommt',await E("()=>T.vis('mAsk')&&document.querySelector('#mAsk').innerText.includes('Frieda')")); await shot(pg,OUT+'/1-brief.png'); await pg.screenshot(path=OUT+'/1-brief.png')
    await E("()=>document.querySelector('#mAsk .pbtn').click()"); await E("()=>T.step(3)")
    ok('Frieda steht da',await E("()=>!!__play.story.fig"),await E("()=>{const f=__play.story.fig,t=__play.map.objects.find(o=>o.t==='tent');return [f.x-t.x,f.z-t.z].map(v=>+v.toFixed(1))}"))
    await E("()=>{T.to(__play.story.fig,2.6)}"); await E("()=>T.step(8)"); await shot(pg,OUT+'/2-frieda.png'); await pg.screenshot(path=OUT+'/2-frieda.png')
    await E("()=>{T.to(__play.story.fig)}"); await E("()=>T.step(3)"); ok('Knopf Reden',await E("()=>__play.player.context")=='folk')
    await E("()=>{__play.interact()}"); await pg.wait_for_timeout(700); await E("()=>{__play.story.skip()}"); await shot(pg,OUT+'/3-gespraech.png'); await pg.screenshot(path=OUT+'/3-gespraech.png')
    L=await E("()=>T.talk(1)"); ok('Erste Aufgabe',await E("()=>__play.save.folk.waldteich.on")==1,len(L)); ok('Ziel sichtbar',await E("()=>document.querySelector('#tk .go')?.innerText"),await E("()=>document.querySelector('#tk .go')?.innerText"))
    for s in ['roach','rudd','perch']: await E("async id=>{const {makeFish}=await import('./shared/fishdata.js');__play.showCatch(makeFish(id));await T.step(2);document.getElementById('cOk').click();await T.step(2)}",s)
    ok('Aufgabe fertig',await E("()=>__play.story.fig.u&&__play.story.fig._mk")=='!#ffcf3a',await E("()=>JSON.stringify(__play.save.folk.waldteich)"))
    m0=await E("()=>__play.save.money"); await E("()=>{document.getElementById('mAsk').classList.add('hidden');T.to(__play.story.fig)}"); await E("()=>T.step(3)"); await E("()=>{__play.interact()}"); L=await E("()=>T.talk(1)"); ok('Belohnung',await E("()=>__play.save.money")>=m0+50,L[-2:])
    # Aquarium
    await E("()=>{__play.visit.enter()}"); ok('Im Aquarium',await E("()=>T.until(()=>__play.visit.on&&!__play.visit.going&&T.vis('mTalk'),15000)")); await E("()=>T.step(4)"); await shot(pg,OUT+'/4-willkommen.png'); await pg.screenshot(path=OUT+'/4-willkommen.png'); await E("()=>T.talk(0)")
    for k,x,z,r in [('5-gang',0,-3,3.14),('6-teichsaal',-8.6,-5.5,-1.57),('7-zu',2.0,-27.5,1.57),('8-leer',0,-52,3.14)]:
        await E("([x,z,r])=>{const p=__play.player;p.x=x;p.z=z;p.rot=r;p.vx=p.vz=p.speed=0;p.snapCam=true}",[x,z,r]); await E("()=>T.step(40)"); await shot(pg,f'{OUT}/{k}.png')
    await E("()=>{const p=__play.player;p.x=-8.6;p.z=-5.5;p.rot=-1.57;p.snapCam=true}"); await E("()=>T.step(4)"); await E("()=>{__play.interact()}"); ok('Tafel',await E("()=>T.vis('mAqua')")); await pg.wait_for_timeout(200); await shot(pg,OUT+'/9.png'); await pg.screenshot(path=OUT+'/9-tafel.png'); await E("()=>document.getElementById('aqClose').click()")
    # laufen: geschlossene Türen halten, offene nicht
    ok('Tür zu hält',not await E("()=>__play.visit.aq.free(3.9,-27.5)")); ok('Tür offen',await E("()=>__play.visit.aq.free(-3.9,-5.5)"))
    await E("()=>{__play.visit.leave()}"); ok('Wieder draußen',await E("()=>T.until(()=>!__play.visit.on&&!__play.visit.going,9000)")); await E("()=>T.step(5)"); await shot(pg,OUT+'/10-zurueck.png')
    # Ende: alle Legenden
    await E("""async()=>{const P=__play,{FISH}=await import('./shared/fishdata.js'),{LEGENDS}=await import('./shared/progress.js'),R=await import('./shared/residents.js');for(const f of FISH){P.save.counts[f.id]=P.save.counts[f.id]||4;P.save.records[f.id]=P.save.records[f.id]||{len:f.len[1],weight:900};P.save.medals[f.id]=2}for(const l of LEGENDS.slice(1))P.save.legends[l.map]={len:l.len,weight:l.weight};for(const id of R.ORDER)Object.assign(R.stateOf(P.save,id),{met:1,n:3,on:0});P.save.variants={roach:{gold:1},pike:{koi:1},eel:{mond:1}};const {legendFish}=await import('./shared/progress.js');P.showCatch(legendFish(LEGENDS[0]));await T.step(3);document.getElementById('cOk').click();}""")
    ok('Einladung',await E("()=>T.until(()=>T.vis('mAsk')&&document.querySelector('#mAsk').innerText.includes('sieben Legenden'),9000)")); await E("()=>document.querySelector('#mAsk .pbtn').click()")
    ok('Feier',await E("()=>T.until(()=>__play.visit.on&&!__play.visit.going&&T.vis('mTalk'),15000)")); await E("()=>T.step(6)"); await pg.wait_for_timeout(300); await E("()=>__play.story.skip()"); await shot(pg,OUT+'/11-feier.png'); await pg.screenshot(path=OUT+'/11-feier.png'); await pg.evaluate("()=>{}")
    for i in range(5): await E("()=>T.talk(0)"); await pg.wait_for_timeout(120)
    await E("()=>T.step(30)"); await shot(pg,OUT+'/12-konfetti.png'); ok('Abspann läuft',await E("()=>T.until(()=>!!__play.visit.fly,9000)"))
    for i,t in enumerate([4,10,14,22,30,38,46,56]): await E("t=>{const f=__play.visit.fly;while(f&&f.t<t)__still(.05,1)}",t); await shot(pg,f'{OUT}/a{i}.png'); await pg.screenshot(path=f'{OUT}/a{i}.png') if i in (1,3) else None
    await E("()=>document.getElementById('crSkip').click()"); ok('Danach geht es weiter',await E("()=>T.until(()=>!__play.visit.fly&&T.vis('mTalk'),15000)")); await E("()=>T.talk(0)"); ok('Ende gespeichert',await E("()=>__play.save.finale")==1)
    h=await E("""async()=>{const {legendNow,legendFish}=await import('./shared/progress.js');const P=__play,l=legendNow(P.save,'waldteich',1);return [l&&l.name,l&&l.len,legendFish(l).gen]}"""); ok('Nachfahre',h[2]==2,h)
    await E("()=>{__play.visit.leave()}"); await E("()=>T.until(()=>!__play.visit.on&&!__play.visit.going,9000)")
    await E("""async()=>{const {legendNow,legendFish}=await import('./shared/progress.js');const P=__play;P.showCatch(legendFish(legendNow(P.save,'waldteich',1)));await T.step(2)}"""); await shot(pg,OUT+'/13.png'); await pg.wait_for_timeout(1800); await pg.screenshot(path=OUT+'/13-nachfahre.png'); await E("()=>document.getElementById('cOk').click()")
    ok('Heute keiner mehr',await E("""async()=>{const {legendNow}=await import('./shared/progress.js');const d=__play.clock.time<5?__play.clock.day-1:__play.clock.day;return legendNow(__play.save,'waldteich',d)===null&&__play.save.legends.waldteich.name.endsWith('II.')}"""))
    await E("()=>{document.getElementById('mAsk').classList.add('hidden');__play.openTent('tasks');document.querySelector('[data-tt=sto]').click()}"); await pg.wait_for_timeout(200); await pg.screenshot(path=OUT+'/14-uebersicht.png'); await E("()=>{__play.openTent('travel')}"); await pg.screenshot(path=OUT+'/15-reisen.png')
    print('ALLES GUT' if all(R) else 'FEHLER DRIN')
go(f,W,H,'mid','{"v":2,"xp":0,"tut":99,"tip2":1,"counts":{"roach":1},"money":900,"baits":{"worm":20},"cooler":[]}')
