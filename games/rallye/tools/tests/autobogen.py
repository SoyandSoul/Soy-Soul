# python3 tools/tests/autobogen.py [Modell …]: vier Ansichten je Auto nach /tmp/v/a-<Modell>.png, zum Ansehen nach Änderungen an schalen.js
import sys,json,base64,io; import helfer
from PIL import Image
M=sys.argv[1:] or ['blitz','eisblitz','keilblitz','jungfuchs','schotterstern','boxerfeile','nachtfalke','wuestenluchs','nordlicht','hakenschlag','seitenwind','querkopf','kreisel']
import os; os.makedirs('/tmp/v',exist_ok=True)
async def fn(pg):
    for mod in M:
        bl=[]
        for a,n in [(-.72,.34),(2.45,.32),(-1.5708,.04),(0,.12)]:
            r=await pg.evaluate("""async([mod,a,n])=>{const T=await import('./shared/teile.js'),{Wagen}=await import('./shared/wagen.js'),THREE=await import('./lib/three.module.min.js');const G=__spiel,r=G.bild.r;const spec=T.neuesAuto(mod);const w=new Wagen(spec,{motor:false});w.steh(0,0);G.bild.stimmung('halle');const s=new THREE.Scene();s.add(w.g);const B=900,H=600,z=new THREE.WebGLRenderTarget(B,H,{samples:4}),c=new THREE.PerspectiveCamera(22,B/H,1,60);const d=mod==="duenenbrecher"?14.5:10.6,hy=mod==="duenenbrecher"?1.5:.66;c.position.set(Math.sin(a)*Math.cos(n)*d,Math.sin(n)*d+hy,Math.cos(a)*Math.cos(n)*d);c.lookAt(0,hy,0);c.updateMatrixWorld(true);r.setRenderTarget(z);r.setClearAlpha(0);r.clear();r.render(s,c);const px=new Uint8Array(B*H*4);r.readRenderTargetPixels(z,0,0,B,H,px);r.setRenderTarget(null);let t=0;for(const k in w.teile){const g=w.teile[k].geometry;t+=(g.index?g.index.count:g.attributes.position.count)/3}const k=document.createElement('canvas');k.width=B;k.height=H;const x=k.getContext('2d'),I=x.createImageData(B,H);for(let y=0;y<H;y++)I.data.set(px.subarray((H-1-y)*B*4,(H-y)*B*4),y*B*4);x.putImageData(I,0,0);const q=document.createElement('canvas');q.width=B;q.height=H;const y2=q.getContext('2d');y2.fillStyle='#e9e6df';y2.fillRect(0,0,B,H);y2.drawImage(k,0,0);return [q.toDataURL('image/png'),t,w.raeder[0].rad.geometry.index?.count/3]}""",[mod,a,n])
            bl.append(Image.open(io.BytesIO(base64.b64decode(r[0].split(',')[1]))))
        print(mod,r[1],r[2]); B=Image.new('RGB',(1800,1200)); [B.paste(b,((i%2)*900,(i//2)*600)) for i,b in enumerate(bl)]; B.save(f'/tmp/v/a-{mod}.png')
helfer.run(fn)
