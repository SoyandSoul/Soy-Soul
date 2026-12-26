# Testet die Fisch-KI im Browser mit nachgestellten Wikipedia-Antworten. Aufruf aus dem Repo-Ordner: python3 games/angelspiel/tools/tests/fischki-ablauf.py [Ordner für Bilder]
import json, subprocess, sys, time, base64, urllib.parse as U
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp'; PORT = 8792; URL = f'http://localhost:{PORT}/games/angelspiel/pixelfisch/ki.html'
def art(name, latin, fam, famlat, txt): return {'title': name, 'pageprops': {'wikibase_item': 'Q_' + latin.split()[0]}, 'revisions': [{'slots': {'main': {'content': f"{{{{Taxobox\n| Taxon_Name = {name}\n| Taxon_WissName = {latin}\n| Taxon_Rang = Art\n| Taxon2_Name = {fam}\n| Taxon2_WissName = {famlat}\n| Taxon2_Rang = Familie\n}}}}\nDer {name} ist ein Fisch. {txt}"}}}]}
A = {'Hecht': art('Hecht', 'Esox lucius', 'Hechte', 'Esocidae', 'Er wird meist 50 bis 100 cm lang und bis zu 24 kg schwer. Er ernährt sich von Fischen und lebt in Seen und Flüssen.'),
     'Lippfisch': art('Kuckuckslippfisch', 'Labrus mixtus', 'Lippfische', 'Labridae', 'Der Rücken ist blau und die Flanken sind orange. Er wird bis zu 40 cm lang und lebt an der Küste im Atlantik und in der Nordsee im Meer. Er ernährt sich von Krebsen.')}
