# Übergabe Tischdrift (Arbeitstitel)

Stand: 26.12.2026, v0.9 (Spiel, Werkstatt und App zählen gemeinsam). Zuerst lesen, wenn ein neuer Chat weitermacht.

## Idee
Android-Driftrennen zu zweit auf zwei Handys. Ein Foto vom eigenen Schreibtisch wird zur Strecke, Gegenstände sind Hindernisse. Die Strecke zeigt das echte Foto, kein gezeichneter Look.

## Entscheidungen
- Autos entstehen im Baukasten, vorerst ohne Bilderkennung.
- Front, Mittelteil und Heck teilen einen Querschnitt, darum passt jede Kombination. Sie werden nur in Länge, Höhe und Breite verändert.
- Leistung, Grip und Lenkung teilen sich 15 Punkte. Gewicht und Driftwinkel sind Charakter und kosten nichts. Teile ändern nur das Aussehen.
- Maße in Zentimetern: Auto rund 7 cm, Tisch 120 × 70 cm.

- Alles läuft im Browser auf Soy & Soul: das Spiel unter soyandsoul.github.io/Soy-Soul/games/tischdrift/, die Werkstatt unter …/werkstatt/. Kacheln „Tischdrift“ und „Autowerkstatt“ in der `index.html` der Website, dort bei Updates `ver` hochzählen und in `games/tischdrift` `sh tools/version.sh <Version>` ausführen.
- Arbeitsfotos können Vertrauliches zeigen. Noahs Schreibtischfoto kommt nie ins Repo, auch keine Ausschnitte. Tests nehmen den eingebauten Beispieltisch, Fotos nur über die Umgebungsvariable `TESTFOTO`.
- Schwere Teile (Fahrphysik, Bilderkennung, Mehrspieler) darf Claude an einen Helfer auf Stufe Extra High geben, damit ist Noah einverstanden.

- Kein Boost, nicht zu arcadig (Noah, 27.12.): Man soll stolz sein, wenn man das Auto beherrscht. Nur selbst aufgestellte Pfeilfelder schieben noch an.
- Fahrgefühl seit v0.9: Drift einleiten mit Handbremse, Anbremsen oder Ausholen. Danach bestimmen Gas und Lenkung den Winkel: mehr Lenkung und mehr Gas = steiler, Gas weg = Reifen greifen, gegenlenken fängt ab oder legt um. Handbremse zu lange = Dreher. „Profi-Handling“ hilft deutlich weniger beim Gegenlenken (`deriveParams(stats, true)`), der andere Spieler bekommt die Einstellung über `p` in der Meldung `da`.
- Steuerung (v0.9): links Joystick, der unter dem Daumen erscheint, rechts Gas (weiter oben = mehr), Handbremse, Bremse. Selbst Gas geben. Bei fester Kamera zeigt der Stick, wohin das Auto soll, umstellbar auf links/rechts. Knöpfe verschiebbar, alles unter Pause. Dazu Tastatur und Gamepad.
- Während der Fahrt so wenig Anzeige wie möglich: Pause, Zeit, Neustart.
- Streckenlinien dezent: zwei dünne Linien mit weichem Schatten, kleine Pfeile, schmales Karoband. Das Foto ist die Hauptsache.
- Drift-Modus: Wer zuerst die Zielpunktzahl (3.000, 5.000 oder 10.000) hat, gewinnt. Nur auf Rundkursen. Allein zählt die Zeit bis zum Ziel, mit eigener Rangliste je Punktzahl.

