# Klickt beide Editoren und die Testfahrt durch. Aufruf: python3 games/tischdrift/tools/tests/werkstatt.py
from helfer import go

def kombis(g):  # alle Karosserien ohne Rechenfehler
    print(g.evaluate('''async()=>{const {buildCar,PRESETS,normalize,CATEGORIES,randomCar,encode,decode}=await import('/games/tischdrift/shared/car.js');let bad=0,n=0,t=0;const F=CATEGORIES[0].list,M=CATEGORIES[1].list,R=CATEGORIES[2].list;
    for(const f of F)for(const m of M)for(const r of R){const c=randomCar();c.parts.front.id=f.id;c.parts.mid.id=m.id;c.parts.rear.id=r.id;for(const k in c.parts){const q=c.parts[k];q.s=q.s.map(()=>.6+Math.random()*1.1);q.p=q.p.map(()=>Math.random()-.5)};c.ride=Math.random()*.5-.1;const t0=performance.now(),b=buildCar(c);t+=performance.now()-t0;n++;b.group.updateMatrixWorld(true);b.group.traverse(o=>{if(o.isMesh){const a=o.geometry.attributes.position.array;for(let i=0;i<a.length;i++)if(!Number.isFinite(a[i])){bad++;console.error(f.id,m.id,r.id,o.userData.part);break}}});if(JSON.stringify(decode(encode(c)))!==JSON.stringify(normalize(c)))console.error('code');b.dispose()}return {n,bad,ms:t/n}}'''))
go(kombis)
def paketteile(g):  # Pakete: ids und Namen eindeutig, jedes Teil gebaut, fertige Autos unverändert übernommen
    r=g.evaluate('''async()=>{const {buildCar,PRESETS,normalize,CATEGORIES}=await import('/games/tischdrift/shared/car.js'),{PAKETE}=await import('/games/tischdrift/shared/pakete.js');const f=[];let n=0;const dop=(l,w)=>l.filter((x,i)=>l.indexOf(x)!==i).forEach(x=>f.push(w+' doppelt: '+x));
    for(const c of CATEGORIES){dop(c.list.map(x=>x.id),c.key);dop(c.list.map(x=>x.name),c.key);for(const x of c.list){const q=JSON.parse(JSON.stringify(PRESETS[0]));for(const k of c.key==='wheel'?['wheelF','wheelR']:[c.key])q.parts[k].id=x.id;const b=buildCar(q);n++;b.group.traverse(o=>{if(o.isMesh&&o.geometry.attributes.position.array.some(v=>!Number.isFinite(v)))f.push('Form '+x.id)});b.dispose()}}
    dop(PRESETS.map(p=>p.name),'Auto');for(const a of PAKETE.flatMap(p=>p.autos||[])){const m=normalize(a);for(const k in a)if(k!=='parts'&&JSON.stringify(a[k])!==JSON.stringify(m[k]))f.push(a.name+' '+k);for(const k in a.parts)for(const w in a.parts[k])if(JSON.stringify(a.parts[k][w])!==JSON.stringify(m.parts[k][w]))f.push(a.name+' '+k+' '+w)}return {teile:n,autos:PRESETS.length,fehler:f}}''');print(r);assert not r['fehler']
go(paketteile)

