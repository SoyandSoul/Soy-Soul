# Wiederholung: Mitschnitt, alle Kameras, Spulen, umgefahrene Dinge, Aufnahme als Video, Foto, zurück in Pause und Ziel
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
import helfer
helfer.srv(); fehler = []
def pruefe(ok, t, w=''):
    print('ok    ' if ok else 'FEHLER', t, w)
    if not ok: fehler.append(t)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
    c = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True, accept_downloads=True); g = c.new_page(); g.set_default_timeout(120000)
    g.add_init_script("""localStorage.setItem('rallye.einstellungen','{"grafik":"niedrig","v":4,"geist":"aus"}');localStorage.setItem('rallye.stand','{"v":2,"garage":[{"spec":{"modell":"schotterstern"}}]}')""")
    g.on('pageerror', lambda e: (print('ERR', e.stack[:900]), fehler.append('Seitenfehler'))); c.route('**/rest/v1/**', lambda r: r.abort())
    g.goto(f'http://127.0.0.1:{helfer.PORT}/games/rallye/index.html?halt&strecke=nebelforst'); g.wait_for_function('window.__spiel?.bereit')
    r = g.evaluate("""async () => { const G = __spiel, F = await import('./shared/fahrer.js'); document.getElementById('lade')?.remove(); await G.starte(); const f = new F.Fahrer(G.S, { mut: .7 }), alt = G.st.takt.bind(G.st); window.weg = [];
      G.st.takt = (a, b, c) => { alt(a, b, c); const e = { ...f.denke(G.auto()) }; if (G.uhr > 9) { e.lenk = 1; e.gas = 1; } return e; };
      for (let i = 0; i < 60 * 24 && !(G.uhr > 16); i++) { G.schritt(1 / 60, false); if (G.uhr > 0) weg.push([G.uhr, ...G.auto().p, G.auto().raeder[0].om]); }
      const w = G.S.hindernisse.find(h => h.weich && !h.um); for (const q of G.S.hindernisse) if (q === w || w.ding != null && q.ding === w.ding) q.um = true; G.W.loese(w); G.mit().merke(G.uhr, { art: 'weich', h: w.id, vx: 9, vz: 3 }); const um = G.S.hindernisse.filter(h => h.um).length, sch = JSON.stringify(G.wagen.zustand()); document.getElementById('bPause').click(); const pa = G.phase; document.querySelector('[data-a=film]').click();
      const M = G.film.M, A = G.film.A; let ab = 0; for (const [t, x, y, z] of weg.filter((_, i) => i % 7 === 0)) { G.film.springe(t); ab = Math.max(ab, Math.hypot(A.p[0] - x, A.p[1] - y, A.p[2] - z)); }
      return { pa, ph: G.phase, n: M.n, dauer: M.dauer, uhr: G.uhr, E: M.E.map(e => e.art), um, sch, ab, end: [...G.auto().p] }; }""")
    pruefe(r['pa'] == 'pause' and r['ph'] == 'film', 'Wiederholung öffnet aus der Pause'); pruefe(abs(r['dauer'] - r['uhr']) < .1, 'Mitschnitt so lang wie die Fahrt', round(r['dauer'], 2)); pruefe(r['ab'] < .35, 'Bahn stimmt', f"{r['ab']:.3f} m"); pruefe(len(r['E']) > 0, 'Treffer sind drin', len(r['E']))
    r2 = g.evaluate("""() => { const G = __spiel, F = G.film, um = () => G.S.hindernisse.filter(h => h.um).length, o = {}; F.springe(2); o.a = um(); F.springe(F.M.dauer); o.b = um(); F.springe(3); F.laeuft = true; const N = []; let t0 = performance.now();
      for (const b of document.querySelectorAll('#film [data-k]')) { b.click(); for (let i = 0; i < 20; i++) G.schritt(1 / 60, false); const c = G.cam.position; N.push([b.dataset.k, [c.x, c.y, c.z].every(Number.isFinite) && c.y > G.S.hoehe(c.x, c.z) - .05, +c.distanceTo(G.wagen.g.position).toFixed(1)]); } o.N = N;
      document.querySelector('[data-f=tempo]').click(); const t = F.t; for (let i = 0; i < 60; i++) G.schritt(1 / 60, false); o.zeitlupe = F.t - t; while (F.tempo !== 1) document.querySelector('[data-f=tempo]').click(); const T = document.getElementById('fT'); T.value = 5; T.dispatchEvent(new Event('input', { bubbles: true })); T.dispatchEvent(new Event('change', { bubbles: true })); o.spul = F.t; return o; }""")
    pruefe(r2['a'] == 0 and 0 < r2['b'] == r['um'], 'Umgefahrenes steht wieder und fällt wieder', (r2['a'], r2['b'], r['um'])); pruefe(all(k[1] for k in r2['N']), 'alle Kameras über dem Boden', r2['N']); pruefe(.45 < r2['zeitlupe'] < .55, 'halbes Tempo', r2['zeitlupe']); pruefe(abs(r2['spul'] - 5) < .02, 'Spulen')
    g.evaluate("() => { __spiel.film.springe(2); window.lauf = setInterval(() => __spiel.schritt(1 / 30), 33); }")
    with g.expect_download() as d:
        g.click('[data-f=rec]'); g.wait_for_timeout(4000); pruefe('nimmt' in g.get_attribute('#film', 'class'), 'Aufnahme läuft', g.inner_text('#fRec')); g.click('[data-f=rec]')
    f = d.value; z = '/tmp/film-' + str(os.getpid()); f.save_as(z); gr = os.path.getsize(z); pruefe(gr > 50000, 'Video gespeichert', f'{f.suggested_filename} {gr // 1024} KB')
    v = g.evaluate("() => new Promise((ok, no) => { const v = document.createElement('video'); v.muted = true; v.onloadeddata = () => ok([v.videoWidth, v.videoHeight]); v.onerror = () => no('Video nicht lesbar'); v.src = URL.createObjectURL(__spiel.letztesVideo); })"); pruefe(v[0] > 200, 'Video lässt sich abspielen', v); os.remove(z)
    with g.expect_download() as d: g.click('[data-f=foto]')
    pruefe(d.value.suggested_filename.endswith('.jpg'), 'Foto gespeichert')
    g.evaluate('() => clearInterval(lauf)'); g.click('[data-f=zu]')
    r3 = g.evaluate("() => { const G = __spiel, p = G.wagen.g.position, a = G.auto(); return { ph: G.phase, um: G.S.hindernisse.filter(h => h.um).length, sch: JSON.stringify(G.wagen.zustand()), weit: Math.hypot(p.x - a.p[0], p.z - a.p[2]), p: [...a.p] }; }")
    pruefe(r3['ph'] == 'pause' and r3['weit'] < .5, 'zurück in der Pause, Auto am alten Platz', r3['weit']); pruefe(r3['um'] == r['um'] and r3['p'] == r['end'], 'Welt und Physik unverändert'); pruefe(r3['sch'] == r['sch'], 'Schäden unverändert')
    r4 = g.evaluate("""async () => { const G = __spiel, F = await import('./shared/fahrer.js'); await G.starte(true); const f = new F.Fahrer(G.S, { mut: .75 }); G.st.takt = () => ({ ...f.denke(G.auto()) }); for (let i = 0; i < 60 * 400 && G.phase !== 'ziel'; i++) G.schritt(1 / 60, false); for (let i = 0; i < 300; i++) G.schritt(1 / 60, false); const b = document.querySelector('#ziel [data-a=film]'); b?.click(); const o = [G.phase, G.film?.M.dauer, G.uhr, G.film?.M.tore.length, G.film?.M.E.length]; const D = G.film.M.dauer; G.film.t = D - .2; G.film.laeuft = true; for (let i = 0; i < 40; i++) G.schritt(1 / 60, false); o.push(G.film.laeuft); G.film.schliesse(); o.push(G.phase, document.getElementById('ziel').classList.contains('weg')); return o; }""")
    pruefe(r4[0] == 'film' and r4[1] > r4[2] + 1 and r4[3] > 0 and r4[5] is False and r4[6] == 'ziel' and not r4[7], 'Wiederholung nach dem Ziel und zurück', r4); b.close()
print('Alles gut' if not fehler else f'{len(fehler)} FEHLER')
