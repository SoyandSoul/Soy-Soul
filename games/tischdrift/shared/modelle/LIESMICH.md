# Rallye-Modelle übernehmen (für das Spiel „Nordschotter“ und andere)

Kantige Low-Poly-Modelle als reine Daten. Noah lässt sie in der Autowerkstatt unter „Modelle“ von Gemini bauen, „Ins Spiel“ schreibt sie nach `eigene.json`.

- `motoren.json` 10 Motoren samt Motorraum-Umfeld, `fahrzeuge.json` 7 eigene Fahrzeuge, `teile.json` Anbauteile und ein Cockpit, `eigene.json` von Noah in der Werkstatt gebaut. Gleiche `id` in `eigene.json` ersetzt das feste Modell.
- `motoren-daten.json`, `teile-daten.json`, `fahrzeuge-daten.json`: Geminis Werte (Drehmomentkurven, Preise, Physik-Zuschläge, Steckbriefe). `id` verbindet Werte und Modell.
- Bauen: `import { baue, alsGeometrie } from '../../tischdrift/shared/modell.js'`, dann `const g = baue(modell, { ohneUmfeld: true })` und `alsGeometrie(THREE, g)`. `g` hat `pos`, `nor` (kantig), `col` (linear), `licht` (Leuchten je Ecke). Ohne three.js nutzbar. Für die App die Dateien ins eigene Spiel kopieren.
- Maße in Metern, +z Nase, +y oben, +x linke Autoseite. Nullpunkt Motor: Mitte des Motorraums am Boden, Raum x ±0,62, z ±0,5, y bis 0,5, Dome bei x ±0,53, y 0,435, z -0,16. Bei anderem Motorraum das ganze Modell skalieren. `ohneUmfeld` lässt Batterie, Behälter usw. weg, wenn das Auto eigene hat.
- Anbauteile: Nullpunkt ist der Befestigungspunkt, Lage am Vorführwagen in `ANKER` (`modell.js`).
- 12.000 bis 20.000 Dreiecke je Motor: für die Garage gedacht, während der Fahrt nicht mitzeichnen.
- Namen: Geminis Fahrzeugdatei nannte echte Modelle und Marken. Hier stehen eigene Namen und Formen, in Noahs Reihenfolge (order_index 1 bis 7). So lassen, wegen Marken- und Designrechten.
- Bekannt: Bei allen 7 Fahrzeugen passt `recommended_body_preset` nicht ganz zu `compatible_body_slots`. Beim Anbauen unpassende Teile weglassen.
- Nordschotter hat Motoren und sechs der Fahrzeuge seit v0.3 übernommen (`games/rallye/shared/motorbild.js`, Katalog in `teile.js`). Nach Änderungen an `modell.js`, `gemini.js`, `geminiapi.js` oder `motoren.json`: `node games/tischdrift/tools/nach-rallye.mjs`. Offen für Nordschotter: Cockpits, Teile, Raid-Laster.
