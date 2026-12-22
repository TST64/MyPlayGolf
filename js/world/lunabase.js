// GC Luna 1: Golfclub-Station auf dem Mond für die Mondlandung. Mitten auf einem runden Landeplatz aus Metallplatten
// liegt das Ziel; drumherum das Clubhaus (große Kugel auf Stelzen mit zwei kleineren Kugeln, durch Röhren verbunden),
// eine Halle, ein Gewächshaus unter einer Glaskuppel, ein Funkmast mit Schüssel, Sonnensegel, Tanks, Mondbuggys mit
// Golfbag und das Clubschild. Die Bauten sind Hindernisse: Wer dagegen fliegt, macht eine Bruchlandung.
// Koordinaten: Mitte c = {x,z} (Ziel), Anflug aus Richtung +z (vom Abschlag); height(x,z) = Mondboden.
import * as THREE from 'three';

const M=(color,o={})=>new THREE.MeshLambertMaterial({color,...o});
function add(par,geo,mat,x,y,z){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;par.add(m);return m}
function canvasTex(w,h,draw){const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}

export function buildLunaBase(c,height){
 const g=new THREE.Group(),obst=[],R=16;
 // Landeplatz: ebenes Deck über dem höchsten Punkt, Rand bis in den Staub
 let top=-Infinity,low=Infinity;for(let a=0;a<6.28;a+=.3)for(const r of[0,5,10,R]){const h=height(c.x+Math.cos(a)*r,c.z+Math.sin(a)*r);top=Math.max(top,h);low=Math.min(low,h)}
 const deckY=top+.35;
 const deckTex=canvasTex(256,256,(x,w)=>{x.fillStyle='#9a9ea6';x.fillRect(0,0,w,w);x.strokeStyle='#6f737b';x.lineWidth=3;for(let i=0;i<=w;i+=32){x.beginPath();x.moveTo(i,0);x.lineTo(i,w);x.moveTo(0,i);x.lineTo(w,i);x.stroke()}
  x.fillStyle='#5b5f66';for(let i=16;i<w;i+=32)for(let k=16;k<w;k+=32){x.beginPath();x.arc(i-12,k-12,1.5,0,7);x.fill()}});
 deckTex.wrapS=deckTex.wrapT=THREE.RepeatWrapping;deckTex.repeat.set(4,4);
 const deck=add(g,new THREE.CylinderGeometry(R,R,.3,48),[M(0x8f939a),M(0xffffff,{map:deckTex}),M(0xffffff,{map:deckTex})],c.x,deckY-.15,c.z);
 deck.castShadow=false;
 const skirtH=deckY-low+1.5;add(g,new THREE.CylinderGeometry(R+.6,R+1.6,skirtH,48,1,true),M(0x6d7078,{side:THREE.DoubleSide}),c.x,deckY-.3-skirtH/2,c.z);
 // gelb-schwarzer Warnring am Rand, Positionslichter
 const warn=canvasTex(256,16,(x,w,h)=>{for(let i=0;i<w;i+=16){x.fillStyle=(i/16)%2?'#1c1c1c':'#f2c230';x.beginPath();x.moveTo(i,h);x.lineTo(i+8,0);x.lineTo(i+16,0);x.lineTo(i+8,h);x.fill()}});
 warn.wrapS=THREE.RepeatWrapping;warn.repeat.set(12,1);
 const ring=new THREE.Mesh(new THREE.RingGeometry(R-1,R-.2,64),new THREE.MeshBasicMaterial({map:warn}));ring.rotation.x=-Math.PI/2;ring.position.set(c.x,deckY+.02,c.z);g.add(ring);
 // Ringgeometrie bildet die Textur radial ab: u läuft rundherum
 {const uv=ring.geometry.attributes.uv,p=ring.geometry.attributes.position;for(let i=0;i<uv.count;i++){const a=Math.atan2(p.getY(i),p.getX(i));uv.setXY(i,(a/6.283+.5),Math.hypot(p.getX(i),p.getY(i))>R-.6?1:0)}}
 const lights=[];for(let i=0;i<12;i++){const a=i/12*6.283;const l=add(g,new THREE.SphereGeometry(.18,8,6),new THREE.MeshBasicMaterial({color:i%3?0x7dd8ff:0xff4a3a}),c.x+Math.cos(a)*(R-.3),deckY+.15,c.z+Math.sin(a)*(R-.3));l.castShadow=false;lights.push(l)}

 const P=(dx,dz)=>({x:c.x+dx,z:c.z+dz,y:height(c.x+dx,c.z+dz)});
 const white=M(0xe9ebef),steel=M(0x8a8f98),dark=M(0x3a3e46),glass=M(0x9fdcff,{transparent:true,opacity:.35,emissive:0x1a3a4a,depthWrite:false}),win=new THREE.MeshBasicMaterial({color:0x8fe3ff});
 // ---------- Clubhaus: große Kugel auf Stelzen, zwei kleinere Kugeln, Röhren dazwischen ----------
 const pods=[[0,-34,7.5,7],[-17,-27,4.5,6],[17,-27,4.5,6]];
 for(const [dx,dz,r,legH] of pods){const p=P(dx,dz),cy=p.y+legH+r*.8;
  add(g,new THREE.SphereGeometry(r,24,16),white,p.x,cy,p.z);
  // Fensterband rundherum und eine Leuchtnaht
  const band=add(g,new THREE.CylinderGeometry(r*1.005,r*1.005,r*.18,32,1,true),M(0x20262e),p.x,cy+r*.15,p.z);band.castShadow=false;
  for(let i=0;i<16;i++){const a=i/16*6.283;const w=add(g,new THREE.BoxGeometry(.12,r*.12,r*.22),win,p.x+Math.cos(a)*r*1.01,cy+r*.15,p.z+Math.sin(a)*r*1.01);w.rotation.y=-a;w.castShadow=false}
  add(g,new THREE.TorusGeometry(r*.97,.15,6,40),steel,p.x,cy-r*.25,p.z).rotation.x=Math.PI/2;
  // Stelzen mit Fußtellern, schräg nach außen
  for(let i=0;i<4;i++){const a=i/4*6.283+.4,fx=p.x+Math.cos(a)*r*.95,fz=p.z+Math.sin(a)*r*.95,fy=height(fx,fz),len=cy-fy-r*.3;
   const leg=add(g,new THREE.CylinderGeometry(.22,.3,len,8),steel,(fx+p.x+Math.cos(a)*r*.55)/2,fy+len/2,(fz+p.z+Math.sin(a)*r*.55)/2);leg.rotation.set(Math.sin(a)*.2,0,-Math.cos(a)*.2);
   add(g,new THREE.CylinderGeometry(.7,.8,.2,10),dark,fx,fy+.1,fz)}
  obst.push({x:p.x,z:p.z,y:cy,r:r+.4,kind:'sphere',name:'das Clubhaus'});
  for(let i=0;i<4;i++){const a=i/4*6.283+.4;obst.push({x:p.x+Math.cos(a)*r*.8,z:p.z+Math.sin(a)*r*.8,r:.6,y0:-99,y1:cy,name:'eine Stelze des Clubhauses'})}
 }
 // Röhren von der großen Kugel zu den kleinen und eine Treppe/Rampe zum Landeplatz
 const main=pods[0];
 for(const k of[1,2]){const [dx,dz,r,legH]=pods[k],a=P(main[0],main[1]),b=P(dx,dz),ya=a.y+main[3]+main[2]*.8,yb=b.y+legH+r*.8;
  const from=new THREE.Vector3(a.x,ya,a.z),to=new THREE.Vector3(b.x,yb,b.z),L=from.distanceTo(to);
  const t=add(g,new THREE.CylinderGeometry(1.1,1.1,L,16),white,(a.x+b.x)/2,(ya+yb)/2,(a.z+b.z)/2);t.lookAt(to);t.rotateX(Math.PI/2);
  for(let s=.2;s<.9;s+=.2)add(g,new THREE.TorusGeometry(1.15,.12,6,16),steel,a.x+(b.x-a.x)*s,ya+(yb-ya)*s,a.z+(b.z-a.z)*s).lookAt(to)}
 {const a=P(main[0],main[1]),ya=a.y+main[3]+main[2]*.2,from=new THREE.Vector3(c.x,deckY+.2,c.z-R+.5),to=new THREE.Vector3(a.x,ya,a.z+main[2]*.8),L=from.distanceTo(to);
  const ramp=add(g,new THREE.BoxGeometry(2.4,.25,L),steel,(from.x+to.x)/2,(from.y+to.y)/2,(from.z+to.z)/2);ramp.lookAt(to);
  for(const s of[-1,1]){const rail=add(g,new THREE.BoxGeometry(.08,.9,L),M(0xf2c230),(from.x+to.x)/2+s*1.2,(from.y+to.y)/2+.5,(from.z+to.z)/2);rail.lookAt(new THREE.Vector3(to.x+s*1.2,to.y+.5,to.z))}}
 // ---------- Halle (halbe Röhre) mit Tor ----------
 {const p=P(29,2),hall=new THREE.Group();hall.position.set(p.x,p.y-.3,p.z);hall.rotation.y=Math.PI/2+.3;g.add(hall);
  const shell=new THREE.Mesh(new THREE.CylinderGeometry(6,6,16,24,1,true,-Math.PI/2,Math.PI),M(0xc9ccd2,{side:THREE.DoubleSide}));shell.rotation.z=Math.PI/2;shell.castShadow=shell.receiveShadow=true;hall.add(shell);
  for(let s=-7.5;s<=7.5;s+=2.5){const r=new THREE.Mesh(new THREE.TorusGeometry(6.05,.12,4,24,Math.PI),steel);r.position.x=s;r.rotation.y=Math.PI/2;hall.add(r)}
  const back=new THREE.Mesh(new THREE.CircleGeometry(6,24,0,Math.PI),M(0xb8bcc4,{side:THREE.DoubleSide}));back.position.x=8;back.rotation.y=Math.PI/2;hall.add(back);
  const door=new THREE.Mesh(new THREE.CircleGeometry(6,24,0,Math.PI),M(0x30343c,{side:THREE.DoubleSide}));door.position.x=-8;door.rotation.y=Math.PI/2;hall.add(door);
  const gate=new THREE.Mesh(new THREE.PlaneGeometry(6,4.2),M(0xf2c230,{side:THREE.DoubleSide}));gate.position.set(-8.02,2.1,0);gate.rotation.y=Math.PI/2;hall.add(gate);
  hall.updateMatrixWorld(true);for(let s=-8;s<=8;s+=2.5){const q=hall.localToWorld(new THREE.Vector3(s,0,0));obst.push({x:q.x,z:q.z,r:6.2,y0:-99,y1:p.y+6,name:'die Halle'})}
 }
 // ---------- Gewächshaus: Glaskuppel mit grünen Pflanzen ----------
 {const p=P(-29,-2);add(g,new THREE.CylinderGeometry(6.4,6.6,.8,32),steel,p.x,p.y+.2,p.z);
  for(let i=0;i<26;i++){const a=Math.random()*6.283,r=Math.random()*5,h=.6+Math.random()*1.6;add(g,new THREE.IcosahedronGeometry(.5+Math.random()*.7,0),M([0x3e8f3a,0x5fae3f,0x2f6f33][i%3]),p.x+Math.cos(a)*r,p.y+.6+h*.4,p.z+Math.sin(a)*r).scale.y=h}
  const dome=add(g,new THREE.SphereGeometry(6.2,24,12,0,6.283,0,Math.PI/2),glass,p.x,p.y+.6,p.z);dome.castShadow=false;dome.renderOrder=2;
  add(g,new THREE.SphereGeometry(6.25,16,6,0,6.283,0,Math.PI/2),M(0xc9ccd2,{wireframe:true}),p.x,p.y+.6,p.z).castShadow=false;
  obst.push({x:p.x,z:p.z,y:p.y+.6,r:6.4,kind:'sphere',name:'das Gewächshaus'})}
 // ---------- Funkmast mit Schüssel und rotem Blinklicht ----------
 let blink;
 {const p=P(23,-19),H=20;
  for(let i=0;i<3;i++){const a=i/3*6.283;add(g,new THREE.CylinderGeometry(.09,.12,H,5),steel,p.x+Math.cos(a)*.8,p.y+H/2,p.z+Math.sin(a)*.8)}
  for(let y=2;y<H;y+=2.5)add(g,new THREE.TorusGeometry(.8,.05,3,3),steel,p.x,p.y+y,p.z).rotation.x=Math.PI/2;
  const dish=add(g,new THREE.SphereGeometry(2.4,20,8,0,6.283,0,1.1),M(0xf0f1f3,{side:THREE.DoubleSide}),p.x-1.5,p.y+H-3,p.z+1.5);dish.rotation.set(-1.1,.8,0);
  blink=add(g,new THREE.SphereGeometry(.3,10,8),new THREE.MeshBasicMaterial({color:0xff3020}),p.x,p.y+H+.3,p.z);
  obst.push({x:p.x,z:p.z,r:1.4,y0:-99,y1:p.y+H,name:'den Funkmast'})}
 // ---------- Sonnensegel ----------
 const solar=canvasTex(64,64,(x)=>{x.fillStyle='#1d3f8a';x.fillRect(0,0,64,64);x.strokeStyle='#9fb6e6';x.lineWidth=1;for(let i=0;i<=64;i+=16){x.beginPath();x.moveTo(i,0);x.lineTo(i,64);x.moveTo(0,i);x.lineTo(64,i);x.stroke()}});
 for(const [dx,dz] of[[-30,20],[-22,26],[-36,11]]){const p=P(dx,dz);add(g,new THREE.CylinderGeometry(.12,.12,3,6),steel,p.x,p.y+1.5,p.z);
  const pn=add(g,new THREE.BoxGeometry(5,.08,3),[M(0x8a8f98),M(0x8a8f98),M(0xffffff,{map:solar}),M(0x8a8f98),M(0x8a8f98),M(0x8a8f98)],p.x,p.y+3.1,p.z);pn.rotation.set(-.5,.5,0);
  obst.push({x:p.x,z:p.z,r:2.6,y0:-99,y1:p.y+4,name:'ein Sonnensegel'})}
 // ---------- Tanks ----------
 for(const [dx,dz,r] of[[20,15,2.2],[24,12,1.6]]){const p=P(dx,dz);add(g,new THREE.SphereGeometry(r,16,12),M(0xd9dbe0),p.x,p.y+r+.8,p.z);
  for(let i=0;i<3;i++){const a=i/3*6.283;add(g,new THREE.CylinderGeometry(.08,.08,r+.8,5),steel,p.x+Math.cos(a)*r*.6,p.y+(r+.8)/2,p.z+Math.sin(a)*r*.6)}
  obst.push({x:p.x,z:p.z,y:p.y+r+.8,r:r+.3,kind:'sphere',name:'einen Tank'})}
 // ---------- Mondbuggys mit Golfbag ----------
 for(const [dx,dz,rot,col] of[[11,19,.8,0xe8503a],[-12,20,-.6,0x2a6fd0],[25,-4,1.9,0xf2c230]]){const p=P(dx,dz),bg=new THREE.Group();bg.position.set(p.x,p.y,p.z);bg.rotation.y=rot;g.add(bg);
  add(bg,new THREE.BoxGeometry(3.2,.25,1.7),M(0xb4b8c0),0,.75,0);add(bg,new THREE.BoxGeometry(.9,.5,1.5),M(col),1.2,1.1,0);       // Fahrgestell, Haube
  for(const s of[-1,1]){add(bg,new THREE.BoxGeometry(.7,.12,.6),M(0x30343c),-.2,1,s*.38);add(bg,new THREE.BoxGeometry(.1,.6,.6),M(0x30343c),-.55,1.3,s*.38)} // Sitze
  add(bg,new THREE.BoxGeometry(.5,.08,.7),M(col),1.6,.95,0);
  for(const [wx,wz] of[[1.2,.95],[1.2,-.95],[-1.2,.95],[-1.2,-.95]]){const w=add(bg,new THREE.TorusGeometry(.42,.13,6,14),M(0x5a5e66),wx,.48,wz);add(bg,new THREE.CylinderGeometry(.3,.3,.2,10),M(0x9aa0a8),wx,.48,wz).rotation.x=Math.PI/2}
  const bag=add(bg,new THREE.CylinderGeometry(.18,.15,1,10),M(0x1f5fa8),-1.35,1.35,0);bag.rotation.z=.35;                    // Golfbag hinten drauf
  for(let i=0;i<3;i++)add(bg,new THREE.BoxGeometry(.05,.35,.05),M(0xcccccc),-1.55+i*.03,1.95,(i-1)*.08).rotation.z=.35;
  add(bg,new THREE.CylinderGeometry(.02,.02,1.6,4),steel,-.9,1.7,-.6);const d=add(bg,new THREE.SphereGeometry(.35,10,6,0,6.283,0,1.2),M(0xf0f1f3,{side:THREE.DoubleSide}),-.9,2.55,-.6);d.rotation.x=-.8;
  bg.updateMatrixWorld(true);obst.push({x:p.x,z:p.z,r:1.9,y0:-99,y1:p.y+1.6,name:'einen Mondbuggy'})}
 // ---------- Clubschild und Flagge ----------
 {const p=P(-13,-17),sign=canvasTex(512,256,(x,w,h)=>{x.fillStyle='#14202c';x.fillRect(0,0,w,h);x.strokeStyle='#f2c230';x.lineWidth=10;x.strokeRect(8,8,w-16,h-16);
   x.fillStyle='#ffffff';x.font='bold 92px Segoe UI, sans-serif';x.textAlign='center';x.fillText('GC LUNA 1',w/2,120);x.fillStyle='#9fd8ff';x.font='38px Segoe UI, sans-serif';x.fillText('Golfclub · gegründet 2069',w/2,185);
   x.fillStyle='#f2c230';x.beginPath();x.arc(60,60,22,0,7);x.fill();x.fillStyle='#14202c';x.beginPath();x.arc(70,54,20,0,7);x.fill()});
  for(const s of[-1,1])add(g,new THREE.CylinderGeometry(.12,.12,4.5,6),steel,p.x+s*2.6,p.y+2.25,p.z);
  const board=add(g,new THREE.PlaneGeometry(5.6,2.8),new THREE.MeshLambertMaterial({map:sign,emissive:0x222222,side:THREE.DoubleSide}),p.x,p.y+4,p.z);board.rotation.y=.55;
  obst.push({x:p.x,z:p.z,r:2.6,y0:-99,y1:p.y+5.4,name:'das Clubschild'})}
 {const p=P(10,-12);add(g,new THREE.CylinderGeometry(.05,.05,5,6),M(0xf2f2f2),p.x,p.y+2.5,p.z);
  const flag=add(g,new THREE.BoxGeometry(1.6,1,.03),M(0xe8503a),p.x+.8,p.y+4.4,p.z);flag.castShadow=false}
 // Ziel: Mitte des Decks; Boden für die Landung, Treffer auf Bauten, Blinklichter
 // Bauten zwischen Kamera und Astronaut durchsichtig machen (wie die Bäume auf dem Golfplatz)
 g.updateMatrixWorld(true);
 const parts=[];g.traverse(o=>{if(!o.isMesh||!o.geometry)return;o.geometry.computeBoundingSphere();const bs=o.geometry.boundingSphere,c2=bs.center.clone().applyMatrix4(o.matrixWorld),sc=new THREE.Vector3();o.matrixWorld.decompose(new THREE.Vector3(),new THREE.Quaternion(),sc);
  const r=bs.radius*Math.max(sc.x,sc.y,sc.z);if(r>.6&&r<40)parts.push({o,c:c2,r,hid:false})});
 function fade(from,to){
  const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z,L2=dx*dx+dy*dy+dz*dz||1;
  for(const p of parts){const t=((p.c.x-from.x)*dx+(p.c.y-from.y)*dy+(p.c.z-from.z)*dz)/L2,u=Math.max(0,Math.min(1,t));
   const ex=from.x+dx*u-p.c.x,ey=from.y+dy*u-p.c.y,ez=from.z+dz*u-p.c.z,hide=t>0&&t<1.02&&Math.hypot(ex,ey,ez)<p.r+.8;
   if(hide===p.hid)continue;p.hid=hide;
   if(!p.o.userData.own){p.o.material=Array.isArray(p.o.material)?p.o.material.map(m=>m.clone()):p.o.material.clone();p.o.userData.own=true;
    p.o.userData.base=(Array.isArray(p.o.material)?p.o.material:[p.o.material]).map(m=>({t:m.transparent,op:m.opacity,dw:m.depthWrite}))}
   (Array.isArray(p.o.material)?p.o.material:[p.o.material]).forEach((m,i)=>{const b=p.o.userData.base[i];m.transparent=hide||b.t;m.opacity=hide?Math.min(b.op,.2):b.op;m.depthWrite=hide?false:b.dw;m.needsUpdate=true})}
 }
 return{group:g,deckY,R,fade,
  ground:(x,z)=>{const h=height(x,z);return Math.hypot(x-c.x,z-c.z)<R?Math.max(h,deckY):h},
  hit:(x,y,z)=>{for(const o of obst){const d=Math.hypot(x-o.x,z-o.z);if(o.kind==='sphere'?Math.hypot(d,y+1-o.y)<o.r+.3:d<o.r+.3&&y>o.y0&&y<o.y1)return o.name}return null},
  tick:sec=>{blink.visible=sec%1.4<.35;lights.forEach((l,i)=>l.visible=((sec*2+i/12*2)%1)<.6||i%3===0)}};
}
