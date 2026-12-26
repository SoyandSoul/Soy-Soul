# Übergabe Tischdrift (Arbeitstitel)

Stand: 26.12.2026, Werkstatt v0.1. Zuerst lesen, wenn ein neuer Chat weitermacht.

## Idee
Android-Driftrennen zu zweit auf zwei Handys. Ein Foto vom eigenen Schreibtisch wird zur Strecke, Gegenstände sind Hindernisse. Die Strecke zeigt das echte Foto, kein gezeichneter Look.

## Entscheidungen
- Autos entstehen im Baukasten, vorerst ohne Bilderkennung.
- Front, Mittelteil und Heck teilen einen Querschnitt, darum passt jede Kombination. Sie werden nur in Länge, Höhe und Breite verändert.
- Leistung, Grip und Lenkung teilen sich 15 Punkte. Gewicht und Driftwinkel sind Charakter und kosten nichts. Teile ändern nur das Aussehen.
- Maße in Zentimetern: Auto rund 7 cm, Tisch 120 × 70 cm.

- Gebaut wird am PC im Browser auf Soy & Soul: soyandsoul.github.io/Soy-Soul/games/tischdrift/werkstatt/. Kachel „Autowerkstatt“ in der `index.html` der Website, dort bei Updates `ver` hochzählen.
- Schwere Teile (Fahrphysik, Bilderkennung, Mehrspieler) darf Claude an einen Helfer auf Stufe Extra High geben, damit ist Noah einverstanden.

## Aufbau
- `shared/parts.js` Formen aller Teile, `shared/car.js` Bauplan (JSON) → fertiges Auto, Autocode, fertige Autos. Neues Teil: Eintrag in der Liste plus Form in `parts.js`.
- `shared/physics.js` Fahrphysik, fester Takt und ohne Zufall (wichtig für zwei Handys). Reihenfolge je Schritt: `step`, `collideCars`, `collide`, `stepBody`, immer mit `DT`. Haarnadeln brauchen rund 27 cm Breite. Prüfung: `node games/tischdrift/tools/tests/physik.mjs`.
- `werkstatt/` Editor (`app.js`) und Testfahrt (`testfahrt.js`). Speichert im Browser unter `tischdrift.garage` und `tischdrift.entwurf`.

## Offen
- Editor für Rampen und andere Gegenstände, danach Foto zu Strecke, danach Rennen zu zweit (Supabase wie bei Revier), danach APK.
