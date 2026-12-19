// Wind: Richtung (x,z) in m/s und Stärke v, dazu Böen (gust) für Geräusch und Bäume.
export const wind={x:0,z:0,v:0};
// on=false: Windstille (z. B. Mond, keine Luft)
export function newWind(on=true){if(!on){wind.x=wind.z=wind.v=0;return}const a=Math.random()*6.283;wind.v=1+Math.random()*6;wind.x=Math.sin(a)*wind.v;wind.z=-Math.cos(a)*wind.v}
newWind();

// Böen 0..1: mehrere langsame Schwingungen mit krummen Perioden, dazwischen ruhige Phasen.
// Gleich für Geräusch und Bäume, damit man die Böe sieht, wenn man sie hört.
export function gust(sec){
 const g=.5+.28*Math.sin(sec*.23)+.2*Math.sin(sec*.57+1.3)+.12*Math.sin(sec*1.31+2.1)+.06*Math.sin(sec*2.9+.4);
 return Math.min(1,Math.max(0,g))**1.6;
}
