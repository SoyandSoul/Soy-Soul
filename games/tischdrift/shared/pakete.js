// Teilepakete: Entwürfe als reine Daten (JSON), z. B. von Gemini nach tools/gemini-anleitung.txt.
// Neues Paket: geprüftes JSON als weiteren Eintrag anhängen, parts.js und car.js nehmen es automatisch auf.
import { EIGENE } from './eigene.js?v=0.15';
export const PAKETE = [
  { // Paket 1 (26.12.2026)
    karosserie: {
      front: [
        {"id": "schaufel", "name": "Schaufel", "len": 2.8, "axle": 1.25, "bow": 0.25, "st": [[0, 1.5, 0.42, 1.34, 1.44], [0.45, 1.58, 0.4, 1.32, 1.38], [0.78, 1.56, 0.39, 1.15, 1.24], [0.94, 1.48, 0.39, 0.94, 1.04], [1, 1.42, 0.42, 0.84, 0.94]], "lamp": {"y": 0.82, "z": 1.08}, "decals": [{"y": [0.54, 0.72], "z": [-0.55, 0.55], "m": "grille", "r": 0.08}, {"y": [0.5, 0.72], "z": [0.68, 1.18], "m": "black", "twin": 1}], "bars": [{"y": 0.42, "z": 1.44, "h": 0.06, "out": 0.2, "m": "black"}], "vents": 1},
        {"id": "bagger", "name": "Bagger", "len": 2.25, "axle": 1.1, "bow": 0.1, "st": [[0, 1.5, 0.42, 1.34, 1.44], [0.48, 1.62, 0.48, 1.44, 1.54], [0.86, 1.58, 0.52, 1.42, 1.5], [0.96, 1.52, 0.54, 1.38, 1.46], [1, 1.48, 0.58, 1.34, 1.42]], "lamp": {"y": 1.12, "z": 1.1}, "decals": [{"y": [0.84, 1.22], "z": [-0.62, 0.62], "m": "grille", "r": 0.04}], "bars": [{"y": 0.66, "z": 1.42, "h": 0.16, "out": 0.18, "m": "trim"}], "scoop": 1, "bull": 1},
      ],
      rear: [
        {"id": "turbolader", "name": "Turbolader", "len": 2.55, "axle": 1.15, "bow": 0.12, "rf": -0.3, "ws": 0.95, "win": [0.22, 0.88], "st": [[0, 1.5, 0.42, 1.34, 1.44], [0.45, 1.64, 0.42, 1.42, 1.46], [0.84, 1.62, 0.44, 1.4, 1.46], [0.95, 1.56, 0.48, 1.44, 1.54], [1, 1.5, 0.54, 1.38, 1.48]], "lamp": {"y": 1.06, "z": 1.14}, "decals": [{"y": [0.7, 0.88], "z": [-0.42, 0.42], "m": "plate"}], "bars": [{"y": 0.54, "z": 1.46, "h": 0.14, "out": 0.12, "m": "black"}], "diffuser": 1},
      ],
    },
    anbauteile: {
      head: [
        {"id": "schlitz", "name": "Schlitz-LED", "teile": [{"f": "box", "m": "black", "s": [0.3, 0.16, 0.68], "rund": 0.04, "p": [-0.1, 0, 0]}, {"f": "box", "m": "lamp", "s": [0.06, 0.06, 0.52], "rund": 0.02, "p": [0.06, 0.02, -0.04]}, {"f": "box", "m": "lampY", "s": [0.06, 0.08, 0.09], "rund": 0.02, "p": [0.055, 0.01, 0.25], "rot": [0, 0, 0]}]},
        {"id": "vierauge", "name": "Vierauge", "teile": [{"f": "box", "m": "black", "s": [0.3, 0.44, 0.34], "rund": 0.08, "p": [-0.1, 0, 0]}, {"f": "ring", "m": "chrome", "r": 0.095, "dick": 0.02, "achse": "x", "p": [0.06, 0.1, 0]}, {"f": "kuppel", "m": "lamp", "r": 0.085, "tief": 0.045, "p": [0.06, 0.1, 0]}, {"f": "ring", "m": "chrome", "r": 0.095, "dick": 0.02, "achse": "x", "p": [0.06, -0.1, 0]}, {"f": "kuppel", "m": "lampY", "r": 0.085, "tief": 0.045, "p": [0.06, -0.1, 0]}]},
      ],
      tail: [
        {"id": "blitz", "name": "Blitz-LED", "teile": [{"f": "box", "m": "black", "s": [0.24, 0.3, 0.62], "rund": 0.05, "p": [0.07, 0, 0]}, {"f": "box", "m": "red", "s": [0.06, 0.08, 0.42], "rund": 0.02, "p": [-0.04, 0.07, 0.05], "rot": [-0.22, 0, 0]}, {"f": "box", "m": "red", "s": [0.06, 0.08, 0.42], "rund": 0.02, "p": [-0.04, -0.07, -0.05], "rot": [-0.22, 0, 0]}, {"f": "box", "m": "amber", "s": [0.06, 0.06, 0.16], "rund": 0.02, "p": [-0.045, 0, 0.2]}]},
      ],
      exhaust: [
        {"id": "ofenrohr", "name": "Ofenrohr", "platz": "beidseitig", "teile": [{"f": "zyl", "m": "chrome", "r": 0.16, "l": 0.56, "achse": "x", "p": [0.14, 0.02, 0], "rot": [0, 0, 0.15]}, {"f": "ring", "m": "chrome", "r": 0.16, "dick": 0.025, "achse": "x", "p": [-0.12, -0.02, 0], "rot": [0, 0, 0.15]}, {"f": "zyl", "m": "black", "r": 0.135, "l": 0.04, "achse": "x", "p": [-0.13, -0.02, 0], "rot": [0, 0, 0.15]}]},
      ],
      spoiler: [
        {"id": "schwalbe", "name": "Schwalbe", "platz": "fluegel", "teile": [{"f": "fluegel", "m": "paintSolid", "tiefe": 0.62, "dick": 0.12, "breit": 1.04, "p": [-0.18, 0.86, 0], "rot": [0, 0, 0.14]}, {"f": "box", "m": "black", "s": [0.18, 0.96, 0.08], "rund": 0.02, "p": [-0.06, 0.42, 0.62], "rot": [0, 0, 0.12], "beide": 1}, {"f": "box", "m": "paintSolid", "s": [0.72, 0.46, 0.07], "rund": 0.03, "p": [-0.18, 0.82, 1.56], "beide": 1}]},
      ],
      fender: [
        {"id": "wulst", "name": "Wulst", "ext": 0.22, "m": "paintSolid", "profil": [[0, 0.18], [0.06, 0.22], [0.14, 0.2], [0.22, 0.11], [0.27, 0]]},
        {"id": "stufe", "name": "Stufenlippe", "ext": 0.26, "m": "plastic", "profil": [[0, 0.26], [0.09, 0.26], [0.1, 0.14], [0.21, 0.14], [0.26, 0]]},
        {"id": "balken", "name": "Driftbalken", "ext": 0.31, "m": "paintSolid", "profil": [[0, 0.3], [0.05, 0.31], [0.22, 0.31], [0.28, 0.08], [0.3, 0]]},
        {"id": "schutz", "name": "Schutzkante", "ext": 0.14, "m": "plastic", "profil": [[0, 0.14], [0.08, 0.14], [0.15, 0.09], [0.2, 0]]},
      ],
      wheel: [
        {"id": "wabe", "name": "Wabennetz", "teile": [{"f": "dreh", "m": "rim", "pts": [[0.7, 0.5], [0.69, 0.53], [0.655, 0.52], [0.63, 0.45], [0.61, 0.05]]}, {"f": "speichen", "m": "trim", "n": 12, "w0": 0.03, "w1": 0.045, "r0": 0.16, "r1": 0.62, "z": 0.34, "th": 0.08, "off": 0}, {"f": "speichen", "m": "rim", "n": 12, "w0": 0.02, "w1": 0.035, "r0": 0.16, "r1": 0.62, "z": 0.38, "th": 0.06, "off": 0.26}, {"f": "zyl", "m": "dark", "r": 0.2, "l": 0.1, "achse": "z", "p": [0, 0, 0.42]}, {"f": "zyl", "m": "chrome", "r": 0.075, "l": 0.07, "achse": "z", "p": [0, 0, 0.48]}, {"f": "zyl", "m": "chrome", "r": 0.018, "l": 0.04, "achse": "z", "p": [0, 0, 0.46], "kreis": {"n": 6, "r": 0.145}}]},
        {"id": "scheibe", "name": "Lochscheibe", "teile": [{"f": "dreh", "m": "rim", "pts": [[0.7, 0.5], [0.69, 0.53], [0.655, 0.52], [0.63, 0.45], [0.61, 0.05]]}, {"f": "zyl", "m": "rim", "r": 0.62, "l": 0.08, "achse": "z", "p": [0, 0, 0.4]}, {"f": "zyl", "m": "dark", "r": 0.065, "l": 0.06, "achse": "z", "p": [0, 0, 0.43], "kreis": {"n": 8, "r": 0.44}}, {"f": "zyl", "m": "chrome", "r": 0.22, "l": 0.08, "achse": "z", "p": [0, 0, 0.45]}, {"f": "zyl", "m": "trim", "r": 0.08, "l": 0.05, "achse": "z", "p": [0, 0, 0.5]}]},
        {"id": "klinge", "name": "Klingenrad", "teile": [{"f": "dreh", "m": "rim", "pts": [[0.7, 0.5], [0.69, 0.53], [0.655, 0.52], [0.63, 0.45], [0.61, 0.05]]}, {"f": "speichen", "m": "rim", "n": 6, "w0": 0.05, "w1": 0.15, "r0": 0.14, "r1": 0.63, "z": 0.36, "th": 0.09, "off": 0.18}, {"f": "speichen", "m": "dark", "n": 6, "w0": 0.04, "w1": 0.08, "r0": 0.18, "r1": 0.61, "z": 0.31, "th": 0.07, "off": 0.52}, {"f": "zyl", "m": "rim", "r": 0.19, "l": 0.12, "achse": "z", "p": [0, 0, 0.41]}, {"f": "zyl", "m": "chrome", "r": 0.07, "l": 0.06, "achse": "z", "p": [0, 0, 0.48]}, {"f": "zyl", "m": "chrome", "r": 0.02, "l": 0.04, "achse": "z", "p": [0, 0, 0.47], "kreis": {"n": 5, "r": 0.135}}]},
      ],
    },
    autos: [
      {"name": "Tacker-GT", "parts": {"front": {"id": "schaufel", "s": [1.02, 0.96, 1.04]}, "mid": {"id": "chop"}, "rear": {"id": "turbolader", "s": [1, 1, 1.04]}, "head": {"id": "schlitz"}, "tail": {"id": "blitz"}, "fender": {"id": "balken"}, "wheelF": {"id": "klinge", "s": [0.96, 0.96, 1.15]}, "wheelR": {"id": "klinge", "s": [1.06, 1.06, 1.35]}, "exhaust": {"id": "ofenrohr"}, "spoiler": {"id": "schwalbe", "s": [1, 0.9, 1]}}, "ride": -0.09, "color": {"body": "#ff5a1f", "second": "#1c1f24", "rim": "#d8dce0", "glass": "#18242b"}, "finish": "glanz", "stripe": "doppel", "number": "07", "stats": {"power": 7, "grip": 4, "steer": 4, "weight": 3, "drift": 8}},
      {"name": "Haftnotiz", "parts": {"front": {"id": "gt", "s": [1.05, 0.95, 1]}, "mid": {"id": "coupe"}, "rear": {"id": "steil", "s": [0.95, 1.02, 1.05]}, "head": {"id": "klapp"}, "tail": {"id": "blitz"}, "fender": {"id": "wulst"}, "wheelF": {"id": "wabe", "s": [0.94, 0.94, 1.1]}, "wheelR": {"id": "wabe", "s": [1.02, 1.02, 1.25]}, "exhaust": {"id": "ofenrohr"}, "spoiler": {"id": "buerzel"}}, "ride": -0.05, "color": {"body": "#2ecc71", "second": "#22262b", "rim": "#f2b705", "glass": "#1e272e"}, "finish": "metallic", "stripe": "seite", "number": "42", "stats": {"power": 5, "grip": 3, "steer": 6, "weight": 2, "drift": 9}},
      {"name": "Briefbeschwerer", "parts": {"front": {"id": "bagger", "s": [1.04, 1.08, 1.06]}, "mid": {"id": "limousine", "s": [0.95, 1.05, 1.02]}, "rear": {"id": "pritsche", "s": [1.05, 1.02, 1.04]}, "head": {"id": "vierauge"}, "tail": {"id": "block"}, "fender": {"id": "schutz"}, "wheelF": {"id": "scheibe", "s": [1.22, 1.22, 1.3]}, "wheelR": {"id": "scheibe", "s": [1.26, 1.26, 1.4]}, "exhaust": {"id": "hoch"}, "spoiler": {"id": "kein"}}, "ride": 0.34, "color": {"body": "#3b6e9c", "second": "#2a2d32", "rim": "#c8ced4", "glass": "#1b2631"}, "finish": "matt", "stripe": "kein", "number": "99", "stats": {"power": 6, "grip": 6, "steer": 3, "weight": 9, "drift": 4}},
    ],
  },
  { // Paket 2 (26.12.2026)
    karosserie: {
      front: [
        {"id": "chromnase", "name": "Chromschnauze", "len": 2.75, "axle": 1.25, "bow": 0.14, "st": [[0, 1.5, 0.42, 1.34, 1.44], [0.45, 1.54, 0.42, 1.35, 1.45], [0.82, 1.5, 0.44, 1.3, 1.38], [0.95, 1.46, 0.46, 1.2, 1.28], [1, 1.42, 0.52, 1.12, 1.2]], "lamp": {"y": 0.94, "z": 1.08}, "decals": [{"y": [0.76, 1.08], "z": [-0.72, 0.72], "m": "grille", "r": 0.04}], "bars": [{"y": 0.62, "z": 1.42, "h": 0.12, "out": 0.18, "m": "chrome"}], "vents": 1},
        {"id": "klappkeil", "name": "Klappkeil", "len": 2.65, "axle": 1.22, "bow": 0.08, "st": [[0, 1.5, 0.42, 1.34, 1.44], [0.42, 1.54, 0.42, 1.28, 1.34], [0.82, 1.52, 0.4, 1.04, 1.1], [0.95, 1.48, 0.42, 0.88, 0.94], [1, 1.44, 0.48, 0.82, 0.88]], "lamp": {"y": 0.76, "z": 1.06}, "decals": [{"y": [0.54, 0.68], "z": [-0.82, 0.82], "m": "black", "r": 0.02}], "bars": [{"y": 0.52, "z": 1.44, "h": 0.1, "out": 0.16, "m": "black"}], "vents": 1},
      ],
      rear: [
        {"id": "fastback", "name": "Fastback", "len": 2.5, "axle": 1.1, "bow": 0.18, "rf": -0.5, "ws": 1.55, "win": [0.16, 0.88], "st": [[0, 1.5, 0.42, 1.34, 1.44], [0.44, 1.58, 0.42, 1.38, 1.44], [0.82, 1.54, 0.44, 1.32, 1.38], [0.95, 1.48, 0.48, 1.28, 1.34], [1, 1.42, 0.56, 1.2, 1.26]], "lamp": {"y": 1.02, "z": 1.06}, "decals": [{"y": [0.74, 0.9], "z": [-0.38, 0.38], "m": "plate"}], "bars": [{"y": 0.64, "z": 1.42, "h": 0.12, "out": 0.16, "m": "chrome"}]},
        {"id": "koffer", "name": "Kofferheck", "len": 2.35, "axle": 1.05, "bow": 0.06, "rf": 0.15, "ws": 0.95, "win": [0.22, 0.84], "st": [[0, 1.5, 0.42, 1.34, 1.44], [0.45, 1.56, 0.42, 1.38, 1.42], [0.88, 1.54, 0.44, 1.36, 1.4], [0.95, 1.5, 0.46, 1.36, 1.42], [1, 1.48, 0.52, 1.34, 1.38]], "lamp": {"y": 1.04, "z": 1.12}, "decals": [{"y": [0.72, 0.9], "z": [-0.4, 0.4], "m": "plate"}], "bars": [{"y": 0.58, "z": 1.48, "h": 0.16, "out": 0.14, "m": "black"}]},
      ],
    },
    anbauteile: {
      spoiler: [
        {"id": "entenschwanz", "name": "Entenschwanz", "platz": "kante", "teile": [{"f": "box", "m": "paintSolid", "s": [0.46, 0.28, 2.7], "rund": 0.08, "p": [-0.08, 0.05, 0], "rot": [0, 0, -0.42]}, {"f": "box", "m": "black", "s": [0.14, 0.08, 2.72], "rund": 0.03, "p": [-0.27, 0.2, 0], "rot": [0, 0, -0.42]}]},
        {"id": "buegel", "name": "Retro-Bügel", "platz": "fluegel", "teile": [{"f": "fluegel", "m": "paintSolid", "tiefe": 0.52, "dick": 0.14, "breit": 0.9, "p": [-0.08, 0.54, 0], "rot": [0, 0, 0.1]}, {"f": "box", "m": "paintSolid", "s": [0.68, 0.8, 0.12], "rund": 0.04, "p": [0, 0.3, 1.35], "beide": 1}, {"f": "box", "m": "black", "s": [0.12, 0.1, 2.5], "rund": 0.03, "p": [-0.3, 0.56, 0]}]},
        {"id": "kamm", "name": "Rallye-Kamm", "platz": "kante", "teile": [{"f": "box", "m": "black", "s": [0.42, 0.1, 2.8], "rund": 0.03, "p": [0.06, 0.03, 0]}, {"f": "box", "m": "paintSolid", "s": [0.38, 0.26, 0.08], "rund": 0.02, "p": [0.06, 0.11, 0.8], "beide": 1}, {"f": "box", "m": "paintSolid", "s": [0.38, 0.26, 0.08], "rund": 0.02, "p": [0.06, 0.11, 0]}]},
      ],
    },
  },
];
// Dazu die eigenen: veröffentlichte (eigene.js) und die, die nur auf diesem Gerät liegen (Werkstatt, tischdrift.eigene)
export const LOKAL = (() => { try { const p = JSON.parse(localStorage.getItem('tischdrift.eigene')); return p && typeof p === 'object' ? p : {}; } catch { return {}; } })();
const ohne = (a, b) => { const o = {}; for (const q of ['karosserie', 'anbauteile']) for (const k in a[q] || {}) { const L = a[q][k].filter(x => !(b[q]?.[k] || []).some(y => y.id === x.id)); if (L.length) (o[q] ??= {})[k] = L; } o.autos = (a.autos || []).filter(x => !(b.autos || []).some(y => y.name === x.name)); return o; };
PAKETE.push(EIGENE, ohne(LOKAL, EIGENE));
