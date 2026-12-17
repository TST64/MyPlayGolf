# MyPlayGolf

Low-Poly-Golf im Browser. Ein Gerät ist der Bildschirm, ein Handy kann als Schläger verbunden werden (PeerJS).

## Spielen

Der Startbildschirm fragt nach der Rolle:

- **Ich bin der Bildschirm:** Platz wählen, dann öffnet sich die Lobby mit Code und Link (`?join=CODE`).
  Sobald Spieler da sind, startet „Runde starten“ das Spiel.
- **Ich bin Spieler:** Code und Namen eingeben, im Warteraum auf den Start warten. Dann ist das Handy der Schläger.
- **Allein spielen:** Platz wählen und direkt auf diesem Gerät spielen.

## Schlagauswertung

Nach jedem Schlag zeigt der Bildschirm (und das Handy des Spielers) eine kurze Auswertung:

- **Schwung** in Prozent des kalibrierten Vollschwungs; über 100 % wird als „zu kräftig“ markiert.
- **Länge:** wie weit der Ball vor oder hinter der Fahne liegt und welche Kraft mit diesem Schläger,
  dieser Richtung und diesem Wind richtig gewesen wäre (vorausberechnet). Reicht der Schläger nicht, steht das dabei.
- **Seite:** Abstand zur Linie Abschlagpunkt–Fahne, aufgeteilt in Wind, Zielrichtung und Gelände.

## Sensor-Rohwerte (Schwung-Labor)

Sobald der Handyschwung eingeschaltet ist, gibt es den Knopf „Sensor-Rohwerte“. Jeder Schwung wird aufgezeichnet
(Drehraten α, β, γ in °/s) und als Diagramm gezeigt, mit Abschwung, Spitze, Hauptachse und der Drehung je Achse
im Abschwung. Der Kalibrierschwung dient als Vergleich. „Daten kopieren“ legt die letzten Schwünge als JSON in die
Zwischenablage. Die Werte beeinflussen das Spiel noch nicht; sie sollen zeigen, ob sich eine schiefe Schlagfläche erkennen lässt.

## Mehrere Spieler

Jedes Handy ist ein eigener Spieler mit eigenem Ball. Wer am weitesten von der Fahne entfernt liegt, schlägt als Nächstes.
Spieler können auch während der Runde dazukommen. Ein Handy, das die Verbindung verliert, landet wieder auf
„Mitspielen“ und bekommt nach „Verbinden“ seinen Ball zurück (die Spieler-ID bleibt im Handy gespeichert).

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
| `js/ui/screens.js` | Startbildschirm, Platzwahl, Lobby, Beitreten, Warteraum |
| `js/world/index.js` | Welt für einen Platz aufbauen, beim Platzwechsel die alte entfernen |
| `js/world/terrain.js` | Bodennetz aus `course.height` und `course.surface` |
| `js/world/scenery.js` | Bausteine (Bäume, Büsche, Wasser, Pfähle, Berge), Wolken, Vogel, Fahne |

## Neuen Platz hinzufügen

1. Datei `js/courses/meinplatz.js` anlegen, die ein Objekt wie in `testplatz.js` exportiert
   (`id`, `name`, `seed`, `ground`, `holes`, `height`, `surface`, `isOut`, `decorate`).
2. In `js/courses/index.js` importieren und in `COURSES` eintragen.
| `js/golfer.js` | Golfer-Figur und Animationen |
| `js/players.js` | Spielerliste (Ball, Farbe, Schläge, Verbindung), wer als Nächstes dran ist |
| `js/physics.js` | Ballphysik ohne Grafik: Abschlag, Flug, Rollen; `simulate()` rechnet einen Schlag voraus |
| `js/feedback.js` | Auswertung nach jedem Schlag: Schwung, Länge, richtige Kraft, seitliche Abweichung |
| `js/game.js` | Schlag, Physik, Strafschläge, Einlochen, Spielerwechsel, neue Runde |
| `js/clubs.js` | Schläger und Schlägerwahl |
| `js/hud.js` | Anzeige und Meldungen |
| `js/swinglab.js` | Schwung-Labor: Sensor-Aufzeichnung, Kennzahlen, Diagramm, Export |
| `js/input.js` | Schlagknopf, Zielen, Handysensor, Kalibrierung |
| `js/audio.js` | Geräusche |
| `js/net.js` | Verbindung Bildschirm und Handys, Nachrichtenprotokoll (oben in der Datei beschrieben) |
| `js/wind.js` | Wind |
