// Baupläne der 10 Motoren nach Geminis Bildern. Schreibt shared/modelle/motoren.json.
// Aufruf: node games/tischdrift/tools/motoren.mjs
// Motorraum: x -0.62 bis 0.62 (+x = linke Autoseite), z -0.5 (Spritzwand) bis 0.5 (Kühler), y 0 (Boden) bis 0.5 (Haube). Dome bei x ±0.53, y 0.42, z -0.16.
import { writeFileSync } from 'node:fs';
import { normalisiere, baue, kasten } from '../shared/modell.js';
const ALU = '#c9cbc8', GRAU = '#9a9c9a', SCHW = '#26282b', CREME = '#efeccb', DOM = [.53, .435, -.16], sp = ([x, y, z]) => [-x, y, z];
const u = (f, o) => ({ f, umfeld: 1, ...o }), t = (f, o) => ({ f, ...o });

// ---------- Wiederkehrendes ----------
const strebe = (c, o = {}) => t('domstrebe', { rohre: [[DOM, sp(DOM)]], dome: [DOM, sp(DOM)], c, ...o });
const wasser = (x, z, o = {}) => u('behaelter', { p: [x, .3, z], s: [.13, .17, .12], c: '#f3f0d2', fluessig: '#2f8f5a', deckel: '#1f2124', ...o }); // Wischwasser
const topf = (x, y, z, o = {}) => u('behaelter', { p: [x, y, z], s: [.085, .075, .07], c: CREME, deckel: '#d9d6a8', ...o });
const batterie = (x, y, z, o = {}) => u('batterie', { p: [x, y, z], s: [.2, .17, .14], ...o });
const bkv = (x, o = {}) => u('bkv', { p: [x, .38, -.44], r: .1, toepfe: 1, ...o });
const kiste = (x, y, z, o = {}) => u('sicherung', { p: [x, y, z], s: [.14, .06, .1], ...o });
const dose = (x, y, z, o = {}) => u('dose', { p: [x, y, z], r: .036, l: .15, ...o });
const leitung = (pts, r, c, o) => t('rohr', { pts, r, c, ...o }), schlauch = (pts, r = .02, o) => leitung(pts, r, '#25272a', o), draht = (pts, farben, o) => u('kabel', { pts, farben, ...o });
const kuehler = (o = {}) => t('kuehler', { p: [0, .27, .425], s: [.86, .3, .05], lamellen: 9, ...o });
/** Riementrieb an der Stirnseite z */
const trieb = (z, { lima = [-.15, .25], pumpe = [.03, .27], extra = [.12, .2], s = 1, c = '#3a3c40', kurbel = [0, .12] } = {}) => { const L = [lima[0] * s, lima[1]], P = [pumpe[0] * s, pumpe[1]], X = extra && [extra[0] * s, extra[1]], um = [[...kurbel, .052], [...L, .03], [...P, .042], ...(extra ? [[...X, .028]] : [])];
  return [t('lima', { p: [...L, z - .058], r: .062 }), ...um.filter((_, i) => i !== 1).map(([x, y, r]) => t('scheibe', { p: [x, y, z], r, b: .03, c })), t('riemen', { p: [0, 0, z], um, b: .02 })]; };
/** Reihenmotor längs: Block, Deckel, Leisten */
const reihe = (n, l, deckel, o = {}) => [t('block', { p: [0, .21, 0], s: [.2, .3, l], zylinder: n, ...o.block }), t('deckel', { p: [0, .397, 0], s: [.185, .078, l * .97], ...deckel }), t('rohr', { pts: [[.05, .3, -l / 2 - .02], [.05, .34, -l / 2 - .06], [.12, .34, -l / 2 - .1]], r: .02, c: SCHW }), t('quader', { p: [0, .2, -l / 2 - .06], s: [.24, .24, .12], c: '#8b8d8b', fase: .2 })];
/** Bank eines V-Motors: alles in f() liegt aufrecht über der Kurbelwelle und wird um w Grad nach +x gekippt */
const bank = (w, teile, h = .1) => ({ f: 'gruppe', p: [0, h, 0], rot: [0, 0, -w], teile });
const vblock = (l, w = .2, c = GRAU) => [t('quader', { p: [0, .13, 0], s: [w, .16, l], c, fase: .12, oben: [1.35, 1] }), t('quader', { p: [0, .05, 0], s: [w * .9, .08, l * .9], c: '#2b2d30', fase: .1 }), t('quader', { p: [0, .15, l / 2 + .012], s: [w * 1.25, .2, .03], c: '#aeb0ad', fase: .2 })];
const vbank = (n, l, seite, w, deckel, o = {}) => bank(seite * w, [t('quader', { p: [0, .12, 0], s: [.13, .16, l], c: '#8f918f', fase: .08 }), t('quader', { p: [0, .215, 0], s: [.145, .055, l * 1.01], c: '#b9bbb8', fase: .12 }), t('deckel', { p: [0, .275, 0], s: [.15, .07, l * .98], ...deckel }), ...(o.mehr || [])]);

const M = [];
const motor = (id, name, lack, seite, teile, info) => M.push({ id, name, lack, seite, info, teile: teile.flat(9) });