## Aufbau
- `shared/parts.js` Formen aller Teile, `shared/car.js` Bauplan (JSON) → fertiges Auto, Autocode, fertige Autos. Neues Teil: Eintrag in der Liste plus Form in `parts.js`.
- `shared/pakete.js` Teilepakete als reine Daten (JSON): Karosserie, Anbauteile aus Bausteinen und fertige Autos. `parts.js` (`bricks`) und `car.js` hängen sie automatisch an den Katalog an. Noah lässt sie von Gemini nach `tools/gemini-anleitung.txt` entwerfen. Ablauf: JSON prüfen, in einer Kopie bauen und Bilder zeigen, Fehler korrigieren (oft Kipprichtung bei Auspuff und Spoiler, schwebende Spoiler, Endplatten, doppelte Namen), nach Noahs Ja als neuen Eintrag anhängen, vergebene ids und Namen in der Anleitung ergänzen und ihm die neue Anleitung schicken.
- `shared/physics.js` Fahrphysik, fester Takt und ohne Zufall (wichtig für zwei Handys). Reihenfolge je Schritt: `step` (Untergrund `car.surf ?? Tisch`), `collideCars`, `collide`, `collideTerrain`, `stepHeight`, `stepBody`, immer mit `DT`. Zeichnen mit `rotation.order = 'YXZ'`, z = `slopePitch` (Nase hoch), x = `slopeRoll` (linke Seite hoch). Haarnadeln brauchen rund 27 cm Breite. Prüfung: `node games/tischdrift/tools/tests/physik.mjs`.
- `shared/props.js` Gegenstände aus Bausteinen (JSON) → 3D-Form (`buildProp`) und Hindernis (`toPhysics`), Vorlagen in `PROPS`. Befahrbar sind Rampe, Schwungrampe, Dachkeil, Quader und Kuppel, alles andere und alles Gekippte ist ein festes Hindernis. Bausteine mit Unterkante über 2,3 cm lassen Autos darunter durch.
- `werkstatt/` hat drei Seiten: `index.html` mit `app.js` (Autos), `gegenstaende.html` mit `gegenstaende.js` (Gegenstände) und `strecken.html` mit `strecken.js` (Foto zu Strecke). Gemeinsam: `buehne.js` (Matte, Licht, Kamera), `fahren.js` (Tasten, Touch, Anzeige), `fahrt.js` (Kern jeder Fahrt), `stil.css`. Darauf bauen `testfahrt.js` (Testtisch) und `fotofahrt.js` (Rennen im Foto) auf. Speichert im Browser unter `tischdrift.garage`, `.entwurf`, `.regal`, `.gegenstand`, `.strecken`, `.strecke`, `.best`, Fotos in IndexedDB (`fotos.js`).
- Foto zu Strecke (v0.4), vier Schritte: Foto, Tisch, Dinge, Strecke.
  - `shared/foto.js` rechnet aus einem flachen Rechteck bekannter Größe (A4, Tastatur, ganzer Tisch) die Kameraposition aus. Daraus folgen Bildpunkt ↔ Tischpunkt, Standfläche und Höhe der Gegenstände und unsichtbare 3D-Körper, hinter denen Autos verschwinden. Alles im Spiel ist in „Spiel-Zentimetern“: echtes Maß mal `k` (7 geteilt durch die eingestellte Autogröße).
  - `shared/erkennung.js` findet Gegenstände direkt im Browser (MediaPipe, Dateien in `lib/erkennung`, rund 25 MB, werden erst beim ersten Erkennen geladen). MediaPipe bleibt auf 0.10.35: 1.5.0 nimmt das schnelle Modell nicht an und schickt Nutzungsstatistik an Google. Schwächen: weiße Tastatur oder Papier auf gemusterter Decke wird oft übersehen, stark Verdecktes verschmilzt, klares Glas wird nicht immer als Glas markiert, Dauer für das ganze Foto 10 bis 15 s. Der Weg über die Grafikkarte ist nur im Rechenzentrum ohne Grafikkarte geprüft, also ungetestet.
  - `shared/strecke.js`: Linie glätten, Ränder (weichen Hindernissen und Nachbarstücken aus), Engstellen, Streckenvorschlag, Runden zählen.
  - Karte als JSON (`normiere` in `strecken.js`), Punkte in Bildpunkten. Gespeichert und hochgeladen wird nur das bearbeitete Foto (neben dem Tisch unscharf, Pinsel, „Im Foto unkenntlich machen“), das Original bleibt als `roh-<id>` im Browser.
