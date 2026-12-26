# Klickt beide Editoren und die Testfahrt durch. Aufruf: python3 games/tischdrift/tools/tests/werkstatt.py
import pathlib
from playwright.sync_api import sync_playwright
import http.server,threading,functools
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(pathlib.Path(__file__).resolve().parents[4])));threading.Thread(target=srv.serve_forever,daemon=True).start()
U=f'http://127.0.0.1:{srv.server_port}/games/tischdrift/werkstatt/'
def go(fn,w=390,h=844,mobile=True,page='',**k):
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
        c=b.new_context(viewport={'width':w,'height':h},has_touch=mobile,is_mobile=mobile,device_scale_factor=1,**k);g=c.new_page()
        g.on('console',lambda m:m.type=='error' and print('LOG',m.text));g.on('pageerror',lambda e:print('ERR',e))
        g.goto(U+page);g.wait_for_function('window.werkstatt',timeout=60000);g.wait_for_timeout(2500);fn(g);b.close()
# Anfragen an die Datenbank über curl leiten, damit es auch hinter einem Proxy klappt. off['v']=True: kein Netz
# Mit DB=http://127.0.0.1:8765 statt der echten Datenbank die lokale nehmen (vorher node datenbank.mjs starten)
import subprocess,os
off={'v':False}
def rt(route):
    r=route.request
    if off['v']: return route.abort()
    if r.method=='OPTIONS': return route.fulfill(status=204,headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'})
    o=subprocess.run(['curl','-s','-m','60','-w','\n%{http_code}','-X','POST',(os.environ['DB']+'/'+r.url.rsplit('/',1)[1] if os.environ.get('DB') else r.url),'-H','apikey: '+r.headers.get('apikey',''),'-H','Content-Type: application/json','--data-binary','@-'],input=r.post_data,capture_output=True,text=True).stdout
    b,c=o.rsplit('\n',1)
    if c!='200':print('HTTP',c,r.url.rsplit('/',1)[1],b[:200])
    route.fulfill(status=int(c),headers={'access-control-allow-origin':'*','content-type':'application/json'},body=b)
