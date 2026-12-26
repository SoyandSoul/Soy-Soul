# Übergabe Angelspiel

Zuerst lesen, wenn ein neuer Chat weitermacht. Nach jedem Update kurz aktualisieren. Stand: 26.12.2026, angelegt beim Fisch-KI-Umbau. Das große Spiel-Update lief da noch in einem anderen Chat und ergänzt seinen Teil selbst.

## Idee und Stil
Gemütliches Angelspiel, Low-Poly-3D mit Pixel-Filter, Charme und Details statt Realismus. Feste Third-Person-Kamera, die leicht träge folgt. Fokus Handy, hoch und quer. Der Drill (Balken wie in Stardew Valley) soll fordern, der Fang sich verdient anfühlen. Noah baut Maps am PC im Editor und schreibt selbst keinen Code: Erklärungen kurz und ohne Fachsprache.

## Entscheidungen
- Geld kauft Ausrüstung, Level schalten Gewässer frei. Bestenliste nur lokal.
- Bilder: neue Fische nur gemeinfrei, CC0 oder selbst gezeichnet. Wikipedia-Texte nicht übernehmen, Fakten neu formulieren.
- Play Store: zuerst kostenlos ohne Käufe und Werbung, um zu sehen, wie das Spiel ankommt.

## Aufbau
Überblick in `README.md`. Dazu: `shared/admin.js` Testmodus, `shared/region.js` Regionen, `shared/fishmore.js` neue Arten, `shared/fische.png` mit `ATLAS` in `fishdata.js` alle Fischbilder, Bildnachweise in `encyclopedia.js` (`CREDIT`).
Fisch-KI (`pixelfisch/ki.html`, nur am PC, nicht in der App): `ki/wiki.js` Artikel und Bilder, `ki/frei.js` Lizenzprüfung, `ki/zeichner.js` zeichnet Fische ohne freies Bild, `ki/pixel.js` Freisteller und Pixel-Look. Bei Änderungen die Nummer hinter `?v=` überall erhöhen.

## Tests und APK
- `node games/angelspiel/tools/tests/fischki-lizenz.mjs` und `python3 games/angelspiel/tools/tests/fischki-ablauf.py` (Playwright, Chrome, aus dem Repo-Ordner)
- Push auf `main` baut die APK automatisch: Release `angelspiel-latest`, Datei `Angelspiel.apk`. Nach jeder Änderung die neue APK an Noah schicken. `tools/`, `editor/`, `pixelfisch/` und diese Datei kommen nicht in die App.

## Offen
- Bachsaibling (`brooktrout`) und Stör (`sturgeon`) in `fische.png` stehen unter CC BY-SA 4.0. Sie sind korrekt genannt, sollten vor dem Play Store aber durch freie oder gezeichnete Bilder ersetzt werden.
- Die Prüfung in `frei.js` ist mit nachgestellten Antworten getestet, ein Lauf gegen das echte Wikimedia Commons steht aus (Zugriff war gebremst, Fehler 429).
