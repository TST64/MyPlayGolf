// Kulisse: Bausteine (Bäume, Büsche, Wasser, Pfähle, Berge), die ein Platz in decorate() aufstellt,
// dazu Himmel (Wolken, Vogel) und Loch mit Fahne, die jeder Platz bekommt.
import * as THREE from 'three';
import {scene,mesh} from '../scene.js';
import {wind} from '../wind.js';

export const trees=[],clouds=[],wings=[];
export const bird=new THREE.Group();
export const flag=new THREE.Group();
const cg=new THREE.PlaneGeometry(2.4,1.4,24,8);cg.translate(1.2,0,0);const rest=cg.attributes.position.array.slice();

// Bausteine für course.decorate(kit). y ist jeweils die Bodenhöhe am Fußpunkt.
const kit={
 // type 0..4: Tanne dunkel, Tanne hell, Laubbaum, Laubbaum gelbgrün, Birke
 tree(type,x,y,z,q){
  const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(q);scene.add(g);trees.push(g);
  const add=(geom,c,x,y,z)=>{const m=mesh(geom,c,x,y,z);g.add(m);return m};
  add(new THREE.CylinderGeometry(.35,.6,type===4?5:3.4,16,2),type===4?0xe6e2d8:0x7a5232,0,type===4?2.5:1.7,0);
  if(type<2)for(let k=0;k<3;k++)add(new THREE.ConeGeometry(2.8-k*.6,3.6,24,2),[0x2e6b3a,0x3c7d45][type],0,3.6+k*1.7,0);
  else if(type<4)for(const[x,y,z,r]of[[0,5,0,2.4],[1.5,4.2,.4,1.6],[-1.4,4.4,-.3,1.7],[.2,6.5,-.4,1.6]])add(new THREE.IcosahedronGeometry(r,2),type===2?0x4d8f3f:0x8aa632,x,y,z);
  else add(new THREE.IcosahedronGeometry(1.7,2),0x9cc25a,0,6.2,0).scale.y=1.7;
 },
 bush(x,y,z,r,shade=0){
  for(let k=0;k<3;k++)mesh(new THREE.IcosahedronGeometry(r*(1-k*.2),1),[0x2f6f33,0x56933a,0x3f8040][shade%3],x+(k-1)*r*.8,y+r*.6,z+(k%2)*r*.5);
 },
 pond(r,x,z){water(new THREE.CircleGeometry(r,40),x,z)},
 channel(w,depth,x,z){water(new THREE.PlaneGeometry(w,depth),x,z)},
 reed(x,z,h){mesh(new THREE.ConeGeometry(.09,h,5),0x5d7d2a,x,.1,z)},
 lily(x,z){mesh(new THREE.CylinderGeometry(.6,.6,.05,9),0x3f8f3a,x,-.2,z)},
 stake(color,x,y,z){mesh(new THREE.CylinderGeometry(.12,.12,1.2,6),{white:0xffffff,red:0xd92b2b,yellow:0xf2d21b}[color]??color,x,y+.6,z)},
 mountain(x,z,r,h){mesh(new THREE.ConeGeometry(r,h,5),0x7593a0,x,8,z)},
};
function water(g,x,z){const m=mesh(g,0x2f8fc4,x,-.25,z);m.rotation.x=-Math.PI/2;m.material.transparent=true;m.material.opacity=.8}

export function buildScenery(course,hole,rng){
 // Reste eines vorher gebauten Platzes vergessen (world/index.js entfernt sie aus der Szene)
 trees.length=clouds.length=wings.length=0;bird.clear();flag.clear();
 course.decorate({...kit,rng});

 for(let i=0;i<12;i++){
  const g=new THREE.Group();g.position.set(rng()*300-150,42+rng()*25,-80-rng()*170);scene.add(g);clouds.push(g);
  for(let k=0;k<9;k++){const r=2.5+rng()*3.5*(1-Math.abs(k-4)/6),m=mesh(new THREE.IcosahedronGeometry(r,2),0xffffff,(k-4)*2.6+rng()*2,r*.35,rng()*5-2.5);m.scale.y=.65;m.material.emissive.setHex(0x555f66);g.add(m)}
 }

 scene.add(bird);
 bird.add(mesh(new THREE.ConeGeometry(.25,1.2,6),0x222222,0,0,0));bird.children[0].rotation.z=-Math.PI/2;
 for(const k of[-1,1]){const w=new THREE.Group(),m=mesh(new THREE.BoxGeometry(.45,.05,1.2),0x333333,0,0,k*.6);w.add(m);bird.add(w);wings.push(w)}

 // Loch, Fahnenstange und Fahne
 const {x,z}=hole.pin,y=course.height(x,z);
 mesh(new THREE.CircleGeometry(.6,10),0x111111,x,y+.03,z).rotation.x=-Math.PI/2;
 mesh(new THREE.CylinderGeometry(.1,.1,7,5),0xffffff,x,y+3.5,z);
 flag.position.set(x,y+6.3,z);scene.add(flag);
 const cloth=mesh(cg,0xe8503a,0,0,0);cloth.material.side=THREE.DoubleSide;flag.add(cloth);
}

// Pro Bild: Fahne im Wind flattern lassen.
export function wave(t){const q=cg.attributes.position;for(let i=0;i<q.count;i++){const x=rest[i*3];q.setZ(i,Math.sin(x*3.2-t*(4+wind.v))*.11*x);q.setY(i,rest[i*3+1]-x*x*.06*(1-wind.v/8))}q.needsUpdate=true;cg.computeVertexNormals()}