# Gegenstände bauen, ziehen, speichern
P=lambda g:g.evaluate('JSON.parse(JSON.stringify(werkstatt.prop))')
def a(g):
    g.click('[data-empty]');assert not P(g)['blocks']
    g.click('[data-add=quader]');g.click('.tabs [data-tab=bau]');g.click('[data-add=keil]');b=P(g)['blocks'];print('neu',[(x['t'],x['p'],x['s']) for x in b])
    pt=g.evaluate('''()=>{const w=werkstatt,o=w.gizmo.object.position.clone(),c=document.querySelector('.stage canvas').getBoundingClientRect(),d=w.cam.position.distanceTo(o),s=d*1.9*Math.tan(Math.PI*w.cam.fov/360)*w.gizmo.size/4;const f=v=>{v.project(w.cam);return [c.left+(v.x+1)/2*c.width,c.top+(1-v.y)/2*c.height]};const a=o.clone();a.z+=s*.42;const e=o.clone();e.z+=s*.42+3.1;return [f(a),f(e)]}''')
    g.mouse.move(*pt[0]);g.wait_for_timeout(150);g.mouse.down();g.mouse.move((pt[0][0]+pt[1][0])/2,(pt[0][1]+pt[1][1])/2,steps=5);g.mouse.move(*pt[1],steps=5);g.mouse.up();print('gezogen',P(g)['blocks'][1]['p'])
    g.click('[data-tool=size]');g.wait_for_timeout(300)
    pt=g.evaluate('''()=>{const w=werkstatt,o=w.gizmo.object.position.clone(),c=document.querySelector('.stage canvas').getBoundingClientRect(),d=w.cam.position.distanceTo(o),s=d*1.9*Math.tan(Math.PI*w.cam.fov/360)*w.gizmo.size/4;const f=v=>{v.project(w.cam);return [c.left+(v.x+1)/2*c.width,c.top+(1-v.y)/2*c.height]};const a=o.clone();a.y+=s*.45;const e=o.clone();e.y+=s*.9;return [f(a),f(e)]}''')
    g.mouse.move(*pt[0]);g.wait_for_timeout(150);g.mouse.down();g.mouse.move(*pt[1],steps=8);g.mouse.up();print('groesse',P(g)['blocks'][1]['s'])
    i=g.locator('input[type=number][data-f=s0]');i.fill('12.5');i.press('Tab');print('zahl',P(g)['blocks'][1]['s'])
    g.click('[data-tool=turn]');i=g.locator('input[type=number][data-f=r1]');i.fill('180');i.press('Tab');print('dreh',P(g)['blocks'][1]['r'])
    g.click('[data-pat=karo]');g.click('[data-dup]');print('n',len(P(g)['blocks']));g.click('.title input');g.keyboard.press('Backspace');print('name-feld löscht nichts',len(P(g)['blocks']));g.keyboard.press('Enter');g.keyboard.press('Delete');print('entf',len(P(g)['blocks']));g.keyboard.press('Control+z');print('undo',len(P(g)['blocks']))
    g.click('.tabs [data-tab=art]');g.click('[data-act=schieb]');g.wait_for_timeout(200);print(P(g)['act'],P(g)['mass']);g.click('[data-act=boost]');print('Hinweis:',g.inner_text('.warn'))
    g.fill('#name','Test <b>');g.keyboard.press('Enter');g.click('#garage');g.click('[data-save]');g.wait_for_timeout(300);print(g.inner_text('[data-mine="0"]'));c=g.input_value('#code');g.click('[data-pre="9"]');print(P(g)['name']);g.click('#garage');g.fill('#code',c);g.click('#paste');print(P(g)['name'],len(P(g)['blocks']))
    g.reload();g.wait_for_function('window.werkstatt');print('nach Neuladen',P(g)['name']);g.click('.modes a >> nth=0');g.wait_for_function('window.werkstatt && werkstatt.car');print(g.title())
go(a,1440,860,False,'gegenstaende.html')

# Sprünge in der Testfahrt
def b(g):
    g.click('#drive');g.wait_for_timeout(600)
    print(g.evaluate('''()=>{const d=werkstatt.drive;const o=[];for(const [x,z,yaw,n] of [[-40,-43,0,'Bücherbrücke hin'],[60,-43,Math.PI,'zurück'],[66,40,Math.PI/2,'Schwung'],[-10,40,Math.PI/2,'seitlich an Schanze'],[10,32,Math.PI,'gegen hohe Kante'],[15,33,0,'Pylone']]){d.start();Object.assign(d.car,{x,z,yaw});let my=0,h=0,bad=0;for(let i=0;i<110;i++){d.update(1/60,{throttle:1,brake:0,steer:0,handbrake:0});my=Math.max(my,d.car.y);h=Math.max(h,d.car.hit);if(!Number.isFinite(d.car.x+d.car.y))bad++}o.push([n,'maxY',my.toFixed(2),'hit',h.toFixed(2),'x',d.car.x|0,'z',d.car.z|0,bad,d.jumpText].join(' '))}return o.join('\\n')}'''))
go(b,1440,860,False)
