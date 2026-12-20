// Ballphysik ohne Grafik und Ton: Abschlag, Flug, Bäume und Felsen, Aufprall, Rollen.
// Das Spiel ruft advanceBall() pro Bild auf; simulate() rechnet einen ganzen Schlag im Voraus durch.
// Schwerkraft, Rollbremse und Aufprall kommen vom Platz (theme), z. B. Mond.
import {d} from './util.js';
import {R} from './state.js';
import {hole,theme,THEME} from './courses/index.js';

// Rollbremse in m/s² auf der Erde. 'ref' ist der Boden, auf dem kalibriert wird (Flugweite bleibt gleich,
// wenn sich das Fairway ändert): ein kurz gemähtes Fairway lässt den Ball weiter rollen als die Kalibrierung.
// Grün: echte Grüns bremsen einen rollenden Ball mit gut 0,5 m/s² (Stimp etwa 10); so wirkt das Gefälle sichtbar.
export const BRAKE={green:.65,tee:6,fairway:6,rough:14,deep:45,sand:30,path:4,ref:6};
// Anteil des Tempoverlusts beim Aufspringen (1 = voll); das feste Fairway schluckt weniger, der Ball rollt weiter
export const SOAK={fairway:.7,green:1.25,path:.35,deep:1.6}; // hohes Rough schluckt den Aufprall fast ganz // Schotter ist hart: der Ball springt hoch und verliert wenig Tempo

// Einstellbare Weiten (siehe settings.js und calibrate): Faktor auf die Geschwindigkeit je Schlägername.
export const tune={};
// Luft (nicht auf dem Mond): Widerstand bremst den Ball quadratisch mit der Geschwindigkeit gegenüber der Luft,
// der Rückdrall hebt ihn (Auftrieb quer zur Flugrichtung). Mehr Loft = mehr Drall = steilere Landung, weniger Rollen.
//   cd, lift[0] + lift[1]·Loft  in 1/m (Beschleunigung = Wert · Geschwindigkeit²)
//   grip   Rückdrall bremst beim ersten Aufkommen (Anteil = grip · Drall)
//   start  Abflugwinkel = Loft · start[0] + start[1] Grad (der Ball startet flacher, als der Schläger geneigt ist)
// Abgestimmt auf: Driver Scheitel 30 m, Landung 39°, 13 m Rollen; Eisen 7 Landung 43°, 7 m; Sand Wedge 3 m.
export const AIR={cd:.0047,lift:[.0042,.00008],grip:65,start:[.55,5]}; // grip 65: Wedges bremsen beim Aufkommen, rollen aber noch einige Meter aus
// Loch: Becher mit 18 cm Radius (maßstäblich zum vergrößerten Ball). Rollt der Mittelpunkt des Balls übers Loch,
// fällt er, wenn er langsam genug ist: genau über die Mitte bis CAPTURE m/s, je weiter am Rand (kürzere Sehne über
// dem Loch), desto langsamer muss er sein (am Rand gut halb so schnell). Schneller läuft er darüber und wird abgelenkt (lippt aus).
export const CUP=.18,CAPTURE=2.0;
// Hangabtrieb eines rollenden Balls: 5/7 der Erdbeschleunigung mal Gefälle (Rollen statt Gleiten)
const ROLL_G=5/7;
// Ein gelandeter Ball mit Rückdrall rutscht auf dem Grün noch: zusätzliche Bremse je m/s über 2 m/s.
// Putts (ohne Drall) rollen nur mit BRAKE.green, ein landender Wedge bleibt nach einigen Metern liegen.
export const SKID={green:2.4};
// Schlagfläche (Slice/Draw): Der Ball startet etwa in Richtung der Schlagfläche (start · Winkel) und bekommt
// Seitendrall, der ihn in der Luft weiter in dieselbe Richtung zieht (curve je Grad, Beschleunigung = Wert · v²).
// Abgestimmt: 10° offen mit dem Eisen 7 landen gut 30 m rechts (etwa die Hälfte durch die Kurve).
export const FACE={start:.75,curve:.00009};
// Ohne Luft (Mond) fliegen die Schläger anders; dort wird eigens kalibriert, auf das MOON-fache der Weite
// (der Putter wie auf der Erde), sobald ein solcher Platz zum ersten Mal gebraucht wird.
const MOON=4.5,tunes=new Map();let targets=[];
function tuneFor(T){
 if(!T.space)return tune;
 let t=tunes.get(T);if(!t){t={};tunes.set(T,t);fit(t,T,targets.map(([c,m])=>[c,c[2]===0?m:m*MOON]))}
 return t;
}
const tuneOf=(club,T=theme)=>tuneFor(T)[club[0]]??1;

