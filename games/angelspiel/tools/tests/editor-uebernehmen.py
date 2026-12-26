# Editor "Ins Spiel": GitHub ist hier nur nachgestellt, es wird nichts veröffentlicht. Bilder in /tmp/m_*.png
import sys,os,json,re; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
D=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..'))+'/'
R={'files':{},'commits':[],'busy':1,'log':[],'key':'gut'}
async def api(route):
    q=route.request; u=q.url.split('/Soy-Soul/')[1]; b=json.loads(q.post_data) if q.post_data else None; R['log'].append(q.method+' '+u[:60])
    H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
    ok=lambda o:route.fulfill(status=200,headers=H,content_type='application/json',body=json.dumps(o))
    if q.method=='OPTIONS': return await route.fulfill(status=204,headers=H)
    if q.headers.get('authorization')!='Bearer '+R['key']: return await route.fulfill(status=401 if 'falsch' in q.headers.get('authorization','') else 403,headers=H,body='{}')
    if u.startswith('git/blobs'): return await ok({'sha':'b'})
    if u.startswith('git/ref/'): return await ok({'object':{'sha':'kopf%d'%len(R['commits'])}})
    if u.startswith('contents/'):
        p=re.sub(r'\?.*','',u)[len('contents/games/angelspiel/'):]; return await route.fulfill(status=200,headers=H,body=R['files'].get(p) or open(D+p).read())
    if u.startswith('git/commits/'): return await ok({'tree':{'sha':'t'}})
    if u=='git/trees': R['tree']=b['tree']; return await ok({'sha':'t2'})
    if u=='git/commits': R['msg']=b['message']; return await ok({'sha':'neu'})
    if q.method=='PATCH':
        if R['busy']: R['busy']-=1; return await route.fulfill(status=422,headers=H,body='{}')
        R['commits'].append((R['msg'],[t['path'] for t in R['tree']]))
        for t in R['tree']: R['files'][t['path'][len('games/angelspiel/'):]]=t['content']
        return await ok({})
    print('UNBEKANNT',q.method,u); await route.abort()
async def f(pg):
    await pg.context.route(re.compile(r'https://api\.github\.com/repos/SoyandSoul/Soy-Soul/.*'),api)
    T=lambda s:pg.evaluate("s=>document.querySelector(s)?.innerText",s)
    await pg.wait_for_timeout(2000); print('Zähler am Anfang',repr(await T('#pubN')))
    await pg.evaluate("()=>window.__editor.goWorld('ostsee')"); await pg.wait_for_timeout(2500); await pg.fill('#mapName','Ostseebucht Test'); await pg.wait_for_timeout(700)
    await pg.evaluate("()=>window.__editor.goWorld('see')"); await pg.wait_for_timeout(2500); await pg.click('[data-tool=camp]'); await pg.click('[data-key=lantern], [data-brush=lantern]') if await pg.query_selector('[data-key=lantern], [data-brush=lantern]') else None
    await pg.mouse.move(760,430); await pg.mouse.down(button='right'); await pg.mouse.move(800,440,steps=3); await pg.mouse.up(button='right'); await pg.wait_for_timeout(900); print('Zähler',await T('#pubN')); await pg.screenshot(path='/tmp/m_0.png')
    await pg.click('#btnPub'); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/m_1.png'); print('Link',await pg.get_attribute('#pubBox ol a','href'))
    await pg.fill('#keyIn','falsch'); await pg.click('#keyGo'); await pg.wait_for_timeout(500); print('falscher Schlüssel:',await T('#pubBox .err'))
    await pg.fill('#keyIn','ohneRecht'); await pg.click('#keyGo'); await pg.wait_for_timeout(500); print('ohne Recht:',await T('#pubBox .err'))
    await pg.fill('#keyIn','gut'); await pg.click('#keyGo'); await pg.wait_for_timeout(500); await pg.screenshot(path='/tmp/m_2.png')
    await pg.click('#pubGo'); await pg.wait_for_function("()=>document.querySelector('#pubBox h2').innerText==='Übernommen'",timeout=60000); await pg.screenshot(path='/tmp/m_3.png'); print(await T('#pubBox h2'),R['commits'],'Zähler',repr(await T('#pubN')))
    I=json.loads(R['files']['maps/index.json']); print('Name im Verzeichnis',[m['name'] for m in I if m['id']=='ostsee'],len(I)); await pg.click('#pubBox [data-close]')
    # jemand anders ändert die Karte, dann noch einmal
    R['files']['maps/see.json']=R['files']['maps/see.json'].replace('"level":3','"level":4'); await pg.fill('#mapName','Kleiner See 2'); await pg.wait_for_timeout(700); await pg.click('#btnPub'); await pg.wait_for_timeout(300); await pg.click('#pubGo'); await pg.wait_for_selector('#pubForce'); print('Nachfrage:',await T('#pubBox h2')); await pg.click('#pubForce'); await pg.wait_for_function("()=>document.querySelector('#pubBox h2').innerText==='Übernommen'",timeout=60000); print(await T('#pubBox h2'),R['commits'][-1])
    print('Schlüssel gemerkt',await pg.evaluate("()=>localStorage.getItem('angelspiel.editor.zugang')"))
run(f,1280,760,url='games/angelspiel/editor/')