// ---------- 1 · K3-T Zwergblitz: quer, Turbo vorn ----------
{ const blau = '#2e5bc6';
  motor('eng_i3_turbo', 'K3-T Zwergblitz', 'gelb', 1, [
    { f: 'gruppe', p: [.02, 0, -.06], rot: [0, 90, 0], teile: [ // quer: +z des Motors zeigt nach links (+x)
      ...reihe(3, .36, { c: '#1fa6b8', spulen: 3, oeldeckel: SCHW, rippen: 0, spulenx: .05, s: [.2, .07, .36] }, { block: { c: '#a9aba8', kopf: '#c9cbc7' } }),
      ...trieb(.215, { lima: [-.12, .17], pumpe: [-.02, .27], extra: [.07, .16] }),
      t('kruemmer', { von: [[-.1, .33, -.115], [-.1, .33, 0], [-.1, .33, .115]], nach: [-.2, .24, -.03], aus: [-1, -.1, 0], weit: .055, r: .021, c: '#8c6f5c' }),
      t('sammler', { p: [.2, .39, 0], s: [.075, .085, .34], rohre: 3, r: .024, teilung: .115, nach: [-.1, -.05, 0], c: '#b9bbb9', klappe: -1 }),
    ] },
    t('turbo', { p: [-.06, .27, .235], r: .078, rot: [0, 90, 0], kalt: '#d8d2b4', heiss: '#b99b7b', dose: '#c9a24a' }),
    schlauch([[.05, .27, .235], [.13, .27, .24], [.16, .2, .27], [.17, .16, .33]], .026), leitung([[.03, .27, .235], [.09, .27, .235]], .03, blau),
    kuehler({ p: [.02, .285, .4], s: [.72, .17, .06], lamellen: 6, c: '#c2c4c2' }),
    leitung([[.36, .27, .4], [.45, .25, .42], [.53, .24, .4], [.56, .2, .33]], .032, ALU, { muffe: blau, muffen: [.3] }), leitung([[-.33, .28, .4], [-.42, .26, .38], [-.44, .22, .3]], .03, ALU),
    u('quader', { p: [-.4, .26, .08], s: [.22, .2, .2], c: '#232528', fase: .08, oben: [.9, .9] }), u('quader', { p: [-.4, .37, .08], s: [.21, .03, .19], c: '#2d2f33', fase: .3 }), schlauch([[-.32, .3, .14], [-.24, .32, .2], [-.18, .29, .235]], .034),
    leitung([[-.24, .4, -.22], [-.33, .42, -.14], [-.34, .34, -.02], [-.33, .22, .02]], .03, ALU), schlauch([[-.2, .41, -.27], [-.28, .42, -.22]], .034),
    dose(.4, .27, .14, { r: .042, l: .17, c: '#d5d6d2', deckel: '#c2c4c0' }), schlauch([[.22, .39, -.02], [.32, .42, 0], [.39, .38, .1]], .023), schlauch([[.41, .19, .16], [.44, .14, .26], [.4, .12, .36]], .02),
    batterie(-.33, .34, -.4, { s: [.2, .15, .13] }), batterie(.47, .32, -.33, { s: [.19, .15, .15], pol: '#3a3c40' }), bkv(.24, { toepfe: 1, p: [.24, .36, -.44] }), u('sicherung', { p: [.07, .44, -.43], s: [.1, .06, .08], c: '#7f827f' }),
    u('behaelter', { p: [-.53, .3, .37], s: [.13, .17, .13], c: '#f3f0dc', deckel: '#1f2124' }), u('behaelter', { p: [.52, .27, .29], s: [.15, .2, .13], c: '#f6f3e2', fluessig: '#5aa7b8', stand: .3, deckel: blau }),
    draht([[-.24, .42, -.38], [-.45, .44, -.34], [-.56, .4, -.05], [-.56, .32, .26]], ['#c4302b', '#2f58b8', '#b33a30']), draht([[.12, .44, -.42], [.18, .42, -.3], [.12, .44, -.2]], ['#1f2124', '#d9a92c']), schlauch([[.07, .42, -.4], [.07, .3, -.38], [.18, .24, -.36]], .012), schlauch([[.24, .34, -.3], [.3, .24, -.28], [.4, .26, -.26]], .01),
    strebe('#d93829', { r: .016, teller: .072 }),
  ], 'Quer eingebauter Dreizylinder, Turbo zwischen Motor und Ladeluftkühler.'); }

// ---------- 2 · R4-S Drehzahlfuchs ----------
{ const l = .44, br = '#a8693f';
  motor('eng_i4_na_itb', 'R4-S Drehzahlfuchs', 'orange', -1, [
    { f: 'gruppe', p: [0, 0, -.03], rot: [0, 0, 5], teile: [...reihe(4, l, { c: '#d42626', rippen: 7, kerzen: 4, spulenx: .34, kabel: '#d42626', oeldeckel: null }), ...trieb(l / 2 + .04, { lima: [-.19, .14], pumpe: [.03, .27], extra: null, s: 1 }),
      t('kruemmer', { von: [[-.1, .33, -.16], [-.1, .33, -.055], [-.1, .33, .055], [-.1, .33, .16]], nach: [-.2, .1, -.02], aus: [-1, .25, 0], weit: .09, r: .022, c: br }), leitung([[-.2, .02, -.02], [-.2, .01, -.2], [-.12, .01, -.42]], .034, '#8c5a36'),
      t('trichter', { p: [.24, .4, -.165], rot: [0, 0, -62], r: .043, l: .13, c: '#d8cfae', sockel: '#b6b8b4', reihe: { n: 4, d: [0, 0, .11] } }), t('quader', { p: [.15, .355, 0], s: [.09, .06, .42], c: '#a7a9a6', fase: .2, rot: [0, 0, 28] }), t('zyl', { p: [.2, .33, 0], r: .011, l: .46, achse: 'z', c: '#8f9190' }),
      draht([[.06, .45, -.15], [.02, .47, -.24], [.02, .46, -.3]], ['#c4302b', '#d42626']), draht([[.06, .45, .05], [.0, .48, -.05], [-.02, .47, -.2], [.02, .46, -.3]], ['#c4302b', '#8c1f1b']),
      t('verteiler', { p: [.03, .42, -.32], r: .036, c: '#c9cbc7' }) ] },
    kuehler({ luefter: 2, p: [.03, .26, .43], s: [.82, .27, .05], deckel: '#c9cbc8' }), schlauch([[.06, .34, .22], [.16, .36, .3], [.32, .34, .36], [.36, .34, .4]], .024), schlauch([[-.3, .16, .4], [-.34, .12, .3], [-.12, .1, .24]], .022),
    dose(.35, .3, .1, { r: .042, l: .17, c: '#cfd8dc', deckel: '#dfe3e4', anschluss: ALU }), schlauch([[.35, .38, .1], [.42, .42, .1], [.44, .34, .17]], .012), batterie(.5, .25, .22, { s: [.19, .16, .25] }), draht([[.44, .36, .3], [.36, .36, .28], [.33, .3, .2]], ['#c4302b']), kiste(.44, .37, -.02, { c: '#6a6e70', s: [.11, .05, .08] }), batterie(.36, .4, -.38, { s: [.16, .09, .12], pol: '#3a3c40' }),
    bkv(.18, { c: '#b9bbb6', r: .105, toepfe: 2 }), topf(-.37, .37, -.3, { s: [.11, .13, .1], fluessig: '#7fb08a', stand: .3 }), topf(-.5, .43, -.31, { s: [.08, .06, .06] }), kiste(-.56, .42, -.42, { c: '#7f8486', s: [.09, .05, .07] }), wasser(-.5, .4), dose(-.42, .24, .12, { r: .03, l: .07, c: '#b9bbb8' }), schlauch([[-.42, .28, .12], [-.36, .3, .06], [-.32, .2, .04]], .009),
    schlauch([[-.32, .42, -.42], [-.05, .47, -.43], [.1, .44, -.42]], .009), strebe('#c8ccd0', { r: .019, teller: .078 }),
  ], 'Sauger mit vier offenen Ansaugtrichtern und Fächerkrümmer.'); }

