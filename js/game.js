// Schlag, Flug- und Rollphysik, Strafschläge, Einlochen, Spielerwechsel und neue Runde.
// Gespielt wird immer mit dem Ball des aktuellen Spielers (players.js).
import * as THREE from 'three';
import {$,d} from './util.js';
import {S,R} from './state.js';
import {scene} from './scene.js';
import {course,hole} from './courses/index.js';
import {players,current,setCurrent,whoIsNext,toTee,broadcast,css} from './players.js';
import {wind,newWind} from './wind.js';
import {noise,tone} from './audio.js';
import {setShirt} from './golfer.js';
import {CLUBS,setClub,autoClub} from './clubs.js';
import {info,say} from './hud.js';

const v=new THREE.Vector3();
const many=()=>players.length>1;

// Flugbahn als weiße Linie
const trail=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xffffff}));trail.frustumCulled=false;scene.add(trail);let path=[];
export function trace(b){if(path.length<900){path.push(b.clone());trail.geometry.dispose();trail.geometry=new THREE.BufferGeometry().setFromPoints(path)}}

// Zur Fahne ausrichten.
export function face(){if(current)S.aim=Math.atan2(hole.pin.x-current.ball.position.x,-(hole.pin.z-current.ball.position.z))}

export function hit(power){
 const p=current;if(!p||S.flying||p.done)return;
 const b=p.ball.position,s=course.surface(b.x,b.z),club=CLUBS[$('club').value];
 const speed=power*club[1]*(s==='sand'?.55:s==='rough'?.75:1),up=club[2]*Math.PI/180;
 p.last={x:b.x,y:b.y,z:b.z};
 v.set(Math.sin(S.aim)*Math.cos(up),Math.sin(up),-Math.cos(S.aim)*Math.cos(up)).multiplyScalar(speed);
 p.strokes++;S.flying=true;S.swingAt=performance.now();path=[b.clone()];S.swingPow=power;noise(900,.18,.3*power);noise(3500,.06,.9,.18);tone(1400,300,.07,.5*power+.1,.18);say(`Kraft ${Math.round(power*100)} %`);
 navigator.vibrate&&navigator.vibrate(40);
}

// Ein Physikschritt von dt Sekunden.
export function step(dt){
 const p=current,b=p.ball.position,G=course.height,pin=hole.pin;
 if(b.y>G(b.x,b.z)+R||v.y>0){v.y-=9.81*dt;v.x+=wind.x*.18*dt;v.z+=wind.z*.18*dt;b.addScaledVector(v,dt)}
 if(b.y<=G(b.x,b.z)+R){
  b.y=G(b.x,b.z)+R;v.x-=(G(b.x+.3,b.z)-G(b.x-.3,b.z))/.6*9.81*dt;v.z-=(G(b.x,b.z+.3)-G(b.x,b.z-.3))/.6*9.81*dt;const s=course.surface(b.x,b.z);
  if(course.isOut(b.x,b.z)){p.strokes++;b.set(p.last.x,p.last.y,p.last.z);return stop('out','Im Aus! Ein Strafschlag.')}
  if(s==='water'){p.strokes++;b.set(p.last.x,p.last.y,p.last.z);return stop('water','Platsch! Ein Strafschlag, zurück zur letzten Stelle.')}
  if(v.y<-3&&s!=='sand'){noise(250,.1,.4);v.y*=-.35;v.x*=.65;v.z*=.65}
  else{
   v.y=0;const h=Math.hypot(v.x,v.z),brake={green:3,fairway:6,rough:14,sand:30}[s],n=Math.max(0,h-brake*dt);
   if(h){v.x*=n/h;v.z*=n/h}
   b.addScaledVector(v,dt);b.y=G(b.x,b.z)+R;
   if(d(pin,b.x,b.z)<.7&&n<5){b.set(pin.x,G(pin.x,pin.z)-.5,pin.z);p.done=true;return stop('holed',`Eingelocht mit ${p.strokes} ${p.strokes===1?'Schlag':'Schlägen'}.`)}
   if(n<.1)stop('rest','Nächster Schlag.');
  }
 }
}

// Ball liegt still: Geräusch, dann ist der Nächste dran.
function stop(kind,t){
 if(kind==='water'){noise(700,.7,.8);noise(2000,.4,.4,.1)}
 if(kind==='holed'){tone(500,200,.15,.4);[523,659,784,1047].forEach((f,i)=>tone(f,f,.35,.25,.3+i*.14))}
 S.flying=false;v.set(0,0,0);
 if(many()&&kind!=='rest')t=`${current.name}: ${t}`;
 advance(kind==='rest'&&many()?'':t);
}

// Zug weitergeben. t = Meldung zum letzten Schlag (kann leer sein).
export function advance(t=''){
 const n=whoIsNext();
 if(!n){
  S.roundOver=true;broadcast({t:'turn',all:true});
  const score=many()?' '+players.map(p=>`${p.name} ${p.strokes}`).join(', ')+'.':'';
  say(`${t}${score} Tippe auf den roten Knopf für eine neue Runde.`.trim());info();return;
 }
 const same=n===current;
 takeTurn(n);
 say(many()&&!same?`${t} ${n.name} ist dran.`.trim():t||'Nächster Schlag.');
}

// n ist am Zug: Golfer wechselt Hemdfarbe, schaut zur Fahne, nimmt seinen Schläger.
export function takeTurn(n){
 setCurrent(n);S.holding=false;S.turn=0;
 setShirt(n.color);face();setClub(n.club);autoClub();
 broadcast({t:'turn',id:n.id,name:n.name,color:css(n.color)});
 info();
}

// Alle zurück auf den Abschlag.
export function newRound(){
 for(const p of players){p.strokes=0;p.done=false;p.club=4;toTee(p)}
 S.roundOver=false;newWind();
 if(players.length){takeTurn(players[0]);say(many()?`Neue Runde. ${players[0].name} beginnt.`:'Neue Runde.')}
 else info();
}

// Knopf gedrückt (am Bildschirm oder vom Handy gemeldet): Kraft laden oder neue Runde.
export function press(){
 if(S.roundOver)return newRound();
 if(!current||S.flying)return;S.holding=true;S.peak=S.smooth=0;S.remotePeak=0;S.t0=performance.now();
}
// Knopf losgelassen: mit Knopfkraft (charge) oder mit gemessenem Schwung p schlagen.
export function release(isMotion,p,pk){
 if(!S.holding)return;S.holding=false;
 if(!isMotion)return hit(Math.max(.05,S.charge));
 if(pk<60)return say('Zu wenig Schwung. Versuch es nochmal.');
 hit(p);
}
