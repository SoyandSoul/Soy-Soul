// Fahrlabor, nur im Testmodus: Fahrgefühl und Kamera beim Fahren verstellen, Vorlagen vergleichen, dieselbe Kurve wiederholen, Einstellung als Code weitergeben.
// Die Werte selbst stehen in fahrgefuehl.js, gerechnet wird damit in physik.js. Ohne Testmodus gilt immer GRUND.
import { GRUPPEN, REGLER, VORLAGEN, GRUND, DRIFT, HELFER, normFG, gleich, alsText, ausText } from './fahrgefuehl.js';
import { einst, merkeEinst, stand, lies, schreib, KAMERAS } from './speicher.js';
import { pikto } from './pikto.js';
import { sicher } from './anzeige.js';
import { LICHTREGLER, LICHTGRUND } from './nachbild.js';
const $ = id => document.getElementById(id), klemme = (v, a, b) => v < a ? a : v > b ? b : v, wickel = v => { while (v > Math.PI) v -= 2 * Math.PI; while (v < -Math.PI) v += 2 * Math.PI; return v; }, KEYS = Object.keys(REGLER), G57 = 180 / Math.PI;
const WEB = 'https://soyandsoul.github.io/Soy-Soul/games/rallye/', APP = !!globalThis.Capacitor?.isNativePlatform?.();
const TABS = [['stoert', 'Was stört?'], ['vorlagen', 'Vorlagen'], ['regler', 'Regler'], ['kamera', 'Kamera'], ['licht', 'Licht'], ['messen', 'Messen']];
/** Lichtregler als Text hinter dem Code des Fahrgefühls und zurück */
const lichtText = L => { const T = Object.keys(LICHTGRUND).filter(k => Math.abs(L[k] - 1) > 1e-3).map(k => k + '=' + +L[k].toFixed(3)); return T.length ? ' NSL1;' + T.join(',') : ''; }, lichtAus = t => { const m = /NSL1;([\w=.,]+)/.exec(t), L = { ...LICHTGRUND }; if (!m) return null; for (const p of m[1].split(',')) { const [k, v] = p.split('='); if (LICHTREGLER[k] && Number.isFinite(+v)) L[k] = klemme(+v, LICHTREGLER[k][1], LICHTREGLER[k][2]); } return L; };
const satzWerte = (a, b) => KEYS.filter(k => Math.abs(a[k] - b[k]) > 1e-3).map(k => `${REGLER[k].n} ${REGLER[k].w(a[k])} → ${REGLER[k].w(b[k])}`);
/** Erhöhen, wenn sich die mitgelieferten Vorlagen ändern: Das Labor beginnt dann wieder mit dem Fahrgefühl des Spiels, Selbstgebautes bleibt unter „Eigene“ */
const STAND = 8;
/** Nur Zahlen und Wahrheitswerte eines Autos mitnehmen, dazu Listen daraus */
const kopie = o => { const r = {}; for (const k in o) { const v = o[k]; if (typeof v === 'number' || typeof v === 'boolean' || v === null) r[k] = v; else if ((Array.isArray(v) || ArrayBuffer.isView(v)) && v.length < 12 && typeof v[0] === 'number') r[k] = [...v]; } return r; }, NICHT = new Set(['hilfe', 'drifthilfe', 'traktion', 'schwere', 'ruhe', 'n']);
const leg = (o, f) => { for (const k in f) { if (NICHT.has(k)) continue; const v = f[k]; if (Array.isArray(v)) { if (ArrayBuffer.isView(o[k])) o[k].set(v); else o[k] = [...v]; } else o[k] = v; } };

