# Revier

Jeder Weg wird ein 15 m breiter Streifen in der eigenen Farbe. Wer eine Runde schließt, bekommt alles darin. Kommt jemand anderes, wechselt das Gebiet den Besitzer.
Am Monatsende gewinnt, wer am meisten hält.

- **Spiel:** `games/revier/` (Browser) und Android-App (`Revier.apk`, siehe `apps/revier-android/`)
- **Admin:** `games/revier/admin/`

Das Spiel ist mit dem Supabase-Projekt „Revier“ (Frankfurt) verbunden. Ohne Eintrag in `shared/config.js` läuft alles im
**Demo-Modus** mit simulierten Mitspielern, nur im eigenen Browser.

**Gruppencode und Admin-Schlüssel nachschauen:** Supabase, Projekt „Revier“, Table Editor, Tabelle `revier_config`, Spalten `invite` und `admin_key`.

## Online schalten (einmalig, kostenlos)

1. Auf supabase.com ein Konto anlegen und ein neues Projekt erstellen. Region: **Frankfurt (eu-central-1)**.
2. Links **SQL Editor** öffnen, den kompletten Inhalt von `server/revier.sql` einfügen, **Run** drücken.
   Unten stehen danach **gruppencode** (für die Freunde) und **admin_schluessel** (nur für dich). Beide notieren.
3. In den Projekteinstellungen die **Project URL** und den **Publishable Key** (oder den älteren „anon“ Key) kopieren
   und in `shared/config.js` bei `SERVER` eintragen. Diese beiden dürfen öffentlich sein.
   Den **Secret Key / service_role** niemals eintragen oder weitergeben.
4. Nach dem Push auf `main` baut GitHub die App neu. Diese APK bekommen die Freunde, dazu den Gruppencode.

Nach einem Update von `revier.sql` das Skript einfach noch einmal ausführen, der Spielstand bleibt.
Der kostenlose Tarif pausiert Projekte, die eine Woche lang niemand nutzt; im Supabase-Dashboard lässt sich das Projekt wieder starten.

## Regeln

- Eine Runde ist zu, sobald man die eigene Spur kreuzt oder ihr auf 25 m nahe kommt. Sie darf bis zu 24 Stunden offen bleiben.
- Jede Strecke zählt als Streifen (Breite im Admin einstellbar), auch hin und zurück und mit jedem Verkehrsmittel. Jeder Spieler entscheidet selbst, ob seine Strecken zählen und damit sichtbar sind.
- Runden zählen ab 500 m² (einstellbar).
- Gewertet wird nur innerhalb des Spielfelds, voreingestellt ist die Stadtgrenze Frankfurt.
- Prozent groß: Anteil an allem, was erobert ist. Prozent klein: Anteil am Spielfeld.
- Tempogrenze, größte Fläche pro Runde und Monatswechsel stellt man im Admin ein.

## Datenschutz

Übertragen wird der Umriss fertiger Runden und, wenn man will, ein Profilbild. Wer „Strecken zählen“ einschaltet, überträgt zusätzlich seine Wege in Stücken von etwa 400 m; Mitspieler sehen damit, wo man unterwegs war. Die App fragt das einmal ab. Das Bild wird vorher auf dem Gerät auf 192 × 192 Pixel verkleinert, Aufnahmeort und andere Bilddaten gehen dabei verloren.
Lesen kann den Spielstand nur, wer mit Gruppencode angemeldet ist.

## Technik

| Datei | Aufgabe |
| --- | --- |
| `shared/trail.js` | Rundenerkennung im Browser, identisch mit `LoopEngine.java` in der App (`parity-test.mjs` vergleicht) |
| `shared/demo.js`, `shared/geo.js` | Demo-Server im Browser (Clipper) |
| `shared/social.js` | Spielerkarte, Statistik, Abzeichen, Profilbild, „Seit dem letzten Mal“ |
| `shared/districts-frankfurt.js` | Grenzen der 46 Stadtteile |
| `server/revier.sql` | echter Server: PostGIS-Funktionen `revier_join`, `_sync`, `_claim`, `_avatar`, `_since`, `_spot`, `_admin` |
| `shared/backend.js` | wählt Demo oder Supabase, gleicht alle 4 Sekunden nur Änderungen ab |
| `shared/map.js`, `shared/tracker.js` | Karte; Aufzeichnung im Browser bzw. Brücke zum nativen Dienst |
| `tests/server.mjs` | Test-Server (PostGIS), `.github/workflows/revier-test.yml` testet die App im Emulator |

Karte: OpenFreeMap, © OpenStreetMap-Mitwirkende. MapLibre GL (BSD-3), Clipper (Boost License).
