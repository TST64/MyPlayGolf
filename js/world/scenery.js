// Kulisse: Bausteine (Bäume, Büsche, Wasser, Pfähle, Felsen, Berge), die ein Loch in decorate() aufstellt,
// dazu Abschlagmarken, Loch mit Fahne und der Himmel: Wolken und Vogel auf der Erde,
// Sterne und die Erde am Horizont auf dem Mond.
import * as THREE from 'three';
import {scene,mesh} from '../scene.js';
import {wind} from '../wind.js';
import {building,terrace,bridge} from './buildings.js';
import {makeHorses,resetHorses} from './horses.js';
import {addPond,resetPonds} from './shark.js';
import {resetDucks} from './ducks.js';
import {resetGulls} from './gulls.js';
import {buildSea} from './sea.js';
import {Q} from '../quality.js';

export const trees=[],clouds=[],wings=[];

// Bäume im Wind: Der Stamm bleibt stehen, die Krone schwingt (im Vertex-Shader, gilt auch für Instanzen).
// Ausschlag = Wind · Böe · Kronengröße, jeder Baum mit eigenem Takt (aus seiner Lage). main.js setzt SWAY je Bild.
// a, b: Anteil der Bewegung unten bzw. Zuwachs nach oben innerhalb der Krone (Geometrie-y); size: Kronengröße,
// wenn sie nicht in der Matrix steckt.
export const SWAY={uSwayT:{value:0},uSwayW:{value:new THREE.Vector2()}};
function swaying(mat,a=.6,b=.4,size=1){
 if(!Q().sway)return mat; // Grafikqualität Niedrig: kein Wind in Bäumen und Gras
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,SWAY);
  s.vertexShader='uniform float uSwayT;\nuniform vec2 uSwayW;\n'+s.vertexShader.replace('#include <project_vertex>',`
  mat4 swM=modelMatrix;
  #ifdef USE_INSTANCING
  swM=swM*instanceMatrix;
  #endif
  vec4 swP=swM*vec4(transformed,1.0);
  float swPh=dot(swM[3].xz,vec2(.37,.23));
  float swK=(.55+.45*sin(uSwayT*1.6+swPh))*(1.+.3*sin(uSwayT*4.1+swPh*1.7));
  float swUp=clamp(${a.toFixed(3)}+${b.toFixed(3)}*position.y,0.,1.5);
  swP.xz+=uSwayW*swK*swUp*length(swM[0].xyz)*${size.toFixed(3)};
  vec4 mvPosition=viewMatrix*swP;
  gl_Position=projectionMatrix*mvPosition;`);
 };
 mat.customProgramCacheKey=()=>`sway${a}/${b}/${size}`;
 return mat;
}
// Maschenweite des Netzes: 16 cm bei 2 m Zaunhöhe, enger je höher, 4,5 cm bei 10 m
export const meshSize=h=>Math.max(.045,Math.min(.16,.16-(h-2)*.0145));
let netTex=null;
function netTexture(){
 if(netTex)return netTex;
 const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d');
 x.strokeStyle='rgba(55,65,55,.95)';x.lineWidth=3;x.beginPath();x.moveTo(0,0);x.lineTo(32,32);x.moveTo(32,0);x.lineTo(0,32);x.stroke(); // Rauten wie beim Maschendraht
 netTex=new THREE.CanvasTexture(c);netTex.wrapS=netTex.wrapT=THREE.RepeatWrapping;netTex.anisotropy=4;netTex.colorSpace=THREE.SRGBColorSpace;
 return netTex;
}
// Grasbüschel fürs hohe Rough: je 14 schmale, leicht nach außen geneigte Halme, unten dunkel, oben hell.
// Höhe 1 (die Instanz skaliert auf die Grashöhe). Drei Varianten, einmal gebaut.
let clumpCache=null;
function clumps(){
 return clumpCache??=[0,1,2].map(()=>{
  const pos=[],col=[];
  for(let b=0;b<14;b++){
   const a=Math.random()*6.28,r=Math.random()*.2,x=Math.cos(a)*r,z=Math.sin(a)*r,w=.018+Math.random()*.02,h=.55+Math.random()*.45;
   const d=Math.random()*6.28,lean=.08+Math.random()*.22,tx=x+Math.cos(a)*lean,tz=z+Math.sin(a)*lean,px=-Math.sin(d)*w,pz=Math.cos(d)*w;
   pos.push(x-px,0,z-pz, x+px,0,z+pz, tx,h,tz);
   const dark=.6+Math.random()*.1,tip=1.1+Math.random()*.2;col.push(dark,dark,dark, dark,dark,dark, tip,tip,tip*.85);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  // Normalen nach oben: Halme werden wie der Boden beleuchtet, statt von der Seite dunkel zu wirken
  g.setAttribute('normal',new THREE.Float32BufferAttribute(pos.map((_,i)=>i%3===1?1:0),3));return g;
 });
}
// Bäume aus forest(): {x,z,r,hidden,set(an)} zum Durchsichtigmachen, wenn sie zwischen Kamera und Ball stehen
export const fades=[];
// Instanzen durchsichtig machen: verschwinden lassen (Größe 0) und an ihrer Stelle eine blasse Kopie zeigen.
// parts = [[InstancedMesh, Index], …] gehören zu einem Baum oder Busch an (x,z) mit Radius r.
const zero=new THREE.Matrix4().makeScale(0,0,0);
function addFade(x,z,r,parts){
 const saved=parts.map(([m,i])=>{const t=new THREE.Matrix4();m.getMatrixAt(i,t);return t});let ghosts=[];
 const f={x,z,r,hidden:false,set(on){
  f.hidden=on;
  parts.forEach(([m,i],k)=>{m.setMatrixAt(i,on?zero:saved[k]);m.instanceMatrix.needsUpdate=true});
  if(on)ghosts=parts.map(([m,i],k)=>{const c=new THREE.Color();m.getColorAt(i,c);
   const g=new THREE.Mesh(m.geometry,new THREE.MeshLambertMaterial({color:c,transparent:true,opacity:.18,depthWrite:false}));
   g.matrixAutoUpdate=false;g.matrix.copy(saved[k]);g.castShadow=true;scene.add(g);return g});
  else{for(const g of ghosts){scene.remove(g);g.material.dispose()}ghosts=[]}
 }};
 fades.push(f);
}
export const bird=new THREE.Group();
// Fahnenstock: pin steht am Loch (2,2 m hoch wie ein echter Flaggenstock, etwa Spielergröße) und wird aus der
// Ferne größer gezeichnet, damit man ihn sieht (main.js). flag ist das Tuch oben, dreht sich mit dem Wind.
export const pin=new THREE.Group(),flag=new THREE.Group();
export const PIN_H=2.2;
// Tuch: 2,4 × 1,4 Einheiten, mit 0,25 skaliert gut 60 × 35 cm. Je Loch neu gebaut, weil world/index.js beim
// Lochwechsel alle Geometrien freigibt.
let cg=null,rest=null;
function makeCloth(){cg=new THREE.PlaneGeometry(2.4,1.4,24,8);cg.translate(1.2,0,0);rest=cg.attributes.position.array.slice();return cg}

let obstacles=[],theme=null;
const flat=m=>{m.castShadow=false;return m};
// Gleiche Kleinteile (Pfähle, Zielpfosten, Abschlagmarken) sammeln und nach decorate() als je eine Instanz-Gruppe
// zeichnen: ein Zeichenaufruf je Form und Farbe statt einer je Teil (wichtig für Handys).
const BATCH=new Map(),UNIT_CYL=new THREE.CylinderGeometry(1,1,1,6).translate(0,.5,0),UNIT_CYL8=new THREE.CylinderGeometry(1,1,1,8).translate(0,.5,0),UNIT_BALL=new THREE.SphereGeometry(1,10,7);
function batch(geo,color,x,y,z,sx,sy,sz,shadow=true){
 const k=geo.uuid+'/'+color+'/'+shadow;let b=BATCH.get(k);if(!b)BATCH.set(k,b={geo,color,shadow,list:[]});b.list.push([x,y,z,sx,sy,sz]);
}
function flushBatch(){
 const o=new THREE.Object3D();
 for(const b of BATCH.values()){
  const m=new THREE.InstancedMesh(b.geo,new THREE.MeshLambertMaterial({color:b.color}),b.list.length);m.castShadow=b.shadow;m.receiveShadow=true;
  b.list.forEach(([x,y,z,sx,sy,sz],i)=>{o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.updateMatrix();m.setMatrixAt(i,o.matrix)});
  m.computeBoundingSphere();scene.add(m);
 }
 BATCH.clear();
}
// Mehrere nicht indizierte Formen (mit Lage) zu einer zusammenfassen, z. B. die Kugeln einer Wolke
function merged(parts){
 const pos=[],nor=[],v=new THREE.Vector3(),n=new THREE.Vector3(),nm=new THREE.Matrix3();
 for(const [g,mat] of parts){const p=g.attributes.position,q=g.attributes.normal;nm.getNormalMatrix(mat);
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(mat);n.fromBufferAttribute(q,i).applyMatrix3(nm).normalize();pos.push(v.x,v.y,v.z);nor.push(n.x,n.y,n.z)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));return g;
}

