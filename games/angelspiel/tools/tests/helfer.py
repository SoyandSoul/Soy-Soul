# Testhilfe: Server sicherstellen, Spiel oder Editor öffnen, Bilder machen
import asyncio,subprocess,urllib.request,urllib.error,time,os
REPO=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../..'))
from playwright.async_api import async_playwright
def srv():
    try: urllib.request.urlopen('http://127.0.0.1:8765/robots.txt',timeout=1)
    except urllib.error.HTTPError: return
    except Exception:
        subprocess.Popen(['python3','-m','http.server','8765'],cwd=REPO,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,start_new_session=True); time.sleep(1)
def run(fn,w=900,h=600,mobile=False,url='games/angelspiel/',ls={},dsf=1,start=False):
    async def main():
        srv()
        async with async_playwright() as p:
            b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
            ctx=await b.new_context(viewport={'width':w,'height':h},has_touch=mobile,is_mobile=mobile,device_scale_factor=dsf); pg=await ctx.new_page(); pg.set_default_timeout(120000); errs=[]
            pg.on('pageerror',lambda e:errs.append('ERR '+(e.stack or str(e))[:500])); pg.on('console',lambda m:m.type in('error','warning') and 'GPU stall' not in m.text and errs.append(m.text[:700]))
            if start==False: await pg.add_init_script("window.__noStart=true") # ohne Startbildschirm direkt ins Spiel
            for k,v in ls.items(): await pg.add_init_script(f"if(!localStorage.getItem('{k}')&&!sessionStorage.getItem('t:{k}'))localStorage.setItem('{k}',{v!r});sessionStorage.setItem('t:{k}','1')")
            await pg.goto('http://localhost:8765/'+url)
            try: await pg.wait_for_function("()=>window.__play||window.__editor",timeout=60000)
            except Exception: print('START FEHLT',errs[:4]); await b.close(); return
            try: await fn(pg)
            finally: print('Fehler:',list(dict.fromkeys(errs))[:6]); await b.close()
    asyncio.run(main())