// Startgeschwindigkeit für einen Schlag von b aus. club = [Name, m/s bei 100 %, Loft in Grad]
// H = Loch (Standard: das aktive); reach() rechnet auf einer gedachten flachen Bahn.
// Die Geschwindigkeit wächst mit der Wurzel der Kraft, damit die Weite etwa im Verhältnis zur Kraft wächst
// (70 % Schwung ergeben etwa 70 % der vollen Weite, nicht nur die Hälfte).
export function launch(b,aim,power,club,H=hole,T=theme){
 const s=H.surface(b.x,b.z),speed=Math.sqrt(Math.max(0,power))*club[1]*tuneOf(club,T)*(s==='sand'?.75:s==='rough'?.88:s==='deep'?.55:1),up=(club[2]?club[2]*AIR.start[0]+AIR.start[1]:0)*Math.PI/180;
 return {x:Math.sin(aim)*Math.cos(up)*speed,y:Math.sin(up)*speed,z:-Math.cos(aim)*Math.cos(up)*speed,spin:club[2]>0?AIR.lift[0]+AIR.lift[1]*club[2]:0};
}

// Hindernisse (Baumkronen, Felsen) in einem 8-m-Raster, damit nur nahe geprüft werden.
let grid=new Map(),gridFor=null;
function near(H,x,z){
 if(gridFor!==H.obstacles){grid=new Map();gridFor=H.obstacles;
  for(const o of H.obstacles)for(let i=Math.floor((o.x-o.r)/8);i<=Math.floor((o.x+o.r)/8);i++)for(let k=Math.floor((o.z-o.r)/8);k<=Math.floor((o.z+o.r)/8);k++){const key=i+','+k;(grid.get(key)||grid.set(key,[]).get(key)).push(o)}}
 return grid.get(Math.floor(x/8)+','+Math.floor(z/8))||[];
}
// Fliegt der Ball durch eine Krone, bremsen Äste ihn ab; an Felsen und dicken Stämmen prallt er zurück.
// Liefert 'tree' bzw. 'rock' beim Hineinfliegen (für den Ton), sonst null.
function obstacle(H,b,v,dt){
 let o=null;for(const q of near(H,b.x,b.z))if(b.y>q.y0&&b.y<q.y1&&d(q,b.x,b.z)<q.r){o=q;break}
 const entered=o&&b.obst!==o;b.obst=o;
 if(!o)return null;
 if(o.kind==='rock'||o.kind==='trunk'){
  if(entered){const nx=b.x-o.x,nz=b.z-o.z,n=Math.hypot(nx,nz)||1,dot=(v.x*nx+v.z*nz)/n;if(dot<0){v.x-=1.6*dot*nx/n;v.z-=1.6*dot*nz/n}v.x*=.6;v.z*=.6}
  return entered?(o.kind==='trunk'?'tree':'rock'):null;
 }
 // Netz (hoher Zaun): fängt den Ball, er fällt fast senkrecht herunter
 if(o.kind==='net'){if(entered){v.x*=-.08;v.z*=-.08;if(v.y>0)v.y*=.2}return entered?'tree':null}
 // Büsche sind so dicht, dass der Ball darin stecken bleibt; Kronen bremsen nur
 const k=Math.exp((o.kind==='bush'?-60:-11)*dt);v.x*=k;v.z*=k;if(v.y>0)v.y*=k;
 return entered?'tree':null;
}

