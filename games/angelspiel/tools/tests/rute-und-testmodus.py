# Rute beim Angeln wechseln (Handy quer und hoch), und: Testmodus fehlt in der normalen App, ist in der Admin-App da
import sys,os,shutil,subprocess; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
ROOT=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../..')); APP=ROOT+'/apps/angelspiel-android'
SAVE='{"v":2,"xp":0,"tut":99,"story":1,"tip2":1,"counts":{"roach":9},"money":900,"baits":{"worm":20},"cooler":[],"own":{"rod":["bamboo","tele","spin"],"reel":["r1"],"line":["l1"],"tool":[],"camp":[]},"rod":"bamboo"}'
bad=[]
def ok(n,c,*x): print('ok  ' if c else 'FEHLT',n,*x); c or bad.append(n)
def rute(tag):
    async def f(pg):
        await pg.wait_for_timeout(1500); await pg.evaluate("()=>{const P=__play,p=P.player,W=P.world;p.x=24;for(let z=14;z<30;z+=.2)if(W.isWaterPoint(24,z)){p.z=z-.5;break}p.rot=0;p.y=W.heightAt(p.x,p.z)}"); await pg.wait_for_timeout(900)
        await pg.evaluate("()=>document.getElementById('big').dispatchEvent(new PointerEvent('pointerdown',{pointerId:7,bubbles:true}))"); await pg.wait_for_timeout(700)
        ok('Rutenknopf sichtbar',await pg.locator('#bRod').is_visible(),await pg.inner_text('#bRod')); await pg.screenshot(path=f'/tmp/rute_{tag}_a.png')
        r=await pg.evaluate("()=>{const B=['bRod','bBait','big','bPack'].map(i=>document.getElementById(i).getBoundingClientRect());let n=0;for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){const a=B[i],b=B[j];if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)n++}return [n,B[0].top,B[0].right<=innerWidth]}"); ok('Knöpfe überlappen nicht',r[0]==0 and r[1]>40 and r[2],r)
        await pg.evaluate("()=>document.getElementById('bRod').dispatchEvent(new PointerEvent('pointerdown',{pointerId:8,bubbles:true}))"); await pg.wait_for_timeout(400); await pg.screenshot(path=f'/tmp/rute_{tag}_b.png')
        ok('nicht gekaufte Ruten gesperrt',await pg.locator('#baitList button[disabled]').count()==4); await pg.click('#baitList [data-rod=spin]'); await pg.wait_for_timeout(500)
        ok('Rute gewechselt',await pg.evaluate("()=>__play.fishing.rod.id==='spin'&&__play.save.rod==='spin'&&__play.player.kit.rod==='spin'&&__play.fishing.state==='ready'"),await pg.inner_text('#bRod')); await pg.screenshot(path=f'/tmp/rute_{tag}_c.png')
        await pg.evaluate("()=>document.getElementById('bBait').dispatchEvent(new PointerEvent('pointerdown',{pointerId:9,bubbles:true}))"); await pg.wait_for_timeout(300); ok('Köder weiter wählbar',await pg.locator('#baitList [data-bait=worm]').is_visible()); await pg.click('#baitList [data-bait=worm]'); ok('Köder gewechselt',await pg.evaluate("()=>__play.fishing.bait.id==='worm'"))
    return f
if 'modus' not in sys.argv:
    for t,w,h in (('hoch',400,800),('quer',800,370)): run(rute(t),w,h,True,ls={'angelspiel.settings':'{"quality":"low"}','angelspiel.save':SAVE})
def modus(soll):
    async def f(pg):
        await pg.wait_for_timeout(1500); r=await pg.evaluate("()=>[document.body.className,document.body.classList.contains('admin'),!document.getElementById('rowAdmin').classList.contains('hidden'),!document.getElementById('bAdmin').classList.contains('hidden')]"); ok('Admin-App: Testmodus an' if soll else 'Normale App: kein Testmodus, auch mit alter Einstellung',r[1:]==[soll]*3,r)
    return f
for adm in (False,True):
    subprocess.run(['node','scripts/prepare-www.mjs']+(['--admin'] if adm else []),cwd=APP,check=True,stdout=subprocess.DEVNULL)
    run(modus(adm),400,800,True,url='apps/angelspiel-android/www/index.html',ls={'angelspiel.settings':'{"quality":"low"}' if adm else '{"quality":"low","admin":true}'})
print('ALLES GUT' if not bad else 'OFFEN: '+', '.join(bad))
