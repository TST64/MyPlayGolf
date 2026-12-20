# MyPlayGolf

Low-Poly-Golf im Browser. Ein Gerät ist der Bildschirm, Handys werden als Schläger verbunden (PeerJS).

## Spielen

Der Startbildschirm fragt nach der Rolle:

- **Ich bin der Bildschirm:** Platz wählen, dann öffnet sich die Lobby mit Code, Link (`?join=CODE`) und QR-Code.
  Sobald Spieler da sind, startet „Runde starten“ das Spiel.
- **Ich bin Spieler:** QR-Code scannen oder Code und Namen eingeben, im Warteraum auf den Start warten.
  Dann ist das Handy der Schläger.
- **Allein spielen:** Platz wählen und direkt auf diesem Gerät spielen.

Im Spiel öffnet „☰ Menü“ (unten links am Bildschirm) die Punkte Weiterspielen, Runde neu starten
(wieder ab Loch 1, Scorecard leer) und Spiel beenden. Beim Beenden kehren alle zum Hauptmenü zurück;
die Handys landen im Beitreten-Bildschirm und können mit demselben Code wieder einsteigen.
„Bahn ansehen“ im Menü startet einen Überflug: Die Kamera fliegt vom Abschlag die Bahn entlang zum Grün und kreist
einmal ums Loch (Tippen beendet ihn). Unter „Einstellungen: Anzeige“ lässt er sich zu Beginn jeder Bahn einschalten,
dort gibt es auch die Bildraten-Anzeige.
Bei Plätzen mit 18 Bahnen fragt die Platzwahl, was gespielt wird: alle 18 Bahnen (nur diese zählen für die Bestenliste),
die vorderen oder hinteren Neun oder eine einzelne Bahn. „Runde neu starten“ beginnt wieder mit der ersten gewählten Bahn.
Max-Score (Menü → Einstellungen: Max-Score, Standard Par + 3): Wer die Grenze erreicht, nimmt auf, die Bahn zählt dann mit
dieser Schlagzahl. Wählbar sind ohne Grenze, Par + 2, Par + 3, Par + 4 und Doppel-Par.
„Platz überfliegen“ (im Menü oder in der Platzwahl „✈ Überfliegen“ bei echten Plätzen) zeigt den ganzen Platz auf einmal,
vereinfacht: Der Rundflug fliegt Bahn 1 bis 18 ab, „Frei fliegen“ lässt sich mit dem Finger steuern (ziehen verschiebt,
zwei Finger zoomen und drehen; Maus: ziehen, rechte Taste dreht, Rad zoomt; Tasten W A S D, Q E, R F).

## Mondlandung (Spielmodus)

„Mondlandung“ auf dem Startbildschirm: Der Astronaut springt aus der Raumkapsel, das Golfbag auf dem Rücken ist die
Rakete. Neigen (Steuerkreuz, Pfeiltasten/WASD oder „Neigen mit dem Gerät“) lenkt, Schub (Knopf oder Leertaste) bremst
den Fall gegen die Mondschwerkraft. Ziel ist der gelbe Ring am Grün von Loch 1 der Mondbasis. Gültig ist eine Landung
mit höchstens 2 m/s Sinken, 1,5 m/s seitlich und 12° Neigung; die Anzeige wird grün, wenn ein Wert passt. Punkte gibt
es für Nähe zum Ziel, übrigen Treibstoff und weiches Aufsetzen; der Rekord bleibt auf dem Gerät.

## Plätze

- **Übungsloch:** ein Par 3 über 135 m mit Teich, Bunker und Wassergraben.
- **Testplatz, 9 Loch:** Par 35, gut 3,2 km. Gerade Par 4, Doglegs links und rechts, Par 3 über Wasser,
  Par 5 mit Graben, ein erhöhter Abschlag. Rot-weiße Zielpfosten markieren die Knicke.
- **Bremer Schweiz:** echter 18-Loch-Platz bei Bremen nach Luftbild und Höhendaten (Par 72)
  (siehe unten). Die Daten werden erst beim Auswählen geladen.
