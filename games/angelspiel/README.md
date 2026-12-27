# Angelspiel

Angelspiel im Pixel-Polygon-Stil: Low-Poly-3D, in niedriger Auflösung gerendert, mit Toon-Licht und Konturen.

## Aufbau
- `index.html` + `play.js` – spielbare Vorschau (Laufen, Kamera, Licht), mit Touch-Joystick
- `editor/` – Map-Editor, für Maus und Tastatur; `editor/publish.js` schreibt Maps per GitHub-API ins Repo
- `shared/rim.js` – Randstreifen (24 m) um jede Karte, automatisch gefüllt oder im Editor bemalt
- `shared/stream.js` – Bäche mit Stufen, Wasserfällen und Becken; `shared/storm.js` – Gewitter, Sturm, Regenbogen; `shared/shoal.js` – Schwarm und Sternschnuppen
- `shared/live.js` – lädt Maps und Gestaltung, in der App zuerst die neueste Fassung von der Website
- `shared/player.js` – Spielfigur, Spielkamera und Kamera-Panel
- `shared/fishdata.js` – Fischarten (Länge-Gewicht-Formel), Köder, Pixel-Sprites (weitere Arten in `fishmore.js`)
- `shared/fishing.js` – Angel-Ablauf in 3D: Auswerfen, Pose, Schnur, Biss, Drill, Fang
- `shared/economy.js` – Münzen, Kühlbox, Fischpreise, Laden
- `shared/daynight.js` – Uhr (4 Minuten pro Tag), Wetter, Jahreszeiten, Licht über den Tag
- `shared/encyclopedia.js` – Fisch-Enzyklopädie
- `maps/` – Gewässer als JSON (`index.json` listet sie mit nötigen Sternen und Fischarten), `tools/build-maps.mjs` erzeugt sie
- `shared/audio.js` – Musik, Umgebung und Effekte, live per Web Audio erzeugt (keine Audiodateien)

Spielstand: `localStorage` unter `angelspiel.save` (nur im Browser).
- `shared/world.js` – Welt-Engine, die Editor und Spiel gemeinsam nutzen (Gelände, Wasser, Deko, Objekte, Licht, Pixel-Pass)
- `lib/` – three.js r170 und OrbitControls (MIT, siehe `LICENSE-three.txt`)
- `maps/` – exportierte Maps für das Spiel (kommt mit v0.2)

## Map-Format
Eine Map ist eine JSON-Datei (`format: "angelspiel-map"`). Untergrund, Wasser und Deko sind pro Zelle (1 m) als lauflängenkodierte Listen gespeichert, Objekte als Liste mit Typ, Position, Drehung und Größe. Dazu kommen Licht, Spielkamera, Pixel-Look, Level und Gewässertyp.
