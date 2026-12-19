// Rehe: ab und zu kreuzen ein oder zwei Rehe vor dem Spieler das Fairway von links nach rechts,
// bleiben in der Mitte kurz stehen und schauen herüber. Fliegt ein Ball nah vorbei, laufen sie davon.
// Nur auf Plätzen mit Luft (nicht auf dem Mond) und nur dort, wo gezeichnet wird (Bildschirm, Alleinspielen).
import * as THREE from 'three';
import {scene,mesh} from '../scene.js';
import {S} from '../state.js';
import {hole,theme} from '../courses/index.js';

const BROWN=0x8a5a33,LIGHT=0xc9a27a,DARK=0x3a2a1c;
function part(parent,geo,c,x,y,z){const m=mesh(geo,c,x,y,z);parent.add(m);return m}
// Ein Reh, etwa 1,6 m lang und 0,9 m Schulterhöhe. Blickrichtung +x. Beine hängen an Gelenken (Gruppen).
function makeDeer(){
 const g=new THREE.Group(),body=new THREE.Group();g.add(body);
 part(body,new THREE.IcosahedronGeometry(.5,1),BROWN,0,1,0).scale.set(1.35,.62,.52);
 part(body,new THREE.IcosahedronGeometry(.3,1),LIGHT,0,.84,0).scale.set(1.6,.5,.75);
 part(body,new THREE.IcosahedronGeometry(.1,0),0xffffff,-.68,1.1,0).scale.set(.6,1,1); // Spiegel (weißer Po)
 const neck=new THREE.Group();neck.position.set(.5,1.15,0);body.add(neck);
 part(neck,new THREE.CylinderGeometry(.09,.13,.55,6),BROWN,.12,.24,0).rotation.z=-.5;
 const head=new THREE.Group();head.position.set(.26,.5,0);neck.add(head);
 part(head,new THREE.ConeGeometry(.12,.38,6),BROWN,.16,-.03,0).rotation.z=-Math.PI/2-.3;
 part(head,new THREE.IcosahedronGeometry(.04,0),DARK,.34,-.1,0);
 for(const z of[-.08,.08]){const e=part(head,new THREE.ConeGeometry(.05,.18,4),BROWN,-.02,.14,z);e.rotation.x=z*4}
 const legs=[];
 for(const [x,z] of[[.42,-.13],[.42,.13],[-.42,-.13],[-.42,.13]]){
  const hip=new THREE.Group();hip.position.set(x,.95,z);body.add(hip);legs.push(hip);
  part(hip,new THREE.CylinderGeometry(.05,.035,.95,5),BROWN,0,-.47,0);
  part(hip,new THREE.CylinderGeometry(.04,.04,.06,5),DARK,0,-.94,0);
 }
 g.visible=false;scene.add(g);
 return{g,body,neck,head,legs};
}
const herd=[makeDeer(),makeDeer()];

let next=0,active=false,forHole=null,pause=0;
// Ein Durchgang: Start- und Endpunkt, Weg in Metern, Tempo, Stopp in der Mitte
const runs=[];
const DUR_WAIT=[60,150]; // Sekunden bis zum nächsten Auftritt

function spawn(b,aim){
 const fx=Math.sin(aim),fz=-Math.cos(aim),rx=-fz,rz=fx;
 for(let tries=0;tries<6;tries++){
  const D=25+Math.random()*30,cx=b.x+fx*D,cz=b.z+fz*D,half=45;
  // nicht durchs Wasser und nicht über die Fahne laufen lassen
  let ok=true;for(let t=-half;t<=half;t+=3){const x=cx+rx*t,z=cz+rz*t;if(hole.surface(x,z)==='water'||Math.hypot(x-hole.pin.x,z-hole.pin.z)<8){ok=false;break}}
  if(!ok)continue;
  const n=Math.random()<.45?2:1;runs.length=0;
  for(let i=0;i<n;i++)runs.push({d:herd[i],sx:cx-rx*half-fx*i*3,sz:cz-rz*half-fz*i*3,dx:rx,dz:rz,len:2*half,s:-i*4,v:2.6,stop:half+(Math.random()*8-4),flee:false,phase:Math.random()*6});
  for(const r of runs)r.d.g.visible=true;
  active=true;pause=0;return;
 }
}
function end(){active=false;for(const d of herd)d.g.visible=false;next=performance.now()/1000+DUR_WAIT[0]+Math.random()*(DUR_WAIT[1]-DUR_WAIT[0])}

// Zum Ausprobieren (Konsole): import('./js/world/deer.js').then(m=>m.callDeer())
export function callDeer(){next=0;forHole=hole}

// Pro Bild: b = Ball im Blick, ball = fliegender Ball (oder null)
export function updateDeer(sec,dt,b,aim,ball){
 if(S.pad)return;
 if(forHole!==hole){forHole=hole;end();next=sec+20+Math.random()*40}
 if(theme.space){if(active)end();return}
 if(!active){if(sec>next&&!S.flying)spawn(b,aim);if(!active)return}
 let alive=false;
 for(const r of runs){
  const x0=r.sx+r.dx*r.s,z0=r.sz+r.dz*r.s;
  if(ball&&Math.hypot(ball.x-x0,ball.z-z0)<9)r.flee=true;
  // in der Mitte kurz stehen bleiben und herüberschauen
  let speed=r.flee?7:r.v,look=0;
  if(!r.flee&&r.s>=r.stop&&r.s<r.stop+.01+speed*dt){pause=Math.max(pause,2.5+Math.random()*2)}
  if(pause>0&&!r.flee&&Math.abs(r.s-r.stop)<1){speed=0;look=1}
  r.s+=speed*dt;
  if(r.s<r.len)alive=true;
  const x=r.sx+r.dx*r.s,z=r.sz+r.dz*r.s,d=r.d;
  d.g.visible=r.s>-.5&&r.s<r.len;
  d.g.position.set(x,hole.height(x,z),z);d.g.rotation.y=Math.atan2(-r.dz,r.dx);
  // Gangart: Schritt bzw. Sprung beim Flüchten
  r.phase+=dt*(speed>0?speed*3.2:0);
  const sw=speed>0?Math.sin(r.phase):0,amp=r.flee?.7:.4;
  // diagonale Paare im Gleichtakt (vorne links mit hinten rechts)
  d.legs.forEach((l,i)=>l.rotation.z=(i===0||i===3?1:-1)*sw*amp);
  d.body.position.y=speed>0?Math.abs(Math.sin(r.phase))*(r.flee?.18:.04):0;
  d.neck.rotation.z=look?.15:r.flee?-.25:0;d.head.rotation.y=look?Math.sin(sec*.8)*.3+1.2:0;
 }
 if(pause>0)pause-=dt;
 if(!alive)end();
}
