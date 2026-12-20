// Lesehilfe fürs Grün: ein feines Gitter (1 m), das sich an die Oberfläche schmiegt, und Gefällepfeile.
// Das Gitter zeigt die Form (an Kuppen und Mulden biegen sich die Linien), die Pfeile zeigen, wohin ein Ball
// läuft: Spitze bergab, in gedeckten Grau-Grün-Tönen, je steiler desto wärmer (unter 1,5 % fast weißlich, bis 3 % hell
// oliv, bis 5 % ocker, darüber rötlich-braun).
// Für alle Plätze: abgetastet wird hole.surface/hole.height im Umkreis der Fahne.
import * as THREE from 'three';
import {scene} from '../scene.js';

const RADIUS=32,GRID=1,ARROW=2,LIFT=.025;
export function buildContours(hole){
 const {x:px,z:pz}=hole.pin,H=(x,z)=>hole.height(x,z),on=(x,z)=>hole.surface(x,z)==='green';
 // Gitter: Linienstücke von je 25 cm, nur auf dem Grün, knapp über dem Boden
 const pos=[],seg=.25;
 for(const dir of[0,1])for(let a=-RADIUS;a<=RADIUS;a+=GRID)for(let b=-RADIUS;b<RADIUS;b+=seg){
  const p=dir?[px+a,pz+b]:[px+b,pz+a],q=dir?[px+a,pz+b+seg]:[px+b+seg,pz+a];
  if(!on(...p)||!on(...q))continue;
  pos.push(p[0],H(...p)+LIFT,p[1],q[0],H(...q)+LIFT,q[1]);
 }
 if(!pos.length)return;
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 scene.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.38,depthWrite:false})));
 // Gefällepfeile: flache Dreiecke, Spitze bergab, Größe und Farbe nach Gefälle
 const arrows=[];
 for(let a=-RADIUS;a<=RADIUS;a+=ARROW)for(let b=-RADIUS;b<=RADIUS;b+=ARROW){
  const x=px+a+(Math.abs(b/ARROW)%2)*ARROW/2,z=pz+b;if(!on(x,z)||Math.hypot(x-px,z-pz)<.6)continue;
  const gx=(H(x+.3,z)-H(x-.3,z))/.6,gz=(H(x,z+.3)-H(x,z-.3))/.6,s=Math.hypot(gx,gz);if(s<.007)continue;
  arrows.push({x,y:H(x,z)+LIFT+.005,z,rot:Math.atan2(-gx,-gz),s});
 }
 if(!arrows.length)return;
 const tri=new THREE.BufferGeometry();tri.setAttribute('position',new THREE.Float32BufferAttribute([-.13,0,-.18, .13,0,-.18, 0,0,.2, -.13,0,-.18, 0,0,-.08, .13,0,-.18],3));
 tri.setAttribute('normal',new THREE.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0],3));
 const m=new THREE.InstancedMesh(tri,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.5,depthWrite:false,side:THREE.DoubleSide}),arrows.length);
 const o=new THREE.Object3D(),c=new THREE.Color();
 arrows.forEach((t,i)=>{o.position.set(t.x,t.y,t.z);o.rotation.set(0,t.rot,0);o.scale.setScalar(.42+Math.min(1,t.s/.06)*.35);o.updateMatrix();m.setMatrixAt(i,o.matrix);
  m.setColorAt(i,c.setHex(t.s<.015?0xd4ddcc:t.s<.03?0xc3cd92:t.s<.05?0xc8a46c:0xb87a68))});
 m.computeBoundingSphere();scene.add(m);
}
