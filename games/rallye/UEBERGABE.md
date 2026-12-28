# Übergabe Nordschotter (Arbeitstitel, Ordner `rallye`)

Zuerst lesen, wenn ein neuer Chat weitermacht. Nach jedem Update kurz aktualisieren. Stand: 28.12.2026, v0.7.

## Idee und Stil
Rallye auf Zeit durch nordische Landschaften, Handy zuerst (Pixel 10). Noahs Vorbilder (Bilder vom 27.12.): art of rally (glatte Low-Poly-Flächen ohne Texturen, kräftige Farbstimmung, Dunst, breite Straßen) und ein Koop-Rallyespiel mit sichtbaren Armen, Armaturen und Beifahrer im Cockpit. Autos, Namen, Farben und Oberfläche sind eigene Entwürfe, nichts nachbauen. Noah schreibt keinen Code: kurz und ohne Fachsprache erklären.

## Entscheidungen (Noah, 27.12.2026)
- Fahrgefühl schwer, aber beherrschbar. v0.1 lief auf seinem Pixel „super flüssig“, die Physik gefiel, das Auto schob aber noch zu sehr durch die Kurve.
- Steuerung: Joystick ist Standard (Lenktasten waren umständlich). Lenktasten, automatisches Gas und Neigen bleiben wählbar.
- Lenkhilfe An, Halb, Aus und Drifthilfe An, Aus sind getrennt (v0.6). Noah will volle Kontrolle: „Aus“ heißt, die Räder stehen genau so, wie er lenkt, nie von selbst dagegen. Lenken mit zwei Knöpfen, Joystick, waagerechtem Regler oder Neigen, automatisches Gas ist ein eigener Schalter.
- Neustart (Pause und „Nochmal“) stellt das Auto heil und sauber hin. Wer nach dem Ziel ins Menü geht, behält Schmutz und Schaden.
- Testmodus für Noah: sichtbarer Knopf im Menü und auf dem Startbildschirm, soll vorerst drinbleiben.
- Driften: kurz vom Gas, stark einlenken, dann Vollgas. Turboloch soll spürbar sein.
- Aufstieg: Start mit dem schwächsten Auto, Preisgeld nach Bronze, Silber, Gold, damit Autos, Motoren, Reifen, Flügel, Licht. Rangliste getrennt nach Leistungsklasse C, B, A, S.
- Auto-Editor: Karosserie durch Ziehen, Foto als Vorlage mit Erkennung im Gerät. Seit v0.3 zusätzlich „Mit Gemini bauen“ (Noahs Wunsch, ersetzt „keine KI-Schnittstelle“): mit eigenem Schlüssel oder über die Gemini-App, ohne laufende Kosten für das Spiel. Motor steht modelliert im Motorraum und verändert sich beim Tuning.
- Strecken-Editor: neue Strecken stehen ohne neue APK im Spiel.
- Motorklang (v0.5): Noah war mit den Motoren sehr unzufrieden und wollte ein Werkzeug, mit dem er jeden Motor modelliert, mit KI-Hilfe, und den Klang direkt ins Spiel übernimmt. Deshalb rechnet das Spiel die Motoren jetzt, statt Aufnahmen zu überblenden.
- Startbildschirm mit Anmeldung. Umgesetzt: Name und Passwort oder als Gast. Google oder E-Mail wäre möglich, dafür müsste Noah im Google- und Supabase-Konto etwas einrichten.
- Updates dieses Spiels dürfen direkt auf `main`.
- v0.7 (Noahs Wünsche vom 28.12., nachts allein umgesetzt, Einzelheiten von mir entschieden): Tasten und Anzeigen je Kamera frei anordnen mit Vorlagen, männlicher und verständlicher Beifahrer, Auto soll seine Kraft auf die Straße bringen, Wischer öfter, weniger Staub, schlichte Minikarte, mehr und engere Strecken mit Feldwegen und Höhen, Bergrennen, Reifen je Straßentyp. Vorbilder dafür: Art of Rally, Motor Town.

