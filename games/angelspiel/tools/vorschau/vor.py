# Vorschau-Helfer: Spiel laden, Uhr von Hand stellen, Bilder direkt aus der Zeichenfläche
import sys,base64; sys.path.insert(0,__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../tests')); from helfer import run
SAVE='{"v":2,"xp":0,"tut":99,"tip2":1,"counts":{"roach":9},"money":900,"baits":{"worm":20},"cooler":[]}'
HAND="""(()=>{const q=[];let T=1000,on=false;const R=window.requestAnimationFrame.bind(window),N=performance.now.bind(performance);window.__hand=()=>{T=N();on=true};
window.requestAnimationFrame=f=>on?(q.push(f),q.length):R(f);performance.now=()=>on?T:N();
window.__step=(dt,n=1)=>{for(let i=0;i<n;i++){T+=dt*1000;const a=q.splice(0);for(const f of a)f(T)}};
window.__still=(dt,n)=>{const X=window.__play.pix,r=X.render;X.render=()=>{};try{window.__step(dt,n)}finally{X.render=r;delete X.render;if(X.render!==r)X.render=r}};window.__shot=(ty='image/jpeg',k=.93,dt=1/1000)=>{window.__step(dt);return window.__play.renderer.domElement.toDataURL(ty,k)}})()"""
def go(f,w,h,q='mid',dsf=1):
    async def g(pg):
        await pg.add_init_script(HAND); await pg.reload(); await pg.wait_for_function("()=>window.__play"); await pg.wait_for_timeout(1500); await f(pg)
    run(g,w,h,True,ls={'angelspiel.settings':'{"quality":"%s"}'%q,'angelspiel.save':SAVE},dsf=dsf)
async def shot(pg,p):
    d=await pg.evaluate("()=>window.__shot('image/png')"); open(p,'wb').write(base64.b64decode(d.split(',')[1]))
