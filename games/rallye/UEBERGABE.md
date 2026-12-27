# Übergabe Nordschotter (Arbeitstitel, Ordner `rallye`)

Zuerst lesen, wenn ein neuer Chat weitermacht. Nach jedem Update kurz aktualisieren. Stand: 27.12.2026, v0.2.

## Idee und Stil
Rallye auf Zeit durch nordische Landschaften, Handy zuerst (Pixel 10). Noahs Vorbilder (Bilder vom 27.12.): art of rally (glatte Low-Poly-Flächen ohne Texturen, kräftige Farbstimmung, Dunst, breite Straßen) und ein Koop-Rallyespiel mit sichtbaren Armen, Armaturen und Beifahrer im Cockpit. Autos, Namen, Farben und Oberfläche sind eigene Entwürfe, nichts nachbauen. Noah schreibt keinen Code: kurz und ohne Fachsprache erklären.

## Entscheidungen (Noah, 27.12.2026)
- Fahrgefühl schwer, aber beherrschbar. v0.1 lief auf seinem Pixel „super flüssig“, die Physik gefiel, das Auto schob aber noch zu sehr durch die Kurve.
- Steuerung: Joystick ist Standard (Lenktasten waren umständlich). Lenktasten, automatisches Gas und Neigen bleiben wählbar.
- Driften: kurz vom Gas, stark einlenken, dann Vollgas. Turboloch soll spürbar sein.
- Aufstieg: Start mit dem schwächsten Auto, Preisgeld nach Bronze, Silber, Gold, damit Autos, Motoren, Reifen, Flügel, Licht. Rangliste getrennt nach Leistungsklasse C, B, A, S.
- Auto-Editor: Karosserie durch Ziehen, Foto als Vorlage mit Erkennung im Gerät, kostenlos, keine KI-Schnittstelle. Motor steht modelliert im Motorraum und verändert sich beim Tuning.
- Strecken-Editor: neue Strecken stehen ohne neue APK im Spiel.
- Startbildschirm mit Anmeldung. Umgesetzt: Name und Passwort oder als Gast. Google oder E-Mail wäre möglich, dafür müsste Noah im Google- und Supabase-Konto etwas einrichten.
- Updates dieses Spiels dürfen direkt auf `main`.

## Aufbau
- `spiel.js` Ablauf, Kameras, Menüs, Kameraprobe. `shared/laden.js` Bedienung der Werkstatt, `shared/werkstatt.js` die Halle.
- `auto-editor.html/.js`, `strecken-editor.html/.js`, `editor.css`. Beide legen Entwürfe über `shared/inhalte.js` ab (Gerät, mit Konto auch online, dazu Text-Code `NS2.…` zum Weitergeben).
- `shared/form.js` Karosserie als Zahlen samt Grenzen, `shared/wagen.js` biegt daraus Blech (`linien()`), Schaden, Cockpit, Scheibe mit Wischer. `shared/motor3d.js` alle Motoren mit vier Ausbaustufen, `shared/blech.js` Baukasten dafür. `shared/autofoto.js` Foto → Umriss, Räder, Form, Farben (Modelle liegen beim Tischdrift, rund 25 MB, erst beim ersten Foto).
- `shared/teile.js` Katalog (Autos, Motoren, Stufen, Reifen, Flügel, Licht, Bremsen, Getriebe, Antrieb), `normiere()` für alle fremden Autodaten, `werte()` macht Fahrwerte daraus, `klasse()` die Leistungsklasse.
- `shared/physik.js` Fahrphysik, fester Takt 1/120 s. Motor mit Drosselklappe, Schwungmasse und Lader (`_motor`), Drift-Zustand `drift` 0..1, `STUETZE` Stabilitätshilfe.
- `shared/strecke.js` Strecke aus Punkten: Höhen, Beläge (`BELAG`), Landschaften (`LANDSCHAFT`), Ansagen, Bewuchs, `normStrecke()` für fremde Daten, `maengel()` für den Editor. `shared/strecken/index.js` die sechs mitgelieferten.
- `shared/medaillen.js` Medaillen, Preisgeld, Maßauto je Klasse. `shared/fahrer.js` gerechneter Fahrer, `bestfahrt()` liefert Geist und Zielzeiten, bei eigenen Strecken rechnet das Spiel sie beim ersten Laden selbst.
- `shared/bild.js` Schattierer: `STIMMUNG` (Morgen, Mittag, Abend, Winter, Dünen, Nacht, Dämmerung), `BODEN` je Landschaft, Scheinwerfer (`uLamp…`), Scheibe. `shared/welt.js`, `shared/formen.js` Landschaft und Pflanzen, `shared/effekte.js` Staub, Schnee, Brocken, Spuren.
- `shared/klang.js` Motoren aus echten CC0-Aufnahmen (`ton/klang.wav`, Herkunft in `ton/QUELLEN.md`, Bau mit `tools/ton/`), Rest berechnet.
- `shared/speicher.js` Spielstand und Einstellungen, `shared/konto.js` Anmeldung und Abgleich, `shared/netz.js` Server, `shared/rangliste.js` Bestzeiten. `server/rallye.sql` Tabellen und Funktionen.

