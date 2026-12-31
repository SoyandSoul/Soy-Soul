# Angelspiel als Android-App

Dieser Ordner macht aus dem Browser-Spiel (`games/angelspiel/`) eine installierbare Android-App (APK).
Gebaut wird automatisch auf GitHub – Android Studio braucht man nicht.

Die App enthält das komplette Spiel inklusive three.js und Schrift, läuft also auch **ohne Internet**.
Mit Internet holt sie beim Start die neuesten Maps und die Gestaltung von der Website.
Der Map-Editor ist nicht dabei (der ist für den PC gedacht).

## APK herunterladen

1. Auf GitHub das Repository **SoyandSoul/Soy-Soul** öffnen.
2. Rechts (am Handy weiter unten) auf **Releases** tippen.
3. Den Eintrag **„Angelspiel für Android“** (Tag `angelspiel-latest`) öffnen.
4. Unten bei **Assets** auf **Angelspiel-v….apk** tippen (die Nummer ist die Version; `Angelspiel.apk` ist dieselbe Datei für den festen Link).

Direktlink (immer die neueste Version):
`https://github.com/SoyandSoul/Soy-Soul/releases/download/angelspiel-latest/Angelspiel.apk`

Chrome warnt beim Herunterladen eventuell, dass die Datei schädlich sein könnte – das kommt bei jeder APK
außerhalb des Play Stores. „Trotzdem herunterladen“ wählen.

## Auf dem Handy installieren

1. Die heruntergeladene APK öffnen (aus der Download-Benachrichtigung oder der App *Dateien*).
2. Beim ersten Mal fragt Android, ob diese App (z. B. **Chrome** oder **Dateien**) Apps installieren darf:
   **Einstellungen** → Schalter **„Aus dieser Quelle zulassen“** einschalten → zurück.
   (Falls die Frage nicht kommt: *Einstellungen → Apps → Spezieller App-Zugriff → Unbekannte Apps installieren*
   → Chrome bzw. Dateien → erlauben.)
3. **Installieren** tippen. Wenn Google Play Protect meldet, dass die App unbekannt ist:
   **Weitere Details → Trotzdem installieren**.
4. Das Spiel erscheint als **Angelspiel** mit dem orangen Fisch-Icon.

**Updates:** Neue APK einfach genauso herunterladen und installieren – sie ersetzt die alte App,
der **Spielstand bleibt erhalten**. Die Versionsnummer steht unter *Einstellungen → Apps → Angelspiel*
(z. B. `1.0.12` = Build 12).

Der Spielstand der App ist getrennt vom Spielstand im Browser.

## Wann wird eine neue Version gebaut?

- **Automatisch** bei jedem Push auf `main`, der etwas in `games/angelspiel/` oder in diesem Ordner ändert.
  Nach etwa 5–10 Minuten liegt die neue `Angelspiel.apk` im Release `angelspiel-latest`.
- **Von Hand:** Auf GitHub **Actions** öffnen → links **„Angelspiel APK“** wählen → rechts
  **„Run workflow“** → Branch `main` lassen → grünen Button **„Run workflow“** drücken.

Den Fortschritt sieht man unter **Actions**: gelber Kreis = läuft, grüner Haken = fertig, rotes X = Fehler.
Die APK hängt außerdem 30 Tage lang direkt am jeweiligen Lauf (unten bei *Artifacts*).

## Was die App anders macht als die Website

- Vollbild (Status- und Navigationsleiste ausgeblendet; Wischen vom Rand blendet sie kurz ein).
- Hoch- und Querformat, folgt der Einstellung „Automatisch drehen“.
- Der Button oben links zurück zur Website und der Link zum Map-Editor führen in der App nirgendwohin;
  am `<body>` hängt in der App die Klasse `in-app`, damit das Spiel sie ausblenden kann.

---

## Technik (für Claude bzw. Entwickler)

Capacitor 9 (WebView-Hülle). Der Android-Projektordner `android/` wird **bei jedem Build neu erzeugt**
und ist nicht eingecheckt; alle Anpassungen passieren per Skript.

| Datei/Ordner | Zweck |
|---|---|
| `package.json`, `package-lock.json` | Capacitor-Versionen (fest über die Lock-Datei) |
| `capacitor.config.json` | App-ID `de.soyandsoul.angelspiel`, Name, Vollbild-Einstellung |
| `scripts/prepare-www.mjs` | kopiert `games/angelspiel` (ohne `editor/`, `tools/`) nach `www/`, Schrift nach `www/assets/fonts/`, biegt Pfade in `index.html` um, setzt `body.in-app` |
| `scripts/patch-android.mjs` | nach `cap add android`: Drehung `fullUser`, Vibration, Vollbild-`MainActivity`, Icons, dunkler Startbildschirm, fester Signatur-Schlüssel |
| `native/MainActivity.java` | Vollbild-Activity, wird ins erzeugte Projekt kopiert |
| `resources/` | App-Icons und Splash-Icon (PNG), erzeugt mit `resources/make_icons.py` |
| `signing/debug.keystore` | fester Debug-Schlüssel (Passwort `android`), damit Updates sich über die alte App installieren lassen |
| `../../.github/workflows/angelspiel-apk.yml` | der GitHub-Build |

Lokal bauen (Node ≥ 24, JDK 21, Android SDK):

```sh
cd apps/angelspiel-android
npm ci
node scripts/prepare-www.mjs
npx cap add android
node scripts/patch-android.mjs
npx cap sync android
cd android && ./gradlew assembleDebug   # → app/build/outputs/apk/debug/app-debug.apk
```

Der Debug-Schlüssel ist bewusst öffentlich und nur für die private Installation gedacht.
Für den Play Store bräuchte es einen eigenen, geheimen Release-Schlüssel (als GitHub-Secret).

## Admin-App

Der Testmodus steckt nur in einer zweiten App, „Angelspiel Admin“ (blaues Symbol, eigene Kennung, eigener Spielstand, läuft neben der normalen App). Der Workflow baut sie nach der normalen App und legt sie im Release `angelspiel-admin` ab. Von Hand: `node scripts/prepare-www.mjs --admin && node scripts/make-admin.mjs && npx cap sync android`, danach wie gewohnt bauen.
