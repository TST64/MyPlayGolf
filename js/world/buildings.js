// Bauwerke echter Plätze: Gebäude mit Walmdach, Terrasse mit Tischen und Stühlen, Steinbrücke mit Bogen.
// Grundrisse kommen als [[x,z],…] in Metern (lokale Spielkoordinaten), Höhen über height(x,z).
import * as THREE from 'three';
import {scene} from '../scene.js';
import {special} from './houses.js';

const FLOOR=3;            // Geschosshöhe in m
const PITCH=.75;          // Dachneigung (Höhe je Meter nach innen, etwa 37°)
const EAVE=.5;            // Dachüberstand in m

function signedArea(p){let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q[0]*r[1]-r[0]*q[1]}return a/2}
// Grundriss gegen den Uhrzeigersinn (in x/z, wie für die Innennormalen unten nötig)
function ccw(p){return signedArea(p)<0?[...p].reverse():p}
export function insidePoly(p,x,z){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c}

// Dreiecke sammeln und als ein Mesh ausgeben (beidseitig, flach schattiert)
function collector(){
 const pos=[],uv=[];
 return{
  tri(a,b,c,ua,ub,uc){pos.push(...a,...b,...c);uv.push(...(ua||[0,0]),...(ub||[0,0]),...(uc||[0,0]))},
  quad(a,b,c,d,ua,ub,uc,ud){this.tri(a,b,c,ua,ub,uc);this.tri(a,c,d,ua,uc,ud)},
  mesh(mat){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
   g.computeVertexNormals();const m=new THREE.Mesh(g,mat);m.castShadow=m.receiveShadow=true;scene.add(m);return m},
 };
}
const mat=(color,map)=>new THREE.MeshLambertMaterial({color,map:map||null,side:THREE.DoubleSide});

// Walmdach über einem beliebigen Grundriss: alle Traufkanten wandern gleich schnell nach innen und steigen dabei
// (Wellenfront wie beim „straight skeleton“). Wird eine Kante auf null verkürzt, verschwindet sie; so entstehen
// Grate, Kehlen und der First. Ergebnis: Dachflächen als Dreiecke in c.
function hipRoof(c,P,y0){
 let ring=P.map(p=>[p[0],p[1]]),h=y0,guard=0;
 const vel=r=>r.map((p,i)=>{const a=r[(i+r.length-1)%r.length],b=r[(i+1)%r.length];
  const d0=[p[0]-a[0],p[1]-a[1]],d1=[b[0]-p[0],b[1]-p[1]],l0=Math.hypot(...d0)||1,l1=Math.hypot(...d1)||1;
  const n0=[-d0[1]/l0,d0[0]/l0],n1=[-d1[1]/l1,d1[0]/l1],k=1+n0[0]*n1[0]+n0[1]*n1[1];
  return k<1e-3?[n0[0]*50,n0[1]*50]:[(n0[0]+n1[0])/k,(n0[1]+n1[1])/k]});
 // Überstand: Wellenfront erst um EAVE nach außen schieben
 {const v=vel(ring);ring=ring.map((p,i)=>[p[0]-v[i][0]*EAVE,p[1]-v[i][1]*EAVE]);h-=EAVE*PITCH}
 while(ring.length>=3&&guard++<200){
  const v=vel(ring),n=ring.length;let t=Infinity;
  for(let i=0;i<n;i++){const j=(i+1)%n,d=[ring[j][0]-ring[i][0],ring[j][1]-ring[i][1]],L=Math.hypot(...d);if(L<1e-6){t=0;break}
   const rate=((v[j][0]-v[i][0])*d[0]+(v[j][1]-v[i][1])*d[1])/L;if(rate<-1e-9)t=Math.min(t,L/-rate)}
  if(!isFinite(t))break;
  const next=ring.map((p,i)=>[p[0]+v[i][0]*t,p[1]+v[i][1]*t]),h2=h+t*PITCH;
  for(let i=0;i<n;i++){const j=(i+1)%n;c.quad([ring[i][0],h,ring[i][1]],[ring[j][0],h,ring[j][1]],[next[j][0],h2,next[j][1]],[next[i][0],h2,next[i][1]])}
  // zusammengefallene Kanten entfernen
  const out=[];for(let i=0;i<n;i++){const p=next[i],q=out[out.length-1];if(!q||Math.hypot(p[0]-q[0],p[1]-q[1])>1e-4)out.push(p)}
  while(out.length>1&&Math.hypot(out[0][0]-out[out.length-1][0],out[0][1]-out[out.length-1][1])<=1e-4)out.pop();
  // Spitzen entfernen: ein Flügel ist zu einem First zusammengefallen (Kanten davor und danach laufen gegeneinander)
  for(let again=true;again&&out.length>=3;){again=false;
   for(let i=0;i<out.length;i++){const a=out[(i+out.length-1)%out.length],p=out[i],b=out[(i+1)%out.length];
    const d0=[p[0]-a[0],p[1]-a[1]],d1=[b[0]-p[0],b[1]-p[1]],l=Math.hypot(...d0)*Math.hypot(...d1);
    if(l<1e-9||(d0[0]*d1[0]+d0[1]*d1[1])/l<-.999||Math.abs(d0[0]*d1[1]-d0[1]*d1[0])/l<1e-6&&(d0[0]*d1[0]+d0[1]*d1[1])>0){out.splice(i,1);again=true;break}}
  }
  if(out.length<3||Math.abs(signedArea(out))<1e-4||signedArea(out)<0)break;
  ring=out;h=h2;
 }
 return h;
}

