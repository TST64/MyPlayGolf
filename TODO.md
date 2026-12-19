# To-do MyPlayGolf

Gesammelt im Chat mit Claude am 19.12.2026 (am Tablet). Die Ideen wurden anhand des Stands vom 17.12. besprochen.
Vor dem Umsetzen bitte prüfen, was im aktuellen Stand schon erledigt ist.

## Technik

- [x] **Stromverbrauch senken** (Handy rendert im Spiel nicht mehr, Ruhe = 30 fps, Netz halb so fein, Pixeldichte max. 1,5, kein Ton auf dem Handy)
  - Handy als Schläger baut keine 3D-Szene auf und rendert nicht
  - Bildschirm-Gerät rendert nur ca. 30 fps, solange der Ball ruht (im Flug volle Bildrate)
  - Gelände gröber (ca. ein Viertel der Dreiecke), gleiche Bäume/Büsche zusammenfassen
- [x] **Kraftbalken** nach dem Schlag auf null zurücksetzen (sonst kann kurzes Antippen die alte Kraft verwenden)
- [x] **Verbindung robuster** (Anzeige des Wegs in Lobby/Warteraum, Hotspot-Hinweis, eigener TURN-Server unter „Verbindung“, PWA mit sw.js) (Spielen z. B. im Hotel ohne gemeinsames WLAN)
  1. Statusanzeige: direkt / umgeleitet / gescheitert, mit Hinweis „Probiert es über einen Hotspot“
  2. Zuverlässigerer TURN-Umleitungsserver als Rückfallebene (eintragbar; braucht ein eigenes kostenloses Konto, z. B. Metered oder Cloudflare)
  3. Spiel als installierbare App (PWA), lädt auch bei schlechtem Netz

## Schwung und Regeln

- [ ] **Slice / Draw über den Handysensor** (Schritt 1 erledigt: Schlagfläche, Einlernen, Wirkung im Menü, Anzeige; noch am echten Handy testen und ggf. FACE in physics.js nachstellen)
  - [x] Schritt 1: Schlägerblatt offen/geschlossen (Drehung um die Handy-Längsachse von der Ansprechposition bis zum Treffmoment)
  - [ ] Schritt 2: Schwungbahn außen-innen / innen-außen (erst nach Tests von Schritt 1 mit echten Schwüngen)
  - Ansprechposition kurz ruhig halten, Lern-Probeschwünge, Regler für die Effektstärke (Anfänger bis Profi)
  - Anzeige nach dem Schlag, z. B. „Bahn 4° außen-innen, Blatt 6° offen → Slice“
  - Knopf-Modus schlägt weiterhin gerade
- [x] **Wasser-Regel automatisch** (game.js waterRelief, Pfahlfarbe je Platz über hole.penalty; im Editor später pfahl:'gelb' für Wasserflächen) (Regel 17, je ein Strafschlag)
  - Rote Pfähle: Drop innerhalb von 2 Schlägerlängen vom letzten Kreuzungspunkt Flugbahn/Wassergrenze, nicht näher zur Fahne
  - Gelbe Pfähle: zurück auf die Linie Fahne–Kreuzungspunkt, Drop hinter dem Wasser
  - Kreuzungspunkt aus der aufgezeichneten Flugbahn, Markierung „Drop hier“
  - Aus bleibt Schlag und Distanz (keine Freizeit-Platzregel)
- [ ] **Ausgrenzen** der Bahnen im Platz-Editor markieren (Bremer Schweiz) – Werkzeug fertig (Aus-Fläche, Taste N; Wasser rot/gelb), Einzeichnen der 18 Bahnen steht noch aus
  - Birdiebook-Seite der Bahn als Hintergrundbild zum Nachzeichnen
  - Weiße Pfähle automatisch entlang der Linie

## Atmosphäre

- [x] **Besseres Windgeräusch**: Böen, wandernde Tonhöhe, Blätterrascheln bei Böen, ab und zu ein Vogel
- [x] **Bäume wiegen sich sichtbar im Wind** (Shader in scenery.js, auch für den Wald aus Messdaten): Stamm ruhig, Krone schwingt, jeder Baum mit eigenem Rhythmus
- [x] **Rehe** (js/world/deer.js; zum Testen in der Konsole callDeer()): ab und zu 1–2 Rehe, die das Fairway von links nach rechts kreuzen
- [x] **Mondbasis**: ab und zu ein vorbeifliegender Meteorit; alte Raumkapseln und zerbrochene Satelliten als Hindernisse

## Spielfigur

- [x] **Realistischerer Avatar** (Proportionen, Kragen, Schuhe mit Sohle, Gürtelschnalle, Knie gebeugt; Schwung wie bisher) (normales Spiel, Low-Poly bleibt; den Mond-Avatar so lassen)
  - Kleinerer Kopf, längere Beine, breitere Schultern, Hals, Handschuh, Golfschuhe, Polo, Kappe mit Schirm
  - Ansprechhaltung mit gebeugten Knien und vorgeneigtem Oberkörper
  - Schwung mit Gewichtsverlagerung, Hüftdrehung, Handgelenkwinkel und Finish
- [x] **Idle-Aufwärmübung** bei längerem Warten (ab ca. 20–30 s)
  - Linkes Knie hoch, rechter Ellbogen mit gedrehtem Oberkörper zum Knie, dann Seitenwechsel
  - 4–6 Wiederholungen, Schläger vorher an die Tasche lehnen, Abbruch beim Drücken des Schlagknopfs

## Wertung

- [x] **Leaderboard im Augusta-Stil** für die Spieler am selben Tablet (kein Online-Leaderboard)
  - Grüne Tafel, weiße Namensschilder, unter Par rot, Par und darüber grün
  - Scorecard schöner gestalten (wirkt bisher pixelig)
- [x] **Platz-Bestenliste („All-Time Best“)** (localStorage golfBest, Top 10 je Platz, Rekord in der Platzwahl): die besten Runden je Platz, auf dem Gerät gespeichert

## Neuer Spielmodus

- [x] **Lunar Lander** (zuerst als eigener Modus zum Ausprobieren) – Startbildschirm „Mondlandung“, js/lander.js. Offen: Handy als Joystick bei Tablet als Bildschirm (bisher Steuerkreuz, Tastatur oder Gerät neigen)
  - Avatar springt aus der Raumkapsel, das Golfbag wird zur Rakete (senkrecht, Abgasstrahl unten)
  - Steuerung: Handy neigen = Avatar neigen, roter Knopf = Schub; Mondschwerkraft, begrenzter Treibstoff
  - Landung nur langsam, aufrecht und ohne Seitendrift gültig; Wertung nach Abstand, Treibstoff, Weichheit
  - Hilfen für 3D: Schatten, Zielring, Anzeige für Höhe/Sinkrate/Treibstoff, Verfolgerkamera
  - Später vielleicht: Landepunkt = Abschlag auf der Mondbahn
