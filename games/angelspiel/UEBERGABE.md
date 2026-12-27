# Übergabe Angelspiel

Zuerst lesen, wenn ein neuer Chat weitermacht. Nach jedem Update kurz aktualisieren. Stand: 26.12.2026, Spiel v0.30, Map-Editor v1.3.

## Idee und Stil
Gemütliches Angelspiel, Low-Poly-3D mit Pixel-Filter, Charme und Details statt Realismus. Feste Third-Person-Kamera, die leicht träge folgt. Fokus Handy, hoch und quer. Der Drill (Balken wie in Stardew Valley) soll fordern, der Fang sich verdient anfühlen. Noah baut Maps am PC im Editor und schreibt selbst keinen Code: Erklärungen kurz und ohne Fachsprache.

## Entscheidungen
- Geld kauft Ausrüstung, **Sterne statt Level** schalten Karten und Ladenware frei. Je Art drei Sterne (gefangen, groß, kapital), Legenden zählen drei. Bestenliste nur lokal.
- Jeder Tag ist eine Runde: morgens Aufträge, abends die Frage schlafen oder wach bleiben. Nur die ersten drei Fische sind leicht.
- Nacht: Mut sinkt im Dunkeln, Licht füllt ihn auf. Bei null flieht man ins Zelt und verliert die Hälfte der Fische dieser Nacht, nie Ausrüstung. Das Entspannte soll bleiben, darum steigert sich der Grusel langsam und es gibt „Ruhige Nächte“.
- Karten in Reihenfolge der Sterne: Waldteich 0, See 7, Fluss 16, Nebelmoor 24, Nordsee 34, Delta 44, Bergsee 54, Ostseebucht 64.
- Noah passt die Karten selbst im Editor an. Bestehende Dateien in `maps/` deshalb nie ungefragt neu erzeugen.
- Noah übernimmt Karten, Stil und Kamera mit dem Knopf „Ins Spiel“ selbst ins Repo (Commits „Map-Editor: …“). **Vor jeder Arbeit `git fetch`**, seine Fassung in `maps/` und `design.json` geht vor.
- Im Editor soll man alles anklicken und löschen können, auch automatisch gestreute Pflanzen und Steine. Am Meer gibt es keine Schwimmblätter und Schwertlilien.
- Neue Fischbilder erst als Vorschau zeigen, dann einbauen.
- Bilder: neue Fische nur gemeinfrei, CC0 oder selbst gezeichnet. Wikipedia-Texte nicht übernehmen, Fakten neu formulieren.
- Play Store: zuerst kostenlos ohne Käufe und Werbung, um zu sehen, wie das Spiel ankommt.

- Steuerung (v0.27): links Lauf-Joystick, rechts Kamera-Joystick (Standard, umstellbar auf Wischen, mit Tempo-Regler). Die Kamera dreht beim Laufen weiter sanft mit, aber erst 2,5 s nach dem Umsehen. Die Neigung geht beim Laufen in die Grundstellung zurück, fest einstellbar nur in den Einstellungen. Doppeltipp rechts holt die Kamera hinter die Figur. Beim Laufen sitzt der Aktionsknopf über dem Kamera-Stick, beim Angeln unten am Daumen und der Kamera-Stick ist weg. Hochkant steht die Kamera weiter weg und etwas höher.
- Wurf (v0.29): Der Ring wandert langsam, volle Weite nach 2,6 s (Bambus) bis 5,1 s (Brandungsrute), `chargeTime` in `fishing.js`.
- Klang (v0.29): Wind und Rauschen bleiben im Hintergrund, Wassergeräusche stehen vorn und werden zum Ufer hin lauter.
- Fang (v0.29): Figur hält die Rute in der rechten Hand aufrecht, der Fisch hängt senkrecht mit dem Maul am Haken.