- Spiel (v0.6): `index.html` mit `spiel/spiel.js` (Auto und Strecke wählen, Raum, Ergebnis). Allein fahren oder per Code, Link oder QR-Code einladen, zwei Fahrer je Raum, Revanche und Spielstand.
  - `spiel/raum.js` ist die ganze Logik des Raums ohne Bild und Netz: wer da ist, gemeinsame Uhr, Start, Zeiten. Verlorene Nachrichten holt die Meldung `da` alle 4 s nach.
  - `spiel/leitung.js` ist der Live-Kanal (Supabase Realtime, Broadcast, eigener kleiner WebSocket-Client). Kontingent im Gratis-Tarif: 100 Nachrichten je Sekunde und 2 Mio. im Monat, gezählt wird Senden und Empfangen. Darum höchstens 10 Meldungen je Sekunde und Fahrer, zwei Rennen gleichzeitig gehen, mehr wird eng.
  - `spiel/gegner.js` zeigt das andere Auto: jede Meldung wird mit der Physik bis zur Gegenwart vorgespult. `spiel/duell.js` erweitert `fotofahrt.js` um Gegner, Startplätze, echte Rennzeit und Rempeln. Jedes Gerät bestimmt nur sein eigenes Auto.
  - Rangliste (v0.7): `spiel/rangliste.js`, Tabellen `td_strecken` (Code je geteilter Strecke) und `td_zeiten` (beste Zeit je Fahrer, Geist nur für die ersten 10). Jede Strecke hat je Rundenzahl und Fassung eine eigene Liste, die Kennung dafür rechnet `kennung()` in `werkstatt/bestzeit.js`. Ohne Konto zählt eine zufällige Gerätekennung. Prüfung: `node …/rangliste.mjs` und `NUR=zeitfahren python3 …/spiel.py`.
  - `FASSUNG` in `spiel/raum.js` hochzählen, wenn alte und neue Apps nicht mehr zusammen fahren können. Nach Änderungen an der Fahrphysik außerdem `PHYSIK` in `werkstatt/bestzeit.js` hochzählen: Bestzeiten und Ranglisten beginnen dann neu.
  - Drift-Modus (v0.8): `shared/driftpunkte.js` zählt die Punkte (offene Kette, Faktor ×1 bis ×3, Stoß oder Ausflug kostet nur die offenen). `karte.drift` ist die Zielpunktzahl, 0 = Rennen, sie wandert im Raum mit der Strecke zum Gast. `raum.sofort` beendet das Rennen, sobald der Erste am Ziel ist. Die Rangliste braucht dafür nichts Neues in der Datenbank, die Kennung enthält die Punktzahl. Prüfung: `node …/driftpunkte.mjs` und `NUR=drift python3 …/spiel.py`.
  - `werkstatt/steuerung.js` liest Joystick, Tasten, Tastatur und Gamepad, Einstellungen in `tischdrift.steuerung`. `werkstatt/fahren.js` ist Anzeige und Pausenmenü.
  - `shared/motor.js` rechnet Gang, Drehzahl, Begrenzer, Ladedruck und Knaller für Ohr und Auge (Sauger, Turbo, V8, Elektro), hat keinen Einfluss aufs Fahren. `klang.js` macht daraus Ton, `fahrt.js` (`laeuft`) Abgase und Flammen am Auspuff.
  - Ton (v0.8): `werkstatt/klang.js` berechnet Motor, Reifen, Stöße und Töne selbst, keine Tondateien. Knopf oben rechts schaltet ihn ab (`tischdrift.ton`). Qualm: `werkstatt/rauch.js`, alle Wolken in einem Zeichenaufruf. Gas im Countdown lässt die Reifen durchdrehen.
  - Eingebaute Strecken: `shared/strecken/eingebaut.js` und `tisch.jpg`, erzeugt von `tools/eingebaut.py` (gerenderter Tisch, kein echtes Foto). Mit ihnen geht das Einladen ohne Konto, mit eigenen Strecken braucht der Gastgeber ein Konto, der Gast nie.
  - `shared/karte.js` hat `normiere()`. Alles, was von anderen kommt (Strecke, Auto, Name), muss dort oder durch `normalize()` in `car.js`.
