// Ein Raum für zwei: wer da ist, gemeinsame Uhr, gemeinsamer Start, Zeiten, Spielstand. Kennt weder Bild noch Bedienung, läuft auch in node.
// Zeiten sind Millisekunden, „Raumzeit“ ist die Uhr des Gastgebers. Was über die Leitung geht (event, daten):
//   da {n Name, a Auto, v geladene und k bekannte Streckenfassung, h Kennung der geladenen Strecke, f FASSUNG, b bereit, r Rennen, s Spielstand [Gastgeber, Gast], neu}   wer {}   weg {}   tschuess {}   strecke {v}
//   s-Meldung: Rennzeit, Weg, gepacktes Auto, Driftpunkte. Im Drift-Modus (sofort) ist das Rennen vorbei, sobald der Erste am Ziel ist.
//   p {a}  q {a, b}  Uhrenabgleich    start {n, t, p} / startok {n} / stopp {n}    s [n, …Meldung]    ziel {n, t} / zielok {n}    auf {n}
export const VORLAUF = 3900, FRIST = 45000;
export const FASSUNG = 5; // hochzählen, wenn sich die Nachrichten oder die Fahrphysik so ändern, dass alte und neue Apps nicht mehr zusammen fahren können

export class Raum {
  /** daten: { code, rolle: 'host'|'gast', v }, ich: { name, auto }, leitung: (auf, zustand) => Leitung,
   *  melde(was, wert): 'neu' | 'start' | 'meldung' | 'stopp' | 'entschieden' | 'strecke' | 'zu' */
  constructor({ daten, ich, leitung, melde, uhr = () => performance.timeOrigin + performance.now(), spaeter = (f, ms) => setTimeout(f, ms), vergiss = t => clearTimeout(t) }) {
    Object.assign(this, { ...daten, ich, melde, uhr, spaeter, vergiss }); this.host = this.rolle === 'host'; this.geladen = 0; this.kennung = ''; this.bereit = false; this.gegner = null; this.stand = [0, 0]; this.rennen = null; this.versatz = 0; this.proben = []; this.rtt = 0; this.steht = false; this.nr = 0; this.uhren = new Set();
    this.leitung = leitung((e, d) => this.auf(e, d || {}), da => this.verbunden(da)); this.jede(4000, () => this.meldeMich()); this.jede(2000, () => { if (!this.host || !this.rtt) this.ping(); this.wache(); });
  }
  jede(ms, f) { const lauf = () => { const t = this.spaeter(() => { this.uhren.delete(t); if (this.zu) return; f(); lauf(); }, ms); this.uhren.add(t); }; lauf(); }
  dann(ms, f) { const t = this.spaeter(() => { this.uhren.delete(t); if (!this.zu) f(); }, ms); this.uhren.add(t); return t; }
  get raumzeit() { return this.uhr() + this.versatz; }
  sende(e, d = {}) { return this.leitung.sende(e, d); }
  neu() { this.melde('neu'); }

  // ---------- Wer ist da ----------
  verbunden(da) { this.steht = da; if (da) { this.meldeMich(true, !this.warDa); this.warDa = true; this.sende('wer'); for (let i = 0; i < 5; i++) this.dann(100 + i * 180, () => this.ping()); } this.neu(); }
  meldeMich(ganz, neu) { this.sende('da', { n: this.ich.name, v: this.geladen, k: this.v, h: this.kennung, f: FASSUNG, b: this.bereit, p: this.ich.profi ? 1 : 0, r: this.rennen?.laeuft ? this.rennen.n : 0, ...(this.host ? { s: this.stand } : {}), ...(ganz ? { a: this.ich.auto } : {}), ...(neu ? { neu: 1 } : {}) }); }
  setzeIch(ich) { this.ich = ich; this.meldeMich(true); this.neu(); }
  /** Strecke samt Foto liegt vor, v ist ihre Fassung */
  setzeGeladen(v, kennung = '') { this.geladen = v; this.kennung = kennung; this.meldeMich(); this.neu(); }
  wache() { const g = this.gegner; if (g?.da && this.uhr() - g.zuletzt > 11000) { g.da = false; this.verschwunden(); } }
  get startklar() { return !!(this.steht && this.gegner?.da && this.gegner.v === this.v && this.gleich && !this.gegner.fremd && this.geladen === this.v && !this.rennen?.laeuft); }
  /** Haben beide wirklich dieselbe Strecke geladen? */
  get gleich() { return !this.gegner?.h || !this.kennung || this.gegner.h === this.kennung; }
  verschwunden() { const r = this.rennen; if (r?.laeuft) { r.erWeg = this.uhr(); this.pruefe(); } this.neu(); }

