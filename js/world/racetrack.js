// Rennstrecke für das Mondbuggy-Rennen (buggy.js): ein Rundkurs von gut 1,6 km auf einer sanft gewellten Ebene neben
// dem Golfclub GC Luna 1 (östlich der Mondbasis, außerhalb von Loch 1). Zwei Sprungschanzen und eine Wellenbahn,
// Kurven mit rot-weißen Randsteinen, Start und Ziel unter einem Portal, Kontrolltore, Leitpfosten und Felsen daneben.
import * as THREE from 'three';

export const C={x:520,z:-330},RAD=330,W=13;   // Mitte der Ebene, Radius, Fahrbahnbreite (m)
// Ebene: weiche Wellen, ein paar Meter Höhenunterschied
export function plainH(x,z){const u=x-C.x,v=z-C.z;return 1.5+1.4*Math.sin(u*.012+1)*Math.cos(v*.010)+.6*Math.sin((u-v)*.025)+.25*Math.sin(u*.06)*Math.sin(v*.05)}
// Eckpunkte des Kurses (relativ zur Mitte), geschlossen, weich verbunden
const CTRL=[[-230,40],[-200,150],[-90,205],[40,180],[150,200],[235,120],[210,20],[110,0],[80,-70],[170,-130],[200,-220],[90,-265],[-40,-215],[-70,-120],[-170,-150],[-250,-80]];
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);

export function buildTrack(){
 // Catmull-Rom (geschlossen), fein abgetastet, dann gleichmäßig alle 2 m
 const P=CTRL.map(([x,z])=>[C.x+x,C.z+z]),n=P.length,fine=[];
 for(let i=0;i<n;i++){const p0=P[(i-1+n)%n],p1=P[i],p2=P[(i+1)%n],p3=P[(i+2)%n];
  for(let k=0;k<60;k++){const t=k/60,t2=t*t,t3=t2*t,f=(a,b,c,d)=>.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3);fine.push([f(p0[0],p1[0],p2[0],p3[0]),f(p0[1],p1[1],p2[1],p3[1])])}}
 const acc=[0];for(let i=1;i<=fine.length;i++){const a=fine[i-1],b=fine[i%fine.length];acc.push(acc[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]))}
 const L=acc[acc.length-1],STEP=2,N=Math.floor(L/STEP),xs=new Float32Array(N),zs=new Float32Array(N),tx=new Float32Array(N),tz=new Float32Array(N),hs=new Float32Array(N),cv=new Float32Array(N);
 for(let i=0,j=0;i<N;i++){const s=i*L/N;while(acc[j+1]<s)j++;const a=fine[j],b=fine[(j+1)%fine.length],u=(s-acc[j])/(acc[j+1]-acc[j]||1);xs[i]=a[0]+(b[0]-a[0])*u;zs[i]=a[1]+(b[1]-a[1])*u}
 const ds=L/N;
 for(let i=0;i<N;i++){const a=(i-1+N)%N,b=(i+1)%N,dx=xs[b]-xs[a],dz=zs[b]-zs[a],l=Math.hypot(dx,dz)||1;tx[i]=dx/l;tz[i]=dz/l}
 // Krümmung (Richtungsänderung über ±6 Punkte, rad je m)
 for(let i=0;i<N;i++){const a=(i-6+N)%N,b=(i+6)%N;let d=Math.atan2(tz[b],tx[b])-Math.atan2(tz[a],tx[a]);d=Math.atan2(Math.sin(d),Math.cos(d));cv[i]=d/(12*ds)}
 // Start: der westlichste Punkt (zur Mondbasis hin)
 let i0=0;for(let i=1;i<N;i++)if(xs[i]<xs[i0])i0=i;
 const rot=a=>{const o=new Float32Array(N);for(let i=0;i<N;i++)o[i]=a[(i+i0)%N];return o};
 const X=rot(xs),Z=rot(zs),TX=rot(tx),TZ=rot(tz),CV=rot(cv);
 // Fahrbahnhöhe: Ebene geglättet, dazu Schanzen und Wellen auf den geradesten Stücken
 const base=new Float32Array(N);for(let i=0;i<N;i++){let s=0;for(let k=-8;k<=8;k++){const j=(i+k+N)%N;s+=plainH(X[j],Z[j])}base[i]=s/17}
 const straight=(f0,f1)=>{let best=-1,bv=1e9;for(let i=Math.floor(N*f0);i<N*f1;i++){let m=0;for(let k=-14;k<=14;k++)m=Math.max(m,Math.abs(CV[(i+k+N)%N]));if(m<bv){bv=m;best=i}}return best};
 const jumps=[straight(.22,.42),straight(.58,.78)],waveAt=straight(.84,.97);
 for(let i=0;i<N;i++){let h=base[i];
  for(const j of jumps){const d=(i-j)*ds;if(d>-18&&d<=0)h+=2.3*ease(1+d/18);else if(d>0&&d<3)h+=2.3*(1-d/3)}
  {const d=(i-waveAt)*ds;if(Math.abs(d)<40)h+=.7*Math.sin(d/40*Math.PI*4)*ease(1-Math.abs(d)/40)}
  hs[i]=h}
 // Nachbarschaftsraster (10 m) für die Suche nach dem nächsten Punkt
 const cell=10,grid=new Map(),key=(i,j)=>i*100003+j;
 for(let i=0;i<N;i++){const k=key(Math.floor(X[i]/cell),Math.floor(Z[i]/cell));(grid.get(k)||grid.set(k,[]).get(k)).push(i)}
 function nearest(x,z){let bi=-1,bd=1e9;const ci=Math.floor(x/cell),cj=Math.floor(z/cell);
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)for(const i of grid.get(key(ci+a,cj+b))||[]){const d=(X[i]-x)**2+(Z[i]-z)**2;if(d<bd){bd=d;bi=i}}
  if(bi<0)return null;return{i:bi,s:bi*ds,lat:(x-X[bi])*-TZ[bi]+(z-Z[bi])*TX[bi],al:(x-X[bi])*TX[bi]+(z-Z[bi])*TZ[bi]}} // lat > 0: links der Fahrtrichtung, al: entlang
 // Fahrbahnhöhe zwischen den Punkten linear (sonst Stufen von einigen cm, die den Buggy hochwerfen)
 function trackH(q){const j=q.al>=0?(q.i+1)%N:(q.i-1+N)%N,u=Math.min(1,Math.abs(q.al)/ds);return HS[q.i]+(HS[j]-HS[q.i])*u}
 function height(x,z){const g=plainH(x,z),q=nearest(x,z);if(!q)return g;const d=Math.abs(q.lat),h=trackH(q);if(d<=W/2)return h;if(d<W/2+7)return h+(g-h)*ease((d-W/2)/7);return g}
 const HS=hs;
 return{N,L,ds,X,Z,TX,TZ,CV,HS,W,jumps,waveAt,nearest,height};
}