- **Mondbasis:** 3 Löcher, Par 12. Ein Sechstel der Erdschwerkraft und kein Wind, der Ball fliegt etwa sechsmal so weit.
  Grau-silberner Boden mit Kratern und Felsen, Sternenhimmel, die Erde am Horizont, der Golfer im Raumanzug.
  Alte Raumkapseln und zerbrochene Satelliten liegen als Hindernisse am Fairway, ab und zu zieht eine Sternschnuppe vorbei.
  Flüge laufen dreimal so schnell ab, sonst dauert ein Wedge-Schlag fast 25 Sekunden.

**Wasser:** Ein Ball im Wasser kostet einen Strafschlag. Das Spiel sucht in der Flugbahn den Punkt, an dem der Ball
zuletzt ins Wasser gekreuzt ist, und droppt nach Regel 17: bei roten Pfählen innerhalb von zwei Schlägerlängen davon,
nicht näher zur Fahne; bei gelben Pfählen hinter dem Wasser auf der Linie Fahne–Kreuzungspunkt. Ist die letzte Stelle
günstiger (oder kein Kreuzungspunkt zu finden), geht es von dort weiter. Ein weißer Ring zeigt den Drop bis zum
nächsten Schlag. Aus bleibt Schlag und Distanz.

Der Abschlag ist eine hellere Fläche mit zwei roten Abschlagmarken. Baumkronen bremsen den Ball, große Felsen
werfen ihn zurück. Das Spiel schlägt zu jedem Schlag einen Schläger vor: den kürzesten, der das Ziel
(Fahne bzw. Knick der Bahn) mit voller Kraft erreicht.

## Scorecard (Leaderboard)

Die Scorecard ist eine Anzeigetafel im Stil von Augusta: dunkelgrün mit weißen Schildern, die Spieler nach Ergebnis
sortiert, unter Par in Rot, Par (E) und darüber in Grün (Kreis = Birdie, Doppelkreis = Eagle, Rahmen = Bogey,
Doppelrahmen = Doppel-Bogey oder mehr). Darunter steht die Platz-Bestenliste („All-Time Best“): die zehn besten
vollständigen Runden je Platz, gespeichert auf dem Gerät, das rechnet. Der Rekord steht auch in der Platzwahl.
Nach jedem Loch erscheint sie am Bildschirm und auf allen Handys; dazwischen öffnet der Knopf „Scorecard“ sie.
Der rote Knopf führt zum nächsten Loch, nach dem letzten Loch zu einer neuen Runde. Am nächsten Loch beginnt,
wer am letzten am besten war.

## Schlagauswertung

Nach jedem Schlag zeigt der Bildschirm (und das Handy des Spielers) eine kurze Auswertung:

- **Schwung** in Prozent des kalibrierten Vollschwungs.
- **Länge:** wie weit der Ball vor oder hinter dem Ziel liegt und welche Kraft mit diesem Schläger,
  dieser Richtung und diesem Wind richtig gewesen wäre (vorausberechnet). Ist das Ziel außer Reichweite,
  steht dort die Weite und was mit voller Kraft möglich gewesen wäre.
- **Seite:** Abstand zur Linie Abschlagpunkt–Ziel, aufgeteilt in Wind, Zielrichtung, Überschwung und Gelände.

Ziel ist die Fahne, bei Doglegs vor dem Knick der Knick der Bahn.

**Überschwung:** Ein Schwung über 100 % kostet Kontrolle. Was über 100 % liegt, wird abgezogen (115 % wirkt wie 85 %),
und der Ball wird seitlich verzogen, um gut 0,2° je Prozentpunkt über 100 (bei 115 % etwa 3°), höchstens gut 11°.
Die Seite ist zufällig, solange der Sensor die Schlagfläche noch nicht erkennt.

**Putten:** Ein Putt ist ein kurzer, sanfter Schwung. Beim Putter zählt der Handyschwung deshalb doppelt
(ein halber Vollschwung ist volle Putterkraft). Überschwung gibt es beim Putter nicht. Liegt der Ball auf dem
Grün, ist nur der Putter erlaubt.

