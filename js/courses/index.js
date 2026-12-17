// Platzliste und aktiver Platz.
//
// Ein Platz ist ein Objekt mit dieser Form (siehe testplatz.js):
//   id, name, seed            Kennung, Anzeigename, Startwert für die Zufallskulisse
//   description               ein Satz für die Platzwahl
//   ground {width,depth,z}    Größe des Bodennetzes in Metern, z = Mitte in Spielrichtung
//   holes [{tee,pin}]         Löcher mit Abschlag und Fahne als {x,z}
//   height(x,z)               Bodenhöhe in Metern
//   surface(x,z)              'fairway' | 'rough' | 'green' | 'sand' | 'water'
//   isOut(x,z)                true außerhalb der Aus-Grenze
//   decorate(kit)             stellt Bäume, Wasser, Pfähle usw. auf (kit: siehe world/scenery.js)
// Spielrichtung ist -z, Abschlag üblicherweise bei (0,0).
import testplatz from './testplatz.js';

export const COURSES=[testplatz];

// Live-Bindings: Importierende Module sehen immer den aktuellen Platz und das aktuelle Loch.
export let course=null,hole=null;

export function loadCourse(id,holeIndex=0){
 course=COURSES.find(c=>c.id===id)||COURSES[0];
 hole=course.holes[holeIndex];
 return course;
}
