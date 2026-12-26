# Zwei Geräte gegen die echte Datenbank. Danach in Supabase: delete from td_users where name like 'Zz Test %';
import sys,json,subprocess,random;sys.path.insert(0,__file__.rsplit('/',1)[0])
import helfer as ui
from playwright.sync_api import sync_playwright
NAME='Zz Test %d'%random.randint(1000,9999);print(NAME)
off={'v':False}
def rt(route):
    r=route.request
    if off['v']: return route.abort()
    if r.method=='OPTIONS': return route.fulfill(status=204,headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'})
    o=subprocess.run(['curl','-s','-m','20','-w','\n%{http_code}','-X','POST',r.url,'-H','apikey: '+r.headers.get('apikey',''),'-H','Content-Type: application/json','--data-binary','@-'],input=r.post_data,capture_output=True,text=True).stdout
    b,c=o.rsplit('\n',1); 
    if c!='200':print('HTTP',c,b[:200])
    route.fulfill(status=int(c),headers={'access-control-allow-origin':'*','content-type':'application/json'},body=b)
def dev(b,page='',**k):
    c=b.new_context(viewport={'width':1300,'height':820},**k);c.route('**/*supabase.co/**',rt);g=c.new_page();g.on('pageerror',lambda e:print('ERR',e));g.goto(ui.U+page);g.wait_for_function('window.werkstatt');g.wait_for_timeout(500);return g
def cars(g): return g.evaluate("JSON.parse(localStorage['tischdrift.garage']||'[]').map(c=>c.name+':'+c.color.body)")
def chip(g): return g.inner_text('.cloud')
def bis(g,t,ms=15000): g.wait_for_function("t=>document.querySelector('.cloud').textContent===t",arg=t,timeout=ms)
def login(g,pin,neu=False):
    g.click('.cloud');g.fill('#kname',NAME);g.fill('#kpin',pin);g.click('#konto .p')
    if neu: g.wait_for_selector('#konto [data-new]');g.screenshot(path='/tmp/s2.png');g.click('#konto [data-new]')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    # Arbeits-PC mit Bestand aus v0.2 (ohne Abgleich-Zettel)
    c=b.new_context();g=c.new_page();c.route('**/*supabase.co/**',rt);g.goto(ui.U);g.wait_for_function('window.werkstatt')
    g.click('#garage');g.click('[data-save]');g.evaluate("localStorage.removeItem('tischdrift.abgleich')");st=c.storage_state();c.close()
    A=dev(b,storage_state=st);print('A vorher',cars(A),chip(A));A.click('.cloud');A.wait_for_timeout(900);A.screenshot(path='/tmp/s1.png');A.click('#dclose')
    login(A,'2468',True);bis(A,'Online gespeichert');A.wait_for_timeout(1500);A.screenshot(path='/tmp/s3.png');A.click('#dclose')
    A.fill('#name','Büroflitzer');A.keyboard.press('Enter');A.click('.tabs [data-tab=farbe]');A.click('[data-body="#6b4fb3"]');A.click('#garage');A.click('[data-save]');A.click('#dclose');bis(A,'Online gespeichert')
    # Gegenstand
    A.click('.modes a >> nth=1');A.wait_for_function('window.werkstatt&&werkstatt.prop');A.click('#garage');A.click('[data-pre="7"]');A.click('#garage');A.click('[data-save]');A.click('#dclose');bis(A,'Online gespeichert')
    # Zuhause: eigenes gleichnamiges Auto
    B=dev(b);B.click('.tabs [data-tab=farbe]');B.click('[data-body="#22262b"]');B.click('#garage');B.click('[data-save]');B.click('#dclose')
    login(B,'1111');B.wait_for_selector('#konto .err');print('falsche PIN:',B.inner_text('#konto .err'));B.fill('#kpin','2468');B.click('#konto .p');B.wait_for_selector('#konto [data-k=leave]');B.wait_for_timeout(2500)
    print('B',cars(B),'offen:',B.evaluate('werkstatt.car.name'));B.screenshot(path='/tmp/s4.png');B.click('#dclose')
    B.click('.modes a >> nth=1');B.wait_for_function('window.werkstatt&&werkstatt.prop');B.wait_for_timeout(2000);print('B Regal',B.evaluate("JSON.parse(localStorage['tischdrift.regal']).map(c=>c.name)"),B.evaluate('werkstatt.prop.name'))
    # Löschen zuhause, A holt beim Neuladen
    B.click('.modes a >> nth=0');B.wait_for_function('window.werkstatt&&werkstatt.car');B.click('#garage');B.click('.carc:has-text("Büroflitzer") .del');B.click('#dclose');bis(B,'Online gespeichert')
    A.goto(ui.U);A.wait_for_function('window.werkstatt');bis(A,'Online gespeichert');A.wait_for_timeout(500);print('A nach Löschen',cars(A))
    # Offline bearbeiten
    off['v']=True;A.click('.tabs [data-tab=farbe]');A.click('[data-body="#2e7d5b"]');A.click('#garage');A.click('[data-save]');A.click('#dclose');A.wait_for_timeout(3000);print('offline:',chip(A));off['v']=False;A.evaluate("dispatchEvent(new Event('online'))");bis(A,'Online gespeichert');print('A',cars(A))
    B.reload();B.wait_for_function('window.werkstatt');bis(B,'Online gespeichert');B.wait_for_timeout(500);print('B',cars(B),B.evaluate('werkstatt.car.color.body'))
    # Abmelden mit Entfernen
    A.click('#garage');A.click('[data-k=leave]');A.wait_for_timeout(300);A.screenshot(path='/tmp/s5.png');A.click('[data-k=wipe]');A.wait_for_timeout(2500);A.wait_for_function('window.werkstatt');print('A abgemeldet',cars(A),chip(A))
    login(A,'2468');A.wait_for_selector('#konto [data-k=leave]');A.wait_for_timeout(1500);print('A wieder da',cars(A))
    b.close()
