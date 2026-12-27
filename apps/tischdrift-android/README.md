# Tischdrift als Android-App

Macht aus `games/tischdrift/` eine installierbare Android-App (APK) mit Spiel, Autowerkstatt und Strecken-Editor samt Kamera und Bilderkennung.
Gebaut wird automatisch auf GitHub bei jedem Push auf `main`, der das Spiel oder diesen Ordner ändert.

Direktlink, immer die neueste Fassung: `https://github.com/SoyandSoul/Soy-Soul/releases/download/tischdrift-latest/Tischdrift.apk`

## Auf dem Handy installieren

1. Die heruntergeladene APK öffnen (aus der Download-Benachrichtigung oder der App *Dateien*).
2. Beim ersten Mal fragt Android, ob diese App (z. B. **Chrome** oder **Dateien**) Apps installieren darf:
   **Einstellungen** → Schalter **„Aus dieser Quelle zulassen“** einschalten → zurück.
   (Falls die Frage nicht kommt: *Einstellungen → Apps → Spezieller App-Zugriff → Unbekannte Apps installieren*
   → Chrome bzw. Dateien → erlauben.)
3. **Installieren** tippen. Wenn Google Play Protect meldet, dass die App unbekannt ist:
   **Weitere Details → Trotzdem installieren**.
4. Das Spiel erscheint als **Tischdrift** mit dem grünen Auto-Icon.

**Updates:** Neue APK einfach genauso herunterladen und installieren – sie ersetzt die alte App,
deine **Autos und Strecken bleiben erhalten**. Die Versionsnummer steht unter *Einstellungen → Apps → Tischdrift*
(z. B. `1.0.12` = Build 12).

Autos und Strecken in der App sind getrennt vom Browser. Mit demselben Konto (Name und PIN) hast du sie überall.

## Technik

Aufbau wie `apps/angelspiel-android` (Capacitor, Projektordner `android/` entsteht bei jedem Bau neu).

- `scripts/prepare-www.mjs` kopiert das Spiel nach `www/` und prüft, dass kein Link auf einen Ordner zeigt.
- Beim Fahren stellt `native/AusrichtungPlugin.java` das Handy quer, sonst dreht es frei.
- `scripts/patch-android.mjs` setzt Drehung, Links `tischdrift://`, Kamera-Abfrage, Icons, Startbild und Signatur.
- `native/MainActivity.java`: Vollbild, Bildschirm bleibt an, Zurück-Taste geht erst ans Spiel (`window.zurueckTaste`), Einladungslinks. `native/TeilenPlugin.java`: Teilen-Menü.
- `resources/make_icons.py` zeichnet die Icons. `signing/debug.keystore` ist bewusst öffentlich und nur für die private Weitergabe gedacht.

Von Hand bauen (Node ab 24, JDK 21, Android SDK): `npm ci && node scripts/prepare-www.mjs && npx cap add android && node scripts/patch-android.mjs && npx cap sync android && cd android && ./gradlew assembleDebug`
