// Ballphysik ohne Grafik und Ton: Abschlag, Flug, Aufprall, Rollen.
// Das Spiel ruft advanceBall() pro Bild auf; simulate() rechnet einen ganzen Schlag im Voraus durch.
import {d} from './util.js';
import {R} from './state.js';
import {course,hole} from './courses/index.js';

const BRAKE={green:3,fairway:6,rough:14,sand:30}; // Rollbremse in m/s²

// Startgeschwindigkeit für einen Schlag von b aus. club = [Name, m/s bei 100 %, Loft in Grad]
export function launch(b,aim,power,club){
 const s=course.surface(b.x,b.z),speed=power*club[1]*(s==='sand'?.55:s==='rough'?.75:1),up=club[2]*Math.PI/180;
 return {x:Math.sin(aim)*Math.cos(up)*speed,y:Math.sin(up)*speed,z:-Math.cos(aim)*Math.cos(up)*speed};
}

// Ball b mit Geschwindigkeit v um dt Sekunden weiterbewegen (beide werden verändert), w = Wind {x,z}.
// Ergebnis: null (fliegt/rollt weiter), 'bounce', 'out', 'water', 'holed' oder 'rest'.
export function advanceBall(b,v,dt,w){
 const G=course.height;
 if(b.y>G(b.x,b.z)+R||v.y>0){v.y-=9.81*dt;v.x+=w.x*.18*dt;v.z+=w.z*.18*dt;b.x+=v.x*dt;b.y+=v.y*dt;b.z+=v.z*dt}
 if(b.y>G(b.x,b.z)+R)return null;
 b.y=G(b.x,b.z)+R;
 // Hangabtrieb
 v.x-=(G(b.x+.3,b.z)-G(b.x-.3,b.z))/.6*9.81*dt;v.z-=(G(b.x,b.z+.3)-G(b.x,b.z-.3))/.6*9.81*dt;
 const s=course.surface(b.x,b.z);
 if(course.isOut(b.x,b.z))return'out';
 if(s==='water')return'water';
 if(v.y<-3&&s!=='sand'){v.y*=-.35;v.x*=.65;v.z*=.65;return'bounce'}
 v.y=0;const h=Math.hypot(v.x,v.z),n=Math.max(0,h-BRAKE[s]*dt);
 if(h){v.x*=n/h;v.z*=n/h}
 b.x+=v.x*dt;b.z+=v.z*dt;b.y=G(b.x,b.z)+R;
 if(d(hole.pin,b.x,b.z)<.7&&n<5)return'holed';
 if(n<.1)return'rest';
 return null;
}

// Einen Schlag komplett durchrechnen. Liefert {kind,x,z}: wo und wie der Ball zur Ruhe kommt.
export function simulate(start,aim,power,club,w,dt=1/60){
 const b={x:start.x,y:start.y,z:start.z},v=launch(start,aim,power,club);
 for(let i=0;i<60*60;i++){const e=advanceBall(b,v,dt,w);if(e&&e!=='bounce')return{kind:e,x:b.x,z:b.z}}
 return{kind:'rest',x:b.x,z:b.z};
}
