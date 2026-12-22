// Weitere Gebäudearten für die Fläche „gebaeude“ (Editor: Gebäude, rechts „Art“): Einfamilienhaus, Scheune, Garage,
// Kirche und Leuchtturm. Gebaut wird über dem gedrehten Rechteck um den Grundriss (längste Kante gibt die Richtung),
// der Leuchtturm rund in der Mitte. Low-Poly mit kleinen gemalten Texturen (Putz mit Fenstern, Holzbretter, Ziegel …).
// Der Ball prallt an den Wänden ab (Hindernisse am Umriss).
import * as THREE from 'three';
import {scene} from '../scene.js';

// ---------- Hilfen ----------
// Gedrehtes Rechteck um den Grundriss: Mitte, Länge L (entlang der längsten Kante), Breite W, Winkel
function frame(pts){
 let best=0,ang=0;
 for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l>best){best=l;ang=Math.atan2(b[1]-a[1],b[0]-a[0])}}
 const ux=Math.cos(ang),uz=Math.sin(ang),vx=-uz,vz=ux,us=pts.map(p=>p[0]*ux+p[1]*uz),vs=pts.map(p=>p[0]*vx+p[1]*vz);
 const u0=Math.min(...us),u1=Math.max(...us),v0=Math.min(...vs),v1=Math.max(...vs),cu=(u0+u1)/2,cv=(v0+v1)/2;
 return{cx:cu*ux+cv*vx,cz:cu*uz+cv*vz,L:Math.max(2,u1-u0),W:Math.max(2,v1-v0),ang,ux,uz,vx,vz};
}
// Dreiecke mit UV sammeln, als ein Mesh an eine Gruppe hängen
function C(){
 const pos=[],uv=[];
 return{
  tri(a,b,c,ua=[0,0],ub=[0,0],uc=[0,0]){pos.push(...a,...b,...c);uv.push(...ua,...ub,...uc)},
  quad(a,b,c,d,ua,ub,uc,ud){this.tri(a,b,c,ua,ub,uc);this.tri(a,c,d,ua,uc,ud)},
  mesh(mat,parent){if(!pos.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
   g.computeVertexNormals();const m=new THREE.Mesh(g,mat);m.castShadow=m.receiveShadow=true;parent.add(m);return m},
 };
}
const mat=(color,map=null,o={})=>new THREE.MeshLambertMaterial({color,map,side:THREE.DoubleSide,...o});
function part(geo,color,x,y,z,parent,o){const m=new THREE.Mesh(geo,mat(color,null,o));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m}
// Gemalte Texturen (einmal je Art)
const texCache=new Map();
function tex(key,w,h,draw){
 let t=texCache.get(key);if(t)return t;
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h);
 t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;texCache.set(key,t);return t;
}
// Putz mit einem Sprossenfenster je 3 x 3 m
const plaster=()=>tex('putz',64,64,(x)=>{x.fillStyle='#ffffff';x.fillRect(0,0,64,64);x.fillStyle='#ffffff';x.fillRect(17,13,30,29);
 x.fillStyle='#3d4852';x.fillRect(20,16,24,23);x.fillStyle='#ffffff';x.fillRect(31,16,2,23);x.fillRect(20,26,24,2);x.fillStyle='rgba(0,0,0,.12)';x.fillRect(16,42,32,3)});
// rote senkrechte Holzbretter (Scheune)
const boards=()=>tex('bretter',64,64,(x)=>{x.fillStyle='#ffffff';x.fillRect(0,0,64,64);for(let i=0;i<8;i++){x.fillStyle=i%2?'rgba(0,0,0,.06)':'rgba(255,255,255,.05)';x.fillRect(i*8,0,8,64);x.fillStyle='rgba(0,0,0,.35)';x.fillRect(i*8,0,1,64)}});
// Ziegelmauer
function brickDraw(x,w,h){x.fillStyle='#ffffff';x.fillRect(0,0,w,h);x.fillStyle='rgba(60,30,20,.45)';
 for(let r=0;r*8<h;r++){x.fillRect(0,r*8,w,1);for(let k=0;k<w/16+1;k++)x.fillRect((k*16+(r%2)*8)%w,r*8,1,8)}
 for(let i=0;i<w*h/40;i++){x.fillStyle=Math.random()<.5?'rgba(0,0,0,.07)':'rgba(255,220,200,.08)';x.fillRect(Math.random()*w,Math.random()*h,4,3)}}