export class Labor {
  /** G: Zugriff aufs Spiel (auto, S, cam, kam, nur, weiter …) */
  constructor(G) {
    this.G = G; const L = lies('labor', {}) || {}, nimm = (q, w0) => ({ n: String(q?.n || VORLAGEN[0].n).slice(0, 28), v: normFG(q?.v || q?.w || w0), w: normFG(q?.w || w0) });
    const D0 = VORLAGEN.find(q => q.id === 'drift'), alt = L.stand !== STAND; this.a = nimm(alt && L.a?.n !== 'Schwung' ? null : L.a, GRUND); /* „Schwung“ kam mit v0.19.1: wer damit fährt, behält es */ this.b = nimm(alt ? VORLAGEN[1] : L.b || VORLAGEN[1], VORLAGEN[1].w); /* Autos mit Driftlenkung haben ihren eigenen Satz, damit sich beides getrennt einstellen lässt */ this.modus = 'rallye'; this.saetze = { drift: { a: nimm(alt ? D0 : L.da || D0, D0.w), b: nimm(alt ? VORLAGEN[0] : L.db || VORLAGEN[0], GRUND) } };
    if (alt && L.a?.w && L.a?.v && !gleich(normFG(L.a.w), normFG(L.a.v))) (L.eigene = Array.isArray(L.eigene) ? L.eigene : []).push({ n: String(L.a.n || 'Stand').slice(0, 20) + ' vor v0.20', w: L.a.w }); this.eigene = Array.isArray(L.eigene) ? L.eigene.slice(0, 40).map(q => ({ n: String(q?.n || 'Vorlage').slice(0, 28), w: normFG(q?.w) })) : []; this.licht0 = { ...LICHTGRUND }; for (const k in LICHTGRUND) if (Number.isFinite(L.licht?.[k])) this.licht0[k] = klemme(L.licht[k], LICHTREGLER[k][1], LICHTREGLER[k][2]); this.tab = 'stoert'; this.zurueckL = []; this.netz = []; this.film = []; this.faelle = []; this.drifts = []; this.langsam = 1; this.anlauf = 9; this.sage = '';
    const B = this.B = document.createElement('div'); B.id = 'labor'; B.className = 'weg'; B.setAttribute('data-frei', ''); B.innerHTML = `<p id="lbSatz"></p><div><span class="lwinkel" aria-hidden="true"><svg viewBox="0 0 24 24"><path class="bahnl" d="M12 1v22"/><rect x="8.2" y="5" width="7.6" height="14" rx="2.4"/><path class="glas" d="M9.6 9.6h4.8"/></svg><b>0°</b></span><button data-l="auf">${pikto('testen')}<span id="lbName"></span></button><button data-l="tausch" aria-label="Mit der anderen Einstellung tauschen">${pikto('tausch')}<span id="lbB"></span></button><button data-l="kurve">${pikto('neu')}Kurve</button></div>`; $('hud').append(B);
    const P = this.P = document.createElement('section'); P.id = 'lpult'; P.className = 'weg'; document.body.append(P); this.nadel = B.querySelector('rect').parentNode; this.zahl = B.querySelector('.lwinkel b');
    for (const E of [B, P]) E.addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (!b) return; e.stopPropagation(); this[b.dataset.l + 'T']?.(b); });
    P.addEventListener('input', e => this.schiebe(e.target)); addEventListener('keydown', e => { if (!this.an || e.repeat || e.target.matches?.('input[type=text], textarea')) return; const f = { KeyL: 'auf', KeyT: 'kurve', KeyB: 'tausch' }[e.code]; if (f && G.phase === 'fahrt') this[f + 'T'](); else if (G.phase === 'labor' && (e.code === 'Escape' || e.code === 'KeyL')) this.zuT(); }); this.zeigeName();
  }
  get an() { return stand.frei; }
  get grund() { return this.modus === 'drift' ? DRIFT : GRUND; }
  get w() { return this.an ? this.a.w : this.grund; }
  /** Driftlenkung eingebaut oder ausgebaut: den passenden Satz nehmen */
  setzeModus(m) { if (m === this.modus) return; this.saetze[this.modus] = { a: this.a, b: this.b }; const s = this.saetze[m]; this.a = s.a; this.b = s.b; this.modus = m; this.zurueckL.length = 0; }
  /** Weicht vom Fahrgefühl des Spiels ab: Die Zeit zählt nicht */
  get fremd() { return this.an && !gleich(this.a.w, this.grund); }
  merke() { const r = this.modus === 'rallye' ? this : this.saetze.rallye, d = this.modus === 'drift' ? this : this.saetze.drift; schreib('labor', { stand: STAND, a: r.a, b: r.b, da: d.a, db: d.b, eigene: this.eigene, licht: this.licht0 }); this.wirke(); }
  /** Werte ins Auto, sofort */
  wirke() { const a = this.G.auto(); if (a) { this.setzeModus(a.P.lenkung === 'drift' ? 'drift' : 'rallye'); a.fg = this.w; } if (this.G.bild?.nach) this.G.bild.nach.werte = this.an ? this.licht0 : LICHTGRUND; if (this.fremd && ['fahrt', 'start', 'labor'].includes(this.G.phase)) this.G.gesprungen = true; this.zeigeName(); }
  zeigeName() { const s = !gleich(this.a.w, this.a.v); $('lbName').textContent = this.a.n + (s ? ' *' : ''); $('lbB').textContent = this.b.n + (gleich(this.b.w, this.b.v) ? '' : ' *'); this.B.classList.toggle('weg', !this.an); }
  /** Vor jeder Änderung: für „Rückgängig“ */
  sichere() { const l = this.zurueckL.at(-1); if (!l || !gleich(l.w, this.a.w) || l.n !== this.a.n) this.zurueckL.push({ n: this.a.n, v: { ...this.a.v }, w: { ...this.a.w } }); if (this.zurueckL.length > 40) this.zurueckL.shift(); }
  nimm(n, w) { this.sichere(); if (this.a.n !== n || !gleich(this.a.w, w)) this.b = this.a; this.a = { n, v: { ...w }, w: { ...w } }; this.merke(); }

  // ---------- Beim Fahren ----------
  neu() { this.film.length = 0; this.faelle.length = 0; this.wdh = null; this.dr = null; this.uhr = 0; this.notiz = 0; this.anlauf = 9; this.zeigeName(); this.sag(''); }
  /** Nach dem Weiterfahren und nach einem Sprung kommt die Zeit sanft in Gang */
  zeit(dt) { if (!this.an) return dt; this.anlauf += dt; return dt * this.langsam * klemme(.12 + this.anlauf / .9, 0, 1); }
  sag(t, ms = 5000) { const e = $('lbSatz'); if (this.satz !== t) e.textContent = this.satz = t; clearTimeout(this.st); if (t) this.st = setTimeout(() => this.sag(''), ms); }
  /** Einmal je Bild: Winkel messen, Drifts mitschreiben, Aufnahmen für „Kurve“ */
  takt(dt) {
    if (!this.an) return; const G = this.G, a = G.auto(), v = Math.hypot(a.v[0], a.v[2]), w = v > 3 ? wickel(a.yaw - Math.atan2(a.v[0], a.v[2])) : 0, g = Math.abs(w) * G57; this.uhr += dt; const t = this.uhr;
    this.zg = (this.zg || 0) + (w - (this.zg || 0)) * Math.min(1, dt * 18); if ((this.zb = (this.zb || 0) + dt) > .05) { this.zb = 0; this.nadel.style.setProperty('--w', (-this.zg * G57).toFixed(1) + 'deg'); const q = Math.round(g) + '°'; if (this.q !== q) this.zahl.textContent = this.q = q; }
    if (!(this.letztes >= 0) || t - this.letztes > .2 || !this.film.length) { this.letztes = t; this.film.push({ t, s: a.lage.i < 0 ? -1 : a.lage.s, uhr: G.uhr, f: kopie(a), r: a.raeder.map(kopie) }); if (this.film.length > 240) this.film.shift(); }
    const fall = () => { this.faelle.push({ t, x: a.p[0], z: a.p[2] }); if (this.faelle.length > 12) this.faelle.shift(); }, N = G.S.notizen || [], D = this.dr; if (N.length && a.lage.i >= 0) { while (this.notiz < N.length && N[this.notiz].s < a.lage.s - 40) this.notiz++; const n = N[this.notiz]; if (n && a.lage.s >= n.s) { if (n.art === 'kurve') fall(); this.notiz++; } }
    if (!D) { if (g > 10 && v > 5) { if ((this.quer = (this.quer || 0) + dt) > .14) { this.dr = { t, v0: v, v1: v, max: g, n: this.a.n + (gleich(this.a.w, this.a.v) ? '' : ' *'), s: Math.sign(w), aus: 0, wo: a.raeder[2].belag?.i }; if (!N.length) fall(); } } else this.quer = 0; }
    else { D.max = Math.max(D.max, g); if (g > 95) D.dreher = true; const endet = g < 7 || v < 4; D.aus = endet ? D.aus + dt : 0; if (!endet) { D.v1 = v; D.ende = t; } if (D.aus > .25) { this.dr = null; this.quer = 0; D.dauer = (D.ende ?? t) - D.t; if (D.dauer > .4) { this.drifts.unshift(D); this.drifts.length = Math.min(this.drifts.length, 14); this.sag(this.driftText(D)); } } }
  }
  driftText(D) { return `${D.dreher ? 'Dreher' : Math.round(D.max) + '°'} · ${Math.round(D.v0 * 3.6)} → ${Math.round(D.v1 * 3.6)} km/h · ${D.dauer.toFixed(1).replace('.', ',')} s`; }
  /** Zurück vor die letzte Kurve, mit demselben Tempo, derselben Stelle, demselben Gang */
  kurveT() {
    const G = this.G; if (!this.film.length || !['fahrt', 'labor'].includes(G.phase)) return; const F = this.faelle.filter(f => this.uhr - f.t > .35).at(-1); let bild; if (this.wdh && (!F || Math.hypot(F.x - this.wdh.x, F.z - this.wdh.z) < 45)) bild = this.wdh.bild; else { const ab = F ? F.t - 2.2 : this.uhr - 6; bild = this.film.findLast(b => b.t <= ab) || this.film[0]; this.wdh = { x: F?.x ?? G.auto().p[0], z: F?.z ?? G.auto().p[2], bild }; }
    const a = G.auto(); leg(a, bild.f); a.raeder.forEach((r, i) => leg(r, bild.r[i])); a.dreh(); G.S.lage(a.p[0], a.p[2], a.lage); a.treffer.length = 0; if (a.kurs != null) a.kurs = null; this.film = this.film.filter(b => b.t < bild.t); this.film.push(bild); this.uhr = bild.t; this.letztes = bild.t; this.faelle = this.faelle.filter(f => f.t < bild.t); this.notiz = 0; const N = G.S.notizen || []; while (this.notiz < N.length && a.lage.i >= 0 && N[this.notiz].s <= a.lage.s) this.notiz++; this.dr = null; this.quer = 0; this.sag(''); G.gesprungen = true; G.springe(bild.uhr); this.anlauf = 0; if (G.phase === 'labor') this.zuT();
  }
  tauschT() { [this.a, this.b] = [this.b, this.a]; this.merke(); if (this.G.phase === 'labor') { this.sage = 'Jetzt fährt „' + this.a.n + '“'; this.male(); } else this.sag('Jetzt: ' + this.a.n, 2200); }

  // ---------- Das Pult ----------
  aufT() { const G = this.G; if (!this.an || !['fahrt', 'start', 'pause'].includes(G.phase)) return; this.von = G.phase === 'pause' ? G.vor === 'start' ? 'start' : 'fahrt' : G.phase; G.phase = 'labor'; G.klang.ruhe(true); G.bei.stopp(); G.st.los(); G.nur('lpult'); this.sage = ''; this.male(true); this.hole(); }
  zuT() { const G = this.G; if (G.phase !== 'labor') return; merkeEinst(); this.merke(); G.phase = this.von; G.nur('hud'); G.st.los(); G.klang.ruhe(false); G.sicht(); G.kam.neu = true; this.anlauf = 0; }
  /** Neue Vorlagen von der Website, ohne neue App */
  async hole() { if (this.geholt > Date.now() - 6e4) return; this.geholt = Date.now(); try { const r = await fetch((APP ? WEB : new URL('../', import.meta.url).href) + 'vorlagen.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; const L = await r.json(); this.netz = (Array.isArray(L) ? L : []).slice(0, 40).map(q => { const c = q.code ? ausText(q.code) : null; return { n: String(q.n || c?.n || 'Vorlage').slice(0, 28), e: String(q.e || '').slice(0, 200), w: normFG(c?.w || q.w) }; }); if (this.netz.length && this.tab === 'vorlagen') this.male(); } catch { } }
  male(oben) {
    const P = this.P, y = oben ? 0 : P.querySelector('.linhalt')?.scrollTop || 0, s = satzWerte(this.a.v, this.a.w).length; P.innerHTML = `<header><b>${sicher(this.a.n)}${s ? `<small>${s} Regler geändert</small>` : ''}</b><button data-l="undo" aria-label="Rückgängig" ${this.zurueckL.length ? '' : 'disabled'}>${pikto('zurueck')}</button><button data-l="tausch" title="Tauschen">${pikto('tausch')}${sicher(this.b.n)}</button></header><nav>${TABS.map(([k, n]) => `<button data-l="tab" data-k="${k}" class="${this.tab === k ? 'an' : ''}">${n}</button>`).join('')}</nav><div class="linhalt">${this.sage ? `<p class="lsage">${sicher(this.sage)}</p>` : ''}${this[this.tab]()}</div><footer><button data-l="kurve">${pikto('neu')}Kurve nochmal</button><button class="gross" data-l="zu">Weiterfahren</button></footer>`; P.querySelector('.linhalt').scrollTop = y;
  }
  tabT(b) { this.tab = b.dataset.k; this.sage = ''; this.male(true); }
  undoT() { const l = this.zurueckL.pop(); if (!l) return; this.sage = 'Zurückgenommen'; this.a = l; this.merke(); this.male(); }

  stoert() { const g = {}; HELFER.forEach(([a, t], i) => (g[a] ??= []).push([t, i])); return `<p>Tipp an, was dich in der letzten Kurve gestört hat. Das Auto ändert sich ein kleines Stück, dann fährst du dieselbe Kurve nochmal.</p>${Object.entries(g).map(([a, L]) => `<h3>${a}</h3><div class="chips">${L.map(([t, i]) => `<button class="chip" data-l="helfer" data-i="${i}">${t}</button>`).join('')}</div>`).join('')}`; }
  helferT(b) { const [, , D] = HELFER[+b.dataset.i], n = { ...this.a.w }; for (const k in D) n[k] += D[k]; const w = normFG(n), t = satzWerte(this.a.w, w); if (!t.length) this.sage = 'Hier ist der Regler schon am Anschlag'; else { this.sichere(); this.a.w = w; this.sage = t.join(', '); this.merke(); } this.male(true); }

  vorlagen() {
    const k = (q, art, i) => `<div class="lkarte ${this.a.n === q.n && gleich(this.a.v, normFG(q.w)) ? 'an' : ''}"><button data-l="nimm" data-art="${art}" data-i="${i}"><b>${sicher(q.n)}</b><small>${sicher(q.e || satzWerte(GRUND, normFG(q.w)).slice(0, 3).join(', ') || 'wie Rallye')}</small></button>${art === 'eigene' ? `<button data-l="weg" data-i="${i}" aria-label="Löschen">${pikto('muell')}</button>` : ''}</div>`;
    return `${VORLAGEN.map((q, i) => k(q, 'fest', i)).join('')}${this.netz.length ? '<h3>Neu von der Website</h3>' + this.netz.map((q, i) => k(q, 'netz', i)).join('') : ''}<h3>Eigene</h3>${this.eigene.map((q, i) => k(q, 'eigene', i)).join('')}<div class="lzeile"><input type="text" id="lName" maxlength="28" autocomplete="off" placeholder="Name für den jetzigen Stand"><button data-l="speichern">Speichern</button></div><h3>Weitergeben</h3><p>Der Code enthält alle Regler. Schick ihn mir, wenn dir eine Einstellung gefällt, dann wird sie das Fahrgefühl des Spiels.</p><textarea id="lCode" rows="3" spellcheck="false">${sicher(alsText(this.a.n, this.a.w) + lichtText(this.licht0))}</textarea><div class="chips"><button class="chip" data-l="kopiere">Code kopieren</button><button class="chip" data-l="einfuegen">Code aus dem Feld laden</button></div>${heim() ? '<h3>Zurück</h3><div class="chips"><button class="chip" data-l="heim">Zur installierten App</button></div>' : APP ? `<h3>Neueste Version</h3><p>Lädt den aktuellen Stand der Website in die App, mit deinen Autos und Einstellungen aus dem Testmodus. So siehst du Änderungen ohne neue Installation. Braucht Internet.</p><div class="chips"><button class="chip" data-l="online">Neueste Version fahren</button></div>` : ''}`;
  }
  nimmT(b) { const q = { fest: VORLAGEN, netz: this.netz, eigene: this.eigene }[b.dataset.art][+b.dataset.i]; this.nimm(q.n, normFG(q.w)); this.sage = `„${q.n}“ geladen`; this.male(); }
  wegT(b) { this.eigene.splice(+b.dataset.i, 1); this.merke(); this.male(); }
  speichernT() { const n = $('lName').value.trim().slice(0, 28) || 'Stand ' + (this.eigene.length + 1), i = this.eigene.findIndex(q => q.n === n), q = { n, w: { ...this.a.w } }; if (i >= 0) this.eigene[i] = q; else this.eigene.push(q); this.a = { n, v: { ...q.w }, w: { ...q.w } }; this.sage = `Als „${n}“ gespeichert`; this.merke(); this.male(); }
  async kopiereT(b) { const f = $('lCode'); try { await navigator.clipboard.writeText(f.value); } catch { f.focus(); f.select(); try { document.execCommand('copy'); } catch { } } b.textContent = 'Kopiert'; }
  einfuegenT() { const q = ausText($('lCode').value); if (!q) { this.sage = 'Das ist kein Code aus dem Fahrlabor'; return this.male(true); } const l = lichtAus($('lCode').value); if (l) this.licht0 = l; this.nimm(q.n, q.w); this.sage = `„${q.n}“ geladen`; this.male(true); }
  onlineT() { geheOnline(this.G); }
  heimT() { geheHeim(); }

  zeile(k, r, v, war, dk) { return `<label class="regler lr"><span>${r.n}</span>${war != null ? `<button data-l="war" data-k="${k}">war ${r.w(war)}</button>` : ''}<output>${r.w(v)}</output><button data-l="schritt" data-k="${k}" data-d="-1" aria-label="weniger">−</button><input type="range" min="${r.a}" max="${r.b}" step="${r.s}" value="${v}" ${dk}="${k}"><button data-l="schritt" data-k="${k}" data-d="1" aria-label="mehr">+</button><small><span>${r.l}</span><span>${r.r}</span></small>${r.e ? `<em>${r.e}</em>` : ''}</label>`; }
  regler() { return Object.entries(GRUPPEN).map(([g, n]) => `<h3>${n}</h3>${KEYS.filter(k => REGLER[k].g === g).map(k => this.zeile(k, REGLER[k], this.a.w[k], Math.abs(this.a.w[k] - this.a.v[k]) > 1e-3 ? this.a.v[k] : null, 'data-r1')).join('')}`).join('') + '<div class="chips"><button class="chip" data-l="grund">Alle Regler auf die Vorlage zurück</button></div>'; }
  setze(k, v) { const r = REGLER[k]; this.sichere(); this.a.w[k] = +klemme(Math.round(v / r.s) * r.s, r.a, r.b).toFixed(3); this.wirke(); }
  schiebe(e) { const kl = e.dataset.r3; if (kl) { this.licht0[kl] = +e.value; e.parentElement.querySelector('output').textContent = this.proz(+e.value); if (!this.lh) { this.lh = true; e.addEventListener('change', () => { this.lh = false; this.merke(); this.male(); }, { once: true }); } return; } const k = e.dataset.r1; if (!k) return; if (!this.schiebt) { this.sichere(); this.schiebt = true; e.addEventListener('change', () => { this.schiebt = false; this.merke(); this.male(); }, { once: true }); } this.a.w[k] = +e.value; e.parentElement.querySelector('output').textContent = REGLER[k].w(+e.value); this.wirke(); }
  schrittT(b) { const k = b.dataset.k, d = +b.dataset.d; if (b.parentElement.querySelector('[data-r3]')) { const r = LICHTREGLER[k]; this.licht0[k] = +klemme(this.licht0[k] + d * .05, r[1], r[2]).toFixed(3); this.merke(); } else if (REGLER[k]) { this.setze(k, this.a.w[k] + d * Math.max(REGLER[k].s, (REGLER[k].b - REGLER[k].a) / 30)); this.merke(); } else { const q = this.G.KREG.find(q => q[0] === k), s = Math.max(q[4], (q[3] - q[2]) / 40); einst.cam[k] = +klemme(einst.cam[k] + d * s, q[2], q[3]).toFixed(3); } this.male(); }
  warT(b) { this.setze(b.dataset.k, this.a.v[b.dataset.k]); this.merke(); this.male(); }
  grundT() { this.sichere(); this.a.w = { ...this.a.v }; this.sage = `Wieder wie „${this.a.n}“`; this.merke(); this.male(true); }

  kamera() { const C = einst.cam; return `<p>Eine tiefere Kamera, die dem Auto träger folgt, lässt denselben Drift querer und schneller wirken.</p>${einst.kamera !== 0 ? '<div class="chips"><button class="chip" data-l="verfolger">Zur Verfolgerkamera wechseln</button></div>' : ''}<div class="chips">${[['nah', 'Nah dran'], ['normal', 'Normal'], ['hoch', 'Hoch'], ['sender', 'Weit weg']].map(([k, n]) => `<button class="chip" data-l="kv" data-k="${k}">${n}</button>`).join('')}</div>${this.G.KREG.map(([k, n, a, b, s, l, r, w]) => this.zeile(k, { n, a, b, s, l, r, w }, C[k], null, 'data-k2')).join('')}`; }
  kvT(b) { einst.cam = { ...KAMERAS[b.dataset.k] }; this.male(); }
  verfolgerT() { einst.kamera = 0; this.G.sicht(); this.male(); }

  proz(v) { return Math.round(v * 100) + ' %'; }
  licht() { return `<p>${this.G.bild.nach.stufe ? 'Gilt für alle Strecken, nur im Testmodus. 100 % ist der Stand des Spiels.' : 'Das neue Licht ist gerade aus: Grafik steht auf niedrig, oder das Gerät ist zu langsam dafür.'}</p>${Object.entries(LICHTREGLER).map(([k, [n, a, b, s, l, r]]) => this.zeile(k, { n, a, b, s, l, r, w: this.proz }, this.licht0[k], null, 'data-r3')).join('')}<div class="chips"><button class="chip" data-l="lichtgrund">Alles auf 100 %</button></div>`; }
  lichtgrundT() { this.licht0 = { ...LICHTGRUND }; this.merke(); this.male(); }

  messen() { return `<h3>Tempo des Spiels</h3><div class="chips">${[[1, 'Normal'], [.6, '60 %'], [.35, 'Zeitlupe']].map(([v, n]) => `<button class="chip ${this.langsam === v ? 'an' : ''}" data-l="tempo" data-v="${v}">${n}</button>`).join('')}</div><h3>Letzte Drifts</h3>${this.drifts.length ? `<table class="tab"><tr><td>Einstellung</td><td>Winkel</td><td>km/h</td><td>Dauer</td></tr>${this.drifts.map(D => `<tr><td>${sicher(D.n)}</td><td>${D.dreher ? 'Dreher' : Math.round(D.max) + '°'}</td><td>${Math.round(D.v0 * 3.6)} → ${Math.round(D.v1 * 3.6)}</td><td>${D.dauer.toFixed(1).replace('.', ',')} s</td></tr>`).join('')}</table>` : '<p>Noch keine. Fahr ein paar Kurven quer, dann stehen hier Winkel, Tempo hinein und hinaus und die Dauer.</p>'}`; }
  tempoT(b) { this.langsam = +b.dataset.v; this.male(); }
}

// ---------- Neueste Version aus der App heraus ----------
/** Adresse der installierten App, wenn diese Seite aus ihr heraus geöffnet wurde */
export const heim = () => { try { return sessionStorage.getItem('rallye.heim') === 'app'; } catch { return false; } };
export function geheOnline(G) { merkeEinst(); const o = { heim: 1, einst, labor: lies('labor', null), test: stand.frei ? stand : null, strecke: G.d?.id }; location.href = WEB + 'index.html?t=' + Date.now() + '#ng=' + encodeURIComponent(JSON.stringify(o)); }
export function geheHeim() { location.href = 'https://localhost/#ng=' + encodeURIComponent(JSON.stringify({ labor: lies('labor', null) })); }