**Schlagweiten:** Die Weite wächst im Verhältnis zur Kraft (70 % Schwung ergeben etwa 70 % der vollen Weite).
Im Menü unter „Einstellungen: Schlagweiten“ steht, wie weit der Driver mit vollem Schwung und der Putter mit
voller Kraft rollen (auf flachem Boden ohne Wind, Standard 220 m und 30 m); die übrigen Schläger richten sich nach
dem Driver in fester Reihenfolge (bei 220 m: Eisen 4 185 m, Holz 5 178 m, Eisen 5 169 m, Eisen 7 147 m,
Pitching Wedge 112 m, Sand Wedge 88 m). Die Werte bleiben auf dem Gerät gespeichert, das rechnet (Bildschirm bzw.
beim Alleinspielen).

**Ballflug:** Luftwiderstand und Rückdrall (Auftrieb) formen die Flugbahn; der Ball startet flacher, als der Schläger
geneigt ist, und landet steil. Der Driver fliegt gut 200 m und rollt auf dem Fairway gut 20 m aus, Eisen etwa 15 m,
Wedges unter 10 m. Aus dem Rough kommt der Ball etwa 17 % weniger weit, aus dem Sand etwa 36 %; das Rough bremst auch das Ausrollen.
Auf dem Mond gibt es keine Luft: dort wird eigens kalibriert, in derselben Reihenfolge, etwa 4,5-mal so weit.

## Grün und Putten

Auf dem Grün bremst der rollende Ball wie auf einem echten Grün (gut 0,6 m/s²), das Gefälle wirkt mit 5/7 der
Schwerkraft: Putts brechen sichtbar und laufen bergab länger. Ein gelandeter Ball mit Rückdrall rutscht noch ein Stück
(PW rollt etwa 9 m, SW etwa 7 m aus). Gestrichelte Höhenlinien auf dem Grün zeigen die Neigung (eng = steil). Das Loch
ist ein Becher mit 18 cm Radius (passend zum vergrößerten Ball): der Ball fällt nur, wenn sein Mittelpunkt über dem Loch
ist und er langsamer als 1,7 m/s rollt, sonst läuft er darüber und wird abgelenkt. Mit Handyschwung zählt beim Putten
vor allem die Ausholweite (40° = volle Kraft) und zu 30 % das Tempo. Bei echten Plätzen ist die Grundneigung eines
Grüns auf 2,5 % begrenzt; Wellen, Kuppen und Mulden aus dem Editor kommen dazu.

## Bedienung am Handy

Unter dem Schlagknopf liegen zwei große Zieltasten (kurz tippen dreht fein, gehalten wird es nach einer halben Sekunde
schneller) und der Stand zum Ball: links steht der Golfer weiter zum Ziel hin, der Ball fliegt flacher; rechts höher
(wirksamer Loft ±6°, gilt für den nächsten Schlag). „☰ Optionen“ öffnet Scorecard, Handyschwung, Kalibrieren,
Slice/Draw einlernen, Sensor-Rohwerte und Hauptmenü. Einen Schlag bricht man ab, indem man den Schlagknopf 3 Sekunden
ruhig gedrückt hält (das Handy vibriert zur Bestätigung).

## Schwungmessung

Mit Handyschwung zählt die höchste Drehrate des Schwungs (ungeglättet, in °/s) im Verhältnis zum Kalibrierschwung.
Wer den Knopf mitten im Abschwung loslässt, ist meist noch nicht am schnellsten. Darum misst das Spiel nach dem
Loslassen weiter, bis die Drehrate unter 70 % der Spitze fällt, höchstens 350 ms. Erst dann wird geschlagen.
Kalibrierungen aus älteren Versionen (geglättet) werden umgerechnet; neu kalibrieren ist genauer.

## Slice und Draw (Schlagfläche)

