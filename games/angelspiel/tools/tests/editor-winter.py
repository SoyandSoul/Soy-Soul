# Editor mit allen Karten, Winter im klassischen Look
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from helfer import run
async def f(pg):
    await pg.wait_for_timeout(2500); await pg.click('[data-tool=camp]'); await pg.wait_for_timeout(700); await pg.screenshot(path='/tmp/m_0.png')
    for b in ['Nordseeküste','Bergsee','Nebelmoor']:
        await pg.evaluate("b=>[...document.querySelectorAll('.worlds button')].find(x=>x.textContent.includes(b)).click()",b); await pg.wait_for_timeout(2600); await pg.screenshot(path=f'/tmp/m_{["Nordseeküste","Bergsee","Nebelmoor"].index(b)+1}.png')
run(f,1280,760,url='games/angelspiel/editor/')
async def g(pg):
    await pg.wait_for_timeout(1500)
    for i,(m,s) in enumerate((('bergsee','winter'),('nordsee','winter'),('ostsee','autumn'))):
        await pg.evaluate("([m,s])=>{const P=window.__play;P.settings.seasonMode=s;P.clock.time=12;return P.travelTo(m)}",[m,s]); await pg.wait_for_timeout(1800); await pg.screenshot(path=f'/tmp/k_{i}.png')
run(g,900,500,ls={'angelspiel.settings':'{"admin":true,"quality":"mid","look":"klassisch"}'})