- Plan bis zur fertigen Fassung (27.12.2026, von Noah freigegeben), je Paket eine APK: **1** Kartenrand, Styles (v0.30, fertig) · **2** Wasser und Wetter: Farbe je Gewässer, Meer langsam dunkler, Wellen, Bach-Pinsel mit Gefälle und kleinen Wasserfällen (geangelt wird nur in den ruhigen Becken), Gewitter und Sturm selten und mit Belohnung · **3** Figur und Fang: schwererer Gang (jetzt 181 Schritte je Minute, Ziel 110 bis 120), besseres Modell, sichtbare Ruten, Köder, Stirnlampe, Laterne; Fisch wird schnell herausgezogen, **kleine an der Rute, große in beiden Händen**; eigene Melodien für neue Art und Rekord. **Varianten zuerst als Vorschau zeigen** · **4** Belohnung: eigene Icons je Rute, Rolle, Schnur, Köder, Medaillen, Balken bei Fortschritt, Münzen fliegen beim Verkaufen ins Konto, Ton steigt · **5** Vögel, springende Fische zeigen gute Stellen, jede Kampfart sichtbar anders · **6** Startbildschirm, Ende nach allen Legenden, Spielstand sichern, Handy-Test. Danach nur noch Fehler beheben.
- Alle Spieler sehen nur Noahs Look. Vorlagen und Look-Auswahl gibt es nicht mehr, im Editor nur den aktuellen und selbst gesicherte Styles (umbenennen, löschen).

## Aufbau
Kartenrand: `shared/rim.js`. 24 m um jede Karte, nicht begehbar. Ohne Handarbeit füllt `fillRim` ihn beim Laden aus Kartenrand und Umgebung (`rimKind` oder `scene`) und nichts wird gespeichert. Die erste Änderung im Editor ruft `ownRim` auf, dann steht er als `rim` in der Datei. Zellen immer über `cellOf(m, x, z)` ansprechen, `world.distE` ist der Uferabstand samt Rand. Fernes Umland dahinter: `_buildOuter`.
Fischschatten: `shared/shadows.js` (10 Formen in einem Bild, `BY_ID` ordnet Arten zu, `TINT` Farben), Verhalten in `school.js`. Fangpose: `_updateShow` in `fishing.js`, Arme in `animate` (`p.hold`) und Bildausschnitt (`mode === 'show'`) in `player.js`. Wasserklang: `WATERS` je Karte in `audio.js`, Ufernähe aus `waterNear` in `play.js`. Vibration: `shared/vibrate.js` ruft in der App `apps/angelspiel-android/native/VibrationPlugin.java` auf (Android direkt, mit Stärke, Impulse mindestens 22 ms), im Browser `navigator.vibrate`.
Steuerung: `play.js` („Steuerung auf der Spielfläche“, `lk` = Kamera-Stick, `lookStep` = Kurve und Tempo), Kamera: `updateCam` in `shared/player.js` (`tilt` vorübergehende Neigung, `manual`/`auto` Pause und sanftes Mitdrehen, `center` Doppeltipp). Der Kamera-Stick gilt nur im Daumenbereich unten, darüber wird gewischt und gezoomt.
Überblick in `README.md`. Fortschritt: `shared/progress.js` (Sterne, Aufträge, Legenden), `shared/gear.js` (Ausrüstung, Preise, alte Spielstände), `shared/shop.js` (Laden), `shared/icons.js`, `shared/night.js` (Mut, Augen, Schatten), `shared/tutorial.js`, `shared/audio.js` (`MUSIC`: Thema je Karte). Schnurriss und Anschlag: `fight.js`, `fishing.js`. `maps/index.json` nennt je Karte Sterne und Fischarten. Höhen stehen in `elev` (10-cm-Stufen), Umgebung in `scene`. Einzeln gelöschte Streupflanzen stehen in `gone` (Stelle auf 5 cm genau), `DECO.BARE` hält eine Zelle frei. Umgebung `baltic` macht Steilhänge zu Kreide. `castWater` erlaubt am Meer Würfe über den Kartenrand. Testmodus hat den eigenen Spielstand `angelspiel.save.admin`.
Übernehmen: `editor/publish.js` macht aus allen gewählten Karten einen Commit über die GitHub-API. Den Schlüssel (nur dieses Repo, Contents schreiben, 90 Tage) legt Noah selbst an, er liegt in `angelspiel.editor.zugang` in seinem Browser, nie im Code oder Chat. `angelspiel.editor.base.<id>` merkt sich, auf welcher Fassung ein Entwurf beruht (sonst Rückfrage), `angelspiel.editor.pub.<id>` die übernommene Fassung.
App: `shared/live.js` holt `maps/` und `design.json` beim Start von der Website (3,5 s Frist, dann Zwischenspeicher, dann Fassung der APK). Braucht eine Karte etwas Neues, das ältere Apps nicht kennen (Objekt, Boden, Fischart, Regel): `FORMAT` in `live.js` erhöhen und bei der Karte in `maps/index.json` `"needs"` auf diese Zahl setzen. Unbekannte Objekte, Böden und Arten lässt die App weg.
Dazu: `shared/admin.js` Testmodus, `shared/region.js` Regionen, `shared/fishmore.js` neue Arten, `shared/fische.png` mit `ATLAS` in `fishdata.js` alle Fischbilder, Bildnachweise in `encyclopedia.js` (`CREDIT`).
Fisch-KI (`pixelfisch/ki.html`, nur am PC, nicht in der App): `ki/wiki.js` Artikel und Bilder, `ki/frei.js` Lizenzprüfung, `ki/zeichner.js` zeichnet Fische ohne freies Bild, `ki/pixel.js` Freisteller und Pixel-Look. Bei Änderungen die Nummer hinter `?v=` überall erhöhen.