Mit Handyschwung zählt, ob die Schlagfläche im Treffmoment offen oder geschlossen ist. Das Handy summiert die Drehung
vom Drücken des Knopfs (Ansprechposition) bis zur höchsten Drehrate (Treffmoment) auf; der Anteil um die Längsachse
ist die Verdrehung der Schlagfläche (`js/face.js`). Jedes Handy lernt das einmal ein: „Slice/Draw einlernen“, dann
drei gerade Schwünge (Nullpunkt und Streuung als Totzone) und ein Schwung mit bewusst offener Schlagfläche (Drehrichtung).
Lernschwünge schlagen nicht. Ein offener Schlag startet rechts und dreht in der Luft weiter nach rechts (Slice), ein
geschlossener nach links (Draw): bei 10° mit dem Eisen 7 gut 30 m. Auf dem Mond gibt es ohne Luft keine Kurve.
Die Wirkung (aus, leicht, normal, stark) steht im Menü unter „Einstellungen: Slice und Draw“. Die Schwungbahn
(außen-innen, innen-außen) wird noch nicht gemessen; der Überschwung verzieht in Richtung der Schlagfläche.

## Sensor-Rohwerte (Schwung-Labor)

Sobald der Handyschwung eingeschaltet ist, gibt es den Knopf „Sensor-Rohwerte“. Jeder Schwung wird aufgezeichnet
(Drehraten α, β, γ in °/s) und als Diagramm gezeigt, mit Abschwung, Spitze, dem Moment des Loslassens („los“),
Hauptachse und der Drehung je Achse im Abschwung. Der Kalibrierschwung dient als Vergleich. „Daten kopieren“ legt die letzten Schwünge als JSON in die
Zwischenablage. Die Werte beeinflussen das Spiel noch nicht; sie sollen zeigen, ob sich eine schiefe Schlagfläche erkennen lässt.

## Mehrere Spieler

Jedes Handy ist ein eigener Spieler mit eigenem Ball. Wer am weitesten von der Fahne entfernt liegt, schlägt als Nächstes.
Spieler können auch während der Runde dazukommen. Ein Handy, das die Verbindung verliert, landet wieder auf
„Mitspielen“ und bekommt nach „Verbinden“ seinen Ball zurück (die Spieler-ID bleibt im Handy gespeichert).

## Unterwegs spielen