const brick=()=>tex('ziegel',64,64,brickDraw);
// Ziegel mit hohem Rundbogenfenster (Kirchenschiff), eine Kachel = 3,5 m breit, ganze Wandhöhe
const churchWall=()=>tex('kirche',64,128,(x,w,h)=>{brickDraw(x,w,h);x.fillStyle='#e9e2d4';x.beginPath();x.moveTo(20,108);x.lineTo(20,44);x.arc(32,44,12,Math.PI,0);x.lineTo(44,108);x.fill();
 x.fillStyle='#34485e';x.beginPath();x.moveTo(23,105);x.lineTo(23,45);x.arc(32,45,9,Math.PI,0);x.lineTo(41,105);x.fill();x.fillStyle='rgba(233,226,212,.8)';x.fillRect(31,36,2,70);x.fillRect(23,70,18,2)});
// Sektionaltor (Garage)
const garageDoor=()=>tex('tor',64,64,(x)=>{x.fillStyle='#f2f2ef';x.fillRect(0,0,64,64);x.fillStyle='rgba(0,0,0,.18)';for(let i=1;i<5;i++)x.fillRect(0,i*13,64,2);x.fillStyle='rgba(0,0,0,.25)';x.fillRect(0,0,64,2);x.fillRect(0,0,2,64);x.fillRect(62,0,2,64)});
// Dachziegel in Reihen
const tiles=()=>tex('dach',64,64,(x)=>{x.fillStyle='#ffffff';x.fillRect(0,0,64,64);for(let r=0;r<8;r++){x.fillStyle='rgba(0,0,0,.28)';x.fillRect(0,r*8+6,64,2);for(let k=0;k<5;k++){x.fillStyle='rgba(0,0,0,.12)';x.fillRect((k*16+(r%2)*8)%64,r*8,1,8)}}});
// Leuchtturm: rote und weiße Ringe
const stripes=()=>{const t=tex('ringe',8,64,(x)=>{for(let i=0;i<8;i++){x.fillStyle=i%2?'#f4f2ee':'#c62a22';x.fillRect(0,i*8,8,8)}});t.magFilter=THREE.NearestFilter;return t};

// Wände eines Rechtecks (Mitte 0, Länge L in x, Breite W in z) von y0 bis y1; UV in Metern / tile
function walls(c,L,W,y0,y1,tu,tv,vFull=false){
 const P=[[-L/2,-W/2],[L/2,-W/2],[L/2,W/2],[-L/2,W/2]];let s=0;
 for(let i=0;i<4;i++){const a=P[i],b=P[(i+1)%4],l=Math.hypot(b[0]-a[0],b[1]-a[1]),u0=s/tu,u1=(s+l)/tu,v1=vFull?1:(y1-y0)/tv;s+=l;
  c.quad([a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]],[u0,0],[u1,0],[u1,v1],[u0,v1])}
}
// Satteldach, First entlang x: Traufe auf Höhe y, Neigung pitch (Höhe je Meter), Überstand over.
// Dachflächen in r, Giebeldreiecke in g. Gibt die Firsthöhe zurück.
function gable(r,g,L,W,y,pitch,over=.5){
 const top=y+W/2*pitch,ye=y-over*pitch,x0=-L/2-over*.6,x1=L/2+over*.6,z=W/2+over,sl=Math.hypot(z,top-ye);
 for(const s of[-1,1])r.quad([x0,ye,s*z],[x1,ye,s*z],[x1,top,0],[x0,top,0],[x0/1.2,0],[x1/1.2,0],[x1/1.2,sl/2],[x0/1.2,sl/2]);
 for(const x of[-L/2,L/2])g.tri([x,y,-W/2],[x,y,W/2],[x,top,0]);
 return top;
}
function placed(f,y){const grp=new THREE.Group();grp.position.set(f.cx,y,f.cz);grp.rotation.y=-f.ang;scene.add(grp);return grp}
// Ball prallt an den Wänden ab: Hindernisse am Rechteck entlang
function rectObstacles(obstacles,f,y0,y1){
 const pts=[[-f.L/2,-f.W/2],[f.L/2,-f.W/2],[f.L/2,f.W/2],[-f.L/2,f.W/2]].map(([u,v])=>[f.cx+u*f.ux+v*f.vx,f.cz+u*f.uz+v*f.vz]);
 for(let i=0;i<4;i++){const a=pts[i],b=pts[(i+1)%4],l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let k=0;k<=l;k+=1.2){const t=k/l;obstacles.push({x:a[0]+(b[0]-a[0])*t,z:a[1]+(b[1]-a[1])*t,r:.7,y0:y0-1,y1:y1+.5,kind:'rock'})}}
}
// fester Zufall je Gebäude (gleiche Farben bei jedem Aufbau)
const pick=(f,list)=>list[Math.abs(Math.round(f.cx*7.3+f.cz*3.1))%list.length];
function ground(pts,height){const gs=pts.map(p=>height(p[0],p[1]));return{floor:Math.max(...gs)+.2,base:Math.min(...gs)-.6}}
function plinth(grp,L,W,base,floor){const c=C();walls(c,L,W,base-floor,0,1,1);c.mesh(mat(0x8f8a80),grp)}

