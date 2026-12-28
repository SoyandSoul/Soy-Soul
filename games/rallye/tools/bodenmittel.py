# Bodentexturen ansehen (Bild) und Mittelwerte für MITTEL in shared/bodenbild.js messen: python3 tools/bodenmittel.py [512] [bild.png]
import sys; import os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tests'))
import helfer
from playwright.sync_api import sync_playwright
helfer.srv(); n=int(sys.argv[1]) if len(sys.argv)>1 else 512
H='''<!doctype html><body style="margin:0"><canvas id=c width=1536 height=1536></canvas><script type=module>
import * as THREE from '/games/rallye/lib/three.module.min.js'; import { baueBoden, KACHEL } from '/games/rallye/shared/bodenbild.js';
const r=new THREE.WebGLRenderer({canvas:document.getElementById('c'),preserveDrawingBuffer:true}); r.outputColorSpace=THREE.LinearSRGBColorSpace; const t0=performance.now(); const Z=baueBoden(r,%d); r.getContext().finish(); window.ms=performance.now()-t0;
const px=new Uint8Array(4),mi=[]; const G=[[.53,.39,.28],[.115,.118,.135],[.22,.14,.09],[.66,.48,.27],[.80,.84,.90],[.18,.22,.06],[.24,.15,.08],[.46,.34,.21],[.24,.21,.19]];
const S=new THREE.Scene(),C=new THREE.Camera(),g=new THREE.PlaneGeometry(2,2);
const mt=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,uniforms:{F:{value:Z.F.texture},N:{value:Z.N.texture},G:{value:G.map(q=>new THREE.Vector3(...q))},K:{value:KACHEL}},vertexShader:'out vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`uniform highp sampler2DArray F,N;uniform vec3 G[9];uniform float K[9];in vec2 u;out vec4 a;void main(){vec2 p=u*3.;ivec2 c=ivec2(p);int l=c.x+(2-c.y)*3;vec2 q=fract(p)*3.4/K[l];vec3 f=texture(F,vec3(q,l)).rgb/textureLod(F,vec3(.5,.5,l),12.).rgb;vec4 n=texture(N,vec3(q,l));vec2 s=(n.xy*2.-1.)*1.6;vec3 nn=normalize(vec3(-s.x,1.,-s.y)),L=normalize(vec3(.6,.62,-.5));vec3 k=G[l]*f*(vec3(.42,.46,.55)+vec3(1.25,1.12,.9)*max(dot(nn,L),0.))*(.55+.9*n.z);a=vec4(pow(k,vec3(.4545)),1.);}`});
S.add(new THREE.Mesh(g,mt)); r.render(S,C);
const rt=new THREE.WebGLRenderTarget(9,1),m2=new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,uniforms:{F:{value:Z.F.texture}},vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform highp sampler2DArray F;out vec4 a;void main(){a=textureLod(F,vec3(.5,.5,floor(gl_FragCoord.x)),12.);}'}); const T=new THREE.Scene(); T.add(new THREE.Mesh(g,m2)); r.setRenderTarget(rt); r.render(T,C); const b=new Uint8Array(36); r.readRenderTargetPixels(rt,0,0,9,1,b); window.mi=[...Array(9)].map((_,i)=>[...b.slice(i*4,i*4+4)].map((v,k)=>+(v/255/(k<3?.4:1)).toFixed(3))); r.setRenderTarget(null); r.render(S,C); window.fertig=1;
</script>'''%n
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader']); g=b.new_page(viewport={'width':1536,'height':1536}); g.on('console',lambda m:print('C',m.text[:1500])); g.on('pageerror',lambda e:print('E',e)); g.route('**/probe.html',lambda r:r.fulfill(body=H,content_type='text/html')); g.goto(f'http://127.0.0.1:{helfer.PORT}/probe.html'); g.wait_for_function('window.fertig',timeout=90000); print(g.evaluate('[ms,JSON.stringify(mi)]')); g.screenshot(path=sys.argv[2] if len(sys.argv)>2 else 'bodenprobe.png'); b.close()