// Fassade: weiße Wand mit Fenstern je Geschoss (Textur wiederholt sich alle 3 m)
let facade=null;
function facadeTex(){
 if(facade)return facade;
 const cv=document.createElement('canvas');cv.width=cv.height=64;const x=cv.getContext('2d');
 x.fillStyle='#f4f1ea';x.fillRect(0,0,64,64);x.fillStyle='#4a5560';x.fillRect(20,14,24,26);x.fillStyle='#f4f1ea';x.fillRect(31,14,2,26);x.fillRect(20,26,24,2);
 x.fillStyle='rgba(0,0,0,.08)';x.fillRect(18,40,28,3);
 facade=new THREE.CanvasTexture(cv);facade.wrapS=facade.wrapT=THREE.RepeatWrapping;facade.colorSpace=THREE.SRGBColorSpace;return facade;
}

// Gebäude: weiße Wände mit Fenstern, Geschosse à 3 m, rotes Walmdach. Hindernisse entlang der Wände.
// art (siehe houses.js): Einfamilienhaus, Scheune, Garage, Kirche, Leuchtturm; ohne art das Haus mit Walmdach.
// hoehe: Turmhöhe der Kirche bzw. Höhe des Leuchtturms (m)
export function building(obstacles,pts,floors,height,art,hoehe){
 if(art&&special(obstacles,pts,floors,height,art,hoehe))return;
 const P=ccw(pts),gs=P.map(p=>height(p[0],p[1])),floor=Math.max(...gs)+.2,base=Math.min(...gs)-.6,top=floor+Math.max(1,floors)*FLOOR;
 const w=collector(),f=collector();let s=0;
 for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),u0=s/FLOOR,u1=(s+L)/FLOOR;s+=L;
  w.quad([a[0],floor,a[1]],[b[0],floor,b[1]],[b[0],top,b[1]],[a[0],top,a[1]],[u0,0],[u1,0],[u1,floors],[u0,floors]);
  f.quad([a[0],base,a[1]],[b[0],base,b[1]],[b[0],floor,b[1]],[a[0],floor,a[1]]);
  for(let k=0;k<=L;k+=1.2){const t=L?k/L:0,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;obstacles.push({x,z,r:.7,y0:base-1,y1:top+.5,kind:'rock'})}
 }
 w.mesh(mat(0xffffff,facadeTex()));f.mesh(mat(0x9a948a));
 const r=collector();hipRoof(r,P,top);
 r.mesh(mat(0xb24a32));
}