// ---------- 3 · R4-T Schotterkönig ----------
{ const l = .44, bl = '#2a58c8';
  motor('eng_i4_turbo', 'R4-T Schotterkönig', 'trikolor', -1, [
    { f: 'gruppe', p: [.04, 0, -.05], teile: [...reihe(4, l, { c: '#1e56c5', spulen: 4, spulenx: 0, spule: '#3d3634', rippen: 2, oeldeckel: null }), ...trieb(l / 2 + .04, { lima: [-.1, .14], pumpe: [.1, .27], extra: [-.02, .25] }), t('luefter', { p: [.12, .24, .29], r: .1, blaetter: 5, c: '#dcd8c4' }),
      t('kruemmer', { von: [[-.1, .33, -.16], [-.1, .33, -.055], [-.1, .33, .055], [-.1, .33, .16]], nach: [-.19, .28, .0], aus: [-1, 0, 0], weit: .05, r: .021, c: '#8d7f70' }), t('sammler', { p: [.2, .4, 0], s: [.075, .08, .4], rohre: 4, r: .02, nach: [-.09, -.05, 0], c: '#c6c8c5', klappe: 1 })] },
    t('turbo', { p: [-.21, .335, .13], r: .105, rot: [0, 8, 0], kalt: '#c9cac6', heiss: '#b89b74', dose: null }), leitung([[-.21, .335, -.02], [-.3, .33, -.06], [-.33, .22, .0], [-.27, .1, .06], [-.16, .04, .02]], .042, '#b89a6c', { n: 9 }), t('ring', { p: [-.318, .29, -.03], r: .044, dick: .006, rot: [-70, 0, 0], c: '#8f9294', reihe: { n: 3, d: [.006, -.06, .03] } }),
    leitung([[-.1, .4, .19], [-.09, .3, .27], [-.13, .2, .31], [-.2, .16, .37]], .031, ALU, { muffe: bl, muffen: [.14, .84] }), u('quader', { p: [-.27, .2, .41], s: [.05, .2, .05], c: ALU }), leitung([[-.38, .1, .38], [-.27, .13, .38], [-.2, .16, .38]], .028, ALU),
    leitung([[-.12, .38, -.31], [-.02, .46, -.34], [.1, .465, -.33], [.2, .45, -.27]], .018, ALU, { muffe: bl, muffen: [.7] }), leitung([[.24, .4, .16], [.24, .39, .22], [.36, .34, .28], [.42, .24, .38], [.4, .16, .43]], .034, ALU, { muffe: bl, muffen: [.12, .9] }), leitung([[.16, .28, .2], [.28, .27, .24], [.42, .26, .34]], .022, '#a9aba8'),
    kuehler({ p: [.05, .2, .445], s: [.78, .26, .045], luefter: 0, c: '#a9acac' }), t('luefter', { p: [.24, .22, .395], r: .1, blaetter: 6, c: '#8d9090', ring: 1 }), t('luefter', { p: [-.07, .2, .395], r: .1, blaetter: 6, c: '#8d9090', ring: 1 }),
    u('filter', { p: [-.3, .35, -.13], r: .068, l: .15, c: '#c23a36', kappe: '#8d2a28', rot: [0, -10, 0] }), u('quader', { p: [-.44, .36, -.21], s: [.012, .2, .2], c: '#c4c2bd' }), u('quader', { p: [-.33, .36, -.31], s: [.22, .2, .012], c: '#d2d0ca' }), u('quader', { p: [-.22, .34, -.25], s: [.012, .15, .1], c: '#bdbbb5' }),
    bkv(.3, { r: .11 }), kiste(.44, .385, -.03, { s: [.16, .09, .13], c: '#2e2d2c' }), batterie(.5, .24, .2, { s: [.17, .17, .26] }), u('quader', { p: [.44, .37, .13], s: [.09, .035, .05], c: '#d6322b', fase: .2 }), draht([[.44, .37, .13], [.38, .36, .1], [.36, .25, .08]], ['#d6322b']),
    topf(-.52, .46, -.3, { s: [.09, .07, .07] }), wasser(-.47, .36), dose(-.52, .3, .12, { r: .033, l: .1 }), schlauch([[-.52, .37, .12], [-.44, .4, .02], [-.3, .42, -.02]], .009), strebe('#f09b24', { r: .013, teller: .066 }),
  ], 'Zweiliter-Turbo mit großem Lader, Hitzeschildkasten und blauen Muffen.'); }

