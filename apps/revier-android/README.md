# Revier für Android

Capacitor-Hülle um `games/revier/` mit eigenem Standortdienst (`native/TrackService.java`), der auch bei geschlossener App aufzeichnet.

**Download (immer die neueste Version):**
`https://github.com/SoyandSoul/Soy-Soul/releases/download/revier-latest/Revier.apk`

Gebaut wird automatisch auf GitHub bei jedem Push auf `main`, der `games/revier/` oder diesen Ordner ändert.
Eine neue APK installiert sich über die alte, Anmeldung und offene Spur bleiben erhalten.

In der App unter **Mehr** alle vier Punkte erlauben: Standort, Hinweis, „Immer zulassen“, Akku nicht einschränken.
Samsung und Xiaomi beenden Apps besonders gern; dort zusätzlich in den Akku-Einstellungen des Handys „Nicht eingeschränkt“ wählen.

Akku: Bei Stillstand (4 Minuten) prüft die App nur noch grob einmal pro Minute, der Bewegungssensor weckt sie beim Losgehen.