// Terrasse: Holzdeck 30 cm über dem höchsten Punkt, darauf Tische mit vier Stühlen und Sonnenschirm.
export function terrace(pts,height,rng=Math.random){
 const P=ccw(pts),gs=P.map(p=>height(p[0],p[1])),y=Math.max(...gs)+.3,base=Math.min(...gs)-.4;
 const shape=new THREE.Shape(P.map(p=>new THREE.Vector2(p[0],-p[1])));
 const tg=new THREE.ShapeGeometry(shape);tg.rotateX(-Math.PI/2);
 // Dielen: Streifen in der Textur, in Weltmetern
 const cv=document.createElement('canvas');cv.width=64;cv.height=64;const x=cv.getContext('2d');x.fillStyle='#a8774a';x.fillRect(0,0,64,64);
 for(let i=0;i<4;i++){x.fillStyle=i%2?'#9c6c42':'#b0804f';x.fillRect(0,i*16,64,15);x.fillStyle='#6e4a2c';x.fillRect(0,i*16+15,64,1)}
 const tex=new THREE.CanvasTexture(cv);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.colorSpace=THREE.SRGBColorSpace;
 const uv=tg.attributes.uv,pos=tg.attributes.position;for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/1.2,pos.getZ(i)/1.2);
 const deck=new THREE.Mesh(tg,mat(0xffffff,tex));deck.position.y=y;deck.receiveShadow=true;scene.add(deck);
 const sides=collector();for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];sides.quad([a[0],base,a[1]],[b[0],base,b[1]],[b[0],y,b[1]],[a[0],y,a[1]])}
 sides.mesh(mat(0x7a5434));
 // Sitzgruppen in einem Raster, mit Abstand zum Rand
 const xs=P.map(p=>p[0]),zs=P.map(p=>p[1]),edge=(px,pz)=>{let m=Infinity;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((px-a[0])*dx+(pz-a[1])*dz)/L));m=Math.min(m,Math.hypot(a[0]+t*dx-px,a[1]+t*dz-pz))}return m};
 const wood=mat(0xffffff),metal=mat(0x3a3f44),cloth=mat(0xf2efe6);
 // Tische, Stühle und Schirme: je Teil eine Instanz-Gruppe (ein Zeichenaufruf statt einem je Teil)
 const groups=new Map(),add=(g,m,px,py,pz,ry=0)=>{const k=g.uuid+m.uuid;(groups.get(k)||groups.set(k,{g,m,l:[]}).get(k)).l.push([px,py,pz,ry])};
 const top=new THREE.CylinderGeometry(.45,.45,.05,12),leg=new THREE.CylinderGeometry(.04,.04,.72,6),seat=new THREE.BoxGeometry(.45,.05,.45),back=new THREE.BoxGeometry(.45,.45,.05),
  cleg=new THREE.BoxGeometry(.04,.45,.04),pole=new THREE.CylinderGeometry(.03,.03,2.3,6),shade=new THREE.ConeGeometry(1.3,.45,8);
 for(let gx=Math.min(...xs)+1.8;gx<Math.max(...xs)-1;gx+=3.6)for(let gz=Math.min(...zs)+1.8;gz<Math.max(...zs)-1;gz+=3.6){
  if(!insidePoly(P,gx,gz)||edge(gx,gz)<1.5)continue;
  add(top,wood,gx,y+.75,gz);add(leg,metal,gx,y+.37,gz);add(pole,metal,gx,y+1.15,gz);add(shade,cloth,gx,y+2.4,gz);
  const r0=rng()*.4;
  for(let k=0;k<4;k++){const a=r0+k*Math.PI/2,cx=gx+Math.sin(a)*.8,cz=gz+Math.cos(a)*.8;
   add(seat,wood,cx,y+.45,cz,a);add(back,wood,cx+Math.sin(a)*.22,y+.7,cz+Math.cos(a)*.22,a);add(cleg,metal,cx,y+.22,cz,a)}
 }
 const o=new THREE.Object3D();
 for(const {g,m,l} of groups.values()){const im=new THREE.InstancedMesh(g,m,l.length);im.castShadow=true;
  l.forEach(([px,py,pz,ry],i)=>{o.position.set(px,py,pz);o.rotation.set(0,ry,0);o.updateMatrix();im.setMatrixAt(i,o.matrix)});im.computeBoundingSphere();scene.add(im)}
}

