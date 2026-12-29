"""Tasten und Anzeigen anordnen, Minikarte, Beifahrer, Staub und Wischer: python3 tools/tests/anordnung.py"""
import json, os, sys
from helfer import run, foto
AUS = os.environ.get('AUS', '/tmp'); schlecht = []
def ok(b, t): print(('ok     ' if b else 'FEHLER ') + t); b or schlecht.append(t)
async def test(pg):
    J = pg.evaluate; C = await pg.context.new_cdp_session(pg)
    async def finger(*P, art='touchStart'): await C.send('Input.dispatchTouchEvent', {'type': art if P else 'touchEnd', 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(P)]})
    async def kasten(w): return await J("w=>{const r=document.querySelector(w).getBoundingClientRect();return [r.x,r.y,r.width,r.height]}", w)
    async def tipp(w): await pg.wait_for_timeout(60); await J("w=>document.querySelector(w).scrollIntoView({block:'nearest',inline:'nearest'})", w); await pg.tap(w)
    lauf = lambda n: J(f"()=>{{for(let i=0;i<{n};i++)__spiel.schritt(1/60,false)}}")
    await tipp('[data-a=los]'); await tipp('#bEin'); await tipp('[data-et=bild]'); await tipp('[data-a=ordnen]'); await lauf(5); ok(await J("()=>__spiel.ao.offen&&document.querySelectorAll('.rahmen>div').length") >= 9, 'Anordnen aus dem Menü: Rahmen um jedes Teil'); await foto(pg, AUS + '/o0.png', .02)
    # ---------- Ziehen ----------
    g0 = await kasten('[data-k=gas]'); x, y = g0[0] + g0[2] / 2, g0[1] + g0[3] / 2; await finger((x, y))
    for i in range(1, 7): await finger((x - i * 14, y - i * 11), art='touchMove')
    await finger(); g1 = await kasten('[data-k=gas]'); ok(abs(g0[0] - 84 - g1[0]) < 9 and abs(g0[1] - 66 - g1[1]) < 9, f'Gas verschoben um {g1[0]-g0[0]:.0f}, {g1[1]-g0[1]:.0f} px'); await pg.wait_for_timeout(1000)
    z = await kasten('[data-zug]'); x, y = z[0] + z[2] / 2, z[1] + z[3] / 2; await finger((x, y))
    for i in range(1, 6): await finger((x - i * 9, y - i * 9), art='touchMove')
    await finger(); g2 = await kasten('[data-k=gas]'); ok(g2[2] > g1[2] * 1.15, f'an der Ecke größer gezogen: {g1[2]:.0f} → {g2[2]:.0f} px'); await foto(pg, AUS + '/o1.png', .02); await pg.wait_for_timeout(1000)
    await tipp('[data-o=ab]'); await tipp('[data-t=tacho]') if False else await J("()=>{const A=__spiel.ao;A.wahl='tacho';A.male();A.leiste()}"); await tipp('[data-o=auge]'); await tipp('[data-o=ab]'); ok(await J("()=>__spiel.ao.satz().teile.tacho[5]===1"), 'Tacho ausgeblendet'); await tipp('[data-o=undo]'); ok(await J("()=>!__spiel.ao.satz().teile.tacho[5]"), 'Rückgängig')
    # ---------- Je Ansicht getrennt ----------
    await tipp('[data-o=sicht][data-n="1"]'); await lauf(3); g3 = await kasten('[data-k=gas]'); ok(abs(g3[0] - g0[0]) < 12 and await J("()=>__spiel.einst.kamera===1&&__spiel.wagen.innenraum.visible"), 'im Cockpit gilt eine eigene Anordnung'); await tipp('[data-o=vorlage][data-n=rechts]'); g4 = await kasten('[data-k=gas]'); ok(g4[0] < 200, f'Vorlage Linkshänder: Gas liegt links ({g4[0]:.0f} px)'); await foto(pg, AUS + '/o2.png', .02); await tipp('[data-o=sicht][data-n="0"]'); g5 = await kasten('[data-k=gas]'); ok(abs(g5[0] - g2[0]) < 2, 'Verfolgerkamera behält ihre'); await tipp('[data-o=fertig]')
    ok(await J("()=>__spiel.phase==='menue'&&!document.querySelector('#ordnen')"), 'Fertig führt zurück'); await tipp('#fInhalt [data-a=zu]')
    # ---------- Fahren mit der eigenen Anordnung ----------
    await tipp('#bStart'); await pg.wait_for_function("()=>__spiel.phase=='start'"); await lauf(240); g = await kasten('[data-k=gas]'); await finger((g[0] + g[2] / 2, g[1] + g[3] / 2)); await lauf(110); v = await J("()=>__spiel.auto().tempo"); await finger(); await finger((g0[0] + g0[2] - 6, g0[1] + g0[3] - 6)); await lauf(2); alt = await J("()=>__spiel.st.T.gas"); await finger(); ok(v > 4 and not alt, f'die verschobene Taste gibt Gas ({v*3.6:.0f} km/h), die alte Stelle nicht')
    m = await J("()=>document.querySelector('#mini .ich').getAttribute('transform')"); await J("()=>{__spiel.versetze(700,15)}"); await lauf(3); n = await J("()=>document.querySelector('#mini .ich').getAttribute('transform')"); ok(m and m != n and await J("()=>document.querySelector('#mini .weg1').getAttribute('d').length>400"), f'Minikarte: Linie und eigener Ort wandern ({m} → {n})')
    # ---------- Beifahrer ----------
    ok(await J("()=>__spiel.bei.lade()"), 'Stimme geladen'); d = await J("()=>[__spiel.bei.buf.duration,__spiel.bei.vor,Object.keys(__spiel.bei.plan).length]"); ok(d[0] > 100 and 0 <= d[1] < .12, f'{d[2]} Sätze, {d[0]:.0f} s, Vorlauf {d[1]*1000:.0f} ms')
    r = await J("""async()=>{const G=__spiel,F=await import('./shared/fahrer.js'),L=[];await G.starte();const s=G.bei.sag.bind(G.bei);G.bei.sag=l=>{L.push([G.phase==='fahrt'?+G.auto().lage.s.toFixed(0):0,l.join(' ')]);s(l)};const f=new F.Fahrer(G.S,{mut:.7}),t=G.st.takt.bind(G.st);G.st.takt=(a,b,c)=>{t(a,b,c);return f.denke(G.auto())};let n=0;while(G.phase!=='ziel'&&n++<60*200)G.schritt(1/60,false);G.st.takt=t;G.bei.sag=s;return {L,n:G.S.notizen.length,ziel:G.phase}}"""); K = ' '.join(q[1] for q in r['L']).split(); kurven = [k for k in K if k[0] in 'zw' and k[1] in 'lr' or k in ('kuppe', 'sprung')]; ok(r['ziel'] == 'ziel' and len(kurven) >= r['n'], f"{len(kurven)} Ansagen für {r['n']} Kurven und Kuppen, zum Beispiel " + ' | '.join(f'{a} m: {b}' for a, b in r['L'][1:6])); ok('matsch' in K and 'asphalt' in K and 'ziel' in K, 'sagt auch Belag und Ziel an')
    # ---------- Wischer ----------
    w = await J("""async()=>{const G=__spiel,o={};for(const [n,m] of [[1,'auto'],[3,'dauernd']]){G.einst.kamera=1;G.einst.wischer=n;await G.starte();const F=await import('./shared/fahrer.js'),f=new F.Fahrer(G.S,{mut:.7}),t=G.st.takt.bind(G.st),k=G.klang.wischer;let z=0;G.klang.wischer=()=>z++;G.st.takt=(a,b,c)=>{t(a,b,c);return f.denke(G.auto())};for(let i=0;i<60*34;i++)G.schritt(1/60,false);G.st.takt=t;G.klang.wischer=k;o[m]=z}G.einst.kamera=0;G.einst.wischer=1;return o}"""); ok(4 <= w['auto'] <= 14 and w['dauernd'] > 14, f"Wischer in 30 s Schotter: {w['auto']} mal von selbst, {w['dauernd']} mal auf Dauer"); await J("()=>__spiel.menue()")
    # ---------- Nach dem Neuladen noch da ----------
    await pg.reload(); await pg.wait_for_function("()=>window.__spiel?.bereit"); await J("()=>{const G=__spiel;G.menue();return G.starte()}"); g6 = await kasten('[data-k=gas]'); ok(abs(g6[0] - g2[0]) < 2 and abs(g6[2] - g2[2]) < 2, 'Anordnung ist gespeichert')
run(test, w=844, h=390, init="if(!localStorage.getItem('rallye.einstellungen'))localStorage.setItem('rallye.einstellungen','{\"v\":4,\"grafik\":\"niedrig\",\"kamera\":0,\"steuerung\":\"pfeile\"}')"); print('alles gut' if not schlecht else f'{len(schlecht)} Fehler'); sys.exit(1 if schlecht else 0)
