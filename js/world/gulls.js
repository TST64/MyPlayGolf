// Möwen: kreisen über der Küste (Punkte aus sea.js, etwas vor der Brandung), gleiten meist und schlagen ab und zu
// mit den Flügeln. Low-Poly wie Enten und Rehe, etwas größer als echt, damit man sie sieht.
import * as THREE from 'three';
import {scene} from '../scene.js';

const S=1.7;
let gulls=[],coast=[],lvl=0,H=null;
export function setCoast(c,level,height){coast=c;lvl=level;H=height}
export function resetGulls(){for(const g of gulls)if(g.g)scene.remove(g.g);gulls=[];coast=[]}

const BALL=new THREE.SphereGeometry(1,8,6),BOX=new THREE.BoxGeometry(1,1,1),CONE=new THREE.ConeGeometry(1,1,5);
function part(geo,color,x,y,z,sx,sy,sz,parent){const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color}));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;parent.add(m);return m}
// Blickrichtung +x
function makeGull(){
 const g=new THREE.Group(),body=new THREE.Group();g.add(body);
 part(BALL,0xf4f5f6,0,0,0,.3,.09,.1,body);                 // Rumpf
 part(BALL,0xf4f5f6,.28,.05,0,.075,.07,.065,body);          // Kopf
 const beak=part(CONE,0xf0c030,.38,.04,0,.02,.08,.02,body);beak.rotation.z=-Math.PI/2;
 part(BOX,0xe8eaec,-.3,.01,0,.14,.015,.1,body);             // Schwanz
 const wings=[-1,1].map(s=>{
  const w=new THREE.Group();w.position.set(.02,.04,s*.07);body.add(w);
  part(BOX,0xc9d0d6,0,0,s*.2,.17,.014,.4,w);                // Innenflügel
  const o=new THREE.Group();o.position.set(-.01,0,s*.4);w.add(o);
  part(BOX,0xb4bcc4,-.02,0,s*.15,.13,.012,.3,o);            // Außenflügel
  part(BOX,0x202020,-.04,0,s*.31,.09,.012,.06,o);           // schwarze Spitzen
  return{w,o,s};
 });
 g.scale.setScalar(S);g.rotation.order='YXZ';scene.add(g);
 return{g,body,wings};
}

function spawn(b){
 const near=coast.map(p=>({p,d:Math.hypot(p.x-b.x,p.z-b.z)})).filter(o=>o.d<350).sort((a,c)=>a.d-c.d).slice(0,40);
 if(!near.length){gulls=[{none:true}];return}
 gulls=Array.from({length:4+Math.floor(Math.random()*4)},()=>{
  const c=near[Math.floor(Math.random()*near.length)].p,m=makeGull();
  return{...m,c,r:12+Math.random()*25,h:14+Math.random()*20,w:(.22+Math.random()*.2)*(Math.random()<.5?-1:1),a:Math.random()*6.28,ph:Math.random()*10};
 });
}

export function updateGulls(sec,dt,b){
 if(!coast.length)return;
 if(!gulls.length)spawn(b);
 for(const m of gulls){
  if(m.none)continue;
  m.a+=m.w*dt;
  const x=m.c.x+Math.cos(m.a)*m.r,z=m.c.z+Math.sin(m.a)*m.r,y=Math.max(lvl+m.h,H(x,z)+9)+Math.sin(sec*.5+m.ph)*2;
  m.g.position.set(x,y,z);
  // Flugrichtung: Tangente an den Kreis; in die Kurve legen
  const dx=-Math.sin(m.a)*Math.sign(m.w),dz=Math.cos(m.a)*Math.sign(m.w);
  m.g.rotation.y=Math.atan2(-dz,dx);m.g.rotation.x=Math.sign(m.w)*.35;
  // meist gleiten (Flügel leicht als M), ab und zu ein paar Flügelschläge
  const flap=Math.sin(sec*.35+m.ph)>.55?Math.sin(sec*9+m.ph)*.55:.1;
  for(const {w,o,s} of m.wings){w.rotation.x=-s*(.12+flap);o.rotation.x=s*(.22+flap*.4)}
 }
}
