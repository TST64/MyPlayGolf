// Bodennetz eines Lochs, eingefärbt nach Untergrund. Auf dem Mond zusätzlich eine weite,
// grobe Kraterebene bis zum Horizont (auf der Erde verdeckt der Nebel den Rand).
import * as THREE from 'three';
import {scene} from '../scene.js';

const MAX_QUADS=200000; // Obergrenze für die Netzfeinheit, damit auch lange Löcher flüssig laufen (theme.quads)

export function buildTerrain(hole,theme,rng){
 const {x:cx,z:cz,width,depth}=hole.ground,res=Math.min(1.8,Math.sqrt((theme.quads??MAX_QUADS)/(width*depth)));
 let geo=new THREE.PlaneGeometry(width,depth,Math.round(width*res),Math.round(depth*res));geo.rotateX(-Math.PI/2);geo.translate(cx,0,cz);
 {const q=geo.attributes.position;for(let i=0;i<q.count;i++)q.setY(i,hole.height(q.getX(i),q.getZ(i)))}
 geo=geo.toNonIndexed();
 const p=geo.attributes.position,col=[];
 for(let i=0;i<p.count;i+=3){
  const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;
  const c=new THREE.Color(theme.colors[hole.surface(x,z)]).multiplyScalar(.93+rng()*.12);
  for(let k=0;k<3;k++)col.push(c.r,c.g,c.b);
 }
 geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.computeVertexNormals();
 const ground=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true}));ground.receiveShadow=true;scene.add(ground);

 if(theme.space){
  // Kraterebene rund um das Loch, etwas tiefer, damit sie den Spielbereich nicht überdeckt
  const S=7000,plain=new THREE.PlaneGeometry(S,S,140,140);plain.rotateX(-Math.PI/2);plain.translate(cx,0,cz);
  const q=plain.attributes.position,craters=[];for(let i=0;i<260;i++)craters.push({x:cx+(rng()-.5)*S,z:cz+(rng()-.5)*S,r:20+rng()*rng()*220});
  // Am Rand des Lochs an dessen Höhe anschließen, nach außen in die Ebene übergehen
  const hw=width/2,hd=depth/2,sm=t=>{t=Math.min(1,t);return t*t*(3-2*t)};
  for(let i=0;i<q.count;i++){const x=q.getX(i),z=q.getZ(i),ex=Math.max(0,Math.abs(x-cx)-hw),ez=Math.max(0,Math.abs(z-cz)-hd);
   if(!ex&&!ez){q.setY(i,hole.height(x,z)-2);continue}
   let y=-3+Math.sin(x*.004)*Math.cos(z*.003)*14;for(const c of craters){const r=Math.hypot(x-c.x,z-c.z)/c.r;if(r<1)y-=c.r*.15*(1-r*r);else if(r<1.3)y+=c.r*.05*(1-(r-1)/.3)}
   const t=sm(Math.hypot(ex,ez)/250),edge=hole.height(Math.max(cx-hw,Math.min(cx+hw,x)),Math.max(cz-hd,Math.min(cz+hd,z)));
   q.setY(i,edge*(1-t)+y*t-.3)}
  plain.computeVertexNormals();
  const m=new THREE.Mesh(plain,new THREE.MeshLambertMaterial({color:theme.colors.rough}));m.receiveShadow=true;scene.add(m);
 }
}