// ---------- Bild der Strecke ----------
const M=(color,o={})=>new THREE.MeshLambertMaterial({color,...o});
function canvasTex(w,h,draw){const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
export function buildTrackScene(T,quality){
 const g=new THREE.Group(),obst=[];
 // Boden der Ebene: feines Netz im Kreis, am Rand unter die Kraterebene abgesenkt
 const S=RAD*2+20,res=quality<50000?5:3.5,seg=Math.round(S/res),geo=new THREE.PlaneGeometry(S,S,seg,seg);geo.rotateX(-Math.PI/2);geo.translate(C.x,0,C.z);
 const q=geo.attributes.position,col=[],c=new THREE.Color();
 for(let i=0;i<q.count;i++){const x=q.getX(i),z=q.getZ(i),r=Math.hypot(x-C.x,z-C.z);let y=T.height(x,z);if(r>RAD-10)y-=ease((r-RAD+10)/20)*2.5;q.setY(i,y)}
 geo.computeVertexNormals();
 const ground=new THREE.Mesh(geo,M(0x85878d));ground.receiveShadow=true;g.add(ground);
 // Fahrbahn: Band über der Strecke, Textur mit Spuren und weißen Rändern
 const road=canvasTex(128,128,(x,w,h)=>{x.fillStyle='#7c7f86';x.fillRect(0,0,w,h);for(let i=0;i<500;i++){x.fillStyle=Math.random()<.5?'rgba(0,0,0,.12)':'rgba(255,255,255,.07)';x.fillRect(Math.random()*w,Math.random()*h,2,2)}
  x.fillStyle='rgba(40,42,46,.45)';for(const u of[.3,.38,.62,.7])x.fillRect(u*w,0,4,h);x.fillStyle='#f4f4ee';x.fillRect(3,0,6,h);x.fillRect(w-9,0,6,h)});
 const pos=[],uv=[],idx=[],curbP=[],curbC=[],N=T.N;
 for(let i=0;i<=N;i++){const k=i%N,nx=-T.TZ[k],nz=T.TX[k],y=T.HS[k]+.15;
  for(const s of[-1,1]){pos.push(T.X[k]+nx*s*T.W/2,y,T.Z[k]+nz*s*T.W/2);uv.push(s<0?0:1,i*T.ds/12)}
  if(i<N){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}}
 const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));rg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));rg.setIndex(idx);rg.computeVertexNormals();
 const roadM=new THREE.Mesh(rg,M(0xffffff,{map:road,polygonOffset:true,polygonOffsetFactor:-2}));roadM.receiveShadow=true;g.add(roadM);
 // Randsteine rot-weiß an der Außenseite der Kurven
 const cp=[],cc=[],ci=[];let vi=0;
 for(let i=0;i<N;i++){const k1=(i+1)%N;if(Math.abs(T.CV[i])<.012)continue;const side=T.CV[i]>0?-1:1; // außen
  for(const [k,u] of[[i,0],[k1,1]]){const nx=-T.TZ[k]*side,nz=T.TX[k]*side,y=T.HS[k]+.1;cp.push(T.X[k]+nx*T.W/2,y,T.Z[k]+nz*T.W/2,T.X[k]+nx*(T.W/2+1.4),y-.02,T.Z[k]+nz*(T.W/2+1.4))}
  const red=Math.floor(i/2)%2,cl=red?[.8,.12,.1]:[.95,.95,.95];for(let m=0;m<4;m++)cc.push(...cl);ci.push(vi,vi+2,vi+1,vi+1,vi+2,vi+3);vi+=4}
 if(cp.length){const cg=new THREE.BufferGeometry();cg.setAttribute('position',new THREE.Float32BufferAttribute(cp,3));cg.setAttribute('color',new THREE.Float32BufferAttribute(cc,3));cg.setIndex(ci);cg.computeVertexNormals();
  g.add(new THREE.Mesh(cg,M(0xffffff,{vertexColors:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3})))}
 // Start/Ziel: Schachbrettstreifen und Portal mit Schild und Ampel
 const at=i=>({x:T.X[i],z:T.Z[i],y:T.HS[i],nx:-T.TZ[i],nz:T.TX[i],tx:T.TX[i],tz:T.TZ[i]});
 const s0=at(0),chk=canvasTex(64,16,(x)=>{for(let i=0;i<16;i++)for(let k=0;k<4;k++){x.fillStyle=(i+k)%2?'#111':'#eee';x.fillRect(i*4,k*4,4,4)}});chk.wrapS=chk.wrapT=THREE.ClampToEdgeWrapping;
 const line=new THREE.Mesh(new THREE.PlaneGeometry(T.W,2),M(0xffffff,{map:chk,polygonOffset:true,polygonOffsetFactor:-4}));line.rotation.x=-Math.PI/2;line.rotation.z=-Math.atan2(s0.nz,s0.nx);line.position.set(s0.x,s0.y+.08,s0.z);g.add(line);
 const portal=new THREE.Group();portal.position.set(s0.x,s0.y,s0.z);portal.rotation.y=-Math.atan2(s0.nz,s0.nx);g.add(portal);
 for(const s of[-1,1]){const p=new THREE.Mesh(new THREE.BoxGeometry(.8,7,.8),M(0xd0d3d9));p.position.set(s*(T.W/2+1.2),3.5,0);p.castShadow=true;portal.add(p);
  const q2=portal.localToWorld(p.position.clone());obst.push({x:s0.x+s0.nx*s*(T.W/2+1.2),z:s0.z+s0.nz*s*(T.W/2+1.2),r:.9})}
 const banner=canvasTex(1024,128,(x,w,h)=>{x.fillStyle='#14202c';x.fillRect(0,0,w,h);x.fillStyle='#f2c230';x.fillRect(0,0,w,8);x.fillRect(0,h-8,w,8);x.fillStyle='#fff';x.font='bold 70px Segoe UI, sans-serif';x.textAlign='center';x.fillText('GC LUNA 1 · MONDBUGGY-GP',w/2,90)});
 banner.wrapS=banner.wrapT=THREE.ClampToEdgeWrapping;
 const bm=new THREE.Mesh(new THREE.BoxGeometry(T.W+3.2,1.6,.4),[M(0x30343c),M(0x30343c),M(0x30343c),M(0x30343c),M(0xffffff,{map:banner,emissive:0x202020}),M(0xffffff,{map:banner,emissive:0x202020})]);bm.position.y=6.6;bm.castShadow=true;portal.add(bm);
 const lights=[];for(let i=0;i<3;i++){const l=new THREE.Mesh(new THREE.SphereGeometry(.32,12,8),new THREE.MeshBasicMaterial({color:0x330000}));l.position.set((i-1)*1.1,5.3,.1);portal.add(l);lights.push(l)}
 // Kontrolltore: blaue Pfosten mit leuchtendem Bogen, werden nach dem Durchfahren grün
 const gates=[],NG=7;
 for(let k=1;k<NG;k++){const i=Math.round(k*N/NG),s=at(i),grp=new THREE.Group();grp.position.set(s.x,s.y,s.z);grp.rotation.y=-Math.atan2(s.nz,s.nx);g.add(grp);
  const mat=new THREE.MeshBasicMaterial({color:0x3aa0ff,transparent:true,opacity:.85});
  for(const sd of[-1,1]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.2,.25,4.5,8),M(0x2a2e36));p.position.set(sd*(T.W/2+.8),2.25,0);p.castShadow=true;grp.add(p);
   const cap=new THREE.Mesh(new THREE.SphereGeometry(.4,10,8),mat);cap.position.set(sd*(T.W/2+.8),4.7,0);grp.add(cap);obst.push({x:s.x+s.nx*sd*(T.W/2+.8),z:s.z+s.nz*sd*(T.W/2+.8),r:.5})}
  const arc=new THREE.Mesh(new THREE.TorusGeometry(T.W/2+.8,.08,6,40,Math.PI),mat);arc.position.y=4.5;arc.scale.y=.25;grp.add(arc);
  const num=canvasTex(64,64,(x)=>{x.fillStyle='#3aa0ff';x.beginPath();x.arc(32,32,30,0,7);x.fill();x.fillStyle='#fff';x.font='bold 40px Segoe UI';x.textAlign='center';x.fillText(String(k),32,46)});num.wrapS=num.wrapT=THREE.ClampToEdgeWrapping;
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.4,1.4),new THREE.MeshBasicMaterial({map:num,transparent:true,side:THREE.DoubleSide}));sign.position.set(0,5.9,0);grp.add(sign);
  gates.push({i,s:i*T.ds,mat,grp})}
 // Leitpfosten mit Rückstrahlern alle 20 m, beidseitig (Instanzen)
 const posts=[];for(let i=0;i<N;i+=10)for(const sd of[-1,1]){const s=at(i),d=T.W/2+(Math.abs(T.CV[i])>=.012&&(T.CV[i]>0?-1:1)===sd?2.4:1);posts.push([s.x+s.nx*sd*d,T.height(s.x+s.nx*sd*d,s.z+s.nz*sd*d),s.z+s.nz*sd*d])}
 const pm=new THREE.InstancedMesh(new THREE.BoxGeometry(.18,1.1,.18).translate(0,.55,0),M(0xeeeeee),posts.length),rm=new THREE.InstancedMesh(new THREE.BoxGeometry(.2,.18,.2).translate(0,.95,0),new THREE.MeshBasicMaterial({color:0xff8a20}),posts.length),o=new THREE.Object3D();
 posts.forEach(([x,y,z],i)=>{o.position.set(x,y,z);o.updateMatrix();pm.setMatrixAt(i,o.matrix);rm.setMatrixAt(i,o.matrix)});g.add(pm,rm);
 // Felsen neben der Strecke (Hindernisse)
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const rocks=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),M(0x6c6e74),160);let nr=0;
 for(let a=0;a<2000&&nr<160;a++){const x=C.x+(rnd()-.5)*2*RAD*.95,z=C.z+(rnd()-.5)*2*RAD*.95;if(Math.hypot(x-C.x,z-C.z)>RAD-15)continue;const n2=T.nearest(x,z);if(n2&&Math.abs(n2.lat)<T.W/2+12)continue;
  const r=.6+rnd()*rnd()*2.6;o.position.set(x,T.height(x,z)+r*.35,z);o.rotation.set(rnd()*3,rnd()*3,rnd()*3);o.scale.set(r,r*.75,r*1.1);o.updateMatrix();rocks.setMatrixAt(nr++,o.matrix);if(r>.9)obst.push({x,z,r:r*.95})}
 rocks.count=nr;rocks.castShadow=true;g.add(rocks);
 // kleine Tribüne am Start mit Lichtmast
 {const i=Math.round(N*.985),s=at(i),d=T.W/2+9,px=s.x+s.nx*d,pz=s.z+s.nz*d,y=T.height(px,pz),tr=new THREE.Group();tr.position.set(px,y,pz);tr.rotation.y=-Math.atan2(s.nz,s.nx);g.add(tr);
  for(let r=0;r<4;r++){const b=new THREE.Mesh(new THREE.BoxGeometry(14,.5,1.2),M(r%2?0x9aa0a8:0x2a6fd0));b.position.set(0,.5+r*.6,1+r*1.2);b.castShadow=true;tr.add(b)}
  const roof=new THREE.Mesh(new THREE.BoxGeometry(15,.2,6),M(0xe9ebef));roof.position.set(0,4.6,2.8);roof.castShadow=true;tr.add(roof);
  for(const sx of[-7,7])for(const sz of[.3,5.5]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,4.6,6),M(0x8a8f98));p.position.set(sx,2.3,sz);tr.add(p)}
  obst.push({x:px,z:pz,r:7})}
 return{group:g,gates,lights,obst};
}