Die Geräte brauchen kein gemeinsames WLAN, nur Internet: PeerJS vermittelt die Verbindung, danach laufen die Daten
möglichst direkt. Lobby und Warteraum zeigen den Weg (direkt im selben Netz, direkt über das Internet oder umgeleitet).
Klappt es nicht (Hotel-WLANs schirmen Geräte oft voneinander ab), hilft ein Handy-Hotspot oder ein eigener
TURN-Server: Startbildschirm, „Verbindung“, Adresse, Name und Passwort eintragen (bleibt auf dem Gerät gespeichert).
Über https (GitHub Pages) lässt sich das Spiel als App installieren; `sw.js` hält die Dateien vor, damit es auch bei
schlechtem Netz startet. Eigene Dateien kommen immer zuerst frisch aus dem Netz.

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
| `js/main.js` | Einstieg und Bildschleife (Kamera, Wind, Wolken, Vogel, Bäume ausblenden, Schatten) |
| `js/state.js` | Gemeinsamer Spielzustand `S`, `send()` |
| `js/util.js` | Kleine Helfer (`$`, Abstand `d`, Zufall mit Startwert) |
| `js/scene.js` | three.js-Szene, Kamera, Renderer, Licht und Schatten, `mesh()`, `applyTheme()` |
| `js/courses/index.js` | Platzliste, aktiver Platz und aktives Loch, Erd-Thema, Platz-Schnittstelle, `target()` |
| `js/courses/builder.js` | Lochbaukasten: aus Mittellinie, Fairway, Grün, Bunkern, Wasser und Kratern ein Loch bauen |
| `js/courses/testplatz.js` | Übungsloch, von Hand gebaut |
| `js/courses/neunloch.js` | Testplatz mit 9 Löchern |
| `js/courses/mond.js` | Mondbasis mit eigenem Thema (Schwerkraft, Farben, Himmel) |
| `js/courses/echt.js` | Echte Plätze (z. B. Bremer Schweiz): lädt Bahnen, Gelände und Bäume aus `js/courses/data/`; welche es gibt, steht in `data/plaetze.js` |
| `js/world/buildings.js` | Gebäude mit Walmdach, Terrasse mit Sitzgruppen, Steinbrücke (für echte Plätze) |
| `js/courses/real.js` | Löcher echter Plätze bauen: geglättete Flächen, Bodenbild, Boden- und Grünwellen, Bunkertiefe, Kuppen und Mulden, Hügel und Täler (auch für die Vorschau) |
| `tools/` | Geodaten laden und aufbereiten, Platz-Editor mit 3D-Vorschau, Spieldaten bauen (`platz-bau.js`), lokaler Server |
| `js/ui/screens.js` | Startbildschirm, Platzwahl, Lobby mit QR-Code, Beitreten, Warteraum |
| `js/ui/menu.js` | Spielmenü: weiterspielen, Runde neu starten, Spiel beenden |
| `js/world/index.js` | Welt für ein Loch aufbauen, beim Wechsel die alte entfernen |
| `js/world/terrain.js` | Bodennetz aus `hole.height` und `hole.surface`, Kraterebene auf dem Mond |
| `js/world/fireworks.js` | Feuerwerk bei Birdie (drei Raketen) und Eagle oder besser (acht) |
| `js/world/shark.js` | Haifischflosse, die ab und zu über einen Teich in der Nähe zieht |
| `js/world/horses.js` | Pferde auf Pferdeweiden |
| `js/world/contours.js` | Höhenlinien auf dem Grün |
| `js/world/deer.js` | Rehe, die ab und zu das Fairway kreuzen (fliehen vor nahen Bällen) |
| `js/world/scenery.js` | Bausteine (Bäume, Büsche, Felsen, Wasser, Pfähle, Berge), Abschlagmarken, Himmel, Erde, Fahne |
| `js/golfer.js` | Gebaute Golfer-Figur (Mond im Raumanzug, Rückfall), Schlägerwahl, Aufwärmübung |
| `js/golfermodel.js`, `models/golfer.glb` | Animierter Golfer (LIEGolfer, gut 3.000 Dreiecke, 54 Knochen): Idle, Schläger nehmen, Schwung im Takt des Sensors |
| `js/players.js` | Spielerliste (Ball, Farbe, Schläge, Ergebnisse, Verbindung), wer als Nächstes dran ist |
| `js/physics.js` | Ballphysik ohne Grafik: Abschlag, Flug, Bäume, Felsen, Rollen; `simulate()` und `reach()` |
| `js/feedback.js` | Auswertung nach jedem Schlag: Schwung, Länge, richtige Kraft, seitliche Abweichung |
| `js/game.js` | Schlag, Überschwung, Strafschläge, Einlochen, Spielerwechsel, Lochfolge, neue Runde |
| `js/scorecard.js` | Scorecard: Daten, Tabelle, Versand an die Handys |
| `js/clubs.js` | Schläger, Schlägerwahl und Schlägervorschlag |
| `js/hud.js` | Anzeige und Meldungen |
| `js/swinglab.js` | Schwung-Labor: Sensor-Aufzeichnung, Kennzahlen, Diagramm, Export |
| `js/input.js` | Schlagknopf, Zielen, Handysensor, Kalibrierung |
| `js/audio.js` | Geräusche |
| `js/lander.js` | Spielmodus Mondlandung (Astronaut mit Golfbag-Rakete, Steuerung, Wertung) |
| `js/net.js` | Verbindung Bildschirm und Handys, Nachrichtenprotokoll (oben in der Datei beschrieben) |
| `js/wind.js` | Wind und Böen (gemeinsam für Geräusch und Bäume) |
| `js/face.js` | Schlagfläche aus dem Drehratensensor, Einlernen (Slice/Draw) |
| `js/ice.js` | Verbindungswege (STUN/TURN), eigener TURN-Server, Erkennen von direkt oder umgeleitet |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installierbare App (PWA), Offline-Start |

## Neuen Platz hinzufügen

1. Datei `js/courses/meinplatz.js` anlegen, die ein Objekt mit `id`, `name`, `description`, `seed` und `holes`
   exportiert. Löcher baut man am einfachsten mit `makeHole()` aus `builder.js` (siehe `neunloch.js`);
   die Parameter sind oben in `builder.js` beschrieben. Ein Loch kann auch von Hand gebaut werden (siehe `testplatz.js`).
