// Bodennetz eines Platzes, eingefärbt nach Untergrund.
import * as THREE from 'three';
import {scene} from '../scene.js';

const COLORS={water:0x5b6b45,sand:0xe8d28a,green:0x8fe06a,fairway:0x62b84a,rough:0x3f8a3c};

export function buildTerrain(course,rng){
 const {width,depth,z:cz}=course.ground,hw=width/2;
 let geo=new THREE.PlaneGeometry(width,depth,Math.round(width*1.8),Math.round(depth*1.8));geo.rotateX(-Math.PI/2);geo.translate(0,0,cz);
 // Gitter zur Mitte hin verdichten, außen gröber
 {const q=geo.attributes.position;for(let i=0;i<q.count;i++){const u=q.getX(i)/hw;q.setX(i,hw*Math.sign(u)*Math.pow(Math.abs(u),1.5))}}
 geo=geo.toNonIndexed();
 const p=geo.attributes.position,col=[];
 for(let i=0;i<p.count;i+=3){
  const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;
  const c=new THREE.Color(COLORS[course.surface(x,z)]).multiplyScalar(.93+rng()*.12);
  for(let k=0;k<3;k++)col.push(c.r,c.g,c.b);
 }
 for(let i=0;i<p.count;i++)p.setY(i,course.height(p.getX(i),p.getZ(i)));
 geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.computeVertexNormals();
 scene.add(new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true})));
}