  auf(e, d) {
    if (this.zu) return; const g = this.gegner; if (g) { g.zuletzt = this.uhr(); if (!g.da && e !== 'weg' && e !== 'tschuess') { g.da = true; if (this.rennen) this.rennen.erWeg = 0; this.neu(); } }
    if (e === 's') { const r = this.rennen; if (Array.isArray(d) && r && d[0] === r.n) { r.erZeit = d[1]; this.melde('meldung', d.slice(1)); if (r.meine && !r.seine && r.erZeit > r.meine + 60) this.pruefe(); } return; }
    if (e === 'p') return void this.sende('q', { a: d.a, b: this.uhr() });
    if (e === 'q') return this.probe(d);
    if (e === 'wer') return this.meldeMich(true);
    if (e === 'da') return this.erIstDa(d);
    if (e === 'weg') { if (g) { g.da = false; this.verschwunden(); } return; }
    if (e === 'tschuess') { if (this.host) { this.gegner = null; this.bereit = false; this.stand = [0, 0]; this.verschwunden(); this.melde('gastweg'); } else { this.schliesse(false); this.melde('zu'); } return; }
    if (e === 'strecke' && !this.host && Number.isInteger(d.v) && d.v !== this.v) return this.streckeWechselt(d.v);
    if (e === 'start' && !this.host) return this.startet(d);
    if (e === 'startok' && this.host && this.rennen?.n === d.n) { this.rennen.bestaetigt = true; return; }
    if (e === 'stopp' && !this.host && this.rennen?.n === d.n) { this.rennen = null; this.melde('stopp'); return; }
    if (e === 'ziel') { this.sende('zielok', { n: d.n }); const r = this.rennen; if (r?.n === d.n && !r.seine && Number.isFinite(d.t)) { r.seine = d.t; this.pruefe(); this.neu(); } return; }
    if (e === 'zielok' && this.rennen?.n === d.n) { this.rennen.zielAn = true; return; }
    if (e === 'auf' && this.rennen?.n === d.n) { this.rennen.erAuf = true; this.pruefe(); this.neu(); }
  }
  erIstDa(d) {
    const alt = this.gegner, erst = !alt || d.neu; if (!alt) this.gegner = { name: '', auto: null, v: 0 }; const g = this.gegner; g.da = true; g.zuletzt = this.uhr(); g.name = String(d.n || (this.host ? 'Gast' : 'Gastgeber')).slice(0, 16); g.v = d.v | 0; g.h = String(d.h || '').slice(0, 12); g.fremd = d.f !== FASSUNG; g.profi = !!d.p; g.bereit = !!d.b; if (d.a && typeof d.a === 'object') { g.auto = d.a; g.neuesAuto = true; } else if (!g.auto) this.sende('wer');
    // Der Spielstand des Gastgebers gilt, aber erst wenn auf beiden Seiten gewertet ist, sonst zählte ein Rennen doppelt
    if (!this.host && Array.isArray(d.s) && d.s.length === 2 && !d.r && !this.rennen?.laeuft) this.stand = d.s.map(v => v | 0);
    if (erst) this.meldeMich(true);
    // Ging eine einzelne Nachricht verloren, holt die nächste Meldung alle 4 s es nach
    if (!this.host && Number.isInteger(d.k) && d.k !== this.v) this.streckeWechselt(d.k); const r = this.rennen; if (r?.laeuft && !r.seine && !r.erAuf && (d.neu || (d.r !== r.n && this.raumzeit > r.t))) { r.erAuf = true; this.pruefe(); }
    this.neu(); if (this.host && this.bereit && g.bereit && !r?.laeuft && this.startklar) this.starte();
  }

  streckeWechselt(v) { this.v = v; this.bereit = false; this.melde('strecke'); }

  // ---------- Uhr ----------
  ping() { this.sende('p', { a: this.uhr() }); }
  probe({ a, b }) { const t = this.uhr(), rtt = t - a; if (!(rtt >= 0 && rtt < 5000) || !Number.isFinite(b)) return; this.proben.push({ rtt, off: b - a - rtt / 2, t }); this.proben = this.proben.filter(p => t - p.t < 90000).slice(-16); const best = this.proben.reduce((x, p) => p.rtt < x.rtt ? p : x), neu = [...this.proben.slice(-5)].map(p => p.rtt).sort((x, y) => x - y); if (!this.host && !(this.rennen?.laeuft && this.rennzeit > -.4)) this.versatz = best.off; const r = Math.round(neu[neu.length >> 1]); if (Math.abs(r - this.rtt) > 4) { this.rtt = r; this.neu(); } }