// ---------- Einfamilienhaus: Putz mit Fenstern, Satteldach mit Schornstein, Haustür ----------
function haus(obstacles,pts,floors,height){
 const f=frame(pts),{floor,base}=ground(pts,height),grp=placed(f,floor),H=Math.max(1,Math.min(3,floors))*3;
 plinth(grp,f.L,f.W,base,floor);
 const w=C();walls(w,f.L,f.W,0,H,3,3);w.mesh(mat(pick(f,[0xf4ead8,0xfbf8f2,0xe9dcc4,0xf2e2d0]),plaster()),grp);
 const r=C(),g=C(),top=gable(r,g,f.L,f.W,H,.85,.6);r.mesh(mat(pick(f,[0x9a3b2a,0x3d4046,0x7a2e22]),tiles()),grp);g.mesh(mat(0xf4ead8),grp);
 part(new THREE.BoxGeometry(.6,2.2,.6),0x8a4a35,f.L*.25,top-.6,f.W*.18,grp);                    // Schornstein
 part(new THREE.BoxGeometry(1.1,2.1,.12),0x5a3a28,-f.L*.2,1.05,f.W/2+.04,grp);                // Haustür
 part(new THREE.BoxGeometry(1.6,.15,1),0xb8b2a6,-f.L*.2,.05,f.W/2+.5,grp);                     // Stufe
 rectObstacles(obstacles,f,base,top);
}
// ---------- Scheune: rote Bretter, steiles graues Dach, großes Tor ----------
function scheune(obstacles,pts,height){
 const f=frame(pts),{floor,base}=ground(pts,height),grp=placed(f,floor),H=Math.min(6,2.5+f.W*.18);
 plinth(grp,f.L,f.W,base,floor);
 const wood=pick(f,[0x8e2f25,0x7c2a22,0x6f4a32]),w=C();walls(w,f.L,f.W,0,H,1.6,1.6);w.mesh(mat(wood,boards()),grp);
 const r=C(),g=C(),top=gable(r,g,f.L,f.W,H,1.05,.7);r.mesh(mat(0x55585e,tiles()),grp);
 // Giebel ebenfalls aus Brettern (UV grob)
 g.mesh(mat(wood,boards()),grp);
 const doors=f.L>22?[-f.L/4,f.L/4]:[0];
 for(const x of doors){const dw=Math.min(4,f.L*.3),dh=Math.min(H-.3,3.8);
  part(new THREE.BoxGeometry(dw+.3,dh+.25,.1),0xf0ede6,x,dh/2,f.W/2+.04,grp);
  for(const s of[-1,1]){const d=part(new THREE.BoxGeometry(dw/2-.1,dh-.1,.12),0x5e3523,x+s*dw/4,dh/2,f.W/2+.08,grp);
   const kx=part(new THREE.BoxGeometry(dw/2-.2,.12,.14),0xf0ede6,x+s*dw/4,dh/2,f.W/2+.1,grp);kx.rotation.z=s*Math.atan((dh-.3)/(dw/2-.2))}}
 rectObstacles(obstacles,f,base,top);
}
// ---------- Garage: Flachdach, Sektionaltore an der Längsseite ----------
function garage(obstacles,pts,height){
 const f=frame(pts),{floor,base}=ground(pts,height),grp=placed(f,floor),H=2.7;
 plinth(grp,f.L,f.W,base,floor);
 const w=C();walls(w,f.L,f.W,0,H,1,1);w.mesh(mat(0xd8d4cb),grp);
 part(new THREE.BoxGeometry(f.L+.3,.18,f.W+.3),0x55585c,0,H+.09,0,grp);
 const n=Math.max(1,Math.floor(f.L/3.1)),step=f.L/n,t=garageDoor();
 for(let i=0;i<n;i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(2.6,step-.5),2.15),mat(0xffffff,t));m.position.set(-f.L/2+step*(i+.5),1.08,f.W/2+.02);m.castShadow=false;grp.add(m)}
 rectObstacles(obstacles,f,base,H+.2);
}
// ---------- Kirche: Backsteinschiff mit Rundbogenfenstern, steiles Schieferdach, Turm mit grüner Spitze ----------
function kirche(obstacles,pts,height,hoehe){
 const f=frame(pts),{floor,base}=ground(pts,height),grp=placed(f,floor),Hn=Math.min(11,5+f.W*.35),HT=Math.max(Hn+8,hoehe??30);
 plinth(grp,f.L,f.W,base,floor);
 const brickCol=pick(f,[0xb5563c,0xa44a34,0xc0684a]);
 // Schiff: Fensterkacheln je 3,5 m, über die ganze Wandhöhe
 const w=C();walls(w,f.L,f.W,0,Hn,3.5,1,true);w.mesh(mat(brickCol,churchWall()),grp);
 const r=C(),g=C(),top=gable(r,g,f.L,f.W,Hn,1.15,.4);r.mesh(mat(0x4a5058,tiles()),grp);g.mesh(mat(brickCol,brick()),grp);
 // Turm am Ende des Schiffs (Seite -x)
 const T=Math.max(4,Math.min(f.W*.8,7.5)),tx=-f.L/2+T/2-.01,shaft=HT*.62,tw=C();walls(tw,T,T,0,shaft,1.6,1.6);
 tw.mesh(mat(brickCol,brick()),grp).position.x=tx;
 // Schallfenster oben, Uhr, Portal
 for(const [dx,dz,ry] of[[T/2+.03,0,Math.PI/2],[-T/2-.03,0,-Math.PI/2],[0,T/2+.03,0],[0,-T/2-.03,Math.PI]]){
  const lv=part(new THREE.BoxGeometry(T*.32,2.2,.06),0x2b2b30,tx+dx,shaft-2.2,dz,grp);lv.rotation.y=ry;
  const ck=part(new THREE.CylinderGeometry(T*.18,T*.18,.08,20),0xf1ede2,tx+dx*1.002,shaft-5.2,dz*1.002,grp);ck.rotation.set(dz?Math.PI/2:0,0,dx?Math.PI/2:0)}
 part(new THREE.BoxGeometry(.1,2.8,1.6),0x4a2f22,-f.L/2-.03,1.4,0,grp);
 // Spitze: vierseitige Pyramide in Kupfergrün, goldenes Kreuz
 const spire=part(new THREE.ConeGeometry(T*.74,HT-shaft,4),0x4f8a76,tx,shaft+(HT-shaft)/2,0,grp);spire.rotation.y=Math.PI/4;
 part(new THREE.BoxGeometry(.12,1.6,.12),0xd4af37,tx,HT+.8,0,grp);part(new THREE.BoxGeometry(.12,.12,.9),0xd4af37,tx,HT+1.1,0,grp);
 rectObstacles(obstacles,f,base,top);
 // Turm als hohes Hindernis
 const cx=f.cx+tx*f.ux,cz=f.cz+tx*f.uz;for(let a=0;a<6.28;a+=.5)obstacles.push({x:cx+Math.cos(a)*T*.55,z:cz+Math.sin(a)*T*.55,r:1,y0:base-1,y1:floor+HT,kind:'rock'});
}
// ---------- Leuchtturm: rot-weiß geringelt, Galerie mit Geländer, leuchtende Laterne ----------
function leuchtturm(obstacles,pts,height,hoehe){
 const f=frame(pts),{floor,base}=ground(pts,height),cx=pts.reduce((s,p)=>s+p[0],0)/pts.length,cz=pts.reduce((s,p)=>s+p[1],0)/pts.length;
 const grp=new THREE.Group();grp.position.set(cx,floor,cz);scene.add(grp);
 const H=Math.max(10,Math.min(60,hoehe??24)),rb=Math.max(2.2,Math.min(5,Math.min(f.L,f.W)/2)),rt=rb*.68;
 const ph=floor-base+1.2;part(new THREE.CylinderGeometry(rb*1.18,rb*1.25,ph,20),0x9b958a,0,.6-ph/2,0,grp); // Sockel aus Stein
 const t=stripes(),body=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,H,24,1,true),mat(0xffffff,t));body.position.y=H/2;body.castShadow=body.receiveShadow=true;grp.add(body);
 part(new THREE.BoxGeometry(.2,2.1,1.1),0x3a2a20,rb-.02,1.05,0,grp);
 for(let i=0;i<4;i++){const y=H*(.3+.17*i),a=i*1.9,rr=rb+(rt-rb)*y/H;const w=part(new THREE.BoxGeometry(.12,.9,.55),0x2b3540,Math.cos(a)*rr,y,Math.sin(a)*rr,grp);w.rotation.y=-a}
 // Galerie mit Geländer
 part(new THREE.CylinderGeometry(rt*1.5,rt*1.1,.45,24),0x3a3d42,0,H+.2,0,grp);
 const rail=new THREE.Mesh(new THREE.TorusGeometry(rt*1.45,.05,4,32),mat(0x2a2c30));rail.rotation.x=Math.PI/2;rail.position.y=H+1.4;grp.add(rail);
 const posts=new THREE.InstancedMesh(new THREE.BoxGeometry(.06,1,.06),mat(0x2a2c30),16),o=new THREE.Object3D();
 for(let i=0;i<16;i++){const a=i/16*6.283;o.position.set(Math.cos(a)*rt*1.45,H+.9,Math.sin(a)*rt*1.45);o.updateMatrix();posts.setMatrixAt(i,o.matrix)}grp.add(posts);
 // Laterne: leuchtendes Glas, Streben, rote Kuppel
 const lr=rt*.78,lamp=new THREE.Mesh(new THREE.CylinderGeometry(lr,lr,2.4,16),new THREE.MeshLambertMaterial({color:0xfff4c0,emissive:0xffd860,emissiveIntensity:.8,transparent:true,opacity:.9}));
 lamp.position.y=H+1.65;grp.add(lamp);
 for(let i=0;i<8;i++){const a=i/8*6.283;part(new THREE.BoxGeometry(.08,2.4,.08),0x2a2c30,Math.cos(a)*lr,H+1.65,Math.sin(a)*lr,grp)}
 part(new THREE.ConeGeometry(lr*1.15,1.6,16),0xb3261e,0,H+3.65,0,grp);part(new THREE.SphereGeometry(.28,10,8),0x222222,0,H+4.55,0,grp);
 for(let a=0;a<6.28;a+=.45)obstacles.push({x:cx+Math.cos(a)*rb*.85,z:cz+Math.sin(a)*rb*.85,r:.9,y0:base-1,y1:floor+H+4,kind:'rock'});
}

// art: 'einfamilienhaus' | 'scheune' | 'garage' | 'kirche' | 'leuchtturm'; false, wenn die Art unbekannt ist
export function special(obstacles,pts,floors,height,art,hoehe){
 if(art==='einfamilienhaus')haus(obstacles,pts,floors,height);
 else if(art==='scheune')scheune(obstacles,pts,height);
 else if(art==='garage')garage(obstacles,pts,height);
 else if(art==='kirche')kirche(obstacles,pts,height,hoehe);
 else if(art==='leuchtturm')leuchtturm(obstacles,pts,height,hoehe);
 else return false;
 return true;
}