2. Optional `theme` für andere Schwerkraft, Farben oder Himmel (siehe `mond.js` und `THEME` in `courses/index.js`).
3. In `js/courses/index.js` importieren und in `COURSES` eintragen.

## Echter Platz: Bremer Schweiz (in Arbeit)

Gelände, Bäume und Luftbild kommen aus OpenGeoData.NI (LGLN, Datenlizenz Deutschland – Namensnennung 2.0),
die Spielbahnen werden mit dem Platz-Editor auf dem Luftbild eingezeichnet. Die Rohdaten und die Unterlagen
des Clubs stehen in `.gitignore` und werden nicht veröffentlicht.

Am einfachsten: Doppelklick auf **`Platz-Editor.cmd`** im Projektordner. Das prüft Python und die Pakete (installiert
numpy und Pillow bei Bedarf), lädt beim ersten Start die Geodaten und bereitet sie auf (Schritte 1 und 2), startet den
Server und öffnet den Editor im Browser. Das Fenster bleibt offen, solange der Editor läuft. Von Hand:

1. `powershell -ExecutionPolicy Bypass -File tools\geodaten-bremer-schweiz.ps1` lädt DGM1, DOM1 und Luftbild
   (18 Kacheln, etwa 80 MB) nach `geodaten/bremer-schweiz/`.
2. `python tools/platz-vorbereiten.py` (Pillow, numpy; für das Birdie-Book zusätzlich pymupdf) erzeugt daraus
   Luftbildkacheln, Relief, Baumhöhen und Geländehöhen für den Editor.