## Aufbau
- `spiel.js` Ablauf, Kameras, Menüs, Kameraprobe. `shared/laden.js` Bedienung der Werkstatt, `shared/werkstatt.js` die Halle.
- `auto-editor.html/.js`, `strecken-editor.html/.js`, `editor.css`. Beide legen Entwürfe über `shared/inhalte.js` ab (Gerät, mit Konto auch online, dazu Text-Code `NS2.…` zum Weitergeben).
- `shared/form.js` Karosserie als Zahlen samt Grenzen, `shared/wagen.js` biegt daraus Blech (`linien()`), Schaden, Cockpit, Scheibe mit Wischer. `shared/motor3d.js` alle Motoren mit vier Ausbaustufen, `shared/blech.js` Baukasten dafür. `shared/autofoto.js` Foto → Umriss, Räder, Form, Farben (Modelle liegen beim Tischdrift, rund 25 MB, erst beim ersten Foto).
- Motoren (v0.3): Noah fand Geminis Motorbilder schöner. `shared/motorbild.js` baut sie aus `motorbilder.js`, füllt den ganzen Motorraum und passt sie je Ausbaustufe an. Motoren ohne `bild` im Katalog (1.3 Vergaser, 3.0 V6) zeichnet weiter `motor3d.js`. `holeBilder()` holt beim Start Fassungen, die Noah in der Autowerkstatt unter „Modelle“ mit „Ins Spiel“ veröffentlicht hat, ohne neue App.
- Mit Gemini bauen (v0.3): `shared/autobau.js`, Anleitung `gemini/auto.txt`. `spec.anbau` sind freie 3D-Teile am Auto, begrenzt in `normAnbau()` (`ANBAU_MAX` Zeichen, damit Spielstand und Rangliste nicht überlaufen). Sie ändern nur das Aussehen.
- `shared/modell.js`, `gemini.js`, `geminiapi.js`, `insspiel.js`, `motorbilder.js`, `gemini.css` sind Kopien aus `games/tischdrift`. Nur dort ändern, dann `node games/tischdrift/tools/nach-rallye.mjs`.
- Sechs Autos und fünf Motoren aus Geminis Dateien, Preise und Gewichte auf dieses Spiel umgerechnet. Der Raid-Laster fehlt, die Fahrphysik kennt nur Pkw. Er steht in der Autowerkstatt unter „Modelle“.
- Autos nach Geminis Bildern (v0.4): Noah hat alle alten Autos ersetzen lassen. Drei nach Bildern (Nachtfalke, Nordlicht, Wüstenluchs), sechs nach der Fahrzeugdatei (dazu kamen nie Bilder). Alte Spielstände, Rangliste und Codes übersetzt `NACHFOLGER` in `teile.js`, nicht entfernen. Eigene Namen, keine Marken, keine Nachbauten.
- `shared/karosserie.js` baut Blech, Räder und alle Anbauteile aus `form.js`, `shared/lack.js` zeichnet die Lackierungen ab Muster 7, `BAU` in `teile.js` ist die Liste der Anbauteile (nur Aussehen, gratis, Reihenfolge nie ändern). `MESSWAGEN` und `MESSFORMEN` sind unsichtbar und halten die Medaillenzeiten fest.
- `shared/cockpit.js`: fünf Innenräume nach Geminis Cockpitbildern, Instrumente und Tablet laufen mit. Kamera 3 „Cockpit, hinten“ ist der Blick aus den Bildern, `uSchnitt` blendet dafür das Heck aus.
- `shared/teile.js` Katalog (Autos, Motoren, Stufen, Reifen, Flügel, Licht, Bremsen, Getriebe, Antrieb), `normiere()` für alle fremden Autodaten, `werte()` macht Fahrwerte daraus, `klasse()` die Leistungsklasse.
- `shared/physik.js` Fahrphysik, fester Takt 1/120 s. Motor mit Drosselklappe, Schwungmasse und Lader (`_motor`), Drift-Zustand `drift` 0..1, `STUETZE` Stabilitätshilfe. `hilfe` und `drifthilfe` 0..1: Stehen beide auf 1, ist das Verhalten auf die Zahl genau das von v0.4, deshalb blieb `PHYSIK` damals gleich. v0.7: mehr Haftung auf allen Belägen, `traktion` 0..1 begrenzt den Schlupf beim Gasgeben (im Drift erlaubt sie mehr), `PHYSIK` 3, alle Bestzeiten neu.
- `shared/strecke.js` Strecke aus Punkten: Höhen, Beläge (`BELAG`), Landschaften (`LANDSCHAFT`), Ansagen, Bewuchs, `normStrecke()` für fremde Daten, `maengel()` für den Editor. `shared/strecken/index.js` die ersten sechs, `wege.js` sechs schmale Strecken und `berge.js` fünf Bergrennen (`modus: 'berg'`, eigener Reiter im Menü), beide erzeugt von `tools/strecken/bau.mjs` (dort ändern).
- Gelände (v0.7): `berge` [x, z, Höhe, Radius] sind weiche Glocken in `natur()`, damit gehen Höhen und Bergrennen. `saum` Abstand der Bäume, `gruen` Unterholz, `hecke`, `zaun`, `laubab`, `steil`. Neue Landschaften `felder` (Getreide `weizen`) und `gebirge` (Wald endet nach oben), neuer Belag `feldweg` (zwei Fahrspuren, im Schattierer der halbe Wert von `aB.w`). Bei `berge` zeichnet `welt.js` ein grobes Gelände bis zum Horizont.
- Beifahrer (v0.7): `shared/beifahrer.js` spielt fertige Sätze aus `ton/stimme.mp3` (Stimme Thorsten, CC0, gebaut mit `tools/ton/stimme.py`), macht den Motor solange leiser und nennt Kurve, Folgekurve, Entfernung oder neuen Belag. `ansage()` in `spiel.js` stellt die Sätze zusammen, `S.hinweise` sind Belagwechsel und Engstellen. Neue Sätze erst ins Skript, sonst bleibt er stumm.
- Anordnung (v0.7): `shared/anordnung.js`. `TEILE`, `VORLAGEN` (quer und hochkant), gespeichert in `einst.anordnung` unter Kamera + `q`/`h`, nur Abweichungen. Alle Teile im `#hud` liegen einzeln, `lege()` setzt sie, `Steuerung.maße()` misst danach neu. Bei neuen Anzeigen: in `TEILE` und beiden Grundanordnungen eintragen.
- Reifen (v0.7): Reiter „Reifen“ in `laden.js`. `haftung(auto, sorte, luft, profil)` und `passend()` in `teile.js`, Anteile der Böden aus `Strecke.anteile()`. Luftdruck und Profil zählen nicht für die Leistungsklasse.
- `shared/medaillen.js` Medaillen, Preisgeld, Maßauto je Klasse. `shared/fahrer.js` gerechneter Fahrer, `bestfahrt()` liefert Geist und Zielzeiten, bei eigenen Strecken rechnet das Spiel sie beim ersten Laden selbst.
- `shared/bild.js` Schattierer: `STIMMUNG` (Morgen, Mittag, Abend, Winter, Dünen, Nacht, Dämmerung, Sonnenaufgang, Sonnenuntergang; `lampen` = Stärke der Scheinwerfer), `BODEN` je Landschaft, Scheinwerfer (`uLamp…`), Scheibe. `shared/welt.js`, `shared/formen.js` Landschaft und Pflanzen, `shared/effekte.js` Staub, Schnee, Brocken, Spuren.
- Licht (v0.6): `lampeV()` Scheinwerfer, `lampeR()` Rück- und Bremslicht in `bild.js`, beide wirken auf Boden, Pflanzen und Dinge. `wagen.leuchte()` setzt sie, die Lampenplätze findet `lampen()` selbst in der Karosserie. `scheinMat` zeichnet den weichen Schein und die Lichtbahnen. Tageszeit wählt `einst.zeit` im Menü, `himmel()` in `spiel.js` backt die Schatten neu.
- `shared/tacho.js` Drehzahlmesser und Ladedruck. `tor()` in `spiel.js` zeigt Gesamtzeit am Checkpoint und Abstand zu Gegner, Bestzeit, letzter Fahrt (`letzte.…` im Speicher). Bögen, Schrift und Linien in `welt.js`.
- `shared/waesche.js` Bürste und Raumgitter, das sich merkt, wo geputzt wurde. `shared/autobild.js` zeichnet die kleinen Autobilder für Garage und Autohaus.
- `shared/klang.js` Ton der Fahrt. Motoren kommen aus `shared/motorsynth.js` (Zylinder, Ventile, Verbrennung, Druckwellen in Krümmer, Auspuff und Ansaugrohr, Turbo, Mechanik) und laufen im Tonfaden des Browsers (AudioWorklet). Die Schleifen aus CC0-Aufnahmen (`ton/klang.wav`, `ton/QUELLEN.md`, `tools/ton/`) bleiben als Ersatz und als Einstellung „Aufnahmen wie früher“.
- Motorklang-Editor (v0.5): `motor-editor.html/.js/.css`. `shared/motorton.js` Regler, Grenzen, Bauarten mit Zündabständen, Ausbaustufen, Richtungen. `shared/motortoene.js` Werksklänge, erzeugt von `tools/ton/motortoene.mjs` (dort ändern). `shared/klanglager.js` entscheidet, was im Spiel klingt: eigener Klang (im Spielstand unter `toene`, wandert mit dem Konto, je Motor gewinnt der neuere) vor veröffentlichtem (`ton/motoren.json`, wird beim Start geholt, ohne neue App) vor Werksklang. „Für alle veröffentlichen“ schreibt `ton/motoren.json` mit Noahs GitHub-Schlüssel (`shared/insspiel.js`, Kopie aus dem Tischdrift).
- KI-Hilfe im Klang-Editor: `shared/motorbau.js` (Gemini mit `gemini/motor.txt`, bekommt seinen Entwurf als WAV zu hören) und `shared/motorabgleich.js` (eigene Aufnahme ausmessen, Drehzahl erkennen, Regler im Gerät anpassen). `shared/motorfahrt.js` Probefahrt ohne Strecke.
- `shared/speicher.js` Spielstand und Einstellungen, `shared/konto.js` Anmeldung und Abgleich, `shared/netz.js` Server, `shared/rangliste.js` Bestzeiten. `server/rallye.sql` Tabellen und Funktionen.

