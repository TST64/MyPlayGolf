// Gemeinsamer, veränderlicher Zustand dieses Geräts. Module lesen und schreiben S.xyz direkt.
// Spielerbezogenes (Schläge, Ball, Schläger) steht in players.js.
export const R=.07; // Ballradius in Metern (echt 2,1 cm; größer, damit man ihn von weitem sieht)

export const S={
 // Spiel: Zielrichtung, Drehen per Pfeil, Ball fliegt, Runde vorbei
 aim:0,turn:0,flying:false,roundOver:false,
 // gespielte Bahnen dieser Runde (Index von bis, einschließlich); null = alle
 range:null,
 // Animation des Golfers
 swingAt:-1e9,swingPow:0,changeAt:-1e9,shown:4,
 // Eingabe und Schwung
 holding:false,charge:0,t0:0,motion:false,peak:0,tail:0,remote:false,remotePeak:0,cal:false,ref:900,
 // Verbindung. Bildschirm: host=true, Verbindungen hängen an den Spielern.
 // Handy: pad=true, link = Verbindung zum Bildschirm, myId = eigene Spieler-ID, myTurn = ich bin dran.
 // lobby=true: Bildschirm sammelt noch Spieler, die Runde hat nicht begonnen.
 host:false,lobby:false,pad:false,link:null,myId:'',myTurn:false,
 // Spielmodus Mondlandung (lander.js)
 lander:false,
 // Spielmodus Mondbuggy-Rennen (buggy.js)
 buggy:false,
 // Buggy-Rennen mit Handys als Lenkrad (Bildschirm)
 race:false,
 // Mondlandung am Bildschirm, ein Handy steuert (reihum)
 lunar:false,
 // Stand zum Ball für den nächsten Schlag: -1 links (flacher), 0 Mitte, 1 rechts (höher)
 stance:0,
};

// Handy -> Bildschirm
export const send=m=>S.link&&S.link.open&&S.link.send(m);
