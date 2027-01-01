# Ist auf den echten Karten jede Art und jede Legende wirklich erreichbar? Prüft Uferplätze, Wurfweite, Tiefe, Schilf, Strömung
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
JS="""async()=>{const P=__play,W=P.world,{speciesWeights,BAITS,FISH_BY_ID}=await import('./shared/fishdata.js'),{LEGENDS,legendReady}=await import('./shared/progress.js'),maps=await (await fetch('maps/index.json')).json(),out=[];
 const {World,decodeMap}=await import('./shared/world.js');
 for(const M of maps){const m=decodeMap(await (await fetch('maps/'+M.file)).json());m.id=M.id;m.species=M.species;P.fishing.stop();W.setMap(m);const p=P.player;p.boat=null;
  const land=[],boat=m.objects.some(o=>o.t==='boat');for(let z=1;z<m.h-1;z+=1)for(let x=1;x<m.w-1;x+=1)if(p.canStand(x+.5,z+.5))land.push([x+.5,z+.5]);
  const seen=(R)=>{const ctx={};for(const [x,z] of land.filter((_,i)=>i%3===0))for(let a=0;a<12;a++)for(let d=2;d<=R;d+=2){const X=x+Math.sin(a/12*6.283)*d,Z=z+Math.cos(a/12*6.283)*d;if(!W.castWater(X,Z))continue;P.fishing.to.set(X,0,Z);const old=P.fishing.world.map;const c=P.fishing.context();const k=[c.depth,c.nearReeds,c.current].join();ctx[k]=(ctx[k]||0)+1}return ctx};
  const all=seen(23),kl=seen(9);const res=(ctx,ice)=>{const best={};for(const k in ctx){const [d,r,cu]=k.split(',');for(const b of BAITS)for(const phase of ['dawn','day','dusk','night'])for(const season of ['spring','summer','autumn'])for(const weather of ['sun','rain','wind']){const w=speciesWeights({species:M.species,waterType:M.waterType,bait:b.id,phase,season,weather,depth:+d,nearReeds:r==='true',current:cu==='true'}),s=w.reduce((q,x)=>q+x[1],0);for(const [f,x] of w)if(x/s>(best[f.id]||0))best[f.id]=x/s}}return best};
  const B=res(all),L=LEGENDS.find(l=>l.map===M.id);let n=0,t=0;for(const k in all){t+=all[k];const [d,r]=k.split(',');const w=L.when;if((!w.deep||+d>=w.deep)&&(!w.shallow||+d<=w.shallow)&&(!w.reeds||r==='true'))n+=all[k]}
  out.push(M.name+': Tiefen '+JSON.stringify(Object.entries(all).reduce((a,[k,v])=>{const d=k.split(',')[0];a[d]=(a[d]||0)+v;return a},{}))+' | Legende an '+(n/t*100).toFixed(1)+' % der Wurfstellen | selten: '+M.species.map(i=>[FISH_BY_ID[i].name,B[i]||0]).sort((a,b)=>a[1]-b[1]).slice(0,4).map(([n,v])=>n+' '+(v*100).toFixed(1)+'%').join(', '))}
 return out.join('\\n')}"""
async def f(pg): await pg.wait_for_timeout(1500); print(await pg.evaluate(JS))
run(f,400,700,True,ls={'angelspiel.settings':'{"quality":"low"}','angelspiel.save':'{"v":2,"tut":99,"story":1,"counts":{"roach":9}}'})
