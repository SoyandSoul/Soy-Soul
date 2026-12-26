# Übergabe Tischdrift (Arbeitstitel)

Stand: 26.12.2026, Werkstatt v0.3.1. Zuerst lesen, wenn ein neuer Chat weitermacht.

## Idee
Android-Driftrennen zu zweit auf zwei Handys. Ein Foto vom eigenen Schreibtisch wird zur Strecke, Gegenstände sind Hindernisse. Die Strecke zeigt das echte Foto, kein gezeichneter Look.

## Entscheidungen
- Autos entstehen im Baukasten, vorerst ohne Bilderkennung.
- Front, Mittelteil und Heck teilen einen Querschnitt, darum passt jede Kombination. Sie werden nur in Länge, Höhe und Breite verändert.
- Leistung, Grip und Lenkung teilen sich 15 Punkte. Gewicht und Driftwinkel sind Charakter und kosten nichts. Teile ändern nur das Aussehen.
- Maße in Zentimetern: Auto rund 7 cm, Tisch 120 × 70 cm.

- Gebaut wird am PC im Browser auf Soy & Soul: soyandsoul.github.io/Soy-Soul/games/tischdrift/werkstatt/. Kachel „Autowerkstatt“ in der `index.html` der Website, dort bei Updates `ver` hochzählen und in `games/tischdrift` `sh tools/version.sh <Version>` ausführen.
- Schwere Teile (Fahrphysik, Bilderkennung, Mehrspieler) darf Claude an einen Helfer auf Stufe Extra High geben, damit ist Noah einverstanden.

## Aufbau
- `shared/parts.js` Formen aller Teile, `shared/car.js` Bauplan (JSON) → fertiges Auto, Autocode, fertige Autos. Neues Teil: Eintrag in der Liste plus Form in `parts.js`.
- `shared/physics.js` Fahrphysik, fester Takt und ohne Zufall (wichtig für zwei Handys). Reihenfolge je Schritt: `step` (Untergrund `car.surf ?? Tisch`), `collideCars`, `collide`, `collideTerrain`, `stepHeight`, `stepBody`, immer mit `DT`. Zeichnen mit `rotation.order = 'YXZ'`, z = `slopePitch` (Nase hoch), x = `slopeRoll` (linke Seite hoch). Haarnadeln brauchen rund 27 cm Breite. Prüfung: `node games/tischdrift/tools/tests/physik.mjs`.
- `shared/props.js` Gegenstände aus Bausteinen (JSON) → 3D-Form (`buildProp`) und Hindernis (`toPhysics`), Vorlagen in `PROPS`. Befahrbar sind Rampe, Schwungrampe, Dachkeil, Quader und Kuppel, alles andere und alles Gekippte ist ein festes Hindernis. Bausteine mit Unterkante über 2,3 cm lassen Autos darunter durch.
- `werkstatt/` hat zwei Seiten: `index.html` mit `app.js` (Autos) und `gegenstaende.html` mit `gegenstaende.js` (Gegenstände). Gemeinsam: `buehne.js` (Matte, Licht, Kamera), `fahren.js` (Tasten, Touch, Anzeige), `testfahrt.js` (Tisch), `stil.css`. Speichert im Browser unter `tischdrift.garage`, `.entwurf`, `.regal`, `.gegenstand`.
- Online speichern (v0.3): `werkstatt/speicher.js` gleicht Garage, Regal und das zuletzt Offene ab, die neuere Fassung gewinnt, bei der ersten Anmeldung bleiben gleichnamige Sachen beide erhalten. `werkstatt/konto.js` ist das Formular. Datenbank: Supabase-Projekt „Revier“, eigene Tabellen `td_*`, Quelltext `server/werkstatt.sql`. Der Browser erreicht nur `td_join`, `td_sync`, `td_logout`. Prüfung mit zwei Geräten gegen die echte Datenbank: `python3 games/tischdrift/tools/tests/speicher.py`, danach das Testkonto „Zz Test …“ löschen.
- Springen: Prüfung mit `node games/tischdrift/tools/tests/spruenge.mjs`. Bedienung: `python3 games/tischdrift/tools/tests/werkstatt.py` (Playwright, Chrome).

## Offen
- Nächster Schritt: Foto zu Strecke (Tischecken antippen, Umrisse der Gegenstände vorschlagen und von Hand korrigieren, Streckenlinie ziehen, eigene Gegenstände aufstellen). Dafür vor Beginn Noah sagen, dass er den Chat auf High stellen soll. Danach Rennen zu zweit (Supabase wie bei Revier), danach APK.
- Weitergabe an andere bisher nur per Code (TD1 für Autos, TG1 für Gegenstände).
- Konto löschen oder PIN vergessen: geht nur in Supabase, Projekt „Revier“, Tabelle `td_users`.
- Fahrgefühl, Tempo und Sprünge hat Noah noch nicht beurteilt.
- Bekannt: Bei 1 von 3240 simulierten Fahrten blieb das schnellste Auto mit Boost auf der Schwungrampe abrupt stehen, Ursache offen. `spruenge.mjs` führt das als „bekannt“.