  // ---------- Rennen ----------
  /** Nur der Gastgeber startet. Der Verlierer des letzten Rennens steht auf dem besseren Platz. */
  starte() { if (!this.host || !this.startklar) return false; const n = (this.uhr() % 1e8 | 0) * 10 + ++this.nr % 10, t = this.raumzeit + VORLAUF, p = this.vorn ?? 0; this.beginne(n, t, p); const r = this.rennen, ruf = () => { if (this.rennen !== r || r.bestaetigt) return; if (t - this.raumzeit < 1500) { this.sende('stopp', { n }); this.rennen = null; this.melde('stopp'); return; } this.sende('start', { n, t, p }); this.dann(450, ruf); }; ruf(); return true; }
  startet({ n, t, p }) { if (!Number.isFinite(t) || !n) return; this.sende('startok', { n }); if (this.rennen?.n === n) return; if (t - this.raumzeit < -500 || t - this.raumzeit > 20000) return; this.beginne(n, t, p); for (let i = 1; i < 12; i++) this.dann(i * 170, () => this.ping()); } // im Countdown die Uhr noch einmal genau stellen
  beginne(n, t, p) { this.bereit = false; if (this.gegner) this.gegner.bereit = false; this.rennen = { n, t, laeuft: true, meine: 0, seine: 0 }; this.melde('start', { n, platz: (p ? 1 : 0) ^ (this.host ? 0 : 1) }); this.neu(); }
  /** Rennzeit in Sekunden, vor dem Start negativ */
  get rennzeit() { return this.rennen ? (this.raumzeit - this.rennen.t) / 1000 : 0; }
  meldung(d) { if (this.rennen) this.sende('s', [this.rennen.n, ...d]); }
  ziel(sek) { const r = this.rennen; if (!r || r.meine) return; r.meine = Math.max(1, Math.round(sek * 1000)); let mal = 0; const ruf = () => { if (this.rennen !== r || r.zielAn || mal++ > 20) return; this.sende('ziel', { n: r.n, t: r.meine }); this.dann(500, ruf); }; ruf(); this.pruefe(); this.dann(FRIST, () => { if (this.rennen === r && r.laeuft) this.entscheide(); }); this.neu(); }
  /** Aussteigen, solange das Rennen läuft */
  aufgeben() { const r = this.rennen; if (r?.laeuft && !r.meine) { r.ichAuf = true; this.sende('auf', { n: r.n }); this.entscheide(); } }
  pruefe() {
    const r = this.rennen; if (!r?.laeuft) return;
    if (r.meine && r.seine) return this.entscheide(); if (r.erAuf && (r.meine || r.ichAuf)) return this.entscheide(); if (r.erWeg && r.meine) return this.entscheide();
    if (this.sofort) {
      // Der andere war zuerst da. Kurz warten: Vielleicht hat dieses Gerät das eigene Ziel nur noch nicht gerechnet
      if (r.seine && !r.meine) { const rest = r.seine + 150 - (this.raumzeit - r.t); return rest <= 0 ? this.entscheide() : void this.dann(rest + 5, () => this.rennen === r && this.pruefe()); }
      if (r.meine && r.erZeit > r.meine + 900) return this.entscheide(); // so lange hätte seine Zielmeldung höchstens gebraucht
    }
    // Ich bin im Ziel, seine Uhr ist schon weiter als meine Zeit und er fährt noch: Platz 1 steht fest, die Zeit des anderen kommt noch
    if (r.meine && !r.seine && r.erZeit > r.meine + 60 && !r.erster) { r.erster = true; this.neu(); }
  }
  entscheide() {
    const r = this.rennen; if (!r?.laeuft) return; r.laeuft = false; const m = r.ichAuf ? 0 : r.meine, s = r.seine; r.sieger = m && s ? (Math.abs(m - s) < 5 ? 'beide' : m < s ? 'ich' : 'er') : m ? 'ich' : s ? 'er' : 'keiner';
    const h = this.host ? 0 : 1; if (r.sieger === 'ich' || r.sieger === 'beide') this.stand[h]++; if (r.sieger === 'er' || r.sieger === 'beide' || (r.ichAuf && !s && !r.erAuf)) this.stand[1 - h]++; if (r.sieger === 'ich') this.vorn = 1; if (r.sieger === 'er') this.vorn = 0; if (this.host) this.meldeMich(); this.melde('entschieden', r); this.neu();
  }
  /** Noch einmal: Wenn beide wollen, startet der Gastgeber */
  revanche(an = true) { if (this.rennen?.laeuft) return; this.bereit = an; this.meldeMich(); this.neu(); if (this.host && an && this.gegner?.bereit && this.startklar) this.starte(); }
  neueStrecke(v) { this.v = v; this.bereit = false; this.rennen = null; this.sende('strecke', { v }); this.neu(); }
  /** Kurz weg (Seite geschlossen oder neu geladen) */
  kurzWeg() { this.sende('weg'); }
  schliesse(sagen = true) { if (this.zu) return; if (sagen) this.sende('tschuess'); this.zu = true; for (const t of this.uhren) this.vergiss(t); this.leitung.schliesse(); }
}