## Wichtig bei Änderungen
- Nach Änderungen an Physik, Belag oder Reifenwerten: `PHYSIK` in `shared/rangliste.js` erhöhen und `node tools/vorfahrer.mjs`. Nach Änderungen an einer mitgelieferten Strecke deren `fassung` erhöhen und ebenfalls neu rechnen.
- Version in `shared/version.js`, `?v=` in den drei HTML-Dateien und `ver` in der Website-`index.html` gemeinsam erhöhen.
- App-ID `de.soyandsoul.rallye` und `signing/debug.keystore` nie ändern. versionCode: v0.1 hatte 1, ab v0.2 zählt die Automatik ab 101. Zum Verschicken immer die APK aus dem Release `rallye-latest` nehmen, eine von Hand gebaute bräuchte eine höhere Nummer.

## Tests und APK
- `node tools/tests/fahrphysik.mjs [auto]`, `node tools/tests/daumen.mjs` (Daumen mit 0,16 s Verzögerung), `node tools/tests/datenbank.mjs`.
- `python3 tools/tests/ablauf.py`: Konto, Fahrt mit echten Fingern, Ziel, Werkstatt, beide Editoren, zweites Gerät. Vorher `node tools/tests/datenbank.mjs 8767` im Hintergrund. Ohne Grafikkarte: Seite mit `?halt`, dann `__spiel.schritt(dt)`, `__spiel.versetze(s, tempo)`, in den Editoren `__editor.male()`.
- Testmodus für Noah: im Menü siebenmal auf die Versionsnummer tippen, alles frei und 50.000 kr. Nochmal siebenmal schaltet ihn aus.
- APK: Push auf `main` baut sie (`.github/workflows/rallye-apk.yml`, Release `rallye-latest`). `tools/`, `server/` und diese Datei kommen nicht in die App. Noah nach jedem Update die neue APK schicken.

## Offen
- **Datenbank:** seit 27.12.2026 im Supabase-Projekt „Revier“ angelegt (`server/rallye.sql`, Migration `rallye_konten_inhalte_rangliste`) und über die öffentliche Schnittstelle geprüft: Rangliste, Geist, Passwortprüfung, Tabellen von außen zu. Ein echtes Konto hat noch niemand angelegt. Die Hinweise des Supabase-Prüfers (Tabellen ohne Regeln, Funktionen mit erhöhten Rechten) sind so gewollt: Zugriff nur über die freigegebenen Funktionen.
- Noch nicht auf einem echten Handy gelaufen: v0.2 insgesamt, vor allem Joystickgefühl, Drift, Klang, Bildrate in Winter und Nacht, Foto-Auswahl in der App.
- Fotoerkennung klappt bei geraden Seitenfotos (10 von 12 Testfotos sauber), schräge Bilder brauchen Handarbeit.
- Ideen: Google-Anmeldung, Regen, Wiederholung nach dem Ziel, Rennen gegen mehrere Geister, weitere Karosserieteile.
