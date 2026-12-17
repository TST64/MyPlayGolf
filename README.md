# MyPlayGolf

Low-Poly-Golf im Browser. Ein Gerät ist der Bildschirm, ein Handy kann als Schläger verbunden werden (PeerJS).

## Mehrere Spieler

Ein Gerät tippt auf „Handy verbinden“ und wird zum Bildschirm. Jedes Handy gibt den Code und einen Namen ein
und ist damit ein eigener Spieler mit eigenem Ball. Wer am weitesten von der Fahne entfernt liegt, schlägt als Nächstes.
Spieler können jederzeit dazukommen. Ein Handy, das die Verbindung verliert, bekommt nach „Neu laden“ und erneutem
Verbinden seinen Ball zurück (die Spieler-ID bleibt im Handy gespeichert).

## Lokal starten

Die Seite nutzt ES-Module und muss deshalb über einen Webserver laufen (nicht per Doppelklick als `file://`):

```
python -m http.server 8080
```

Dann http://localhost:8080 öffnen.

## Aufbau

| Datei | Inhalt |
|---|---|
| `index.html` | Grundgerüst, Bedienelemente, Import von three.js |
| `css/style.css` | Gestaltung |
| `js/main.js` | Einstieg und Bildschleife (Kamera, Wind, Vogel, Bäume ausblenden) |
| `js/state.js` | Gemeinsamer Spielzustand `S`, `send()` |
| `js/util.js` | Kleine Helfer (`$`, Abstand `d`) |
| `js/scene.js` | three.js-Szene, Kamera, Renderer, Licht, `mesh()` |
| `js/courses/index.js` | Platzliste, aktiver Platz und Loch, Beschreibung der Platz-Schnittstelle |
| `js/courses/testplatz.js` | Testplatz: Höhe, Untergrund, Loch, Grenzen, Dekoration |
| `js/world/terrain.js` | Bodennetz aus `course.height` und `course.surface` |
| `js/world/scenery.js` | Bausteine (Bäume, Büsche, Wasser, Pfähle, Berge), Wolken, Vogel, Fahne |

## Neuen Platz hinzufügen

1. Datei `js/courses/meinplatz.js` anlegen, die ein Objekt wie in `testplatz.js` exportiert
   (`id`, `name`, `seed`, `ground`, `holes`, `height`, `surface`, `isOut`, `decorate`).
2. In `js/courses/index.js` importieren und in `COURSES` eintragen.
| `js/golfer.js` | Golfer-Figur und Animationen |
| `js/players.js` | Spielerliste (Ball, Farbe, Schläge, Verbindung), wer als Nächstes dran ist |
| `js/game.js` | Schlag, Physik, Strafschläge, Einlochen, Spielerwechsel, neue Runde |
| `js/clubs.js` | Schläger und Schlägerwahl |
| `js/hud.js` | Anzeige und Meldungen |
| `js/input.js` | Schlagknopf, Zielen, Handysensor, Kalibrierung |
| `js/audio.js` | Geräusche |
| `js/net.js` | Verbindung Bildschirm und Handys, Nachrichtenprotokoll (oben in der Datei beschrieben) |
| `js/wind.js` | Wind |