// ---------- 4 · B4-T Sternboxer ----------
{ const rot = '#d8251f', si = '#b8bec4', kopf = s => ({ f: 'gruppe', p: [s * .3, .19, .02], rot: [0, 0, s * -90], teile: [t('quader', { p: [0, -.06, 0], s: [.17, .13, .36], c: '#8f9496', fase: .1 }), t('deckel', { p: [0, .035, 0], s: [.17, .06, .38], c: si, rippen: 4, spulen: 0, oeldeckel: null }), t('quader', { p: [0, -.01, .2], s: [.19, .13, .05], c: '#4c5053', fase: .2 })] });
  motor('eng_b4_turbo', 'B4-T Sternboxer', 'blau', -1, [
    t('quader', { p: [0, .18, 0], s: [.36, .2, .38], c: '#8b8f91', fase: .1 }), t('quader', { p: [0, .07, 0], s: [.26, .08, .34], c: '#2b2d30' }), kopf(1), kopf(-1), t('quader', { p: [0, .3, .02], s: [.2, .08, .3], c: '#7e8385', fase: .2 }),
    t('quader', { p: [0, .432, -.02], s: [.15, .06, .16], c: rot, fase: .25 }), ...[1, -1].flatMap(s => [-.075, .06].map(z => leitung([[s * .04, .43, z], [s * .19, .435, z + .01], [s * .27, .4, z + .02], [s * .28, .29, z + .03]], .03, rot, { bogen: .08, n: 9 }))), ...[1, -1].map(s => t('quader', { p: [s * .28, .285, .02], s: [.08, .03, .24], c: '#a11c18', fase: .2 })),
    ...trieb(.25, { lima: [.02, .37], pumpe: [-.12, .25], extra: [.15, .27], kurbel: [0, .16] }).map(q => q.f === 'lima' ? { ...q, r: .075 } : q), t('zyl', { p: [-.13, .33, .16], r: .032, l: .09, c: '#aeb3b5' }), t('zyl', { p: [-.13, .385, .16], r: .036, l: .03, c: SCHW, n: 8 }), ...[.27, .33].map(y => t('zyl', { p: [-.31, y - .13, .235], r: .035, l: .03, achse: 'z', c: '#8d9294' })),
    t('kuehler', { p: [-.03, .435, -.27], s: [.46, .22, .07], rot: [-72, 0, 0], c: '#c3c5c3', lamellen: 12, kasten: '#a7aaa9' }), leitung([[-.24, .4, -.24], [-.33, .39, -.2], [-.36, .28, -.18]], .034, SCHW), leitung([[.12, .4, -.17], [.09, .42, -.12], [.05, .42, -.08]], .036, SCHW, { muffe: '#8f9294', muffen: [.5] }), leitung([[.2, .42, -.24], [.28, .4, -.16]], .034, '#aeb3b5'), schlauch([[-.32, .36, -.1], [-.2, .36, -.14], [-.1, .36, -.12]], .02),
    t('turbo', { p: [.24, .36, -.3], r: .062, rot: [0, 180, 0], kalt: '#c3c6c5', heiss: '#8d7a66', dose: null }), leitung([[.2, .44, -.16], [.3, .455, -.12], [.4, .43, .0], [.46, .37, .14], [.47, .36, .22]], .036, ALU), u('filter', { p: [.48, .36, .31], r: .066, l: .14, c: '#9c8270', kappe: SCHW }),
    kuehler({ p: [0, .23, .44], s: [.8, .24, .045], c: '#8d9191', luefter: 1 }), schlauch([[-.2, .2, .3], [-.14, .28, .34], [-.12, .3, .4]], .024),
    u('behaelter', { p: [-.42, .33, .1], s: [.15, .15, .14], c: '#e8c02c', deckel: SCHW }), schlauch([[-.38, .42, .12], [-.32, .4, .2], [-.34, .28, .26]], .009), u('behaelter', { p: [-.46, .27, .36], s: [.14, .19, .13], c: '#f3f0dc', fluessig: '#2f8f5a', stand: .28, deckel: SCHW }),
    batterie(.47, .37, .02, { s: [.18, .12, .15] }), draht([[.52, .44, .08], [.42, .43, .12], [.4, .3, .12]], ['#d6322b']), bkv(.32, { r: .1, topf: '#ead94a', deckel: '#d8b92a' }), topf(-.53, .455, -.28, { s: [.09, .07, .07] }), dose(-.42, .43, -.4, { r: .038, l: .16, rot: [0, 0, 90], c: '#33363a', deckel: CREME }), kiste(-.36, .4, -.04, { c: '#7e8385', s: [.07, .06, .07] }), ...[0, 1, 2].map(i => leitung([[-.35, .42 - i * .012, -.02], [-.28, .41 - i * .012, .03 + i * .02], [-.2, .37 - i * .01, .02 + i * .03]], .006, ALU)), kiste(.34, .37, .1, { c: '#a5a9aa', s: [.09, .05, .08] }), t('zyl', { p: [.33, .41, .1], r: .02, l: .02, c: '#d8a92c' }),
    strebe('#d4ae40', { r: .013, teller: .068 }),
  ], 'Flacher Boxer mit roter Ansaugspinne und Ladeluftkühler obenauf.'); }

