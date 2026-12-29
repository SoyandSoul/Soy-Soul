# Herkunft der Klänge

`klang.wav` enthält Schleifen aus echten Aufnahmen, alle von freesound.org und dort als gemeinfrei (CC0 1.0) freigegeben. Bearbeitet mit `tools/ton/bau.py`: auf feste Drehzahl gezogen, nahtlos geschlossen, Lautheit angeglichen.

| Verwendung | Aufnahme | Urheber |
| --- | --- | --- |
| Vierzylinder Turbo, Rennvierzylinder, V8 | Rally Car Takeoff (814880), Bergrennen Noosa 2026 | monte32 |
| Fünf- und Sechszylinder | Import car revs on Chassis Dyno with Turbo (496171) | editboy23 |
| Alter Vierzylinder | Ignition Starting and Engine Rev on a Vintage Race Car (472610) | siehe Seite der Aufnahme |
| Leerlauf und Schubbetrieb | WRX - Exhaust sounds (273334) | ulose2piranha |
| Bremsen auf Schotter | S016_Brake_Gravel_Mono (385934) | Pól |
| Blech, Stein, Kunststoff | S021 (385937), S020 (385938), S022 (385940) | Pól |

Das Rollgeräusch der Reifen wird seit v0.15.2 im Spiel berechnet und braucht keine Aufnahme.

`stimme.mp3` und `stimme.json` sind die Ansagen des Beifahrers, seit v0.7. Gesprochen von einem Rechner mit der Stimme **Thorsten** (Thorsten Müller, Thorsten-Voice, Datensatz und Modell gemeinfrei nach CC0) und dem Programm Piper, gebaut mit `tools/ton/stimme.py`. Das Skript hebt den Sprachbereich an, gleicht die Lautheit an und lässt jeden Satz von einer Spracherkennung gegenhören. Piper und die Erkennung werden nur zum Bauen gebraucht und liegen nicht im Spiel.
