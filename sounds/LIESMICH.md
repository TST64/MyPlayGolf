# Geräusche für Schwungloch

Hier kommen die Sound-Dateien hinein. Das Spiel lädt sie, sobald sie da sind; fehlt eine Datei, bleibt das
bisher erzeugte Geräusch. Mehrere Varianten eines Geräuschs heißen `name-1.mp3`, `name-2.mp3` … (das Spiel
wählt zufällig eine, das klingt natürlicher).

**Format:** MP3 (läuft überall, auch auf dem iPhone), mono, 44,1 kHz, 96 bis 128 kbit/s.
Kurze Geräusche ohne Stille am Anfang (sonst kommt der Ton zu spät), am lautesten Punkt etwa −3 dB.
Schleifen (Wind, Natur) 30 bis 60 Sekunden lang und nahtlos wiederholbar. Zusammen möglichst unter 5 MB.

**Aufbereiten:** Originale können einfach hier abgelegt werden; Claude schneidet Stille ab, macht sie mono und gleich laut und
legt die Originale in `original/` (steht in `.gitignore`, wird nicht hochgeladen).

**Rechte:** Die Dateien werden mit dem Spiel auf GitHub veröffentlicht. Nur eigene Aufnahmen oder Sounds mit
passender Lizenz verwenden (z. B. CC0 von freesound.org, Pixabay-Sounds) und Quelle und Lizenz in `QUELLEN.txt`
eintragen.

| Datei | Wann | Länge |
|---|---|---|
| `treffer-driver` | Abschlag mit Driver oder Holz | 0,3 s |
| `treffer-eisen` | Schlag mit einem Eisen | 0,3 s |
| `treffer-wedge` | Schlag mit einem Wedge, auch aus dem Bunker | 0,3 s |
| `treffer-putter` | Putt (leises Klicken) | 0,2 s |
| `aufprall-gras` | Ball landet auf Fairway oder Rough | 0,2 s |
| `aufprall-gruen` | Ball landet auf dem Grün | 0,2 s |
| `aufprall-sand` | Ball landet im Bunker | 0,3 s |
| `aufprall-hart` | Ball springt auf Schotterweg oder Parkplatz | 0,2 s |
| `baum` | Ball fliegt durch Laub und Äste | 0,5 s |
| `holz` | Ball trifft Stamm, Zaun oder Brücke | 0,2 s |
| `blech` | Ball trifft ein Auto | 0,3 s |
| `netz` | Ball fliegt in den Ballfangzaun | 0,4 s |
| `wasser` | Ball fällt ins Wasser | 1 s |
| `morast` | Ball plumpst in den Morast | 0,6 s |
| `loch` | Ball fällt in den Becher (Klappern) | 0,6 s |
| `applaus-klein` | Par | 2 s |
| `applaus-gross` | Birdie oder besser, mit Jubel | 3 s |
| `raunen` | Ball im Aus oder im Wasser (enttäuschtes „Oooh“) | 1,5 s |
| `lady` | „Lady!“ beim zu kurzen Abschlag (Pfiff, Spruch) | 1,5 s |
| `feuerwerk-start` | Rakete steigt auf | 1 s |
| `feuerwerk-knall` | Rakete platzt | 1,5 s |
| `wind` | Schleife: Wind, leise, die Lautstärke regelt das Spiel nach Windstärke | 30–60 s |
| `natur` | Schleife: Vögel, Wiese, ganz leise im Hintergrund | 30–60 s |
| `enten` | Entenfamilie schnattert und flattert auf (wenn der Hai kommt) | 1,5–2 s |
| `pferd` | ab und zu ein Wiehern oder Schnauben von der Weide | 1–2 s |
