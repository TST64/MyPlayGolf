// Mondplatz: ein Sechstel der Erdschwerkraft, keine Luft, kein Wind. Gleiche Schläger, darum fliegt
// der Ball etwa sechsmal so weit und die Löcher sind entsprechend lang. Grau-silberner Boden, Krater
// statt Bunker, Felsen statt Bäume, schwarzer Himmel mit Sternen und der Erde am Horizont.
import {makeHole} from './builder.js';

export default {
 id:'mond',
 name:'Mondbasis',
 description:'3 Löcher auf dem Mond, Par 12, gut 3,2 km. Ein Sechstel der Schwerkraft, kein Wind: der Ball fliegt sechsmal so weit.',
 seed:42,
 theme:{
  gravity:1.62,     // m/s² auf dem Mond
  timeScale:3,      // Flug läuft dreimal so schnell ab, sonst dauert ein Wedge-Schlag fast 25 s
  brake:3,          // Rollbremse: Schwerkraft ist kleiner, weicher Staub bremst stärker als Rasen
  bounce:[.3,.55],  // Staub schluckt Aufprall
  wind:false,space:true,suit:true,
  quads:160000,     // feineres Bodennetz erlaubt: ohne Bäume ist die Szene leicht
  sky:0x04050a,fog:null,far:4200,
  hemi:[0xc8ccd6,0x2a2c33,.45],sun:[0xffffff,1.05],
  colors:{sand:0x8c8c90,green:0xc9cbd0,fairway:0xa4a6ab,rough:0x7d7f85,tee:0xb4b6bb,water:0x55575c},
 },
 holes:[
  // 1 Par 3, 380 m: Wedge-Schlag, der Krater vor dem Grün schluckt zu kurze Bälle
  makeHole({par:3,style:'moon',seed:1,legs:[[380,0]],fairway:40,from:80,green:20,out:65,hills:1.6,craters:24,bunkers:[{s:345,side:-6,r:12}]}),
  // 2 Par 4, 1150 m: Dogleg rechts, Knick nach 700 m
  makeHole({par:4,style:'moon',seed:2,legs:[[700,0],[450,30]],fairway:55,green:22,out:85,hills:2,craters:50,bunkers:[{s:740,side:-32,r:16},{s:1125,side:18,r:10}]}),
  // 3 Par 5, 1700 m: zwei Knicke, erst links, dann rechts
  makeHole({par:5,style:'moon',seed:3,legs:[[800,0],[600,-22],[300,18]],fairway:55,green:24,out:90,hills:2.4,craters:75,bunkers:[{s:850,side:34,r:18},{s:1430,side:-30,r:14},{s:1680,side:-16,r:10}]}),
 ],
};
