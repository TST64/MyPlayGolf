// Bodennetz des Platzes, eingefärbt nach Untergrund.
import * as THREE from 'three';
import {scene} from '../scene.js';
import {G,H,surface,colors} from '../courses/testplatz.js';

let geo=new THREE.PlaneGeometry(200,300,360,540);geo.rotateX(-Math.PI/2);geo.translate(0,0,-90);
// Seitlich gröber werden: Gitter zur Mitte hin verdichten.
{const q=geo.attributes.position;for(let i=0;i<q.count;i++){const u=q.getX(i)/100;q.setX(i,100*Math.sign(u)*Math.pow(Math.abs(u),1.5))}}
geo=geo.toNonIndexed();
const p=geo.attributes.position,col=[];
for(let i=0;i<p.count;i+=3){
 const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;
 const c=new THREE.Color(colors[surface(x,z)]).multiplyScalar(.93+Math.random()*.12);
 for(let k=0;k<3;k++)col.push(c.r,c.g,c.b);
}
for(let i=0;i<p.count;i++)p.setY(i,H(p.getX(i),p.getZ(i))+G(p.getX(i),p.getZ(i)));
geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.computeVertexNormals();
scene.add(new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true})));