## Wichtig bei Änderungen
- Nach Änderungen an Physik, Belag oder Reifenwerten: `PHYSIK` in `shared/rangliste.js` erhöhen und `node tools/vorfahrer.mjs`. Nach Änderungen an einer mitgelieferten Strecke deren `fassung` erhöhen und ebenfalls neu rechnen.
- Version nur mit `node games/rallye/tools/version.mjs 0.7` erhöhen. Setzt `version.js`, die vier Seiten samt Importliste und die Kachel der Website. Auch nach neuen Dateien in `shared/` laufen lassen.
- Schwache Rechner (v0.3.1): `shared/schonung.js` hat drei Schonstufen und die Rettung, wenn der Browser die 3D-Grafik abbricht. Anlass: Auf Noahs Arbeitsrechner (Edge) blieb das Bild weiß, trauriges Gesicht oben links = WebGL ausgefallen. Grafikkarte und Stufe stehen in den Einstellungen unter „Grafik“. Bild nie direkt mit `setPixelRatio(devicePixelRatio)`, immer über `bild.dichte(max)`.
- `motorsynth.js` darf nichts importieren, es läuft auch im Tonfaden. Klang lässt sich hier nur messen, nicht hören: nach Änderungen `tools/tests/motorklang.mjs`, das vergleicht mit den echten Aufnahmen (Klangfarbe, Ordnungen) und prüft extreme Regler und Rechenlast. Neue Regler in `FELDER` eintragen, dann kennen sie Editor, Prüfung und Gemini.
- App-ID `de.soyandsoul.rallye` und `signing/debug.keystore` nie ändern. versionCode: v0.1 hatte 1, ab v0.2 zählt die Automatik ab 101. Zum Verschicken immer die APK aus dem Release `rallye-latest` nehmen, eine von Hand gebaute bräuchte eine höhere Nummer.