// Bausteine für hole.decorate(kit). y ist jeweils die Bodenhöhe am Fußpunkt.
const kit={
 // type 0..4: Tanne dunkel, Tanne hell, Laubbaum, Laubbaum gelbgrün, Birke
 tree(type,x,y,z,q){
  const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(q);scene.add(g);trees.push(g);
  const add=(geom,c,x,y,z)=>{const m=mesh(geom,c,x,y,z);g.add(m);return m};
  add(new THREE.CylinderGeometry(.35,.6,type===4?5:3.4,16,2),type===4?0xe6e2d8:0x7a5232,0,type===4?2.5:1.7,0);
  if(type<2)for(let k=0;k<3;k++)swaying(add(new THREE.ConeGeometry(2.8-k*.6,3.6,24,2),[0x2e6b3a,0x3c7d45][type],0,3.6+k*1.7,0).material,.45+k*.25,.12,2.2);
  else if(type<4)for(const[x,y,z,r]of[[0,5,0,2.4],[1.5,4.2,.4,1.6],[-1.4,4.4,-.3,1.7],[.2,6.5,-.4,1.6]])swaying(add(new THREE.IcosahedronGeometry(r,2),type===2?0x4d8f3f:0x8aa632,x,y,z).material,.6+(y-4)*.2,.1,2.2);
  else{const c=add(new THREE.IcosahedronGeometry(1.7,2),0x9cc25a,0,6.2,0);c.scale.y=1.7;swaying(c.material,.7,.15,1.6)}
  // Krone als Hindernis für den Ball (physics.js): Radius und Höhe in Metern
  const [r,y0,y1]=[[2.3,1.8,8.6],[2.3,1.8,8.6],[2.6,2.6,8.1],[2.6,2.6,8.1],[1.7,3.3,9.1]][type];
  obstacles.push({x,z,r:r*q,y0:y+y0*q,y1:y+y1*q,kind:'tree'});
 },
 bush(x,y,z,r,shade=0){
  for(let k=0;k<3;k++)mesh(new THREE.IcosahedronGeometry(r*(1-k*.2),1),[0x2f6f33,0x56933a,0x3f8040][shade%3],x+(k-1)*r*.8,y+r*.6,z+(k%2)*r*.5);
 },
 // Felsbrocken (Mond); große halten den Ball auf
 rock(x,y,z,r,v=0){
  const m=mesh(new THREE.DodecahedronGeometry(r,0),[0x8e9096,0x77797f,0xa3a5aa][Math.floor(v*3)],x,y+r*.35,z);
  m.scale.set(1+v*.4,.7+v*.3,1.2-v*.3);m.rotation.set(v*3,v*7,v*5);
  if(r>1.2)obstacles.push({x,z,r:r*1.1,y0:y-1,y1:y+r*1.1,kind:'rock'});
 },
 // Wasser, Schilf und Seerosen; y = Höhe des Ufers (Standard 0)
 pond(r,x,z,y=0){water(new THREE.CircleGeometry(r,40),x,z,y);if(!theme.space)addPond({x,z,r,y:y-.25})},
 channel(w,depth,x,z,rot=0,y=0){water(new THREE.PlaneGeometry(w,depth),x,z,y).rotation.z=-rot},
 reed(x,z,h,y=0){mesh(new THREE.ConeGeometry(.09,h,5),0x5d7d2a,x,y+.1,z)},
 lily(x,z,y=0){flat(mesh(new THREE.CylinderGeometry(.6,.6,.05,9),0x3f8f3a,x,y-.2,z))},
 // Pfahl; s < 1 macht ihn schlanker und etwas niedriger (Auspfähle: s = .45 → 5,4 cm dick, 0,9 m hoch)
 stake(color,x,y,z,s=1){const h=1.2*(.55+.45*s);batch(UNIT_CYL,{white:0xffffff,red:0xc23a32,yellow:0xe3c43a}[color]??color,x,y,z,.12*s,h,.12*s)},
 // Zielpfosten am Knick eines Doglegs: rot-weiß gestreift, von weitem zu sehen
 post(x,y,z){for(let i=0;i<6;i++)batch(UNIT_CYL8,i%2?0xffffff:0xd92b2b,x,y+i,z,.18,1,.18)},
 // Wald aus Messdaten: viele Bäume als Instanzen (ein Zeichenaufruf je Teil). t = {x,y,z,h,r,conifer,trunk}
 // trunk: Anteil der Höhe, ab dem die Krone beginnt (große alte Laubbäume); ohne Angabe eine rundere Krone.
 forest(list){
  if(!list.length)return;
  const o=new THREE.Object3D(),c=new THREE.Color();
  const inst=(geo,n)=>{const m=new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial({color:0xffffff}),Math.max(1,n));m.count=n;m.castShadow=true;scene.add(m);return m};
  const trunk=new THREE.CylinderGeometry(.2,.32,1,6);trunk.translate(0,.5,0);
  const crown=new THREE.IcosahedronGeometry(1,Q().treeDetail),cone=new THREE.ConeGeometry(1,1,Q().treeDetail?8:5);cone.translate(0,.5,0);
  const dec=list.filter(t=>!t.conifer),con=list.filter(t=>t.conifer);
  const T=inst(trunk,list.length),D=inst(crown,dec.length),C=inst(cone,con.length);
  swaying(D.material,.6,.4);swaying(C.material,.1,.9,.8);
  const put=(m,i,x,y,z,sx,sy,sz,rot,col)=>{o.position.set(x,y,z);o.rotation.set(0,rot,0);o.scale.set(sx,sy,sz);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,c.setHex(col).multiplyScalar(.9+((x*7.1+z*3.3)%1+1)%1*.2))};
  const thick=t=>t.trunk?.5+t.r*.12:1+t.h*.02;
  list.forEach((t,i)=>put(T,i,t.x,t.y,t.z,thick(t),t.h*(t.conifer?.3:t.trunk?(1+t.trunk)/2:.5),thick(t),0,0x6b4a2e));
  dec.forEach((t,i)=>t.trunk?put(D,i,t.x,t.y+t.h*(1+t.trunk)/2,t.z,t.r,t.h*(1-t.trunk)/2,t.r,t.x+t.z,[0x4d8f3f,0x5a9a40,0x3f7f38,0x6f9e3a][i%4])
   :put(D,i,t.x,t.y+t.h*.62,t.z,t.r,Math.max(t.r,t.h*.4),t.r,t.x+t.z,[0x4d8f3f,0x5a9a40,0x3f7f38,0x6f9e3a][i%4]));
  con.forEach((t,i)=>put(C,i,t.x,t.y+t.h*.2,t.z,t.r*.75,t.h*.82,t.r*.75,t.x,[0x2e6b3a,0x3c7d45][i%2]));
  let di=0,ci=0;
  list.forEach((t,i)=>addFade(t.x,t.z,t.r,[[T,i],t.conifer?[C,ci++]:[D,di++]]));
  for(const t of list){
   obstacles.push({x:t.x,z:t.z,r:t.r*.85,y0:t.y+t.h*(t.trunk||.3),y1:t.y+t.h,kind:'tree'});
   if(t.trunk)obstacles.push({x:t.x,z:t.z,r:.32*thick(t)+.1,y0:t.y-1,y1:t.y+t.h*t.trunk,kind:'trunk'}); // dicker Stamm: Ball prallt ab
  }
 },
 // Waldkulisse weit außerhalb der Spielfläche (Grafikqualität Niedrig und Mittel): nur Kronen, ganz einfach, ohne Schatten
 // und ohne Wind; der Ball prallt trotzdem ab.
 backdrop(list){
  const o=new THREE.Object3D(),c=new THREE.Color(),dec=list.filter(t=>!t.conifer),con=list.filter(t=>t.conifer);
  const inst=(g,n)=>{const m=new THREE.InstancedMesh(g,new THREE.MeshLambertMaterial({color:0xffffff}),Math.max(1,n));m.count=n;m.castShadow=false;m.receiveShadow=false;scene.add(m);return m};
  const D=inst(new THREE.IcosahedronGeometry(1,0),dec.length),C=inst(new THREE.ConeGeometry(1,1,5).translate(0,.5,0),con.length);
  const put=(m,i,x,y,z,sx,sy,col)=>{o.position.set(x,y,z);o.scale.set(sx,sy,sx);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,c.setHex(col).multiplyScalar(.85+((x*7.1+z*3.3)%1+1)%1*.25))};
  dec.forEach((t,i)=>put(D,i,t.x,t.y+t.h*.55,t.z,t.r,t.h*.5,0x3f7a36));
  con.forEach((t,i)=>put(C,i,t.x,t.y,t.z,t.r*.75,t.h,0x2c5f34));
  for(const m of[D,C]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.computeBoundingSphere()}
  for(const t of list)obstacles.push({x:t.x,z:t.z,r:t.r*.85,y0:t.y,y1:t.y+t.h,kind:'tree'});
 },
 // Büsche und Hecken: dichtes Laub vom Boden bis oben, der Ball kommt nicht hindurch. b = {x,y,z,h,d}
 // (Höhe und Durchmesser in m; Hecken sind eng gesetzte Büsche entlang einer Linie).
 bushes(list){
  if(!list.length)return;
  const o=new THREE.Object3D(),c=new THREE.Color(),cols=[0x2f6b2c,0x3a7a33,0x2a5f2a,0x447f36];
  const m=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),new THREE.MeshLambertMaterial({color:0xffffff}),list.length);m.castShadow=true;scene.add(m);
  list.forEach((b,i)=>{const j=((b.x*7.1+b.z*3.3)%1+1)%1;o.position.set(b.x,b.y+b.h*.47,b.z);o.rotation.set(0,b.x*1.3+b.z,0);
   o.scale.set(b.d/2*(.95+j*.12),b.h*.53,b.d/2*(1.05-j*.12));o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,c.setHex(cols[i%4]).multiplyScalar(.9+j*.2));
   addFade(b.x,b.z,b.d/2,[[m,i]]);
   obstacles.push({x:b.x,z:b.z,r:b.d/2*.95,y0:b.y-1,y1:b.y+b.h,kind:'bush'});
  });
 },
 // Bauwerke echter Plätze (siehe buildings.js); height(x,z) = Geländehöhe
 building(pts,floors,height,art,hoehe){building(obstacles,pts,floors,height,art,hoehe)},
 terrace(pts,height){terrace(pts,height)},
 bridge(pts,w,arch,height){bridge(obstacles,pts,w,arch,height)},
 // Meer eines Küstenplatzes (siehe sea.js): {level, height, raw, g}
 sea(o){buildSea({...o,rough:theme.colors.rough,time:SWAY.uSwayT})},
 // Wasserfläche nach Umriss [[x,z],…] auf Höhe y
 waterArea(pts,y=0){if(!theme.space)addPond({pts,y:y-.05});const g=new THREE.ShapeGeometry(new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0],-p[1]))));g.rotateX(-Math.PI/2);
  const m=flat(mesh(g,0x2f8fc4,0,y-.05,0));m.material.transparent=true;m.material.opacity=.85;m.material.side=THREE.DoubleSide;return m},
 // Holzzaun entlang einer Linie (closed: Umriss einer Weide), Höhe h: Pfosten alle 2,5 m, drei bzw. zwei Latten.
 // Pfosten und Latten als Instanzen; der Ball prallt an Pfosten und Latten ab.
 // Hoher Zaun (über 2 m, z. B. Ballfangzaun): Stahlpfosten etwa alle 4 m und ein Maschendrahtnetz; je höher,
 // desto enger die Maschen (siehe meshSize). Ein Ball, der hineinfliegt, verliert fast alle Fahrt und fällt herunter.
 netFence(pts,h,height){
  const posts=[];
  for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(L/4));
   for(let k=i===1?0:1;k<=n;k++){const t=k/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;posts.push([x,height(x,z),z])}}
  const steel=new THREE.MeshLambertMaterial({color:0x4b5a4c}),r=.04+h*.006,o=new THREE.Object3D();
  const pm=new THREE.InstancedMesh(new THREE.CylinderGeometry(r,r*1.15,1,6).translate(0,.5,0),steel,posts.length);pm.castShadow=true;scene.add(pm);
  posts.forEach(([x,y,z],i)=>{o.position.set(x,y-.05,z);o.scale.set(1,h+.1,1);o.updateMatrix();pm.setMatrixAt(i,o.matrix)});
  // Netz: ein Band aus Vierecken zwischen den Pfosten, Maschen als Kacheltextur (u, v in Maschen gezählt)
  const m=meshSize(h),pos=[],uv=[],idx=[];let u=0;
  posts.forEach(([x,y,z],i)=>{if(i)u+=Math.hypot(x-posts[i-1][0],z-posts[i-1][2])/m;pos.push(x,y,z,x,y+h,z);uv.push(u,0,u,h/m);
   if(i){const q=i*2;idx.push(q-2,q,q-1,q,q+1,q-1)}});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  const net=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:netTexture(),transparent:true,side:THREE.DoubleSide,depthWrite:false}));scene.add(net);
  // oben ein Spanndraht als dünnes Rohr
  const top=new THREE.InstancedMesh(new THREE.CylinderGeometry(.015,.015,1,4).rotateZ(Math.PI/2),steel,Math.max(1,posts.length-1));scene.add(top);
  for(let i=1;i<posts.length;i++){const [ax,ay,az]=posts[i-1],[bx,by,bz]=posts[i],L=Math.hypot(bx-ax,bz-az);
   o.position.set((ax+bx)/2,(ay+by)/2+h,(az+bz)/2);o.rotation.set(0,-Math.atan2(bz-az,bx-ax),Math.atan2(by-ay,L));o.scale.set(L,1,1);o.updateMatrix();top.setMatrixAt(i-1,o.matrix);o.rotation.set(0,0,0);
   for(let t=0;t<L;t+=.45){const x=ax+(bx-ax)*t/L,z=az+(bz-az)*t/L,y=ay+(by-ay)*t/L;obstacles.push({x,z,r:.4,y0:y-.5,y1:y+h,kind:'net'})}}
 },
 woodFence(pts,h,height,closed){
  const P=closed?[...pts,pts[0]]:pts,posts=[];
  for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(L/2.5));
   for(let k=i===1?0:1;k<=n;k++){const t=k/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;posts.push([x,height(x,z),z])}}
  const rails=h>=1.6?[.35,.8,h-.12]:[.45,h-.15];
  const wood=new THREE.MeshLambertMaterial({color:0x8a6a48}),o=new THREE.Object3D();
  const pm=new THREE.InstancedMesh(new THREE.BoxGeometry(.12,1,.12),wood,posts.length),rm=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.1,.04),wood,Math.max(1,(posts.length-1)*rails.length));
  pm.castShadow=rm.castShadow=true;scene.add(pm,rm);
  posts.forEach(([x,y,z],i)=>{o.position.set(x,y+h/2,z);o.rotation.set(0,0,0);o.scale.set(1,h+.05,1);o.updateMatrix();pm.setMatrixAt(i,o.matrix);obstacles.push({x,z,r:.14,y0:y-1,y1:y+h,kind:'trunk'})});
  let j=0;
  for(let i=1;i<posts.length;i++){const [ax,ay,az]=posts[i-1],[bx,by,bz]=posts[i],L=Math.hypot(bx-ax,bz-az);if(L<.01)continue;
   for(const r of rails){o.position.set((ax+bx)/2,(ay+by)/2+r,(az+bz)/2);o.rotation.set(0,-Math.atan2(bz-az,bx-ax),Math.atan2(by-ay,L));o.scale.set(L+.05,1,1);o.updateMatrix();rm.setMatrixAt(j++,o.matrix)}
   for(let t=.5;t<L;t+=.6){const x=ax+(bx-ax)*t/L,z=az+(bz-az)*t/L,y=ay+(by-ay)*t/L;obstacles.push({x,z,r:.12,y0:y+.15,y1:y+h,kind:'rock'})}}
  rm.count=j;
 },
 horses(pts,n,height){makeHorses(pts,Math.max(0,Math.min(8,n|0)),height)},
 // Hohes Rough: Grasbüschel als Instanzen (drei schmale Halme je Büschel, 40 bis 70 cm hoch); list = [{x,y,z}]
 // reed = Schilf und Binsen im Morast: höher (0,8 bis 1,5 m), oliv bis bräunlich
 tufts(list,reed=false){
  const g=new THREE.ConeGeometry(.09,1,4);g.translate(0,.5,0);
  const m=new THREE.InstancedMesh(g,new THREE.MeshLambertMaterial({color:0xffffff}),list.length*3);m.castShadow=false;m.receiveShadow=true;scene.add(m);
  const o=new THREE.Object3D(),c=new THREE.Color(),cols=reed?[0x7a7a3a,0x5f6a2c,0x8a7a4a,0x4e5e2a]:[0x5b7f2e,0x6f8f34,0x4a6e28,0x8a9a45];let i=0;
  for(const t of list)for(let k=0;k<3;k++){const h=reed?.8+Math.random()*.7:(t.h??.55)*(.75+Math.random()*.5);o.position.set(t.x+(Math.random()-.5)*.25,t.y-.02,t.z+(Math.random()-.5)*.25);
   o.rotation.set((Math.random()-.5)*.5,Math.random()*6,(Math.random()-.5)*.5);o.scale.set(1,h,1);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i++,c.setHex(cols[(i+k)%4]))}
 },
 // Parkplatz: geparkte Autos (Kasten, Glaskabine, Dach in Wagenfarbe, vier Räder); der Ball prallt ab.
 // list = [{x,y,z,dx,dz,c}], (dx,dz) = Blickrichtung, c = Zufall 0..1 für Farbe und Größe
 cars(list){
  const COL=[0xf2f2f0,0xb8bcc2,0x2b2d31,0x24406e,0xa8262b,0x6b6f75,0x2f5a3a,0xd8cfb6,0x3b5f8a];
  const part=(g,col,n)=>{const m=new THREE.InstancedMesh(g,new THREE.MeshLambertMaterial({color:col}),n);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m};
  const body=part(new THREE.BoxGeometry(1.8,.62,4.2).translate(0,.6,0),0xffffff,list.length);
  const roof=part(new THREE.BoxGeometry(1.56,.08,1.9).translate(0,1.47,-.25),0xffffff,list.length);
  const cab=part(new THREE.BoxGeometry(1.6,.56,2.1).translate(0,1.18,-.25),0x2a3440,list.length);
  const lamp=part(new THREE.BoxGeometry(1.5,.12,.04).translate(0,.75,2.11),0xfff1c0,list.length);
  const wg=new THREE.CylinderGeometry(.33,.33,.24,10);wg.rotateZ(Math.PI/2);const wheel=part(wg,0x1c1c1c,list.length*4);
  const o=new THREE.Object3D(),w=new THREE.Object3D(),c=new THREE.Color();
  list.forEach((t,i)=>{
   o.position.set(t.x,t.y,t.z);o.rotation.set(0,Math.atan2(t.dx,t.dz)+(t.c-.5)*.08,0);const s=.92+((t.c*7)%1)*.16;o.scale.set(s,s,s);o.updateMatrix();
   for(const m of[body,roof,cab,lamp])m.setMatrixAt(i,o.matrix);
   c.setHex(COL[(t.c*COL.length)|0]);body.setColorAt(i,c);roof.setColorAt(i,c);
   [[-.82,1.35],[.82,1.35],[-.82,-1.35],[.82,-1.35]].forEach(([x,z],k)=>{w.position.set(x,.33,z);w.updateMatrix();wheel.setMatrixAt(i*4+k,new THREE.Matrix4().multiplyMatrices(o.matrix,w.matrix))});
   for(const f of[-1.1,0,1.1])obstacles.push({x:t.x+t.dx*f,z:t.z+t.dz*f,r:1,y0:t.y-.5,y1:t.y+1.5*s,kind:'rock'}); // drei Kreise längs des Autos
  });
  for(const m of[body,roof,cab,lamp,wheel]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
 },
 // Hohes Rough: dichte Grasbüschel aus einzelnen Halmen (wiegen sich im Wind), dazwischen höhere Stauden
 // mit Rispen, Blüten und Samenständen. list = [{x,y,z,h}], h = Grashöhe in m.
 grass(list){
  if(!list.length)return;
  const mat=swaying(new THREE.MeshLambertMaterial({color:0xffffff,vertexColors:true,side:THREE.DoubleSide}),0,1,1);
  const o=new THREE.Object3D(),c=new THREE.Color(),cols=[0x6f9a34,0x7faa3a,0x5f8a2e,0x93aa4a,0xb0aa5a,0x6a9438];
  const G=clumps(),parts=G.map(g=>{const m=new THREE.InstancedMesh(g,mat,Math.ceil(list.length/G.length)+1);m.count=0;m.castShadow=false;m.receiveShadow=true;scene.add(m);return m});
  const weeds=[];
  list.forEach((t,i)=>{
   const m=parts[i%parts.length],h=t.h*(.7+Math.random()*.6);
   o.position.set(t.x,t.y-.02,t.z);o.rotation.set((Math.random()-.5)*.25,Math.random()*6.28,(Math.random()-.5)*.25);o.scale.set(1,h,1);o.updateMatrix();
   m.setMatrixAt(m.count,o.matrix);m.setColorAt(m.count++,c.setHex(cols[(Math.random()*cols.length)|0]));
   if(i%9===0)weeds.push({x:t.x+(Math.random()-.5)*.4,y:t.y,z:t.z+(Math.random()-.5)*.4,h:Math.max(.45,t.h)*(1.15+Math.random()*.5)});
  });
  for(const m of parts){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
  // Stauden: dünner Stängel und je nach Art ein Kopf (Rispe, Distelblüte, Schafgarbe, Ampfer)
  const HEADS=[[new THREE.ConeGeometry(.045,.32,5),0xd8c88a],[new THREE.IcosahedronGeometry(.065,0),0xa45ac8],
   [new THREE.CylinderGeometry(.11,.08,.035,7),0xf6f3e6],[new THREE.ConeGeometry(.05,.42,5),0xa0522d]];
  const stem=new THREE.CylinderGeometry(.009,.015,1,4);stem.translate(0,.5,0);
  const sm=new THREE.InstancedMesh(stem,new THREE.MeshLambertMaterial({color:0x6c8034}),weeds.length);sm.castShadow=false;scene.add(sm);
  const hm=HEADS.map(([g,col])=>{const m=new THREE.InstancedMesh(g,new THREE.MeshLambertMaterial({color:col}),Math.ceil(weeds.length/HEADS.length)+1);m.count=0;m.castShadow=false;scene.add(m);return m});
  weeds.forEach((w,i)=>{
   const lean=(Math.random()-.5)*.2,turn=Math.random()*6.28;
   o.position.set(w.x,w.y-.02,w.z);o.rotation.set(lean,turn,0);o.scale.set(1,w.h,1);o.updateMatrix();sm.setMatrixAt(i,o.matrix);
   const m=hm[i%hm.length],top=new THREE.Vector3(0,w.h,0).applyEuler(o.rotation);
   o.position.set(w.x+top.x,w.y-.02+top.y,w.z+top.z);o.scale.setScalar(.8+Math.random()*.5);o.updateMatrix();m.setMatrixAt(m.count++,o.matrix);
  });
  sm.instanceMatrix.needsUpdate=true;for(const m of hm)m.instanceMatrix.needsUpdate=true;
 },
 // Mond: ausgediente Raumkapsel, halb im Staub, schräg; der Ball prallt ab. s = Größe (1 = gut 3 m), v = Zufall 0..1
 capsule(x,y,z,s=1,v=0){
  const g=new THREE.Group();g.position.set(x,y-.4*s,z);g.rotation.set(.35+v*.3,v*6.28,.25-v*.4);g.scale.setScalar(s);scene.add(g);
  const part=(geo,c,px,py,pz)=>{const m=mesh(geo,c,px,py,pz);g.add(m);return m};
  part(new THREE.ConeGeometry(1.5,2.4,10,1,true),0xb9bcc2,0,1.2,0).material.side=THREE.DoubleSide;
  part(new THREE.CylinderGeometry(1.55,1.55,.25,10),0x5a3a22,0,0,0);                 // verbrannter Hitzeschild
  part(new THREE.CylinderGeometry(.35,.45,.5,8),0x9a9ca2,0,2.55,0);
  for(const a of[.4,2.5,4.6])part(new THREE.BoxGeometry(.12,.7,.5),0x2c2e33,Math.cos(a)*1.05,1.1,Math.sin(a)*1.05).rotation.y=-a; // Fenster
  part(new THREE.TorusGeometry(.9,.05,6,16,Math.PI),0xd9a028,-.9,-.3,1.2).rotation.set(1.2,.3,0); // Fallschirmleine
  obstacles.push({x,z,r:1.9*s,y0:y-1,y1:y+2.6*s,kind:'rock'});
 },
 // Mond: zerbrochener Satellit mit abgeknicktem Solarflügel und Schüssel
 satellite(x,y,z,s=1,v=0){
  const g=new THREE.Group();g.position.set(x,y+.35*s,z);g.rotation.set(.2-v*.4,v*6.28,.3+v*.2);g.scale.setScalar(s);scene.add(g);
  const part=(geo,c,px,py,pz)=>{const m=mesh(geo,c,px,py,pz);g.add(m);return m};
  part(new THREE.BoxGeometry(1.2,1,1),0xc8a030,0,0,0);                                // Goldfolie
  const w1=part(new THREE.BoxGeometry(2.6,.05,1),0x1d3a7a,2,0,0);w1.rotation.z=-.15;
  const w2=part(new THREE.BoxGeometry(1.6,.05,1),0x1d3a7a,-1.6,-.45,.2);w2.rotation.set(.3,.2,.75); // abgeknickt
  part(new THREE.CylinderGeometry(.04,.04,1.1,5),0xcccccc,0,.95,0);
  const dish=part(new THREE.SphereGeometry(.6,12,6,0,6.28,0,1.1),0xe6e6e6,0,1.45,0);dish.rotation.x=Math.PI;dish.material.side=THREE.DoubleSide;
  for(let i=0;i<3;i++)part(new THREE.BoxGeometry(.3,.08,.2),0x8e9096,1.4+i*.5,-.35-.03*i,.8-i*.4).rotation.y=i; // Trümmer
  obstacles.push({x,z,r:1.4*s,y0:y-1,y1:y+1.8*s,kind:'rock'});
 },
 mountain(x,z,r,h){const m=mesh(new THREE.ConeGeometry(r,h,theme.space?7:5),theme.space?0x6f7177:0x7593a0,x,theme.space?h*.2:8,z);m.castShadow=false;if(theme.space)m.scale.y=.45},
};
function water(g,x,z,y=0){const m=flat(mesh(g,0x2f8fc4,x,y-.25,z));m.rotation.x=-Math.PI/2;m.material.transparent=true;m.material.opacity=.8;return m}

// Abschlag: zwei Markierungen links und rechts der Abschlagfläche, in Spielrichtung ausgerichtet.
function teeMarkers(hole){
 const {x,z}=hole.tee,a=hole.teeDir,rx=Math.cos(a),rz=Math.sin(a);
 for(const s of[-1,1]){const px=x+rx*s*3.2,pz=z+rz*s*3.2,y=hole.height(px,pz);
  batch(UNIT_BALL,0xd92b2b,px,y+.12,pz,.12,.12,.12);batch(UNIT_CYL,0xffffff,px,y,pz,.03,.08,.03)}
}

// Sternschnuppe (Meteor) auf dem Mond: alle 10 bis 35 Sekunden ein heller Strich, der vor der Kamera
// schräg über den Himmel zieht und verglüht. meteorTick() läuft in der Bildschleife.
let meteor=null;
export function meteorTick(sec,cam){
 if(!meteor)return;
 const m=meteor;
 if(!m.run){if(sec<m.next)return;
  // Start: 1,2 bis 1,8 km vor der Kamera, 14 bis 19° über dem Horizont (darüber schneidet das Bild ab,
  // darunter verdecken die Hügel), seitlich versetzt; Flug quer über den Himmel und leicht nach unten
  const dir=new THREE.Vector3();cam.getWorldDirection(dir);dir.y=0;dir.normalize();const side=new THREE.Vector3(-dir.z,0,dir.x),s=Math.random()<.5?-1:1;
  const D=1200+Math.random()*600,up=D*Math.tan((14+Math.random()*5)*Math.PI/180);
  m.from=cam.position.clone().addScaledVector(dir,D).addScaledVector(side,-s*(200+Math.random()*400)).add(new THREE.Vector3(0,up,0));
  m.vel=side.clone().multiplyScalar(s*(600+Math.random()*300)).add(new THREE.Vector3(0,-60-Math.random()*60,0));
  m.run=sec;m.dur=.9+Math.random()*.8;
 }
 const t=(sec-m.run)/m.dur;
 if(t>=1){m.run=0;m.obj.visible=false;m.next=sec+10+Math.random()*25;return}
 m.obj.visible=true;
 m.obj.position.copy(m.from).addScaledVector(m.vel,sec-m.run);
 m.obj.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),m.vel.clone().normalize());
 m.obj.material.opacity=m.head.material.opacity=Math.sin(Math.PI*t)*.95;
}