// ---------- 5 · R5-T Donnerkeil ----------
{ const l = .54, or = '#e67b24';
  motor('eng_i5_turbo', 'R5-T Donnerkeil', 'creme', -1, [
    { f: 'gruppe', p: [.0, 0, -.06], rot: [0, 0, 4], teile: [...reihe(5, l, { c: '#bfc4ca', rippen: 5, spulen: 5, spulenx: .32, spule: '#3a3230', oeldeckel: null }), t('scheibe', { p: [.03, .37, l / 2 + .03], r: .062, b: .035, c: '#6e7072' }), ...trieb(l / 2 + .03, { lima: [.14, .22], pumpe: [-.06, .23], extra: null }),
      t('kruemmer', { von: [-.2, -.1, 0, .1, .2].map(z => [-.1, .32, z]), nach: [-.2, .28, -.02], aus: [-1, 0, 0], weit: .05, r: .02, c: '#7d6a5c' }), t('sammler', { p: [.25, .41, -.01], s: [.085, .09, .54], rohre: 5, r: .026, nach: [-.14, -.03, 0], bauch: .02, c: '#c3c5c3', muffe: '#d9271f', klappe: 1 })] },
    t('turbo', { p: [-.235, .345, .0], r: .098, rot: [0, 10, 0], kalt: '#d9c79a', heiss: '#9a5f36', dose: '#c9a24a' }), u('filter', { p: [-.2, .32, .22], r: .068, l: .16, c: '#a98c83', kappe: '#55504e', rot: [6, 10, 0] }), leitung([[-.23, .34, -.1], [-.24, .3, -.22], [-.18, .12, -.3]], .042, '#8a4f2c'),
    kuehler({ p: [.02, .3, .39], s: [.76, .24, .075], lamellen: 8, c: '#c6c8c6' }), leitung([[-.17, .42, -.02], [-.27, .455, -.06], [-.37, .44, .0], [-.43, .36, .2], [-.42, .27, .32], [-.33, .26, .39]], .03, ALU, { muffe: or, muffen: [.2, .87] }), leitung([[.25, .415, .2], [.27, .42, .26], [.38, .42, .29], [.44, .38, .34], [.41, .33, .39]], .036, ALU, { muffe: or, muffen: [.16, .82] }),
    leitung([[-.44, .16, .4], [-.5, .22, .34], [-.4, .24, .3]], .014, ALU), u('kuehler', { p: [.5, .34, .24], s: [.17, .15, .045], rot: [0, 28, 0], lamellen: 7, c: '#8f9698' }), ...[.45, .54].map(x => u('zyl', { p: [x, .435, .25 - (x - .5) * .5], r: .012, l: .04, c: ALU })), batterie(.44, .34, -.0, { s: [.17, .2, .14], c: '#777a7c', pol: '#8c2a26' }), leitung([[.36, .45, .02], [.33, .47, -.04], [.36, .42, -.1], [.36, .24, -.08]], .01, ALU), t('zyl', { p: [.19, .28, .22], r: .036, l: .14, achse: 'z', c: '#b9bbb8' }),
    bkv(.14, { r: .1, toepfe: 0 }), ...[.17, .24].map(x => dose(x, .46, -.4, { r: .026, l: .07, c: CREME, deckel: ALU })), schlauch([[-.1, .45, -.36], [-.14, .47, -.24], [-.12, .44, -.16]], .012), leitung([[-.06, .45, -.34], [-.02, .475, -.26], [-.05, .45, -.18]], .01, '#6e7072'), leitung([[-.03, .45, -.34], [.02, .478, -.26], [0, .45, -.2]], .01, '#6e7072'),
    topf(-.52, .46, -.3, { s: [.09, .07, .07] }), wasser(-.47, .34), t('domstrebe', { rohre: [[DOM, sp(DOM)], [DOM, [0, .49, -.42]], [sp(DOM), [0, .49, -.42]]], dome: [DOM, sp(DOM)], c: '#d93829', r: .013, teller: .064 }),
  ], 'Langer Fünfzylinder mit bronzefarbenem Lader und roten Ansaugmuffen.'); }

// ---------- 6 · R6-S Asphaltsäge ----------
{ const l = .6, br = '#a5652f';
  motor('eng_i6_na_itb', 'R6-S Asphaltsäge', 'silber', -1, [
    { f: 'gruppe', p: [.05, 0, -.06], rot: [0, 0, -7], teile: [...reihe(6, l, { c: '#262a30', c2: '#8d9194', rippen: 0, spulen: 0, kerzen: 6, spulenx: -.02, kabel: '#3a3f46', streifen: ['#5fa3d6', '#2c4f96', '#d6322b'], streifenx: .3, oeldeckel: null }), ...[-.055, -.04, -.025].map(x => t('quader', { p: [x - .01, .437, 0], s: [.007, .006, .54], c: '#9ea3a6', fase: 0 })), ...trieb(l / 2 + .03, { lima: [-.17, .13], pumpe: [.03, .24], extra: null }),
      t('trichter', { p: [-.235, .4, -.25], rot: [0, 0, 66], r: .049, l: .14, c: '#dcdedb', sockel: '#a5a8a6', reihe: { n: 6, d: [0, 0, .1] } }), t('quader', { p: [-.15, .36, 0], s: [.08, .06, .58], c: '#a7a9a7', fase: .2, rot: [0, 0, -25] }), t('zyl', { p: [-.15, .425, 0], r: .012, l: .62, achse: 'z', c: '#b9bcbb' }),
      t('kruemmer', { von: [-.25, -.15, -.05].map(z => [.1, .34, z]), nach: [.2, .08, -.12], aus: [1, .35, 0], weit: .085, r: .023, c: br }), t('kruemmer', { von: [.05, .15, .25].map(z => [.1, .34, z]), nach: [.2, .08, .12], aus: [1, .35, 0], weit: .085, r: .023, c: '#94572a' })] },
    ...[0, .09, .18].map(d => leitung([[-.2, .27, .02 + d], [-.27, .24, .06 + d], [-.26, .1, .1 + d], [-.2, .04, .1 + d]], .026, br)),
    kuehler({ p: [.06, .27, .42], s: [.72, .26, .06], lamellen: 8, c: '#c9cbc9', deckel: '#8f9294' }), schlauch([[.07, .34, .28], [.16, .38, .3], [.28, .39, .26], [.38, .36, .34], [.38, .34, .4]], .025), t('quader', { p: [.05, .33, .29], s: [.09, .07, .06], c: '#c3c5c3', fase: .2 }), schlauch([[-.14, .2, .28], [-.2, .24, .34], [-.24, .22, .4]], .022),
    dose(.34, .33, .06, { r: .038, l: .18, c: '#c9cbc9', deckel: '#a7a9a7' }), schlauch([[.37, .39, .06], [.44, .38, .1], [.42, .22, .16]], .014), schlauch([[.37, .36, .08], [.46, .35, .14], [.43, .2, .2]], .014),
    kiste(.5, .33, .17, { s: [.17, .07, .11], c: '#33363a', farben: ['#5b5f63', '#d6322b', '#5b5f63', '#d6322b', '#5b5f63', '#5b5f63', '#8a8d8f', '#5b5f63'] }), u('behaelter', { p: [.5, .36, -.01], s: [.09, .14, .15], rot: [0, 0, 8], c: '#f0eed0', deckel: SCHW }), batterie(.2, .42, -.41, { s: [.25, .13, .12], c: '#4a4744', pol: '#8c2a26' }), draht([[.32, .47, -.38], [.36, .44, -.3], [.3, .36, -.28]], ['#c4302b']), bkv(.36, { r: .085, p: [.33, .35, -.4], toepfe: 2 }),
    u('quader', { p: [-.42, .4, -.38], s: [.24, .14, .13], c: '#a9aba9', fase: .12, oben: [.9, .85] }), t('zyl', { p: [-.5, .48, -.37], r: .022, l: .03, c: SCHW }), dose(-.4, .27, .1, { r: .032, l: .09, c: '#b9bbb9', deckel: '#8f9294' }), schlauch([[-.4, .2, .1], [-.38, .14, .18], [-.3, .12, .2]], .012), wasser(-.48, .34, { fluessig: null, s: [.15, .17, .12] }),
    schlauch([[-.3, .44, -.42], [-.12, .47, -.4], [.0, .46, -.34]], .009), ...[DOM, sp(DOM)].map(([x, y, z]) => t('dreh', { p: [x, y - .06, z], pts: [[.115, -.06], [.1, .02], [.085, .05]], c: '#c9cbc8', n: 10, umfeld: 1 })), strebe('#cfd4da', { r: .021, teller: .072 }),
  ], 'Langer Reihensechser mit sechs Trichtern und gestreiftem Deckel.'); }