L = {'File:Hecht Foto white background.jpg': ('CC BY-SA 4.0', 'cc-by-sa-4.0', '', 'True'), 'File:Pike US drawing.jpg': ('Public domain', 'pd', 'PD US expired', 'False'),
     'File:Hecht Tafel illustration.jpg': ('Public domain', 'pd', 'PD-old-100-expired', 'False'), 'File:Labrus mixtus photo.jpg': ('CC BY 2.0', 'cc-by-2.0', '', 'True')}
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); fail = []
def check(n, ok, x=''): print('ok    ' if ok else 'FEHLER', n, x); ok or fail.append(n)
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); c = b.new_context(viewport={'width': 1100, 'height': 1000}, accept_downloads=True); pg = c.new_page(); pg.on('pageerror', lambda e: check('Seitenfehler', False, str(e)))
    pg.goto(URL); pg.wait_for_function('window.__ki')
    png = pg.evaluate("async()=>{const Z=await import('./ki/zeichner.js?v=6');return Z.drawFish({name:'Hecht',latin:'Esox lucius',family:''}).src.toDataURL('image/jpeg',.92)}"); img = base64.b64decode(png.split(',')[1]); loaded = []
    H = {'access-control-allow-origin': '*'}
    def api(r):
      u = r.request.url; q = U.parse_qs(U.urlparse(u).query); body = U.parse_qs(r.request.post_data or '') if r.request.method == 'POST' and 'urlencoded' in (r.request.headers.get('content-type') or '') else {}
      if 'upload.test' in u or 'upload.wikimedia' in u: loaded.append(u); return r.fulfill(body=img, content_type='image/jpeg', headers=H)
      if 'de.wikipedia' in u: return r.fulfill(json={'query': {'pages': [A[t] | {'title': t} for t in q['titles'][0].split('|') if t in A]}}, headers=H)
      if 'wikidata' in u:
        s = q['query'][0]
        if 'gcmtitle' not in s: return r.fulfill(json={'results': {'bindings': [{'i': {'value': 'x/Q_Esox'}, 'cat': {'value': 'Esox lucius'}}, {'i': {'value': 'x/Q_Labrus'}, 'cat': {'value': 'Labrus mixtus'}}]}}, headers=H)
        return r.fulfill(json={'results': {'bindings': [{'c': {'value': 'Category:' + ('Labrus mixtus' if 'Labrus' in f else 'Esox lucius')}, 'title': {'value': f}} for f in L]}}, headers=H)
      ts = body['titles'][0].split('|') if body else list(L)
      return r.fulfill(json={'query': {'pages': [{'title': t, 'imageinfo': [{'width': 1040, 'height': 400, 'url': 'https://upload.wikimedia.org/' + U.quote(t[5:]), 'descriptionurl': 'https://commons.wikimedia.org/wiki/' + U.quote(t), 'extmetadata': {k: {'value': v} for k, v in zip(('LicenseShortName', 'License', 'Categories', 'Copyrighted'), L[t])}}]} for t in ts if t in L]}}, headers=H)
    c.route('**://*.wikipedia.org/**', api); c.route('**://*.wikimedia.org/**', api); c.route('**://*.wikidata.org/**', api)
    # 1) Alte Liste mit unfreiem Bild wird beim Öffnen bereinigt
    pg.evaluate("""()=>{const s={w:2,h:2,png:document.createElement('canvas').toDataURL()},m=(id,l)=>({id,name:id,latin:id,enc:{text:''},miss:[],times:{},waters:[],bait:{},len:[1,2],meta:{imgs:[]},yes:true,sprite:s,thumb:null,credit:{license:l,page:'x',author:''},pick:0});localStorage.setItem('angelspiel.fischki',JSON.stringify([m('unfrei','CC BY-SA 4.0'),m('frei','Public domain')]))}"""); pg.reload(); pg.wait_for_function('window.__ki')
    r = pg.evaluate("[...__ki.fish.values()].map(f=>[f.id,!!f.sprite,f.yes])"); check('alte Liste bereinigt', r == [['unfrei', False, None], ['frei', True, True]], r); pg.on('dialog', lambda d: d.accept()); pg.click('#clear')
    # 2) Neuer Lauf: nur das freie Bild, sonst selbst gezeichnet
    pg.fill('#names', 'Hecht\nLippfisch'); pg.click('#go'); pg.wait_for_function("document.querySelector('#stat').textContent.startsWith('Fertig')", timeout=400000)
    r = pg.evaluate("[...__ki.fish.values()].map(f=>({n:f.name,c:f.credit,k:f.cands.length,s:f.score,t:f.traits}))"); print(json.dumps(r, ensure_ascii=False)); print(pg.inner_text('#stat'))
    check('Hecht nutzt die alte Tafel', r[0]['c']['license'] == 'Gemeinfrei' and 'Tafel' in r[0]['c']['page'] and r[0]['k'] == 2); check('Lippfisch selbst gezeichnet', r[1]['c']['license'] == 'selbst gezeichnet' and r[1]['k'] == 1)
    check('kein unfreies Bild geladen', loaded and all('Tafel' in u for u in loaded), loaded)
    # 3) Knöpfe und Speichern
    pg.click('article:nth-of-type(1) [data-a=next]'); pg.wait_for_function("[...__ki.fish.values()][0].credit.license==='selbst gezeichnet'", timeout=60000); check('„Anderes Bild“ wechselt zur Zeichnung', True)
    pg.click('article:nth-of-type(1) [data-a=flip]'); pg.wait_for_timeout(800); pg.click('#lev button:nth-child(1)'); pg.wait_for_timeout(800); pg.click('#lev button:nth-child(2)'); pg.wait_for_timeout(800); pg.click('#allyes')
    pg.locator('article details summary').first.click(); pg.wait_for_timeout(300); pg.screenshot(path=OUT + '/fischki.png', full_page=True)
    with pg.expect_download() as d: pg.click('#save')
    j = json.load(open(d.value.path())); check('Paket enthält nur freie Bilder', [f['credit']['license'] for f in j['fish']] == ['selbst gezeichnet'] * 2 and 'traits' not in j['fish'][0]); b.close()
finally: srv.terminate()
print('ALLES OK' if not fail else f'{len(fail)} Fehler'); sys.exit(bool(fail))
