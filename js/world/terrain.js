// Bodennetz eines Lochs, eingefärbt nach Untergrund. Auf dem Mond zusätzlich eine weite,
// grobe Kraterebene bis zum Horizont (auf der Erde verdeckt der Nebel den Rand).
import * as THREE from 'three';
import {scene,ren} from '../scene.js';
import {TEE_HALF} from '../courses/index.js';
import {Q} from '../quality.js';

const MAX_QUADS=100000; // Obergrenze für die Netzfeinheit (theme.quads). Das Bodenbild trägt die Flächenränder,
                        // darum reicht ein gröberes Netz; das spart Rechenzeit und Strom.

// Bodenbild (glatte Flächenränder): Leinwand über das ganze Bodennetz, Norden oben.
// Bis 8 Pixel je Meter, höchstens etwa 6 Millionen Pixel (Speicher auf Handy und Fernseher) und 4096 je Seite.
function paintGround(hole,theme){
 const {x:cx,z:cz,width,depth}=hole.ground,ppm=Math.min(Q().ppm,Math.sqrt(6e6/(width*depth)),4096/Math.max(width,depth));
 const cv=document.createElement('canvas');cv.width=Math.round(width*ppm);cv.height=Math.round(depth*ppm);
 const c=cv.getContext('2d');c.setTransform(ppm,0,0,ppm,-(cx-width/2)*ppm,-(cz-depth/2)*ppm);
 hole.paint(c,theme.colors);
 // Abschlagfläche, die loadCourse() um den Abschlag legt (nicht, wenn der Platz selbst eine hat)
 if(hole.onTee){c.save();c.translate(hole.tee.x,hole.tee.z);c.rotate(hole.teeDir);c.fillStyle='#'+theme.colors.tee.toString(16).padStart(6,'0');
 c.fillRect(-TEE_HALF.w,-TEE_HALF.l,2*TEE_HALF.w,2*TEE_HALF.l);c.restore()}
 const t=new THREE.CanvasTexture(cv);t.anisotropy=ren.capabilities.getMaxAnisotropy();return t;
}

// Mondbuggy-Rennen (buggy.js): ebnet die Kraterebene dort ein, wo die Rennstrecke liegt. f(x,z,y) liefert die neue Höhe.
export const plainHook={f:null};

export const GROUND_IMAGE=1; // Kennung für die Editor-Vorschau: diese Fassung kann Bodenbilder malen

export function buildTerrain(hole,theme,rng){
 const {x:cx,z:cz,width,depth}=hole.ground,res=Math.min(1.3,Math.sqrt(Math.min(theme.quads??MAX_QUADS,Q().quads)/(width*depth)));
 let geo=new THREE.PlaneGeometry(width,depth,Math.round(width*res),Math.round(depth*res));geo.rotateX(-Math.PI/2);geo.translate(cx,0,cz);
 {const q=geo.attributes.position;for(let i=0;i<q.count;i++)q.setY(i,hole.height(q.getX(i),q.getZ(i)))}
 geo=geo.toNonIndexed();
 const p=geo.attributes.position,col=[],map=hole.paint?paintGround(hole,theme):null;
 for(let i=0;i<p.count;i+=3){
  const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;
  // mit Bodenbild nur leichte Helligkeitsunterschiede je Dreieck, sonst Farbe nach Untergrund
  const c=map?new THREE.Color(1,1,1).multiplyScalar(.95+rng()*.08):new THREE.Color(theme.colors[hole.surface(x,z)]).multiplyScalar(.93+rng()*.12);
  for(let k=0;k<3;k++)col.push(c.r,c.g,c.b);
 }
 geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.computeVertexNormals();
 const ground=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,map}));ground.receiveShadow=true;ground.userData.ground=true;scene.add(ground);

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
   const v=edge*(1-t)+y*t-.3;q.setY(i,plainHook.f?plainHook.f(x,z,v):v)}
  plain.computeVertexNormals();
  const m=new THREE.Mesh(plain,new THREE.MeshLambertMaterial({color:theme.colors.rough}));m.receiveShadow=true;scene.add(m);
 }
}
