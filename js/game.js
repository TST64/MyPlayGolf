// Ball, Schlag, Flug- und Rollphysik, Strafschläge, Einlochen, neue Runde.
// Gelände und Regeln kommen vom aktiven Platz (courses/index.js).
import * as THREE from 'three';
import {$,d} from './util.js';
import {S,R,send} from './state.js';
import {scene,mesh} from './scene.js';
import {course,hole} from './courses/index.js';
import {wind,newWind} from './wind.js';
import {noise,tone} from './audio.js';
import {CLUBS,setClub,autoClub} from './clubs.js';
import {info,say} from './hud.js';

export const ball=mesh(new THREE.IcosahedronGeometry(R,1),0xffffff,0,R,0);
const v=new THREE.Vector3();

// Flugbahn als weiße Linie
const trail=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xffffff}));trail.frustumCulled=false;scene.add(trail);let path=[];
export function trace(b){if(path.length<900){path.push(b.clone());trail.geometry.dispose();trail.geometry=new THREE.BufferGeometry().setFromPoints(path)}}

// Ball auf den Abschlag des aktuellen Lochs legen.
export function toTee(){const {x,z}=hole.tee;ball.position.set(x,course.height(x,z)+R,z)}
// Zur Fahne ausrichten.
export function face(){S.aim=Math.atan2(hole.pin.x-ball.position.x,-(hole.pin.z-ball.position.z))}

export function hit(power){
 if(S.flying||S.done)return;
 const s=course.surface(ball.position.x,ball.position.z),club=CLUBS[$('club').value];
 const speed=power*club[1]*(s==='sand'?.55:s==='rough'?.75:1),up=club[2]*Math.PI/180;
 S.last={x:ball.position.x,y:ball.position.y,z:ball.position.z};
 v.set(Math.sin(S.aim)*Math.cos(up),Math.sin(up),-Math.cos(S.aim)*Math.cos(up)).multiplyScalar(speed);
 S.strokes++;S.flying=true;S.swingAt=performance.now();path=[ball.position.clone()];S.swingPow=power;noise(900,.18,.3*power);noise(3500,.06,.9,.18);tone(1400,300,.07,.5*power+.1,.18);say(`Kraft ${Math.round(power*100)} %`);
 navigator.vibrate&&navigator.vibrate(40);
}

// Ein Physikschritt von dt Sekunden.
export function step(dt){
 const b=ball.position,G=course.height,pin=hole.pin;
 if(b.y>G(b.x,b.z)+R||v.y>0){v.y-=9.81*dt;v.x+=wind.x*.18*dt;v.z+=wind.z*.18*dt;b.addScaledVector(v,dt)}
 if(b.y<=G(b.x,b.z)+R){
  b.y=G(b.x,b.z)+R;v.x-=(G(b.x+.3,b.z)-G(b.x-.3,b.z))/.6*9.81*dt;v.z-=(G(b.x,b.z+.3)-G(b.x,b.z-.3))/.6*9.81*dt;const s=course.surface(b.x,b.z);
  if(course.isOut(b.x,b.z)){S.strokes++;b.set(S.last.x,S.last.y,S.last.z);stop('Im Aus! Ein Strafschlag.');return}
  if(s==='water'){S.strokes++;b.set(S.last.x,S.last.y,S.last.z);stop('Platsch! Ein Strafschlag, zurück zur letzten Stelle.');return}
  if(v.y<-3&&s!=='sand'){noise(250,.1,.4);v.y*=-.35;v.x*=.65;v.z*=.65}
  else{
   v.y=0;const h=Math.hypot(v.x,v.z),brake={green:3,fairway:6,rough:14,sand:30}[s],n=Math.max(0,h-brake*dt);
   if(h){v.x*=n/h;v.z*=n/h}
   b.addScaledVector(v,dt);b.y=G(b.x,b.z)+R;
   if(d(pin,b.x,b.z)<.7&&n<5){b.set(pin.x,G(pin.x,pin.z)-.5,pin.z);S.done=true;stop(`Eingelocht mit ${S.strokes} Schlägen. Tippe auf den roten Knopf für eine neue Runde.`);return}
   if(n<.1)stop('Nächster Schlag.');
  }
 }
}

function stop(t){
 if(t.startsWith('Platsch')){noise(700,.7,.8);noise(2000,.4,.4,.1)}
 if(t.startsWith('Eingelocht')){tone(500,200,.15,.4);[523,659,784,1047].forEach((f,i)=>tone(f,f,.35,.25,.3+i*.14))}S.flying=false;v.set(0,0,0);if(!S.done){face();autoClub()}say(t);info()}

// Knopf gedrückt (am Bildschirm oder vom Handy gemeldet): Kraft laden oder neue Runde.
export function press(){
 if(S.done){toTee();S.done=false;S.strokes=0;newWind();face();setClub(4);send({t:'club',v:4});info();say('Neue Runde.');return}
 if(S.flying)return;S.holding=true;S.peak=S.smooth=0;S.remotePeak=0;S.t0=performance.now();
}
// Knopf losgelassen: mit Knopfkraft (charge) oder mit gemessenem Schwung p schlagen.
export function release(isMotion,p,pk){
 if(!S.holding)return;S.holding=false;
 if(!isMotion)return hit(Math.max(.05,S.charge));
 if(pk<60)return say('Zu wenig Schwung. Versuch es nochmal.');
 hit(p);
}