## Tests und APK
- `node tools/tests/fahrphysik.mjs [auto]`, `node tools/tests/daumen.mjs` (Daumen mit 0,16 s Verzögerung), `node tools/tests/datenbank.mjs`.
- `python3 tools/tests/ablauf.py`: Konto, Fahrt mit echten Fingern, Ziel, Werkstatt, beide Editoren, zweites Gerät. Vorher `node tools/tests/datenbank.mjs 8767` im Hintergrund. Ohne Grafikkarte: Seite mit `?halt`, dann `__spiel.schritt(dt)`, `__spiel.versetze(s, tempo)`, in den Editoren `__editor.male()`.
- `python3 tools/tests/gemini.py`: Gemini im Auto-Editor mit nachgestelltem Google, Motorraum in allen Autos.
- `node tools/tests/motorklang.mjs`, `python3 tools/tests/motoreditor.py` (Editor am PC und Handy, Ton gemessen, Aufnahme, Gemini nachgestellt), `python3 tools/tests/motorspiel.py` (Klang in der Fahrt, Umschalten, Abgleich).
- `python3 tools/tests/grafik.py`: Ausfall der 3D-Grafik, Schonstufen, Neustart am selben Ort.
- `node tools/tests/umstieg.mjs`: alte Spielstände auf die neuen Autos.
- `node tools/tests/ohnehilfe.mjs`: ohne Hilfe nie gegen den Fahrer gelenkt, Drift von Hand haltbar, alle Strecken fahrbar.
- `node tools/tests/strecken.mjs`: alle Strecken (Linie, Steigung, Hindernisse, alle Sätze vorhanden), Anfahren ohne Durchdrehen, Reifenempfehlung.
- `python3 tools/tests/anordnung.py`: Ziehen, Größe, Vorlagen, je Kamera getrennt, Speichern, Minikarte, Ansagen einer ganzen Fahrt, Wischer.
- `python3 tools/tests/fahrt.py`: Lenkarten, Anzeigen, Checkpoints, Neustart, Tageszeit, Bürste, Autobilder, Testmodus.
- Testmodus: `testmodus()` in `speicher.js`, eigener Spielstand (`stand.test`), der echte liegt in `stand.echt`. Mit dem Konto wird weiter nur der echte Stand abgeglichen, dazu die Motorklänge, die in beiden gelten (`echterStand()`). Zeiten getrennt (`test.…`) und nie online. In der Pause Sprung zum nächsten Checkpoint oder vors Ziel, in der Werkstatt „Schmutzig machen“ und „Verbeulen“.
- APK: Push auf `main` baut sie (`.github/workflows/rallye-apk.yml`, Release `rallye-latest`). `tools/`, `server/` und diese Datei kommen nicht in die App. Noah nach jedem Update die neue APK schicken.

