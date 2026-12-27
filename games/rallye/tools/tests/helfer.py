# Testhilfe: Server starten, Spiel öffnen, Bilder machen. Mit halt=True steht die Uhr und schritt(dt) rückt sie weiter (ohne Grafikkarte sonst zu langsam)
import asyncio, base64, os, subprocess, sys, time, urllib.request, urllib.error
from playwright.async_api import async_playwright
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../..')); PORT = 8766
def srv():
    try: urllib.request.urlopen(f'http://127.0.0.1:{PORT}/robots.txt', timeout=1)
    except urllib.error.HTTPError: return
    except Exception: subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=REPO, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True); time.sleep(1)
def run(fn, w=915, h=412, mobile=True, halt=True, ls={}, init=''):
    async def main():
        srv()
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader']); ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=mobile, is_mobile=mobile); pg = await ctx.new_page(); pg.set_default_timeout(120000); f = []
            pg.on('pageerror', lambda e: f.append('ERR ' + (e.stack or str(e))[:500])); pg.on('console', lambda m: m.type in ('error', 'warning') and 'GPU stall' not in m.text and f.append(m.text[:700])); await pg.route('**/rest/v1/**', lambda r: r.abort()) if 'RALLYE_SERVER' not in init else None
            if init: await pg.add_init_script(init)
            for k, v in ls.items(): await pg.add_init_script(f'localStorage.setItem({k!r},{v!r})')
            await pg.goto(f'http://127.0.0.1:{PORT}/games/rallye/index.html' + ('?halt' if halt else ''))
            try: await pg.wait_for_function('()=>window.__spiel?.bereit', timeout=90000); await fn(pg)
            finally: print('Fehler:', [q for q in dict.fromkeys(f) if 'ERR_FAILED' not in q][:6]); await b.close()
    asyncio.run(main())
async def foto(pg, name, dt=0):
    """Bild samt Bedienung: erst zeichnen, dann im selben Zug fotografieren"""
    await pg.evaluate(f"()=>{{const G=__spiel;G.schritt({dt});let i=document.getElementById('_f');if(!i){{i=new Image();i.id='_f';i.style.cssText='position:fixed;inset:0;width:100%;height:100%';document.getElementById('bild').after(i)}}i.src=document.getElementById('bild').toDataURL('image/jpeg',.92);return i.decode()}}"); await pg.screenshot(path=name); await pg.evaluate("()=>document.getElementById('_f').remove()")