- Online speichern (v0.3): `werkstatt/speicher.js` gleicht Garage, Regal und das zuletzt Offene ab, die neuere Fassung gewinnt, bei der ersten Anmeldung bleiben gleichnamige Sachen beide erhalten. `werkstatt/konto.js` ist das Formular. Datenbank: Supabase-Projekt „Revier“, eigene Tabellen `td_*`, Quelltext `server/werkstatt.sql`. Der Browser erreicht nur `td_join`, `td_abgleich`, `td_foto`, `td_logout` (`td_sync` nur noch für alte offene Seiten). Fotos liegen in `td_photos` und verschwinden mit ihrer Strecke. Räume: Tabelle `td_raeume`, Funktionen `td_raum_*`, Raum gilt 12 Stunden. Prüfung mit zwei Geräten gegen die echte Datenbank: `python3 games/tischdrift/tools/tests/speicher.py`, danach das Testkonto „Zz Test …“ löschen.
- Ohne echte Datenbank testen: `tools/tests/datenbank.mjs` startet ein lokales Postgres mit `server/werkstatt.sql` (Anleitung in der Datei). Mit `DB=http://127.0.0.1:8765` laufen auch `speicher.py` und `strecken.py` dagegen, dann entstehen keine Testkonten.
- Zu zweit: `python3 …/spiel.py` (zwei Browser, lokale Datenbank, lokaler Live-Kanal), `node …/raum.mjs`, `node …/gegner.mjs`, `node …/raeume.mjs`.
- Strecken: `python3 games/tischdrift/tools/tests/strecken.py` (mit `KONTO="Name:PIN"` zusätzlich zwei Geräte gegen die echte Datenbank), `node …/strecke.mjs`, `node …/foto.mjs`, `python3 …/erkennung.py`.
- Android-App: `apps/tischdrift-android` (Capacitor, wie beim Angelspiel). Jeder Push auf `main` baut die APK: Release `tischdrift-latest`, Dateien `Tischdrift-v<Version>.apk` und `Tischdrift.apk`. Version kommt aus `shared/version.js`, das `tools/version.sh` mitschreibt. App-Besonderheiten im Spiel: `spiel/app.js` (Teilen, Update-Hinweis, Links `tischdrift://raum/CODE`), `window.zurueckTaste` für die Zurück-Taste. Links zwischen Seiten immer mit Dateinamen, die App kennt keine Ordner. Noah nach jedem Update die neue APK schicken.
- Springen: Prüfung mit `node games/tischdrift/tools/tests/spruenge.mjs`. Bedienung: `python3 games/tischdrift/tools/tests/werkstatt.py` (Playwright, Chrome).

## Offen
- Breite Radhäuser stehen an kurzen Fronten und Hecks etwas über (z. B. Breitbau oder Driftbalken an Kompakt und Steilheck).
- Mögliche Erweiterung, noch nicht beauftragt: Knopf „Paket einfügen“ in der Werkstatt.
- Rückmeldung von Noah zu Tempo, Steuerung und Kamera auf dem echten Handy abwarten.
- Ideen: Tastatur oder A4-Blatt automatisch als Maß erkennen, Abzeichen auf dem Tisch von selbst unkenntlich machen.
- Weitergabe an andere bisher nur per Code (TD1 für Autos, TG1 für Gegenstände).
- Konto löschen oder PIN vergessen: geht nur in Supabase, Projekt „Revier“, Tabelle `td_users`.
- Das neue Fahrgefühl (v0.9), Joystick, Lautstärke und Klang hat Noah noch nicht beurteilt. Der Ton ist nur gemessen, nicht gehört. Stellschrauben: `vMax`, `grip`, `slipHold`, `dreher`, `handbrakeDrag`, `driftWide` in `deriveParams`, Knallneigung in `motor.js`, Pegel in `klang.js`, Punkte je Sekunde in `driftpunkte.js`.
- Bekannt: Bei 1 von 3240 simulierten Fahrten blieb das schnellste Auto mit Boost auf der Schwungrampe abrupt stehen, Ursache offen. `spruenge.mjs` führt das als „bekannt“.
