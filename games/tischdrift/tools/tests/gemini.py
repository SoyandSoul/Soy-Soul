# Prüft „Mit Gemini bauen“ mit einem nachgestellten Google und GitHub. Bilder nach BILDER. Aufruf: python3 games/tischdrift/tools/tests/gemini.py
import json,os,sys,pathlib
sys.path.insert(0,os.path.dirname(__file__));import helfer
Z=pathlib.Path(os.environ.get('BILDER','/tmp/gemini'));Z.mkdir(exist_ok=True);G=pathlib.Path(__file__).resolve().parents[2];fehl=0
def ok(n,b):
    global fehl;fehl+=not b;print('ok ' if b else 'FEHLER',n)
MOT=json.loads((G/'shared/modelle/motoren.json').read_text());anfragen=[];antworten=[]
sse=lambda t:''.join('data: '+json.dumps({'candidates':[{'content':{'parts':[{'text':t[i:i+4000]}]},**({'finishReason':'STOP'} if i+4000>=len(t) else {})}]})+'\r\n\r\n' for i in range(0,len(t),4000))
H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
def google(r):
    q=r.request
    if q.method=='OPTIONS':return r.fulfill(status=204,headers=H)
    if q.headers.get('x-goog-api-key')!='gut':return r.fulfill(status=400,headers=H,body=json.dumps({'error':{'code':400,'message':'API key not valid.','details':[{'reason':'API_KEY_INVALID'}]}}))
    if 'pageSize' in q.url:return r.fulfill(headers=H,body=json.dumps({'models':[{'name':'models/'+n,'displayName':d,'outputTokenLimit':65536,'thinking':True,'supportedGenerationMethods':['generateContent']} for n,d in(('gemini-4-carbon','Gemini 4 Carbon'),('gemini-3-pro-image','Bild'),('gemini-helium','Gemini Helium'))]}))
    anfragen.append((q.url,json.loads(q.post_data)));a=antworten.pop(0);return r.fulfill(status=a[0],headers={**H,'content-type':'text/event-stream'},body=a[1])
geschrieben=[]
def github(r):
    q=r.request;u=q.url
    if q.method=='OPTIONS':return r.fulfill(status=204,headers=H)
    if '/contents/' in u:return r.fulfill(headers=H,body=(G/u.split('games/tischdrift/')[1].split('?')[0]).read_text())
    if u.endswith('git/trees'):geschrieben.append(json.loads(q.post_data)['tree'])
    r.fulfill(headers=H,body=json.dumps({'object':{'sha':'a'},'tree':{'sha':'b'},'sha':'c'}))