// ---------- 7 · V6-BT Nachtfalke ----------
{ const bl = '#2e5bc6', de = { c: '#5d4a72', c2: '#3b3440', rippen: 0, spulen: 3, spule: '#2b2a2f', oeldeckel: null };
  motor('eng_v6_tt', 'V6-BT Nachtfalke', 'grau', -1, [
    { f: 'gruppe', p: [0, 0, -.08], teile: [...vblock(.4), vbank(3, .38, 1, 36, de), vbank(3, .38, -1, 36, de), t('quader', { p: [0, .37, 0], s: [.2, .07, .36], c: '#a9aba8', fase: .2 }), ...[1, -1].flatMap(s => [-.13, -.045, .045, .13].map(z => t('quader', { p: [s * .055, .425, z], s: [.105, .065, .07], c: '#c9cbc7', fase: .25 }))), t('quader', { p: [0, .43, 0], s: [.03, .05, .36], c: '#8f9190' }), t('zyl', { p: [-.02, .42, -.24], r: .042, l: .12, achse: 'z', c: '#c9cbc7' }), t('zyl', { p: [0, .41, .22], r: .036, l: .07, achse: 'z', c: '#8f9190' }), ...trieb(.25, { lima: [-.16, .15], pumpe: [.0, .29], extra: [.14, .2] })] },
    ...[1, -1].flatMap(s => { const m = q => q.map(([x, y, z]) => [s * x, y, z]); return [
      t('turbo', { p: [s * .37, .35, .0], r: .082, rot: [0, s * -8, 0], kalt: '#d3d4d0', heiss: '#8d6546', dose: null }), t('ring', { p: [s * .37, .35, -.035], r: .058, dick: .012, achse: 'z', c: '#e0761f' }), leitung(m([[.37, .35, -.1], [.37, .33, -.18], [.3, .27, -.2], [.23, .26, -.12]]), .036, '#8a6a50'), leitung(m([[.44, .28, -.08], [.46, .18, -.1], [.4, .06, -.16]]), .038, '#a17b5c'),
      leitung(m([[.31, .43, .04], [.33, .41, .13], [.36, .36, .24], [.38, .32, .35], [.38, .29, .41]]), .036, ALU, { muffe: bl, muffen: [.2, .78] }), leitung(m([[.27, .3, .06], [.31, .22, .14], [.33, .16, .3]]), .022, '#d0301f'),
      u('filter', { p: [s * .5, .3, .25], r: .058, l: .15, c: '#6b655f', kappe: '#2b2d30', rot: [20, s * 14, 0] }), leitung(m([[.4, .35, .08], [.46, .35, .12], [.49, .33, .17]]), .036, '#5a5754'), u('quader', { p: [s * .435, .32, .22], s: [.012, .2, .19], c: '#4b4c4e' }), u('quader', { p: [s * .51, .34, .12], s: [.15, .17, .012], c: '#55575a' }) ]; }),
    kuehler({ p: [0, .26, .43], s: [.8, .22, .07], lamellen: 6, c: '#b9bbb9' }), dose(.24, .3, .28, { r: .036, l: .15 }), dose(-.3, .22, .33, { r: .038, l: .12 }), schlauch([[.02, .39, .19], [.1, .37, .24], [.2, .38, .27]], .013), schlauch([[-.03, .4, .19], [-.08, .3, .26], [-.02, .2, .34]], .015),
    batterie(-.32, .38, -.35, { s: [.24, .17, .14], c: '#8a8c8c', pol: '#d6322b' }), u('quader', { p: [0, .455, -.45], s: [.3, .06, .06], c: '#1f2124' }), topf(-.53, .46, -.3, { s: [.09, .07, .07] }), dose(-.09, .46, -.36, { r: .03, l: .08, c: ALU }), bkv(.2, { r: .1, c: '#6a6c6c' }), dose(.33, .46, -.4, { r: .028, l: .09 }), topf(.45, .47, -.43, { s: [.15, .06, .09], deckel: SCHW }),
    schlauch([[-.18, .46, -.36], [.0, .48, -.4], [.3, .49, -.42]], .009), leitung([[-.58, .3, -.36], [-.56, .44, -.38], [-.5, .47, -.4]], .009, '#55575a'), strebe('#1e2023', { r: .015, teller: .07 }),
  ], 'Zwei Turbolader spiegelgleich, violette Deckel, blaue Muffen.'); }