## Offen
- Motorklänge v0.5 hat Noah noch nicht gehört. Gemessen liegen sie je nach Motor 8 bis 11 dB neben den Aufnahmen (die sind selbst verschieden weit weg aufgenommen). Für V10, V12, Dreizylinder, Boxer und V6 gibt es keine Aufnahme zum Vergleichen, die sind aus der Bauart abgeleitet.
- Idee: denselben Motorklang ins Tischdrift übernehmen.
- Geminis Hybrid-Boost und die Grip-Werte je Untergrund aus der Fahrzeugdatei sind nicht eingebaut. Der Raid-Laster fehlt weiter.
- **Datenbank:** seit 27.12.2026 im Supabase-Projekt „Revier“ angelegt (`server/rallye.sql`, Migration `rallye_konten_inhalte_rangliste`) und über die öffentliche Schnittstelle geprüft: Rangliste, Geist, Passwortprüfung, Tabellen von außen zu. Ein echtes Konto hat noch niemand angelegt. Die Hinweise des Supabase-Prüfers (Tabellen ohne Regeln, Funktionen mit erhöhten Rechten) sind so gewollt: Zugriff nur über die freigegebenen Funktionen.
- Ob v0.3.1 auf Noahs Arbeitsrechner läuft, steht noch aus. Dort war die Ursache nur aus dem Bildschirmfoto zu schließen.
- Gemini lief noch nie mit einem echten Schlüssel, Preise und Balance der neuen Autos hat noch niemand gespielt.
- Noch nicht auf einem echten Handy gelaufen: v0.2 bis v0.7 insgesamt, vor allem Joystickgefühl, Fahren ganz ohne Hilfe, Drift, Klang, Bildrate in Winter und Nacht, Foto-Auswahl in der App.
- Fotoerkennung klappt bei geraden Seitenfotos (10 von 12 Testfotos sauber), schräge Bilder brauchen Handarbeit.
- v0.7: Die Stimme hat noch kein Mensch gehört. Eine Spracherkennung versteht die Ansagen auch bei laufendem Motor. Die neuen Strecken zeichnen bis zur Hälfte mehr Dreiecke als die alten (Birkenmoor am meisten), auf dem Pixel auf Ruckeln achten.
- Ideen: Google-Anmeldung, Regen, Wiederholung nach dem Ziel, Rennen gegen mehrere Geister, weitere Karosserieteile.
