# „Mit Gemini bauen“ im Auto-Editor mit nachgestelltem Google, dazu Motorraum in allen Autos. Bilder nach BILDER.
import json,os,re,sys,pathlib
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import helfer
from playwright.sync_api import sync_playwright
Z=pathlib.Path(os.environ.get('BILDER','/tmp/gemini-rallye'));Z.mkdir(exist_ok=True);G=pathlib.Path(__file__).resolve().parents[2];fehl=0;fragen=[];antw=[]
def ok(n,b):
    global fehl;fehl+=not b;print('ok ' if b else 'FEHLER',n)
H={'access-control-allow-origin':'*','access-control-allow-headers':'*'}
def google(r):
    if r.request.method=='OPTIONS':return r.fulfill(status=204,headers=H)
    if 'pageSize' in r.request.url:return r.fulfill(headers=H,body=json.dumps({'models':[{'name':'models/gemini-helium','displayName':'Gemini Helium','supportedGenerationMethods':['generateContent']}]}))
    fragen.append(json.loads(r.request.post_data));r.fulfill(headers={**H,'content-type':'text/event-stream'},body='data: '+json.dumps({'candidates':[{'content':{'parts':[{'text':json.dumps(antw.pop(0))}]},'finishReason':'STOP'}]})+'\n\n')
B=json.loads(re.search(r'\{"name":"Waldläufer".*',(G/'gemini/auto.txt').read_text())[0])
helfer.srv()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for w,h,mob in((1280,760,False),(390,800,True)):
        c=b.new_context(viewport={'width':w,'height':h},has_touch=mob,is_mobile=mob);g=c.new_page();g.set_default_timeout(90000);c.route('https://generativelanguage.googleapis.com/**',google);c.route('**/rest/v1/**',lambda r:r.abort());g.on('pageerror',lambda e:ok('Fehler auf der Seite: '+e.stack[:400],False))
        g.add_init_script("localStorage.setItem('soyandsoul.gemini.schluessel','gut')");g.goto(f'http://127.0.0.1:{helfer.PORT}/games/rallye/auto-editor.html?halt');g.wait_for_function('window.__editor?.bereit');g.evaluate('()=>{for(let i=0;i<3;i++)__editor.male(.1)}');n='handy-' if mob else ''
        g.click('[data-reiter=gemini]');antw[:]=[B,{**B,'form':{**B['form'],'b':3,'unsinn':1}}];g.click('[data-e=gAuto]');g.wait_for_selector('.gm');g.wait_for_timeout(400);g.fill('.gw','Kombi für den Wald');g.screenshot(path=str(Z/(n+'auftrag.png')));fragen.clear();g.click('[data-los]');g.wait_for_selector('.gz');g.screenshot(path=str(Z/(n+'ergebnis.png')))
        ok('Prüfrunde mit Bild',len(fragen)==2 and 'inlineData' in fragen[1]['contents'][-1]['parts'][0] and '{{' not in fragen[0]['systemInstruction']['parts'][0]['text']);ok('Grenzen gemeldet','0.98' in g.locator('.gk details').inner_html());g.click('[data-nimm]');s=g.evaluate('()=>{__editor.male(.1);__editor.male(.1);return __editor.spec}');ok('Auto übernommen',s['name']=='Waldläufer' and len(s['anbau'])==6 and s['form']['b']==.98);g.screenshot(path=str(Z/(n+'auto.png')))
        antw[:]=[{'anbau':[{'f':'quader','p':[0,1.5,0],'s':[.4,.2,.4]}]*90}]*2;g.click('[data-e=gAnbau]');g.wait_for_selector('.gm');g.wait_for_timeout(300);g.fill('.gw','Kisten');g.click('[data-los]');g.wait_for_selector('.gz');g.click('[data-nimm]');s=g.evaluate('__editor.spec');ok('Teile begrenzt, Auto bleibt',s['name']=='Waldläufer' and 20<len(s['anbau'])<=60 and len(json.dumps(s['anbau']))<7000);g.click('[data-e=gWeg]');ok('Anbauten weg',g.evaluate("!('anbau' in __editor.spec)"));g.click('#undo');ok('und zurück',g.evaluate("__editor.spec.anbau.length>0"))
        c2=g.evaluate("async()=>{const m=await import('./shared/inhalte.js');const c=await m.alsCode('auto',{k:'abcdef123456',n:'x',daten:__editor.spec}),e=await m.ausCode(c);return JSON.stringify(e.daten)===JSON.stringify(__editor.spec)}");ok('Code trägt die Teile mit',c2)
        if not mob:
            r=g.evaluate("""async()=>{const T=await import('./shared/teile.js'),F=await import('./shared/form.js'),W=await import('./shared/wagen.js'),f=[];let mx=0;for(const a of T.MODELLE)for(const m of T.MOTOREN)for(const st of [0,3]){const s=T.normiere({...T.neuesAuto(a.id),motor:{id:m.id,stufe:st}}),w=new W.Wagen(s);w.motor.visible=true;w.motorTakt(.02,3000,1,1);const L=w.L;let n=0;w.motor.updateMatrixWorld(true);w.motor.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position.array,e=o.matrixWorld.elements;n+=p.length/9;for(let i=0;i<p.length;i+=33){i-=i%3;const x=e[0]*p[i]+e[4]*p[i+1]+e[8]*p[i+2]+e[12],z=e[2]*p[i]+e[6]*p[i+1]+e[10]*p[i+2]+e[14];if(!Number.isFinite(x+z)||m.bild&&(Math.abs(x)>s_b(a)+.02||z>L.N0+.04||z<L.SV-.06)){f.push([a.id,m.id,st,+x.toFixed(2),+z.toFixed(2)]);break}}});mx=Math.max(mx,n)}function s_b(a){return F.FORMEN[a.id].b+F.FORMEN[a.id].back}return [f.slice(0,8),f.length,mx]}""");ok(f'Motoren passen in alle Autos {r}',r[1]==0)
        c.close()
    b.close()
sys.exit(bool(fehl))