## Tests und APK
- Python mit Playwright und Chrome, alle in `tools/tests/`, `helfer.py` startet den Server selbst: `bot-tag.py`, `einfuehrung.py`, `nacht.py`, `ansichten.py`, `kamera-stick.py` (zwei Daumen, hoch und quer), `fang-und-schatten.py` (Fangpose, Fischformen, Wurftempo, Vibrationsweg), `klang.py` (Lautstärken in dB), `editor-winter.py`, `loeschpinsel.py`, `editor-anklicken.py`, `editor-uebernehmen.py` (GitHub nachgestellt), `editor-rand.py` (Rand, Styles). Schwierigkeit des Drills: `node tools/sim-fight.mjs`. APK abwarten und prüfen: `apk-pruefen.sh`.
- `karten-bauen.py` mit `karten.js` hat Nordsee, Nebelmoor, Bergsee und Ostseebucht erzeugt und überschreibt die genannte Karte beim Ausführen.
- `node games/angelspiel/tools/tests/fischki-lizenz.mjs` und `python3 games/angelspiel/tools/tests/fischki-ablauf.py` (Playwright, Chrome, aus dem Repo-Ordner)
- Push auf `main` baut die APK automatisch: Release `angelspiel-latest`, Datei `Angelspiel-v<Version>.apk` (dazu dieselbe als `Angelspiel.apk` für den festen Link). Die Version steht nur in `shared/version.js` und gilt für Dateiname, Android und Anzeige unten in den Einstellungen. **Bei jedem Update dort hochzählen**, dazu `ver` in der Website-`index.html` und den Stand oben hier. Nach jeder Änderung die neue APK mit Versionsnummer im Namen an Noah schicken. `tools/`, `editor/`, `pixelfisch/` und diese Datei kommen nicht in die App.

## Offen
- Vibration über Android (v0.29) ist nur nachgestellt geprüft, Noahs Rückmeldung vom Handy steht aus. In den Einstellungen gibt es dafür „Testen“.
- Klang ist gemessen, aber nicht gehört: Rückmeldung zu Wind und Wasser steht aus.
- Kamera-Stick: Tempo (190°/s außen), Kurve und Lage des Aktionsknopfs sind nur im Browser geprüft, Noahs Eindruck vom Handy steht aus.
- Das Delta steht seit Noahs Übernahme vom 26.12. auf Gewässertyp Teich statt Fluss (friert damit im Winter zu), Rückfrage gestellt.
- Der Rand kostet im Mittel 10 bis 20 Prozent mehr Dreiecke, Rückmeldung vom Handy steht aus.
- Freie Ersatzbilder für Bachsaibling und Stör: Vorschau hat Noah gesehen, Freigabe steht aus. Beide gemeinfrei auf Wikimedia Commons: „Denton Brook Trout 1896.png“ und Bloch „Ichthyologie“ Plate 88 (Scan 7064440191, nicht die bearbeitete Fassung). Der Dorsch (Bild B, Bloch Pl. LXIII, BHL47760867) ist seit v0.25 drin.
- Schwierigkeit, Preise, Länge der Nacht und Vibration sind nur per Simulation und Browser geprüft, Rückmeldung vom Handy steht aus.
- Bachsaibling (`brooktrout`) und Stör (`sturgeon`) in `fische.png` stehen unter CC BY-SA 4.0. Sie sind korrekt genannt, sollten vor dem Play Store aber durch freie oder gezeichnete Bilder ersetzt werden.
- Die Prüfung in `frei.js` ist mit nachgestellten Antworten getestet, ein Lauf gegen das echte Wikimedia Commons steht aus (Zugriff war gebremst, Fehler 429).