// ---------- 8 · V8-S Eisenfaust ----------
{ const de = { c: '#e6b422', c2: '#2a2a2b', rippen: 5, kerzen: 4, spulenx: .36, kabel: '#26282b', oeldeckel: null }, ku = '#a35a36';
  motor('eng_v8_na_itb', 'V8-S Eisenfaust', 'rot', -1, [
    { f: 'gruppe', p: [0, 0, -.06], teile: [...vblock(.48), vbank(4, .46, 1, 45, de), vbank(4, .46, -1, 45, de), t('quader', { p: [0, .335, 0], s: [.2, .06, .44], c: '#a9aba9', fase: .2, oben: [.8, 1] }), ...[1, -1].map(s => t('trichter', { p: [s * .055, .445, -.165], rot: [0, 0, s * -5], r: .04, l: .16, c: '#dcdedb', sockel: '#9ea19f', reihe: { n: 4, d: [0, 0, .11] } })), t('zyl', { p: [0, .385, 0], r: .009, l: .46, achse: 'z', c: '#7f8280' }), ...trieb(.29, { lima: [-.12, .15], pumpe: [.03, .24], extra: [-.03, .33] }), t('verteiler', { p: [.1, .39, .25], r: .034, n: 8 }),
      ...[1, -1].map(s => t('kruemmer', { von: [-.17, -.057, .057, .17].map(z => [s * .29, .22, z]), nach: [s * .38, .07, -.02], aus: [s, .1, 0], weit: .06, r: .023, c: s > 0 ? '#96512f' : ku })), ...[1, -1].flatMap(s => [-.12, 0, .12].map(z => draht([[s * .2, .39, z], [s * .13, .43, z + .07], [.07, .42, .2], [.1, .42, .25]], ['#4a4c50'], { r: .005 })))] },
    kuehler({ p: [.04, .25, .43], s: [.8, .27, .05], lamellen: 10, c: '#c9cbc9', luefter: 2 }), leitung([[.12, .32, .22], [.22, .36, .24], [.36, .35, .3], [.42, .32, .4]], .026, '#8f918e', { muffe: SCHW, muffen: [.1, .92] }), leitung([[-.1, .16, .26], [-.24, .16, .3], [-.34, .14, .4]], .022, '#8f918e'),
    batterie(-.44, .25, .32, { s: [.22, .14, .2], c: '#c4211d', pol: '#8d9092' }), topf(-.5, .33, .08, { s: [.13, .11, .12], c: '#f1efcf', deckel: SCHW }), dose(-.42, .42, -.33, { r: .04, l: .14 }), topf(-.44, .42, -.22, { s: [.08, .07, .07] }), kiste(-.55, .43, -.43, { s: [.12, .04, .07], farben: ['#d6322b', '#5b5f63', '#d6322b', '#5b5f63', '#5b5f63'] }), leitung([[-.42, .5, -.33], [-.34, .5, -.34], [-.28, .42, -.26]], .012, '#b9bbb9'),
    bkv(.22, { r: .11, c: '#77736a', topf: '#efe9b4' }), batterie(.38, .44, -.42, { s: [.16, .08, .12], c: '#3f4143', pol: '#55585b' }), kiste(.48, .36, .02, { s: [.2, .09, .12], c: '#26282a' }), dose(.36, .4, -.02, { r: .034, l: .12, c: '#aeb8bc' }), leitung([[.36, .33, -.02], [.36, .24, .04], [.3, .18, .08]], .014, '#7e4a30'), wasser(.5, .33, { s: [.16, .13, .11] }), strebe('#d93829', { r: .013, teller: .064 }),
  ], 'Acht stehende Trichter zwischen gelben, schwarz verrippten Deckeln.'); }

// ---------- 9 · V10-S Bergschrei ----------
{ const de = { c: '#e2a52e', spulen: 5, spule: '#5a5c5e', rippen: 0, oeldeckel: null }, an = '#2655b8', ro = '#d2301f';
  motor('eng_v10_na', 'V10-S Bergschrei', 'weiss', 1, [
    { f: 'gruppe', p: [0, -.035, -.08], teile: [...vblock(.56), vbank(5, .54, 1, 42, de), vbank(5, .54, -1, 42, de), t('quader', { p: [0, .355, -.01], s: [.22, .06, .5], c: '#1f2124', fase: .2 }), ...[1, -1].flatMap(s => [-.2, -.1, 0, .1, .2].map(z => t('rohr', { pts: [[s * .015, .4, z], [s * .05, .45, z], [s * .115, .43, z], [s * .15, .355, z]], r: .031, c: '#2b2d31', bogen: .05, n: 8 }))), t('zyl', { p: [.155, .435, -.02], r: .011, l: .5, achse: 'z', c: '#b9bbb9' }), t('zyl', { p: [-.155, .435, -.02], r: .011, l: .5, achse: 'z', c: '#b9bbb9' }), ...trieb(.33, { lima: [-.13, .25], pumpe: [.04, .24], extra: [.15, .15] }), t('dose', { p: [.03, .34, .28], r: .035, l: .09, c: '#c9cbc9', deckel: '#aeb0ae' }),
      ...[1, -1].map(s => t('kruemmer', { von: [-.2, -.1, 0, .1, .2].map(z => [s * .29, .2, z]), nach: [s * .4, .08, .1], aus: [s, .1, 0], weit: .06, r: .023, c: '#8d7a6a' }))] },
    kuehler({ p: [0, .25, .43], s: [.8, .22, .055], lamellen: 7, c: '#b4b7b6' }), leitung([[-.34, .33, .42], [-.3, .4, .34], [-.12, .4, .3], [-.03, .41, .22]], .027, ro, { muffe: an, muffen: [.04, .95] }), leitung([[.32, .32, .42], [.3, .34, .34], [.18, .36, .3], [.16, .42, .24], [.1, .43, .17]], .027, ro, { muffe: an, muffen: [.05, .95] }), leitung([[.0, .36, .24], [.02, .27, .3], [.12, .2, .34]], .015, an),
    ...[1, -1].flatMap(s => [u('quader', { p: [s * .46, .3, .24], s: [.22, .14, .22], c: '#25272a', fase: .1, oben: [.92, .92] }), leitung([[s * .4, .36, .14], [s * .34, .38, .06], [s * .3, .36, .0]], .036, '#a19a90')]), dose(-.42, .37, -.02, { r: .042, l: .13, c: '#c9cbc9' }), dose(.45, .36, .06, { r: .046, l: .16, c: '#c9cbc9' }), leitung([[-.46, .42, -.02], [-.5, .38, .04], [-.48, .3, .06]], .016, ro), leitung([[.45, .42, .1], [.42, .38, .15], [.42, .3, .17]], .018, ro),
    u('behaelter', { p: [-.5, .34, .4], s: [.1, .12, .09], c: '#e8f0d6', deckel: SCHW }), u('behaelter', { p: [.5, .34, .4], s: [.1, .12, .09], c: '#e8f0d6', deckel: SCHW }), ...[-.36, -.27].map(x => topf(x, .41, -.33, { s: [.08, .1, .08], c: '#eceec8', deckel: SCHW })), topf(-.28, .45, -.44, { s: [.08, .09, .07], c: '#cfe3cf', deckel: SCHW }), ...[-.08, -.02, .04].map(x => dose(x, .46, -.43, { r: .024, l: .06, c: '#8f9294', deckel: '#b9bbb9' })),
    kiste(.33, .45, -.43, { s: [.17, .05, .09], c: '#4a4d50', farben: ['#3f9a50', '#d6322b', '#e0b52c', '#2f58b8', '#d6322b', '#5b5f63'] }), kiste(.2, .46, -.42, { s: [.1, .05, .07], c: '#9ea1a1' }), topf(.45, .44, -.38, { s: [.1, .07, .08], c: '#f1f0e4', deckel: '#d9d8cc' }), draht([[.32, .47, -.4], [.3, .42, -.3], [.36, .4, -.22], [.36, .3, -.16]], ['#d6322b', '#3f9a50', '#2f58b8', '#e0b52c']), draht([[.24, .47, -.4], [.15, .44, -.36], [.1, .42, -.33]], ['#2f58b8', '#1f2124']),
    t('domstrebe', { rohre: [[DOM, sp(DOM)]], dome: [], c: '#c4c8ca', r: .015 , teller: .07 }), t('domstrebe', { rohre: [[DOM, [.04, .5, -.38]], [sp(DOM), [.04, .5, -.38]]], dome: [DOM, sp(DOM)], c: '#c49e48', r: .016, teller: .076 }),
  ].map(q => q), 'Goldene Deckel, schwarzes Doppel-Plenum, rote Kühlschläuche.'); }

