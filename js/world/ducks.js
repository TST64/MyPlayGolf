// Entenfamilie: Auf einem Teich in der Nähe schwimmen eine Ente, ein Erpel und einige Küken hintereinander her.
// Taucht die Haifischflosse nah bei ihnen auf (oder landet ein Ball neben ihnen), schnattern sie los, rennen flatternd
// übers Wasser, fliegen davon und kommen nach ein bis zwei Minuten zurück. Low-Poly wie Rehe und Pferde.
import * as THREE from 'three';
import {scene} from '../scene.js';
import {ponds,inPond,lure,sharkAt} from './shark.js';
import {quack} from '../audio.js';

const S=1.5; // etwas größer als echt (wie der Ball), damit man sie vom Abschlag aus sieht
let fam=null;
export function resetDucks(){if(fam)for(const d of fam.ducks)scene.remove(d.g);fam=null;lure.p=null;lure.at=()=>null}

function part(geo,color,x,y,z,sx=1,sy=1,sz=1){const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color}));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;return m}
const BALL=new THREE.SphereGeometry(1,8,6),BOX=new THREE.BoxGeometry(1,1,1),CONE=new THREE.ConeGeometry(1,1,5);
// kind: 'ente' (braun), 'erpel' (grüner Kopf), 'kueken' (gelb, halb so groß); Blickrichtung +x
function makeDuck(kind){
 const [body,head,breast]=kind==='erpel'?[0xb8b2a4,0x1d6a3c,0x7a4a30]:kind==='ente'?[0x8a6a45,0x7a5a38,0x8a6a45]:[0xd8c060,0xd8c060,0xd8c060];
 const g=new THREE.Group(),k=(kind==='kueken'?.5:1)*S;
 g.add(part(BALL,body,0,.09,0,.27,.13,.15));                       // Rumpf
 g.add(part(BALL,breast,.16,.11,0,.11,.1,.12));                    // Brust
 g.add(part(CONE,body,-.27,.15,0,.06,.14,.06)).children;           // Schwanz
 g.children[2].rotation.z=Math.PI/2+.5;
 g.add(part(BALL,head,.24,.27,0,.085,.085,.08));                   // Kopf
 g.add(part(BOX,0xf0a030,.34,.255,0,.08,.02,.05));                 // Schnabel
 if(kind==='erpel')g.add(part(BOX,0xffffff,.2,.2,0,.05,.015,.13)); // weißer Halsring
 const wings=[-1,1].map(s=>{const w=new THREE.Group();w.position.set(.02,.15,s*.12);const m=part(BOX,kind==='erpel'?0x6e6a62:body,-.06,0,s*.1,.24,.02,.2);w.add(m);g.add(w);return w});
 g.scale.setScalar(k);scene.add(g);
 return{g,wings,kind,x:0,z:0,y:0,dir:0,vy:0,phase:Math.random()*6};
}

function spot(p){for(let k=0;k<60;k++){const x=p.x+(Math.random()-.5)*p.size,z=p.z+(Math.random()-.5)*p.size;if(inPond(p,x,z,2))return{x,z}}return{x:p.x,z:p.z}}

function spawn(b){
 const near=ponds.filter(p=>p.size>=10&&Math.hypot(p.x-b.x,p.z-b.z)<260).sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z));
 if(!near.length){fam={ducks:[],p:null,retry:0};return}
 const p=near[0],n=3+Math.floor(Math.random()*6),ducks=[makeDuck('ente'),makeDuck('erpel'),...Array.from({length:n},()=>makeDuck('kueken'))];
 const s=spot(p);ducks.forEach((d,i)=>{d.x=s.x-i*.9;d.z=s.z+(i%2?.3:-.3);d.y=p.y});
 fam={ducks,p,state:'swim',t:0,goal:null,back:0};
 lure.p=p;lure.at=()=>fam&&fam.state==='swim'?{x:ducks[0].x,z:ducks[0].z}:null;
}

function panic(from){
 if(fam.state!=='swim')return;
 fam.state='flee';fam.t=0;
 const lead=fam.ducks[0],away=from?Math.atan2(lead.z-from.z,lead.x-from.x):Math.random()*6.28;
 fam.ducks.forEach((d,i)=>{d.flee=away+(Math.random()-.5)*.7;d.delay=Math.random()*.5;d.vy=0});
 quack(fam.ducks.length);
}

