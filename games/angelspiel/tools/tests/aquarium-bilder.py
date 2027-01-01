# Aquarium ansehen: Bilder aus Foyer, Gang, jedem Saal und dem Tunnel. Aufruf: aquarium-bilder.py [Ordner] [voll|halb|leer]
import sys,os,base64,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp/aq'; WIE=sys.argv[2] if len(sys.argv)>2 else 'voll'; NUR=sys.argv[3].split(',') if len(sys.argv)>3 else None; os.makedirs(OUT,exist_ok=True)
SETUP="""async(wie)=>{ window.requestAnimationFrame=()=>0; const T=await import('three'),A=await import('./shared/aquarium.js'),{FISH}=await import('./shared/fishdata.js'),{LEGENDS}=await import('./shared/progress.js'),{KINDS}=await import('./shared/variants.js');
 const P=__play,s=structuredClone(P.save); s.counts={};s.records={};s.legends={};s.variants={}; FISH.forEach((f,i)=>{ if(wie==='leer'||(wie==='halb'&&i%2))return; s.counts[f.id]=12; s.records[f.id]={len:f.len[0]+(f.len[1]-f.len[0])*.85,weight:1000}; if(i%3==0)s.variants[f.id]={[KINDS[i%5]]:1}; }); if(wie!=='leer')for(const l of LEGENDS)s.legends[l.map]={len:l.len,weight:l.weight};
 const aq=new A.Aquarium(P.world.grad,s,()=>wie!=='leer'); window.AQQ={aq,A}; const pl=P.player; pl.world=aq; pl.scene=aq.scene; aq.scene.add(pl.mesh); pl.onStep=null; window.__go=(x,z,rot,t=6)=>{ pl.x=x;pl.z=z;pl.rot=rot;pl.snapCam=true;pl.vx=pl.vz=pl.speed=0; pl.update(.016,P.camera,A.aqCam(aq,P.camera.aspect<1)); aq.update(.016,P.camera,pl); pl.snapCam=true; pl.update(.016,P.camera,A.aqCam(aq,P.camera.aspect<1)); for(let i=0;i<t*20;i++)aq.update(.05,P.camera,pl); pl.mesh.userData.rod.visible=false; pl.update(.05,P.camera,A.aqCam(aq,P.camera.aspect<1)); aq.update(.016,P.camera,pl); aq.scene.updateMatrixWorld(); P.renderer.info.reset(); P.pix.render(aq.scene,P.camera); return [P.renderer.domElement.toDataURL('image/png'),P.renderer.info.render.calls,P.renderer.info.render.triangles]; }; }"""
async def f(pg):
    await pg.wait_for_timeout(1500); await pg.evaluate(SETUP,WIE)
    pos={'foyer':(0,9.5,3.1416),'foyer2':(3,7,3.9),'gang':(0,-3,3.1416),'gang2':(0,-31,3.1416),'tunnel0':(0,-41,3.1416),'tunnel':(0,-52,3.1416),'tunnel2':(0,-58,2.2),'kuppel':(0,-65.5,3.1416),'kuppel2':(1,-66,1.7)}
    for h,s,b in [('teich',-1,0),('see',1,0),('fluss',-1,1),('moor',1,1),('nordsee',-1,2),('berg',1,2),('ostsee',-1,3),('schatz',1,3)]: pos[h]=(s*8.2,-(5.5+11*b),s*1.5708)
    pos['tafel']=(-7.5,-7.2,3.1416); pos['tuer']=(-2.5,-5.5,-1.5708); pos['nah']=(-10.9,-4.2,-1.3); pos['moornah']=(10.9,-16.5,1.5708); pos['zurueck']=(-9.5,-5.5,1.5708)
    for k,(x,z,r) in pos.items():
        if NUR and k not in NUR: continue
        d,c,t=await pg.evaluate('([x,z,r])=>__go(x,z,r)',[x,z,r]); open(f'{OUT}/{k}.png','wb').write(base64.b64decode(d.split(',')[1])); print(k,c,'Draws',round(t/1000),'k')
run(f,int(os.environ.get('W','900')),int(os.environ.get('H','506')),ls={'angelspiel.settings':'{"quality":"mid"}','angelspiel.save':'{"v":2,"tut":99,"story":1}'})