// Steinbrücke: Linie pts (beliebig viele Knicke, weich gerundet), Breite w, Bogenhöhe arch über der Verbindung
// der beiden Ufer. Unten ein Bogen, oben eine Brüstung auf beiden Seiten.
export function bridge(obstacles,pts,w,arch,height){
 // Linie glätten (Catmull-Rom) und in 0,5-m-Schritten abtasten
 const P=pts.map(p=>[p[0],p[1]]),S=[];
 for(let i=0;i<P.length-1;i++){const p0=P[Math.max(0,i-1)],p1=P[i],p2=P[i+1],p3=P[Math.min(P.length-1,i+2)],L=Math.hypot(p2[0]-p1[0],p2[1]-p1[1]),n=Math.max(2,Math.ceil(L/.5));
  for(let k=0;k<(i===P.length-2?n+1:n);k++){const t=k/n,t2=t*t,t3=t2*t,f=(a,b,c,d)=>.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3);S.push([f(p0[0],p1[0],p2[0],p3[0]),f(p0[1],p1[1],p2[1],p3[1])])}}
 const d=[0];for(let i=1;i<S.length;i++)d.push(d[i-1]+Math.hypot(S[i][0]-S[i-1][0],S[i][1]-S[i-1][1]));
 const L=d[d.length-1]||1,yA=height(...S[0])+.15,yB=height(...S[S.length-1])+.15;
 const topY=i=>{const t=d[i]/L;return yA+(yB-yA)*t+arch*Math.sin(Math.PI*t)};
 const lowY=i=>{const t=d[i]/L,line=yA+(yB-yA)*t;return line-1.5+(arch+1.5-.7)*Math.pow(Math.sin(Math.PI*t),.6)}; // Bogen unten
 const side=i=>{const a=S[Math.max(0,i-1)],b=S[Math.min(S.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;return[-dz/l,dx/l]};
 const c=collector(),par=.6,th=.3,hw=w/2;
 const at=(i,o,y)=>{const n=side(i);return[S[i][0]+n[0]*o,y,S[i][1]+n[1]*o]};
 for(let i=0;i<S.length-1;i++){const j=i+1,u0=d[i]/2,u1=d[j]/2;
  // Fahrbahn, Unterseite (Bogen), Außenwände bis zur Brüstungskante
  c.quad(at(i,-hw,topY(i)),at(j,-hw,topY(j)),at(j,hw,topY(j)),at(i,hw,topY(i)),[u0,0],[u1,0],[u1,w/2],[u0,w/2]);
  c.quad(at(i,-hw,lowY(i)),at(j,-hw,lowY(j)),at(j,hw,lowY(j)),at(i,hw,lowY(i)),[u0,0],[u1,0],[u1,w/2],[u0,w/2]);
  for(const s of[-1,1]){
   c.quad(at(i,s*hw,lowY(i)),at(j,s*hw,lowY(j)),at(j,s*hw,topY(j)+par),at(i,s*hw,topY(i)+par),[u0,lowY(i)/2],[u1,lowY(j)/2],[u1,(topY(j)+par)/2],[u0,(topY(i)+par)/2]);
   c.quad(at(i,s*(hw-th),topY(i)),at(j,s*(hw-th),topY(j)),at(j,s*(hw-th),topY(j)+par),at(i,s*(hw-th),topY(i)+par));
   c.quad(at(i,s*hw,topY(i)+par),at(j,s*hw,topY(j)+par),at(j,s*(hw-th),topY(j)+par),at(i,s*(hw-th),topY(i)+par));
  }
 }
 // Stirnseiten an den Enden
 for(const i of[0,S.length-1])c.quad(at(i,-hw,lowY(i)),at(i,hw,lowY(i)),at(i,hw,topY(i)+par),at(i,-hw,topY(i)+par));
 // Mauerwerk als Textur
 const cv=document.createElement('canvas');cv.width=cv.height=64;const x=cv.getContext('2d');x.fillStyle='#a49c8e';x.fillRect(0,0,64,64);
 x.strokeStyle='#857d70';x.lineWidth=2;for(let r=0;r<4;r++){x.beginPath();x.moveTo(0,r*16);x.lineTo(64,r*16);x.stroke();for(let k=0;k<2;k++){const sx=(k*32+(r%2)*16)%64;x.beginPath();x.moveTo(sx,r*16);x.lineTo(sx,r*16+16);x.stroke()}}
 const tex=new THREE.CanvasTexture(cv);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.colorSpace=THREE.SRGBColorSpace;
 c.mesh(mat(0xffffff,tex));
 // Brüstungen als Hindernisse (Ball prallt ab)
 for(let i=0;i<S.length;i+=2)for(const s of[-1,1]){const p=at(i,s*(hw-th/2),0);obstacles.push({x:p[0],z:p[2],r:.25,y0:lowY(i)-.5,y1:topY(i)+par,kind:'rock'})}
}
