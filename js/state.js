// Gemeinsamer, veränderlicher Spielzustand. Module lesen und schreiben S.xyz direkt.
export const R=.15; // Ballradius in Metern

export const S={
 // Spiel
 aim:0,strokes:0,flying:false,done:false,last:{x:0,z:0},turn:0,
 // Animation des Golfers
 swingAt:-1e9,swingPow:0,changeAt:-1e9,shown:4,
 // Eingabe und Schwung
 holding:false,charge:0,t0:0,motion:false,peak:0,smooth:0,remote:false,remotePeak:0,cal:false,ref:900,
 // Verbindung: link ist die PeerJS-Verbindung, pad=true heißt „dieses Gerät ist der Schläger“
 link:null,pad:false,
};

export const send=m=>S.link&&S.link.open&&S.link.send(m);