def netz(g):g.context.route('https://generativelanguage.googleapis.com/**',google);g.context.route('https://api.github.com/**',github)
def modelle(g):
    netz(g);foto=lambda n:g.screenshot(path=str(Z/n));g.wait_for_timeout(9000);foto('modelle.png');ok('10 Motoren',g.locator('.vars canvas').count()==10)
    for t,n in(('fahrzeug',7),('anbau',26),('cockpit',5)):
        g.click(f'[data-tab={t}]');g.wait_for_timeout(3500);ok(f'{t}: {n}',g.locator('.var').count()==n);foto(t+'.png')
    g.click('[data-tab=motor]');g.click('[data-neu]');g.wait_for_timeout(300);foto('dialog.png');g.fill('.gf [type=password]','falsch');g.click('.gf .gb');g.wait_for_timeout(500);ok('falscher Schlüssel',g.locator('.err').inner_text().startswith('Google kennt'));foto('schluessel.png')
    g.fill('.gf [type=password]','gut');g.click('.gf .gb');g.wait_for_selector('.gm');g.wait_for_timeout(400);ok('Modelle',g.locator('.gm option').all_inner_texts()==['Gemini Helium','Gemini 4 Carbon (kostet, braucht Zahlung bei Google)'])
    g.fill('.gw','Vierzylinder');g.set_input_files('.gbn input',str(G/'werkstatt/vorlagen/eng_v6_tt.jpg'));g.wait_for_timeout(500);foto('auftrag.png')
    m=json.loads(json.dumps(MOT[2]));m['name']='Testmotor <b>';m['id']='test';m['teile'].append({'f':'gibtsnicht'});m['teile'].append({'f':'rohr','pts':[[0,0,0]]});antworten[:]=[(200,sse('Hier ist es:\n```json\n'+json.dumps(m)+'\n```')),(200,sse(json.dumps({**m,'teile':m['teile'][:-2]})))]
    g.click('[data-los]');g.wait_for_selector('.gz',timeout=90000);foto('ergebnis.png');ok('zwei Runden mit Prüfbild',len(anfragen)==2 and any('inlineData' in p for p in anfragen[1][1]['contents'][-1]['parts']) and 'gibtsnicht' in anfragen[1][1]['contents'][-1]['parts'][-1]['text'])
    s=anfragen[0][1];ok('Anfrage',"gemini-helium:streamGenerateContent" in anfragen[0][0] and '{{' not in s['systemInstruction']['parts'][0]['text'] and s['contents'][0]['parts'][0]['inlineData']['mimeType']=='image/jpeg')
    antworten[:]=[(429,json.dumps({'error':{'message':'Quota exceeded'}}))];g.fill('.gn','Turbo größer');g.click('[data-besser]');g.wait_for_selector('.err:not([hidden])');ok('Kontingent verständlich, Ergebnis bleibt','Kontingent' in g.locator('.err').inner_text() and g.locator('.gz').count()==1)
    g.click('[data-nimm]');g.wait_for_timeout(2500);ok('übernommen',g.locator('.md h2').inner_text()=='Testmotor <b>' and '(1)' in g.locator('#spiel').inner_text());foto('neu.png')
    g.reload();g.wait_for_function('window.werkstatt');ok('bleibt nach Neuladen',g.evaluate("werkstatt.eintraege('motor').length")==11)
    g.evaluate("localStorage.setItem('angelspiel.editor.zugang','x')");g.click('#spiel');g.click('dialog .gb');g.wait_for_timeout(800);L=json.loads(geschrieben[0][0]['content']);ok('ins Spiel geschrieben',geschrieben[0][0]['path'].endswith('modelle/eigene.json') and L[-1]['id']=='test' and g.locator('#spiel').inner_text()=='Ins Spiel');g.click('.gem .gb')
    # Weg über die App
    g.click('[data-tab=cockpit]');g.locator('.var').nth(1).click();g.click('[data-bestellen]');g.click('[data-weg=app]');foto('app.png');g.click('[data-antwort]');ok('leere Antwort',not g.locator('.err').is_hidden());c=json.loads((G/'shared/modelle/teile.json').read_text())[-1];g.fill('.ga','Gerne! '+json.dumps(c));g.click('[data-antwort]');g.wait_for_selector('.gz');foto('cockpit-neu.png');g.click('[data-nimm]');g.wait_for_timeout(500);ok('Wunsch erfüllt',g.evaluate("werkstatt.lokal.some(m=>m.id==='cockpit_group_b_analog')"))
def paket():
    t=(G/'werkstatt/gemini/teile.txt').read_text();import re;B=[json.loads(x) for x in re.findall(r'```json\n(.*?)```',t,re.S)];return B
