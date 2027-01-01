# Seltene Varianten und Trophäen: Häufigkeit, Fang, Preis, Album, Belohnungen, Bedienung. Bilder /tmp/vt_*.png
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
SAVE='{"xp":0,"tut":99,"story":1,"tip2":1,"dryTip":0,"counts":{"roach":9,"carp":20,"perch":12,"rudd":4,"pike":2,"tench":3},"medals":{"roach":2,"carp":1},"records":{"carp":{"len":60,"weight":4800}},"money":900,"baits":{"worm":20},"cooler":[]}'
def ok(n,c,i=''): print('ok  ' if c else 'FEHLT',n,i)
async def f(pg,L):
    async def gt(s): await pg.evaluate("s=>new Promise(r=>{const p=window.__play.player,t=p.t;const f=()=>p.t-t>=s?r():setTimeout(f,15);f()})",s)
    shot=lambda n: pg.screenshot(path=f'/tmp/vt_{L}_{n}.png')
    async def zu():
        for _ in range(12):
            if not await pg.evaluate("()=>{const a=document.getElementById('mAsk');if(a.classList.contains('hidden'))return false;[...a.querySelectorAll('button')].at(-1).click();return true}"):
                if not await pg.evaluate("()=>__play.trophyQ.length"): return
            await gt(1)
    await pg.evaluate("()=>{__play.clock.time=11;__play.clock.setWeather('sun',true);__play.clock.paused=true}"); await gt(1.2)
    t=await pg.evaluate("()=>document.getElementById('mAsk').classList.contains('hidden')?'':document.querySelector('#mAsk h2').textContent"); ok('alte Fänge geben gleich Trophäen',bool(t),t); await shot('ask'); await zu()
    if L=='p':
        n=await pg.evaluate("""async()=>{const V=await import('./shared/variants.js');const s={variants:{x:{gold:1}},dry:0};let c=0,N=200000,K={};for(let i=0;i<N;i++){if(Math.random()<V.rareChance(s,99)){c++;s.dry=0;const k=V.pickKind({phase:'day',weather:'sun'});K[k]=(K[k]||0)+1}else s.dry++}
          const n=V.pickKind({phase:'night',weather:'sun'},()=>.999),st=V.pickKind({phase:'day',weather:'storm'},()=>.999);return [N/c,K,n,st]}"""); ok('Häufigkeit im Mittel um 1 zu 30 bis 40, Bedingungen stimmen',25<n[0]<41 and n[2]=='mond' and n[3]=='sturm' and 'mond' not in n[1],n)
    await pg.evaluate("()=>{const P=__play,p=P.player,W=P.world;p.x=24;for(let z=14;z<30;z+=.2)if(W.isWaterPoint(24,z)){p.z=z-.5;break}p.rot=0;p.y=W.heightAt(p.x,p.z);p.snapCam=true}"); await gt(.5)
    await pg.evaluate("()=>{const P=__play;P.fishing.school.rare=()=>0;P.fishing.school.list.forEach(f=>{delete f.data.v});P.rareNow();const S=P.fishing.school,f=S.list.find(f=>f.data.v);f.x=24.6;f.z=P.player.z+4.2;f.h=1.3;f.tx=26;f.tz=f.z;f.data.id='carp';window.__f=f}"); await gt(1.1); await shot('wasser')
    ok('Funkeln sichtbar',await pg.evaluate("()=>__play.fishing.school.glint.visible"))
    await pg.evaluate("()=>__play.fishing.start()"); await gt(.4)
    # echter Fang: Köder neben den Fisch, dann anbeißen lassen
    r=await pg.evaluate("()=>{const F=__play.fishing,f=__f;F.fish={...f.data,len:62,weight:5200,size:.66};F.mark=f;F.from.set(f.x,0,f.z);F.school.remove(f);F.mark=null;F.setState('landed');F.show=null;F.emit('caught',F.fish);F._startShow();return f.data.v}")
    await pg.wait_for_function("()=>__play.fishing.presented",timeout=60000); await gt(2.6); await shot('fang')
    d=await pg.evaluate("()=>{const s=__play.save,e=s.cooler[0];return [s.variants,e.v,document.getElementById('ban').textContent,document.querySelector('.cnum div:nth-child(3)').innerText]}"); ok('Variante im Album und in der Kühlbox',d[0].get('carp',{}).get(r)==1 and d[1]==r,d)
    p=await pg.evaluate("async()=>{const E=await import('./shared/economy.js');const e=__play.save.cooler[0];return [E.fishPrice(e),E.fishPrice({...e,v:undefined})]}"); ok('Preis vervielfacht',abs(p[0]/p[1]-10)<.6,p)
    await pg.evaluate("()=>cOk.click()"); await gt(1.4); await shot('trophaee'); ok('Trophäe für die erste Variante',await pg.evaluate("()=>!!__play.save.troph.v1")); await zu()
    e=await pg.evaluate("()=>{const F=__play.fishing,S=F.school,f=window.__g=S.makeRare(S.list.find(f=>f.state=='wander'&&!f.data.v),'koi');F.mark=f;F.bobPos.set(f.x,0,f.z);F._letGo(true);return S.list.length}"); await gt(4); ok('entwischt heißt weg',await pg.evaluate("()=>!__play.fishing.school.list.includes(__g)"))
    await pg.evaluate("()=>{const P=__play,s=P.save;P.fishing.stop();for(const k of ['c100','k15','k30','jobs','kall','clean','storm','night','lall','v_gold','v_koi','v5'])s.troph[k]=1;s.variants.perch={gold:2,koi:1,mond:1};s.variants.pike={sturm:1,albino:1};s.variants.rudd={gold:1};P.openTent('tasks');document.querySelector('[data-tt=tro]').click()}"); await gt(.3); await shot('liste')
    await pg.evaluate("()=>{document.querySelector('[data-rw=lall]').click();document.querySelector('[data-rw=v_koi]').click()}"); ok('Krone und Koirute angelegt',await pg.evaluate("()=>__play.player.char.hat=='crown'&&__play.save.skin=='koi'"))
    await pg.evaluate("()=>{document.querySelector('[data-tab=book]').click();document.querySelector('[data-bk=var]').click()}"); await gt(.5); await shot('album')
    await pg.evaluate("()=>document.querySelector('[data-bk=fish]').click()"); await pg.wait_for_selector('.enc-card'); await pg.evaluate("()=>[...document.querySelectorAll('.enc-card')].find(b=>b.innerText.includes('Barsch')).click()"); await gt(.4); await shot('art')
    await pg.evaluate("()=>document.querySelector('[data-tab=cool]').click()"); await gt(.3); await shot('box')
    await pg.evaluate("()=>closeTent.click()")
    if L=='p': # Camp-Deko
        await pg.evaluate("()=>{const P=__play;P.placeCamp(P.map);P.world.rebuildProps();P.player.spawn()}"); d=await pg.evaluate("()=>__play.map.objects.filter(o=>o.camp).map(o=>o.t)"); ok('Deko steht im Camp',{'karpfenfahne','pokalregal','goldfisch'}<=set(d),d)
for L,w,h in (('p',390,844),('q',844,390)): print(L); run(lambda pg:f(pg,L),w,h,True,ls={'angelspiel.settings':'{"quality":"mid"}','angelspiel.save':SAVE})