// Sternenhimmel und Erde für Plätze im All
function space(hole,rng){
 // Linie und Punkt bleiben auf jedem Bildschirm mindestens ein Pixel breit, auch aus 1,5 km Entfernung.
 // Kopf vorn (y=0), Schweif nach hinten (y=-320), zum Ende hin dunkel.
 const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,-320,0],3));
 lg.setAttribute('color',new THREE.Float32BufferAttribute([1,.97,.88,.3,.25,.18],3));
 const mat={transparent:true,opacity:0,fog:false,depthWrite:false,blending:THREE.AdditiveBlending};
 const obj=new THREE.Line(lg,new THREE.LineBasicMaterial({vertexColors:true,...mat}));
 const hg=new THREE.BufferGeometry();hg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0],3));
 const head=new THREE.Points(hg,new THREE.PointsMaterial({color:0xfff6e0,size:4,sizeAttenuation:false,...mat}));obj.add(head);
 obj.frustumCulled=head.frustumCulled=false;obj.visible=false;scene.add(obj);
 meteor={obj,head,run:0,next:performance.now()/1000+6+Math.random()*10};
 const n=1800,pos=new Float32Array(n*3);
 for(let i=0;i<n;i++){const u=rng()*2-1,a=rng()*6.283,y=Math.abs(u)*.95+.03,r=Math.sqrt(1-y*y);pos.set([Math.cos(a)*r*3600,y*3600,Math.sin(a)*r*3600],i*3)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
 const stars=new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:2.2,sizeAttenuation:false,fog:false}));
 stars.position.set(hole.ground.x,0,hole.ground.z);scene.add(stars);
 // Erde: Ozean, Kontinente, Wolken als Eckenfarben, von der Sonne halb beleuchtet
 const eg=new THREE.IcosahedronGeometry(170,4),q=eg.attributes.position,col=[];
 for(let i=0;i<q.count;i++){const x=q.getX(i)/170,y=q.getY(i)/170,z=q.getZ(i)/170;
  const land=Math.sin(x*4.1+1)*Math.sin(y*3.3)+Math.sin(z*5.2+x*2)*.6>.35,cloud=Math.sin(x*9+z*7)*Math.sin(y*11)>.55||Math.abs(y)>.86;
  const c=new THREE.Color(cloud?0xf2f4f8:land?(Math.abs(y)>.5?0x9a8a5a:0x3f8a3c):0x1f5fb8);col.push(c.r,c.g,c.b)}
 eg.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
 const earth=new THREE.Mesh(eg,new THREE.MeshLambertMaterial({vertexColors:true,emissive:0x0a1430}));
 earth.position.set(hole.ground.x+700,260,hole.ground.z-hole.ground.depth/2-2600);earth.rotation.set(.4,1.2,.2);scene.add(earth);
}

