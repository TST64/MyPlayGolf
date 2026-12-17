// Kulisse: Bäume, Büsche, Wolken, Vogel, Wasser, Pfähle, Berge, Loch und Fahne.
import * as THREE from 'three';
import {scene,mesh} from '../scene.js';
import {G,H,surface,hole,pond} from '../courses/testplatz.js';
import {wind} from '../wind.js';

export const trees=[],clouds=[];
for(let i=0;i<170;i++){
 const side=i%2?1:-1,x=side*(24+Math.random()*55),z=20-Math.random()*220,q=.6+Math.random()*.8,g=new THREE.Group();
 g.position.set(x,H(x,z)+G(x,z),z);g.scale.setScalar(q);scene.add(g);trees.push(g);
 const type=i%5,add=(geom,c,x,y,z)=>{const m=mesh(geom,c,x,y,z);g.add(m);return m};
 add(new THREE.CylinderGeometry(.35,.6,type===4?5:3.4,16,2),type===4?0xe6e2d8:0x7a5232,0,type===4?2.5:1.7,0);
 if(type<2)for(let k=0;k<3;k++)add(new THREE.ConeGeometry(2.8-k*.6,3.6,24,2),[0x2e6b3a,0x3c7d45][type],0,3.6+k*1.7,0);
 else if(type<4)for(const[x,y,z,r]of[[0,5,0,2.4],[1.5,4.2,.4,1.6],[-1.4,4.4,-.3,1.7],[.2,6.5,-.4,1.6]])add(new THREE.IcosahedronGeometry(r,2),type===2?0x4d8f3f:0x8aa632,x,y,z);
 else add(new THREE.IcosahedronGeometry(1.7,2),0x9cc25a,0,6.2,0).scale.y=1.7;
}
for(let i=0;i<150;i++){
 const x=(i%2?1:-1)*(18+Math.random()*30),z=15-Math.random()*200,r=.4+Math.random()*.6;
 if(surface(x,z)!=='rough')continue;
 for(let k=0;k<3;k++)mesh(new THREE.IcosahedronGeometry(r*(1-k*.2),1),[0x2f6f33,0x56933a,0x3f8040][i%3],x+(k-1)*r*.8,H(x,z)+G(x,z)+r*.6,z+(k%2)*r*.5);
}
for(let i=0;i<12;i++){
 const g=new THREE.Group();g.position.set(Math.random()*300-150,42+Math.random()*25,-80-Math.random()*170);scene.add(g);clouds.push(g);
 for(let k=0;k<9;k++){const r=2.5+Math.random()*3.5*(1-Math.abs(k-4)/6),m=mesh(new THREE.IcosahedronGeometry(r,2),0xffffff,(k-4)*2.6+Math.random()*2,r*.35,Math.random()*5-2.5);m.scale.y=.65;m.material.emissive.setHex(0x555f66);g.add(m)}
}

export const bird=new THREE.Group(),wings=[];scene.add(bird);
bird.add(mesh(new THREE.ConeGeometry(.25,1.2,6),0x222222,0,0,0));bird.children[0].rotation.z=-Math.PI/2;
for(const k of[-1,1]){const w=new THREE.Group(),m=mesh(new THREE.BoxGeometry(.45,.05,1.2),0x333333,0,0,k*.6);w.add(m);bird.add(w);wings.push(w)}

function water(g,x,z){const m=mesh(g,0x2f8fc4,x,-.25,z);m.rotation.x=-Math.PI/2;m.material.transparent=true;m.material.opacity=.8}
water(new THREE.CircleGeometry(11.8,40),pond.x,pond.z);water(new THREE.PlaneGeometry(40,4),0,-105);
for(let i=0;i<90;i++){const a=Math.random()*6.283,r=9.5+Math.random()*2.3;mesh(new THREE.ConeGeometry(.09,1+Math.random(),5),0x5d7d2a,pond.x+Math.cos(a)*r,.1,pond.z+Math.sin(a)*r)}
for(let i=0;i<14;i++){const a=Math.random()*6.283,r=Math.random()*8;mesh(new THREE.CylinderGeometry(.6,.6,.05,9),0x3f8f3a,pond.x+Math.cos(a)*r,-.2,pond.z+Math.sin(a)*r)}

function stake(c,x,z){mesh(new THREE.CylinderGeometry(.12,.12,1.2,6),c,x,G(x,z)+.6,z)}
for(let z=30;z>=-230;z-=10){stake(0xffffff,-50,z);stake(0xffffff,50,z)}
for(let a=0;a<6.28;a+=.52)stake(0xd92b2b,pond.x+Math.cos(a)*13.5,pond.z+Math.sin(a)*13.5);
for(let x=-20;x<=20;x+=8){stake(0xf2d21b,x,-101.8);stake(0xf2d21b,x,-108.2)}

for(let i=0;i<9;i++)mesh(new THREE.ConeGeometry(30+Math.random()*25,25+Math.random()*30,5),0x7593a0,-160+i*40,8,-260);

// Loch, Fahnenstange und wehende Fahne
mesh(new THREE.CircleGeometry(.6,10),0x111111,hole.x,.03,hole.z).rotation.x=-Math.PI/2;
mesh(new THREE.CylinderGeometry(.1,.1,7,5),0xffffff,hole.x,3.5,hole.z);
export const flag=new THREE.Group();flag.position.set(hole.x,6.3,hole.z);scene.add(flag);
const cg=new THREE.PlaneGeometry(2.4,1.4,24,8);cg.translate(1.2,0,0);const rest=cg.attributes.position.array.slice();
const cloth=mesh(cg,0xe8503a,0,0,0);cloth.material.side=THREE.DoubleSide;flag.add(cloth);
export function wave(t){const q=cg.attributes.position;for(let i=0;i<q.count;i++){const x=rest[i*3];q.setZ(i,Math.sin(x*3.2-t*(4+wind.v))*.11*x);q.setY(i,rest[i*3+1]-x*x*.06*(1-wind.v/8))}q.needsUpdate=true;cg.computeVertexNormals()}
