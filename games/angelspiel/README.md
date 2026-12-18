# Angelspiel

Angelspiel im Pixel-Polygon-Stil: Low-Poly-3D, in niedriger Auflösung gerendert, mit Toon-Licht und Konturen.

## Aufbau
- `editor/` – Map-Editor (v0.1), für Maus und Tastatur
- `shared/world.js` – Welt-Engine, die Editor und Spiel gemeinsam nutzen (Gelände, Wasser, Deko, Objekte, Licht, Pixel-Pass)
- `lib/` – three.js r170 und OrbitControls (MIT, siehe `LICENSE-three.txt`)
- `maps/` – exportierte Maps für das Spiel (kommt mit v0.2)

## Map-Format
Eine Map ist eine JSON-Datei (`format: "angelspiel-map"`). Untergrund, Wasser und Deko sind pro Zelle (1 m) als lauflängenkodierte Listen gespeichert, Objekte als Liste mit Typ, Position, Drehung und Größe. Dazu kommen Licht, Spielkamera, Pixel-Look, Level und Gewässertyp.