export function buildScenery(hole,th,rng){
 // Reste eines vorher gebauten Lochs vergessen (world/index.js entfernt sie aus der Szene)
 for(const f of fades)if(f.hidden)f.set(false);
 trees.length=clouds.length=wings.length=fades.length=0;bird.clear();flag.clear();pin.clear();meteor=null;resetHorses();resetPonds();resetDucks();resetGulls();
 obstacles=hole.obstacles;theme=th;
 hole.decorate.call(hole,{...kit,rng,q:Q()});
 teeMarkers(hole);flushBatch();

 const {x:gx,z:gz,width,depth}=hole.ground;
 if(th.space)space(hole,rng);
 else{
  // Wolken über dem höchsten Punkt des Lochs (auf Klippen oder Hügeln sonst auf Bodenhöhe)
  let top=-Infinity;for(let i=0;i<=16;i++)for(let k=0;k<=16;k++)top=Math.max(top,hole.height(gx+(i/16-.5)*width,gz+(k/16-.5)*depth));
  if(!isFinite(top))top=0;
  for(let i=0;i<12;i++){
   const g=new THREE.Group();g.position.set(gx+rng()*300-150,Math.max(0,top)+42+rng()*25,gz-rng()*depth*.6);scene.add(g);clouds.push(g);
   // neun abgeflachte Kugeln, zu einer Form zusammengefasst (ein Zeichenaufruf je Wolke)
   const parts=[];for(let k=0;k<9;k++){const r=2.5+rng()*3.5*(1-Math.abs(k-4)/6);parts.push([new THREE.IcosahedronGeometry(r,2),new THREE.Matrix4().compose(new THREE.Vector3((k-4)*2.6+rng()*2,r*.35,rng()*5-2.5),new THREE.Quaternion(),new THREE.Vector3(1,.65,1))])}
   const m=flat(mesh(merged(parts),0xffffff,0,0,0));m.material.emissive.setHex(0x555f66);scene.remove(m);g.add(m);
  }
  scene.add(bird);
  bird.add(mesh(new THREE.ConeGeometry(.25,1.2,6),0x222222,0,0,0));bird.children[0].rotation.z=-Math.PI/2;
  for(const k of[-1,1]){const w=new THREE.Group(),m=mesh(new THREE.BoxGeometry(.45,.05,1.2),0x333333,0,0,k*.6);w.add(m);bird.add(w);wings.push(w)}
 }

 // Loch, Fahnenstange und Fahne
 const {x,z}=hole.pin,y=hole.height(x,z);
 // Loch: dunkler Becher mit weißem Rand (Radius wie CUP in physics.js)
 const cup=flat(mesh(new THREE.CircleGeometry(.18,24),0x0a0a0a,x,y+.025,z));cup.rotation.x=-Math.PI/2;cup.material.polygonOffset=true;cup.material.polygonOffsetFactor=-4;
 const rim=flat(mesh(new THREE.RingGeometry(.155,.18,24),0xf2f2f2,x,y+.027,z));rim.rotation.x=-Math.PI/2;rim.material.polygonOffset=true;rim.material.polygonOffsetFactor=-5;
 pin.clear();pin.position.set(x,y,z);pin.scale.setScalar(1);scene.add(pin);
 const pole=mesh(new THREE.CylinderGeometry(.022,.022,PIN_H,8),0xffffff,0,PIN_H/2,0);pin.add(pole);
 for(let i=0;i<4;i++){const r=mesh(new THREE.CylinderGeometry(.024,.024,.25,8),0xe8503a,0,.3+i*.5,0);pin.add(r)} // rote Ringe am Stock
 flag.position.set(0,PIN_H-.2,0);flag.scale.setScalar(.25);pin.add(flag);
 const cloth=mesh(makeCloth(),0xe8503a,0,0,0);cloth.material.side=THREE.DoubleSide;cloth.frustumCulled=false;flag.add(cloth);
}

// Pro Bild: Fahne im Wind flattern lassen. Ohne Wind (Mond) hängt sie still am Querstab.
export function wave(t){if(!cg)return;const q=cg.attributes.position,still=!theme||theme.space;for(let i=0;i<q.count;i++){const x=rest[i*3];q.setZ(i,still?0:Math.sin(x*3.2-t*(4+wind.v))*.11*x);q.setY(i,rest[i*3+1]-(still?0:x*x*.06*(1-wind.v/8)))}q.needsUpdate=true;cg.computeVertexNormals()}