// Pro Bild aus main.js. b = Ball/Blickpunkt
export function updateDucks(sec,dt,b){
 // noch keine Familie (z. B. kein Teich in der Nähe): alle paar Sekunden neu schauen, der Ball wandert ja
 if(!fam||!fam.p&&sec>fam.retry){if(ponds.length&&b)spawn(b);if(fam&&!fam.p)fam.retry=sec+4;return}
 if(!fam.p)return;
 const p=fam.p,D=fam.ducks;fam.t+=dt;
 if(fam.state==='swim'){
  // Ente vorne sucht sich Ziele im Teich, die anderen schwimmen jeweils hinter ihrem Vordermann her
  const L=D[0];
  if(!fam.goal||Math.hypot(fam.goal.x-L.x,fam.goal.z-L.z)<1.5||!inPond(p,fam.goal.x,fam.goal.z,2))fam.goal=spot(p);
  const want=Math.atan2(fam.goal.z-L.z,fam.goal.x-L.x);let d=want-L.dir;d=Math.atan2(Math.sin(d),Math.cos(d));L.dir+=Math.max(-1,Math.min(1,d))*dt*.8;
  const nx=L.x+Math.cos(L.dir)*.45*dt,nz=L.z+Math.sin(L.dir)*.45*dt;if(inPond(p,nx,nz,1.2)){L.x=nx;L.z=nz}else fam.goal=null;
  for(let i=1;i<D.length;i++){const a=D[i-1],q=D[i],gap=(q.kind==='kueken'?.55:.9)*S,dx=a.x-q.x,dz=a.z-q.z,dd=Math.hypot(dx,dz);
   if(dd>gap){const k=Math.min(1,(dd-gap)*dt*2.5);q.x+=dx/dd*(dd-gap)*k;q.z+=dz/dd*(dd-gap)*k}q.dir=Math.atan2(dz,dx)}
  for(const q of D){q.y=p.y+.02*Math.sin(sec*2+q.phase);for(const w of q.wings)w.rotation.x=0;q.g.visible=true}
  // Hai nah dran oder Ball daneben: Panik
  const s=sharkAt();if(s&&s.p===p&&Math.hypot(s.x-L.x,s.z-L.z)<8)panic(s);
  if(b&&b.y<p.y+1.5&&D.some(q=>Math.hypot(b.x-q.x,b.z-q.z)<5))panic(b);
 }else if(fam.state==='flee'){
  // erst flatternd übers Wasser rennen, dann steigen und davonfliegen
  for(const q of D){const t=fam.t-q.delay;if(t<0)continue;
   const sp=Math.min(9,2+t*3),up=t<.8?0:Math.min(4,(t-.8)*3);
   q.x+=Math.cos(q.flee)*sp*dt;q.z+=Math.sin(q.flee)*sp*dt;q.y+=up*dt;q.dir=q.flee;
   for(const [i,w] of q.wings.entries())w.rotation.x=(i?-1:1)*Math.sin(sec*22+q.phase)*1.1}
  if(fam.t>9){fam.state='away';fam.t=0;fam.back=45+Math.random()*45;for(const q of D)q.g.visible=false}
 }else if(fam.state==='away'){
  if(fam.t>fam.back&&!sharkAt()){
   // zurück: aus etwa 60 m Entfernung anfliegen und im Teich landen
   fam.state='land';fam.t=0;const s=spot(p),a=Math.random()*6.28;
   D.forEach((q,i)=>{q.tx=s.x-i*.9;q.tz=s.z;q.x=q.tx-Math.cos(a)*60-i;q.z=q.tz-Math.sin(a)*60;q.y=p.y+18;q.g.visible=true})
  }
 }else if(fam.state==='land'){
  let done=true;
  for(const q of D){const dx=q.tx-q.x,dz=q.tz-q.z,dd=Math.hypot(dx,dz);q.dir=Math.atan2(dz,dx);
   if(dd>.3){const sp=Math.min(8,1+dd*.6);q.x+=dx/dd*Math.min(dd,sp*dt);q.z+=dz/dd*Math.min(dd,sp*dt);done=false}
   q.y+=(p.y+Math.min(18,dd*.3)-q.y)*Math.min(1,dt*2);
   for(const [i,w] of q.wings.entries())w.rotation.x=dd>1?(i?-1:1)*Math.sin(sec*18+q.phase)*.9:0}
  if(done||fam.t>20){fam.state='swim';fam.t=0;fam.goal=null}
 }
 for(const q of D){q.g.position.set(q.x,q.y,q.z);q.g.rotation.y=-q.dir}
}