// ---------- 10 · V12-S Kronprinz ----------
{ const de = { c: '#d42626', c2: '#e0403a', rippen: 2, kerzen: 6, spulenx: .3, kabel: '#4a4c50', oeldeckel: null }, go = '#c98a45';
  motor('eng_v12_na_itb', 'V12-S Kronprinz', 'gruen', 1, [
    { f: 'gruppe', p: [0, -.02, -.06], teile: [...vblock(.66), vbank(6, .64, 1, 40, de), vbank(6, .64, -1, 40, de), t('quader', { p: [0, .335, 0], s: [.2, .05, .62], c: '#a9aba9', fase: .2 }), ...[1, -1].flatMap(s => [t('trichter', { p: [s * .055, .435, -.25], rot: [0, 0, s * -4], r: .039, l: .15, c: '#dcdedb', sockel: '#a5a8a6', reihe: { n: 6, d: [0, 0, .1] } }), t('zyl', { p: [s * .115, .39, 0], r: .011, l: .66, achse: 'z', c: '#b9bcbb' }), t('kruemmer', { von: [-.26, -.156, -.052].map(z => [s * .28, .22, z]), nach: [s * .42, .16, .0], aus: [s, .4, 0], weit: .09, r: .024, c: go }), t('kruemmer', { von: [.052, .156, .26].map(z => [s * .28, .22, z]), nach: [s * .42, .13, .24], aus: [s, .4, 0], weit: .09, r: .024, c: '#b87a39' })]), ...trieb(.36, { lima: [-.06, .28], pumpe: [.06, .17], extra: [.14, .25] })] },
    ...[1, -1].map(s => leitung([[s * .44, .3, -.3], [s * .5, .34, -.1], [s * .49, .31, .14], [s * .42, .2, .28]], .03, go)), kuehler({ p: [0, .24, .44], s: [.86, .22, .06], lamellen: 7, c: '#c3c5c3' }), leitung([[-.1, .36, .28], [-.2, .37, .32], [-.36, .36, .36], [-.4, .33, .42]], .022, '#b9bbb9'), leitung([[.36, .3, .4], [.42, .33, .34], [.48, .3, .36]], .022, '#b9bbb9'),
    u('behaelter', { p: [-.5, .31, .4], s: [.15, .15, .1], c: '#c6c8c6', deckel: '#9ea1a1' }), u('behaelter', { p: [.5, .3, .38], s: [.15, .14, .12], c: '#c6c8c6', deckel: '#9ea1a1' }), kiste(-.5, .38, .13, { s: [.12, .06, .16], c: '#2a2c30', farben: ['#d6322b', '#e0b52c', '#3f9a50', '#2f58b8', '#d6322b', '#8a4fb0', '#5fa3d6', '#d86f3a'] }), draht([[-.5, .37, .2], [-.52, .34, .28], [-.42, .3, .3], [-.3, .28, .3]], ['#d6322b', '#e0b52c', '#2f58b8', '#8a4fb0', '#d86f3a']),
    batterie(-.28, .43, -.43, { s: [.2, .12, .11], c: '#3a3c40', pol: '#d6322b' }), draht([[-.2, .49, -.4], [-.14, .48, -.36], [-.16, .4, -.34]], ['#d6322b', '#e0b52c', '#2f58b8']), ...[.3, .37, .44].map((x, i) => dose(x, .45, -.4 + i * .02, { r: .026, l: .08, c: i < 2 ? '#55585b' : '#8f9294', deckel: '#3a3c40' })), u('behaelter', { p: [.52, .41, -.36], s: [.14, .12, .1], c: '#c6c8c6', deckel: '#8f9294' }),
    t('domstrebe', { rohre: [[DOM, sp(DOM)], [DOM, [0, .5, -.4]], [sp(DOM), [0, .5, -.4]], [[-.5, .5, -.47], [.5, .5, -.47]]], dome: [DOM, sp(DOM)], c: '#d4d8dc', r: .015, teller: .074 }),
  ], 'Zwölf Trichter im V-Tal, rote Deckel, kupfergoldene Krümmer.'); }

// ---------- Ausgabe ----------
const aus = []; for (const m of M) { const { modell, hinweise } = normalisiere({ ...m, art: 'motor' }); if (!modell || hinweise.length) { console.error(m.id, hinweise); process.exitCode = 1; continue; } const g = baue(modell), k = kasten(g.pos); console.log(m.id.padEnd(16), String(modell.teile.length).padStart(3), 'Teile', String(g.dreiecke).padStart(6), 'Dreiecke', k.min.map(v => v.toFixed(2)).join(' '), '|', k.max.map(v => v.toFixed(2)).join(' ')); aus.push({ ...modell, lack: m.lack, seite: m.seite }); }
writeFileSync(new URL('../shared/modelle/motoren.json', import.meta.url), '[\n' + aus.map(m => JSON.stringify(m)).join(',\n') + '\n]\n');