3. Im Projektordner `python tools/server.py` starten (wie `python -m http.server 8080`, aber ohne Browser-Cache, damit
   nach Änderungen keine alten Dateien hängen bleiben) und `http://localhost:8080/tools/platz-editor.html` öffnen.
   Je Loch Bahnlinie (Abschlag, Knicke, Grünmitte), Grün, Fairways, Bunker, Wasser und Abschläge einzeichnen.
   Bäume: Die Ebene „erkannte Bäume“ zeigt, was aus dem Laserscan ins Spiel kommt. „Baum weg“ nimmt einzelne heraus,
   „Baum 5 bis 30 m“ setzt eigene (Höhe = Kronendurchmesser, große Laubbäume mit Krone ab gut einem Drittel der Höhe).
   „Busch“ und „Hecke“ (eine Linie, daraus wird eine Reihe Büsche) sind dicht bis zum Boden; der Ball bleibt darin hängen.
   Gelände: „Bodenwellen“ je Loch (keine, leicht, mittel, stark) legt sanfte Wellen über die Bahn; ein gewähltes Grün
   bekommt eigene, feinere Wellen, ein gewählter Bunker eine Tiefe; Kuppe und Mulde heben oder senken runde Stellen;
   Hügel und Tal sind umfahrene Flächen, die das Gelände um bis zu 10 m heben oder senken (mit wählbarem Plateau).
   Ein Plateau macht eine umfahrene Fläche eben (mittlere Geländehöhe ±10 m) mit weichem Rand.
   Vegetation (7, Fläche mit zufällig verteilten Bäumen und Büschen; Mindest- und Höchsthöhe und Blickdichte einstellbar,
   unter 4 m Büsche, darüber Bäume, bei großer Dichte mit Unterholz; dieselbe Fläche sieht immer gleich aus),
   Parkplatz (8, ebene Asphaltfläche mit Stellplätzen 2,5 x 5 m längs der längsten Kante und geparkten Autos, Belegung
   einstellbar; der Ball prallt an Autos ab und ist auf dem Parkplatz standardmäßig im Aus).
   Bauwerke: Gebäude (O, Ecken anklicken, Geschosse wählbar; weiße Wände, rotes Walmdach; ein Ball im Gebäude ist im Aus),
   Terrasse (R, Holzdeck mit Tischen, Stühlen und Sonnenschirmen) und Steinbrücke (Q, Linie mit Bogen und Brüstung).
   Aus: „Spielfläche“ (N) umfährt die ganze Bahn mit Abschlag und Grün entlang der Ausgrenze (Ball außerhalb im Aus, die Karte
   graut das Aus ab). Umfährt man stattdessen nur Gelände hinter der Ausgrenze (ohne Abschlag), ist dieses Gelände Aus
   (das Spiel erkennt es am Abschlag). An der Grenze stehen schlanke weiße Pfähle. Jede Aus-Fläche gilt nur für die Bahn, in der sie gezeichnet ist.
   Morast (9, moorige Senke mit Schilf ohne sichtbares Wasser; rote oder gelbe Pfähle am Rand, ein Ball darin kostet wie im
   Wasser einen Strafschlag mit Drop nach Regel 17; Tiefe einstellbar),
   Hohes Rough (0, dichtes hohes Gras mit Grasbüscheln, Grashöhe 10 bis 120 cm, ab 20 cm mit leicht gewölbtem Boden: der Ball bleibt beim Aufkommen fast liegen, ein Schlag daraus kommt
   nur gut halb so weit, springt zur Seite und bleibt in jedem dritten Fall im Gras hängen),
   Wall (J, Erdwall mit Höhe und Breite), Zaun (Y, 1 bis 10 m: bis 2 m Holzzaun, an dem der Ball abprallt, höher Ballfangzaun aus Maschendraht mit
   umso engeren Maschen, je höher er ist; das Netz fängt den Ball), Schotterweg (S, Breite;
   der Ball springt darauf hoch und rollt weit), Pferdeweide (C, Fläche mit grasenden Pferden, Zaun am Rand, Ball darin im Aus)
   und Damenabschlag (D, roter Abschlag; bleibt der erste Schlag davor liegen, gibt es „Lady!“). Jede Abschlagfläche kann
   eine Farbe bekommen. Aufbau des Editors: oben Loch, Ansicht und Datei, links die Werkzeuge in Gruppen, rechts Hinweis,
   Eigenschaften und Liste der Elemente; das Birdie-Book schwebt über der Karte, „?“ zeigt die Bedienung.
   Die Bahnskizze aus dem Birdie-Book (rechts, Klick vergrößert) hilft beim Finden der Ausgrenze. Eine gewählte
   Wasserfläche bekommt rote (seitlich droppen) oder gelbe Pfähle (dahinter droppen).
   „Bunker erkennen“ (Z): ein Klick mitten in einen Bunker auf dem Luftbild trägt seinen Umriss ein (heller Sand gegen grünes Gras).
   Die Flächenränder werden im Spiel geglättet. „Vorschau zeigen“ (P) baut das Loch in 3D wie im Spiel und rechnet bei
   jeder Änderung neu; mit Umschalt+Klick lässt sich dort ein Putt zur Fahne testen.
   „Speichern“ schreibt `<platz>-bahnen.json` als Sicherung oder zum Weitergeben.
   Oben links wählt man den Platz (jeder Ordner unter `geodaten/` mit aufbereiteten Daten in `editor/`), „Platz …“
   setzt Name und Beschreibung für die Platzwahl im Spiel. Plätze ohne Scorecard bekommen Par je Loch oben in der Leiste.
4. „Im Spiel veröffentlichen“ baut aus den Bahnen die Spieldaten (`tools/platz-bau.js`, dieselben Regeln wie die
   3D-Vorschau) und lässt den Server sie schreiben: `js/courses/data/<platz>.json` (Bahnen, Flächen, Bäume),
   `<platz>-hoehen.bin` (Gelände, 2-m-Raster) und den Eintrag in `js/courses/data/plaetze.js` (Name, Beschreibung).
   Die Platzdatei landet in `geodaten/<platz>/<platz>-bahnen.json`, die vorige bleibt als `.bak`. Übernommen werden alle
   Löcher mit Bahnlinie. Bäume kommen aus dem Laserscan (`baumkronen.json`, Nadelbäume am Luftbild aus dem März
   erkannt) und aus dem Editor; an den dicken Stämmen gesetzter Bäume prallt der Ball ab. Das Spiel unter
   http://localhost:8080/ hat den Platz nach dem Neuladen; für GitHub Pages die Dateien in `js/courses/data/` selbst
   committen und pushen. Der Server nimmt das nur vom eigenen Rechner an.
