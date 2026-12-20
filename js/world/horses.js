// Pferde auf einer Pferdeweide (Editor: Fläche „Pferdeweide“). Jedes Pferd grast eine Weile mit gesenktem Kopf
// und läuft dann gemächlich zu einer anderen Stelle der Weide. Low-Poly wie die Rehe, etwa 1,6 m Widerrist.
import * as THREE from 'three';
import {scene,mesh} from '../scene.js';
import {inside} from '../courses/real.js';
import {sound} from '../audio.js';

const COATS=[[0x6b4226,0x2a1a10],[0x3b2a1e,0x15100c],[0xe8e2d6,0xb8b0a0],[0x9a6a3a,0xf0e8dc],[0x222222,0x111111]];
const horses=[];
export function resetHorses(){horses.length=0}

function part(par,geo,c,x,y,z){const m=mesh(geo,c,x,y,z);par.add(m);return m}
function makeHorse(coat){
 const [c,dark]=coat,g=new THREE.Group(),body=new THREE.Group();g.add(body);
 part(body,new THREE.IcosahedronGeometry(.6,1),c,0,1.35,0).scale.set(1.75,.82,.72);
 const neck=new THREE.Group();neck.position.set(.85,1.55,0);body.add(neck);
 part(neck,new THREE.CylinderGeometry(.2,.3,.95,7),c,.22,.38,0).rotation.z=-.55;
 part(neck,new THREE.BoxGeometry(.08,.7,.06),dark,.05,.45,0).rotation.z=-.55;     // Mähne
 const head=new THREE.Group();head.position.set(.48,.78,0);neck.add(head);
 part(head,new THREE.CylinderGeometry(.11,.19,.62,7),c,.22,-.12,0).rotation.z=-1.25;
 for(const z of[-.08,.08])part(head,new THREE.ConeGeometry(.05,.16,4),c,0,.14,z);
 const tail=part(body,new THREE.ConeGeometry(.1,.85,6),dark,-1.05,1.15,0);tail.rotation.z=-.35;
 const legs=[];
 for(const [x,z] of[[.68,-.2],[.68,.2],[-.68,-.2],[-.68,.2]]){
  const hip=new THREE.Group();hip.position.set(x,1.12,z);body.add(hip);legs.push(hip);
  part(hip,new THREE.CylinderGeometry(.08,.06,1.05,6),c,0,-.53,0);
  part(hip,new THREE.CylinderGeometry(.075,.085,.1,6),dark,0,-1.07,0);
 }
 scene.add(g);return{g,body,neck,head,tail,legs};
}

// pts = Umriss der Weide [[x,z],…], n = Anzahl, height(x,z) = Bodenhöhe
export function makeHorses(pts,n,height){
 const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]),bb=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];
 // Zufallspunkt in der Weide, mit Abstand zum Zaun
 const spot=()=>{for(let k=0;k<60;k++){const x=bb[0]+Math.random()*(bb[1]-bb[0]),z=bb[2]+Math.random()*(bb[3]-bb[2]);
  if(inside(pts,x,z)&&[[2,0],[-2,0],[0,2],[0,-2]].every(([dx,dz])=>inside(pts,x+dx,z+dz)))return{x,z}}return{x:(bb[0]+bb[1])/2,z:(bb[2]+bb[3])/2}};
 for(let i=0;i<n;i++){
  const h=makeHorse(COATS[(i+Math.floor(Math.random()*5))%COATS.length]),p=spot();
  Object.assign(h,{x:p.x,z:p.z,dir:Math.random()*6.283,goal:null,graze:3+Math.random()*10,phase:Math.random()*6,spot,height});
  horses.push(h);place(h);
 }
}
function place(h){h.g.position.set(h.x,h.height(h.x,h.z),h.z);h.g.rotation.y=-h.dir}

// Pro Bild
// Wiehern nur, wenn ein Pferd in der Nähe ist (bis 80 m vom Ball bzw. Spieler), selten (alle 60 bis 175 Sekunden)
// und leiser je weiter weg. near = Position des Spielers (aus main.js), ohne sie kein Wiehern (z. B. in der Vorschau).
const NEIGH_RANGE=80;let nextNeigh=30;
export function updateHorses(sec,dt,near){
 if(horses.length&&near&&sec>nextNeigh){
  let dmin=Infinity;for(const h of horses)dmin=Math.min(dmin,Math.hypot(h.x-near.x,h.z-near.z));
  if(dmin<NEIGH_RANGE)sound('pferd',.22*(1-.7*dmin/NEIGH_RANGE),0,.92+Math.random()*.16);
  nextNeigh=sec+60+Math.random()*115}
 for(const h of horses){
  let speed=0;
  if(h.graze>0){h.graze-=dt;if(h.graze<=0)h.goal=h.spot()}
  else if(h.goal){
   const dx=h.goal.x-h.x,dz=h.goal.z-h.z,L=Math.hypot(dx,dz);
   if(L<.5){h.goal=null;h.graze=6+Math.random()*14}
   else{const want=Math.atan2(dz,dx);let d=want-h.dir;d=Math.atan2(Math.sin(d),Math.cos(d));h.dir+=Math.max(-1,Math.min(1,d))*dt*1.2;
    speed=Math.abs(d)<.6?1.1:.3;h.x+=Math.cos(h.dir)*speed*dt;h.z+=Math.sin(h.dir)*speed*dt}
  }
  place(h);
  h.phase+=dt*speed*4.5;const sw=Math.sin(h.phase)*(speed>0?.35:0);
  h.legs.forEach((l,i)=>l.rotation.z=(i===0||i===3?1:-1)*sw);
  // grasen: Hals und Kopf weit nach unten, ab und zu ein kurzes Heben
  const down=h.graze>0?.9+.15*Math.sin(sec*.7+h.phase):0;h.neck.rotation.z+=(-down-h.neck.rotation.z)*Math.min(1,dt*2);
  h.tail.rotation.x=Math.sin(sec*1.3+h.phase)*.25;
 }
}
