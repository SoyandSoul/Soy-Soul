# Übergabe Nordschotter (Arbeitstitel, Ordner `rallye`)

Zuerst lesen, wenn ein neuer Chat weitermacht. Nach jedem Update kurz aktualisieren. Stand: 27.12.2026, v0.1.

## Idee und Stil
Rallye auf Zeit durch nordische Wälder, Handy zuerst (Pixel 10), später mehr Strecken. Noahs Vorbilder für den Stil (Bilder vom 27.12.): art of rally (glatte, texturfreie Low-Poly-Flächen, kräftige Farbstimmung, Dunst, Fichten-Silhouetten) und ein Koop-Rallyespiel mit sichtbaren Armen, Armaturen und Beifahrer im Cockpit. Autos, Farben und Oberfläche sind eigene Entwürfe, nichts nachbauen. Noah schreibt keinen Code: kurz und ohne Fachsprache erklären.

## Entscheidungen (Noah, 27.12.2026)
- Fahrgefühl schwer, aber beherrschbar, leichte Hilfe beim Gegenlenken, kein Boost.
- Steuerung Standard Lenkpfeile und Pedale. In den Einstellungen Joystick, automatisches Gas, Neigen, Seitentausch.
- Erste Strecke: Morgennebel mit Sonnenstrahlen. Kurze Strecken mit Toren, Fahrt auf Zeit, danach eigener Geist oder der von Platz 1.
- Rangliste gleich online, eigene Tabelle im Supabase-Projekt „Revier“.
- Autos werden später ausführlich ausgebaut, zuerst Engine, Fahrgefühl, Atmosphäre.
- Claudes Vorschlag, noch nicht von Noah bestätigt: Umbauten sind Tauschgeschäfte, kein Teil ist einfach schneller, damit die Rangliste fair bleibt. Geld kauft Auswahl und Aussehen. Reparieren geht auch ohne Geld.

## Aufbau
- `shared/strecken/index.js` Strecken als Daten: Punkte `[x, z, halbe Breite]`, Kuppen, Beläge, See, Tore (Anteile der Länge), Häuser, `schau` = Platz im Menü. Neue Strecke: Eintrag anhängen, dann `node tools/vorfahrer.mjs`. Das Menü zeigt bisher nur die erste (`d = STRECKEN[0]` in `spiel.js`).
- `shared/strecke.js` rechnet daraus Linie, Höhenkarte (1-m-Raster), Beläge (`BELAG`: Haftung, Schlupf, Rollwiderstand), Kurvenansagen (1 = Kehre bis 6), Bewuchs und Hindernisse. Gleiche Saat, gleiche Welt, läuft in node.
- `shared/physik.js` Fahrphysik, fester Takt 1/120 s: Feder, Dämpfer und Schlupf je Rad, Gänge, Turbo, Sperren, Stöße gegen Bäume. Stellschrauben: `BASIS`, `STUETZE` (Stabilitätshilfe, wichtigste Zahl für Tasten), Lenkwinkel `misch(.60, .235 …)`, `BELAG`. `leide()` macht aus Stößen Technikschaden.
- `shared/fahrer.js` gerechneter Fahrer, `shared/strecken/vorfahrer.js` seine Bestfahrt (Geist „Vorfahrer“, Maß der Medaillen in `MED` in `spiel.js`).
- `shared/bild.js` ein kleiner eigener Schattierer für alles. Der Schatten der Karte wird einmal beim Laden gezeichnet (`backeSchatten`), nur der des Autos je Bild. Stimmungen in `STIMMUNG`, dort kommen Regen, Abend, Nacht dazu.
- `shared/welt.js` Bodenkacheln, Pflanzen in Sammelaufrufen je Art (nahe und ferne Form), Tore, Zuschauer, Strahlen, Schwaden. `shared/formen.js` Netz-Baukasten und alle Pflanzen.
- `shared/wagen.js` Auto aus Flächenrastern, darum verbeulbar (`schlag`, `_beule`), Anbauteile fallen ab (`halt`). Lack, Fugen, Schmutz und Scheiben rechnet der Bildpunkt aus der unverbeulten Lage. `cockpit()` Innenraum, Arme, Blatt des Beifahrers. `shared/innen.js` dessen Licht.
- `shared/teile.js` Umbauten, Aussehen, Preise, `normiere()` für alle fremden Autodaten. `shared/werkstatt.js` Halle und Waschen.
- `shared/effekte.js` Staub, Kiesel, Spuren, wegfliegende Teile. `shared/klang.js` alle Töne berechnet, dazu Ansagen und Vibration (in der App über `apps/rallye-android/native`).
- `shared/geist.js` Aufnahme, zehn Lagen je Sekunde. `shared/rangliste.js` Bestzeiten und Server.
- `spiel.js` Ablauf, Kameras, Menüs. Leistung: `messe()` senkt bei „Automatisch“ die Auflösung, wenn ein Bild länger als 18,6 ms braucht.

## Wichtig bei Änderungen
- Nach Änderungen an Physik, Belag oder Reifenwerten: `PHYSIK` in `shared/rangliste.js` erhöhen und `node tools/vorfahrer.mjs`. Nach Änderungen an einer Strecke deren `fassung` erhöhen. Bestzeiten und Ranglisten beginnen dann neu.
- Version in `shared/version.js`, `?v=` in `index.html` und `ver` in der Website-`index.html` gemeinsam erhöhen.
- App-ID `de.soyandsoul.rallye` und `signing/debug.keystore` nie ändern, sonst lassen sich Updates nicht installieren.

## Tests und APK
- `node tools/tests/fahrphysik.mjs` (Federung, Bremsweg, Kurven, ganze Fahrt), `node tools/tests/daumen.mjs` (fährt nur mit ganz oder gar nicht gedrückten Tasten und 0,16 s Reaktion, das ehrlichste Maß für die Handysteuerung), `node tools/tests/datenbank.mjs` (Rangliste gegen lokales Postgres).
- `python3 tools/tests/ablauf.py`: Menü, Fahrt mit echten Fingern, Ziel, Rangliste, Geist, Werkstatt. Vorher `node tools/tests/datenbank.mjs 8767` im Hintergrund. Bilder nach `BILDER`. Ohne Grafikkarte: Seite mit `?halt` öffnen und `__spiel.schritt(dt)` rufen, `__spiel.versetze(s, tempo)` setzt das Auto.
- APK: Push auf `main` baut sie (`.github/workflows/rallye-apk.yml`, Release `rallye-latest`). `tools/`, `server/` und diese Datei kommen nicht in die App. Noah nach jedem Update die neue APK schicken.

## Offen
- **Datenbank:** `server/rallye.sql` ist lokal geprüft, aber noch nicht im Supabase-Projekt angelegt (Noahs Bestätigung stand am 27.12. aus). Bis dahin meldet das Spiel „nicht erreichbar“ und nimmt den Vorfahrer. Danach braucht es keine neue APK, offene Zeiten werden nachgereicht.
- Nichts davon lief bisher auf einem echten Handy: Bildrate, Fahrgefühl, Lautstärke, Sprachausgabe, Vibration, Neigen. Noahs Rückmeldung abwarten.
- Ideen: weitere Stimmungen und Strecken, Streckenauswahl, mehr Autos und Karosserien, Wiederholung nach dem Ziel, Strecken-Editor.