def autos(g):
    netz(g);foto=lambda n:g.screenshot(path=str(Z/n));g.evaluate("localStorage.setItem('soyandsoul.gemini.schluessel','gut')");B=paket();k=B[1];a=B[2];p={**k,'anbauteile':a['anbauteile'],'autos':[{'name':'Haiauto','parts':{'front':{'id':'hai'},'mid':{'id':'wickel'},'rear':{'id':'ente'},'spoiler':{'id':'doppeldeck'},'head':{'id':'kralle'},'wheelF':{'id':'turbine'},'wheelR':{'id':'turbine'}},'color':{'body':'#3fbf9a'},'stats':{'power':9,'grip':9,'steer':9}}]}
    r=g.evaluate("async p=>{const m=await import('../shared/paketpruefung.js?v='+(await import('../shared/version.js?x')).VERSION);const r=m.pruefePaket(p);return [r.anzahl,r.hinweise]}",p);ok('Beispiele der Anleitung gehen durch: '+str(r),r[0]==12)
    kaputt={'karosserie':{'front':[{'id':'GT','name':'X'*60,'st':[[0,1],[1,2,3,4,5]]},{'id':'gt','len':'9','st':[[0,9,9,9,9],[.5,2,0,.2,9],[1,1,1,1,1]],'decals':[{'y':'a'}],'lamp':None}]},'anbauteile':{'wheel':[{'id':'a','teile':[{'f':'dreh','pts':[[1,2]]}]}],'spoiler':'nein'},'autos':[None,{'parts':None}],'gegenstaende':[{}]}
    r=g.evaluate("async p=>{const m=await import('../shared/paketpruefung.js?v='+(await import('../shared/version.js?x')).VERSION);const r=m.pruefePaket(p);return [r.anzahl,r.hinweise,r.paket.karosserie.front[0]]}",kaputt);ok('Unsinn wird abgefangen: '+str(r[1]),r[2]['id']!='gt' and r[2]['len']==2.9)
    antworten[:]=[(200,sse(json.dumps(p))),(500,'{}')];g.click('#garage');g.click('[data-gauto]');g.wait_for_selector('.gm');g.wait_for_timeout(300);g.fill('.gw','Hai');g.click('[data-los]');g.wait_for_selector('.gz',timeout=90000);foto('auto-ergebnis.png');ok('Prüfrunde fällt aus, Ergebnis bleibt','geklappt' in g.locator('.gk details').inner_html())
    g.click('[data-nimm]');g.wait_for_timeout(2500);foto('auto-neu.png');ok('Auto da',g.input_value('#name')=='Haiauto' and g.evaluate("JSON.parse(localStorage['tischdrift.entwurf']).parts.front.id")=='hai')
    g.reload();g.wait_for_function('window.werkstatt');g.wait_for_timeout(1500);ok('Teile bleiben',g.evaluate("JSON.parse(localStorage['tischdrift.entwurf']).parts.rear.id")=='ente' and g.locator('[data-id=hai]').count()==1);n=len(geschrieben);g.evaluate("localStorage.setItem('angelspiel.editor.zugang','x')");g.click('#garage');g.wait_for_timeout(500);foto('garage.png');g.click('[data-spiel]');g.click('dialog.gem .gb');g.wait_for_timeout(800);t=geschrieben[n][0]['content'];(Z/'eigene.js').write_text(t);ok('eigene.js geschrieben','"id": "hai"' in t and 'Haiauto' in t)
def ding(g):
    netz(g);g.evaluate("localStorage.setItem('soyandsoul.gemini.schluessel','gut')");antworten[:]=[(200,sse(json.dumps(paket()[4])))]*2;g.click('[data-gemini]');g.wait_for_selector('.gm');g.wait_for_timeout(300);g.fill('.gw','Tasse');g.click('[data-los]');g.wait_for_selector('.gz',timeout=60000);g.screenshot(path=str(Z/'ding.png'));g.click('[data-nimm]');g.wait_for_timeout(600);ok('Gegenstand übernommen',g.input_value('#name')=='Kaffeetasse')
def handy(g):
    g.wait_for_timeout(6000);g.screenshot(path=str(Z/'handy.png'));ok('nichts ragt heraus',g.evaluate('document.documentElement.scrollWidth<=innerWidth'));g.click('[data-neu]');g.wait_for_timeout(300);g.screenshot(path=str(Z/'handy-dialog.png'))
N=os.environ.get('NUR','modelle,autos,ding,handy').split(',')
if 'modelle' in N:helfer.go(modelle,1400,860,False,'modelle.html')
if 'autos' in N:helfer.go(autos,1400,860,False)
if 'ding' in N:helfer.go(ding,1400,860,False,'gegenstaende.html')
if 'handy' in N:helfer.go(handy,390,800,True,'modelle.html');helfer.go(lambda g:g.screenshot(path=str(Z/'handy-autos.png')),390,800,True)
print('FEHLER' if fehl else 'alles gut',fehl);sys.exit(bool(fehl))