// Ball b mit Geschwindigkeit v um dt Sekunden weiterbewegen (beide werden verändert), w = Wind {x,z}.
// Ergebnis: null (fliegt/rollt weiter), 'bounce', 'tree', 'rock', 'out', 'water', 'holed' oder 'rest'.
export function advanceBall(b,v,dt,w,H=hole,T=theme){
 const G=H.height,g=T.gravity,[up,keep]=T.bounce||[.35,.65];
 let ev=null;
 if(b.y>G(b.x,b.z)+R||v.y>0){
  v.y-=g*dt;
  if(T.space){v.x+=w.x*.18*dt;v.z+=w.z*.18*dt}
  else{const rx=v.x-w.x,rz=v.z-w.z,s=Math.hypot(rx,v.y,rz),h=Math.hypot(rx,rz),cl=v.spin||0,ry=v.y;
   v.x-=AIR.cd*s*rx*dt;v.y-=AIR.cd*s*ry*dt;v.z-=AIR.cd*s*rz*dt;
   if(h>.5&&cl){v.x-=cl*s*ry*rx/h*dt;v.y+=cl*s*h*dt;v.z-=cl*s*ry*rz/h*dt}
   // Seitendrall: quer zur Flugrichtung, positiv nach rechts
   if(h>.5&&v.side){v.x-=v.side*s*rz*dt;v.z+=v.side*s*rx*dt}}
  b.x+=v.x*dt;b.y+=v.y*dt;b.z+=v.z*dt;if(H.obstacles.length)ev=obstacle(H,b,v,dt)}
 if(b.y>G(b.x,b.z)+R)return ev;
 b.y=G(b.x,b.z)+R;
 // Hangabtrieb
 v.x-=(G(b.x+.3,b.z)-G(b.x-.3,b.z))/.6*g*ROLL_G*dt;v.z-=(G(b.x,b.z+.3)-G(b.x,b.z-.3))/.6*g*ROLL_G*dt;
 const s=H.surface(b.x,b.z);
 if(H.isOut(b.x,b.z))return'out';
 if(s==='water'||s==='marsh')return'water'; // Morast zählt wie Wasser (Strafschlag, rote bzw. gelbe Pfähle)
 // Aufspringen: ein harter Aufprall kostet viel Tempo, ein leichtes Aufsetzen wenig (stufenlos, sonst würde ein
 // etwas stärkerer Schlag durch einen zweiten Hüpfer kürzer als ein schwächerer)
 if(v.y<-3&&s!=='sand'){const q=SOAK[s]??1,k=(1-(1-keep)*q*Math.min(1,(-v.y-3)/9))*Math.max(.2,1-AIR.grip*q*(v.spin||0));v.y*=-up;v.x*=k;v.z*=k;v.spin=(v.spin||0)*.2;v.side=0;return'bounce'}
 v.y=0;const h=Math.hypot(v.x,v.z),n=Math.max(0,h-(BRAKE[s]+(v.spin?SKID[s]??0:0)*Math.max(0,h-2))*(T.brake??1)*g/9.81*dt);
 if(h){v.x*=n/h;v.z*=n/h}
 b.x+=v.x*dt;b.z+=v.z*dt;b.y=G(b.x,b.z)+R;
 const dp=d(H.pin,b.x,b.z);
 if(dp<CUP){
  if(!b.lip){const ux=v.x/(n||1),uz=v.z/(n||1),off=Math.abs((H.pin.x-b.x)*uz-(H.pin.z-b.z)*ux)/CUP; // Abstand der Laufbahn zur Mitte, 0 … 1
   if(n<Math.max(.6,CAPTURE*(.55+.45*Math.sqrt(Math.max(0,1-off*off)))))return'holed'} // Mitte bis CAPTURE, am Rand gut die Hälfte; langsam fällt er immer
  // zu schnell: über den Rand, Richtung um bis zu 35° verdreht, etwas langsamer (einmal je Überqueren)
  if(!b.lip){b.lip=true;const a=(Math.random()-.5)*1.2*(1-dp/CUP),c=Math.cos(a),s2=Math.sin(a),x=v.x*c-v.z*s2,z=v.x*s2+v.z*c;v.x=x*.8;v.z=z*.8}
 }else b.lip=false;
 if(n<.1)return dp<CUP?'holed':'rest'; // bleibt er über dem Loch liegen (nach einem Lip-out), fällt er hinein
 return null;
}

export const faceStart=f=>(f||0)*FACE.start*Math.PI/180;
export const faceCurve=f=>(f||0)*FACE.curve;

// Endet ein Schlag mit diesem Ereignis?
export const final=e=>e==='out'||e==='water'||e==='holed'||e==='rest';

// Einen Schlag komplett durchrechnen. Liefert {kind,x,z}: wo und wie der Ball zur Ruhe kommt.
// face = Schlagfläche in Grad (positiv offen), verdreht Startrichtung und gibt Seitendrall.
export function simulate(start,aim,power,club,w,dt=1/60,H=hole,T=theme,face=0){
 const b={x:start.x,y:start.y,z:start.z},v=launch(start,aim+faceStart(face),power,club,H,T);v.side=faceCurve(face);
 for(let t=0;t<150;t+=dt){const e=advanceBall(b,v,dt,w,H,T);if(final(e))return{kind:e,x:b.x,z:b.z}}
 return{kind:'rest',x:b.x,z:b.z};
}

// Gesamtweite eines Schlägers bei voller Kraft auf flachem Fairway ohne Wind, je Platz (Schwerkraft) einmal gerechnet.
const FLAT={height:()=>0,surface:()=>'fairway',isOut:()=>false,pin:{x:1e9,z:1e9},obstacles:[]};
let reachFor=null,reachCache=[];
export function reach(club,i){
 if(reachFor!==theme){reachFor=theme;reachCache=[]}
 return reachCache[i]??=-simulate({x:0,y:R,z:0},0,1,club,{x:0,z:0},1/30,FLAT).z;
}

// Weiten einstellen: jeder Schläger mit voller Kraft ohne Wind auf der Erde soll m Meter weit kommen
// (gesamt mit Rollen; der Putter auf flachem Grün, die anderen auf flachem Fairway). list = [[club, m], …]
export function calibrate(list){targets=list;tunes.clear();fit(tune,THEME,list);reachFor=null}
function fit(t,T,list){
 const green={...FLAT,surface:()=>'green'},ref={...FLAT,surface:()=>'ref'};
 for(const [club,m] of list){
  const H=club[2]===0?green:ref;
  for(let i=0;i<8;i++){const got=-simulate({x:0,y:R,z:0},0,1,club,{x:0,z:0},1/60,H,T).z;if(got>0)t[club[0]]=(t[club[0]]??1)*Math.sqrt(m/got)}
 }
}
