// Spielmodus „Mondbuggy-Rennen“: drei Runden gegen die Uhr auf der Rennstrecke neben dem GC Luna 1 (world/racetrack.js).
// Der Astronaut sitzt am Steuer, hinten das Golfbag. Geringe Schwerkraft (1,62 m/s²): weite Sprünge über die Schanzen,
// der Buggy driftet im Staub. Alle Kontrolltore müssen durchfahren werden, sonst zählt die Runde nicht.
// Bestzeiten bleiben auf dem Gerät (localStorage golfBuggy).
//
// Looping: mit mindestens 65 km/h hinein, sonst fällt der Buggy oben herunter. Tunnel mit Lauflichtern.
// In der Luft lässt sich nicht lenken (er fliegt geradeaus weiter).
//
// Steuerung: W/S bzw. Pfeil hoch/runter Gas und Bremse (rückwärts), A/D bzw. Pfeil links/rechts lenken, Leertaste
// Handbremse (Drift), R zurück auf die Strecke (3 s Strafe), C Kamera. Am Bildschirm Lenkknöpfe, Gas- und Bremspedal;
// auf Handy und Tablet kann man auch durch Kippen des Geräts lenken. Kamera frei: ziehen dreht, Rad/zwei Finger zoomen.
import * as THREE from 'three';
import {$} from './util.js';
import {S} from './state.js';
import {scene,cam,followSun} from './scene.js';
import {golfer} from './golfer.js';
import {hole} from './courses/index.js';
import {buildWorld} from './world/index.js';
import {show} from './ui/screens.js';
import {plainHook} from './world/terrain.js';
import {C,RAD,LOOP,TUNNEL,plainH,buildTrack,buildTrackScene} from './world/racetrack.js';
import {buildLunaBase} from './world/lunabase.js';
import {makeAstronaut} from './world/astronaut.js';
import {pin as flagPin} from './world/scenery.js';
import {buggySound,tone} from './audio.js';
import {Q} from './quality.js';

const G=1.62,LAPS=3,PENALTY=3,WB=2.5; // Schwerkraft, Runden, Strafsekunden fürs Zurücksetzen, Radstand (m)
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const UP=new THREE.Vector3(0,1,0);

// ---------- Buggy mit Fahrer (Blick nach -x wie der Astronaut) ----------
const car=new THREE.Group();car.visible=false;scene.add(car);
const chassis=new THREE.Group();car.add(chassis);
const M=(c,o={})=>new THREE.MeshLambertMaterial({color:c,...o});
function add(par,geo,mat,x,y,z){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;par.add(m);return m}
const RED=M(0xe8503a),GREY=M(0xb4b8c0),DARK=M(0x34383f),STEEL=M(0x8a8f98);
add(chassis,new THREE.BoxGeometry(3.4,.22,1.7),GREY,0,.72,0);
add(chassis,new THREE.BoxGeometry(.9,.42,1.6),RED,-1.4,.98,0);add(chassis,new THREE.BoxGeometry(.5,.1,1.3),DARK,-1.75,1.2,0);
add(chassis,new THREE.BoxGeometry(1.1,.36,1.6),RED,1.15,.95,0);
for(const z of[-.95,.95])for(const x of[-1.25,1.25])add(chassis,new THREE.BoxGeometry(1.15,.08,.55),RED,x,1.12,z);           // Kotflügel
add(chassis,new THREE.BoxGeometry(.75,.14,.8),DARK,.15,.98,0);add(chassis,new THREE.BoxGeometry(.14,.75,.8),DARK,.5,1.35,0);     // Sitz
// Überrollbügel
for(const z of[-.75,.75]){add(chassis,new THREE.CylinderGeometry(.04,.04,1.5,6),STEEL,.62,1.55,z);add(chassis,new THREE.CylinderGeometry(.04,.04,1.3,6),STEEL,-.35,1.45,z).rotation.z=-.5}
add(chassis,new THREE.CylinderGeometry(.04,.04,1.5,6),STEEL,.62,2.3,0).rotation.x=Math.PI/2;
add(chassis,new THREE.CylinderGeometry(.04,.04,1.05,6),STEEL,.12,2.3,.75).rotation.z=Math.PI/2;add(chassis,new THREE.CylinderGeometry(.04,.04,1.05,6),STEEL,.12,2.3,-.75).rotation.z=Math.PI/2;
// Lenkrad
const wheelG=new THREE.Group();wheelG.position.set(-.55,1.5,0);wheelG.rotation.z=-.9;chassis.add(wheelG);
add(wheelG,new THREE.TorusGeometry(.22,.035,6,18),DARK,0,0,0).rotation.y=Math.PI/2;add(chassis,new THREE.CylinderGeometry(.03,.03,.6,6),STEEL,-.75,1.3,0).rotation.z=-.9;
// Scheinwerfer, Antenne mit Schüssel
for(const z of[-.55,.55]){const l=add(chassis,new THREE.CylinderGeometry(.12,.12,.1,10),new THREE.MeshBasicMaterial({color:0xfff6d0}),-1.86,1.0,z);l.rotation.z=Math.PI/2}
add(chassis,new THREE.CylinderGeometry(.02,.02,1.6,4),STEEL,1.3,1.9,-.65);{const d=add(chassis,new THREE.SphereGeometry(.38,12,6,0,6.283,0,1.2),M(0xf0f1f3,{side:THREE.DoubleSide}),1.3,2.75,-.65);d.rotation.x=-.8}
// Golfbag hinten mit Schlägern
{const bag=add(chassis,new THREE.CylinderGeometry(.2,.17,1.1,10),M(0x1f5fa8),1.45,1.55,.45);bag.rotation.z=.3;
 for(let i=0;i<4;i++){add(chassis,new THREE.BoxGeometry(.05,.4,.05),M(0xcccccc),1.27+i*.02,2.2,.38+(i%2)*.12).rotation.z=.3;add(chassis,new THREE.BoxGeometry(.1,.1,.13),i<2?M(0x8b1e1e):M(0x555555),1.2+i*.02,2.42,.38+(i%2)*.12)}}
// Räder: Speichenrad aus Ring und Nabe; vorn lenkbar
const wheels=[];
for(const [x,z] of[[-1.25,1.0],[-1.25,-1.0],[1.25,1.0],[1.25,-1.0]]){const s=new THREE.Group();s.position.set(x,.5,z);car.add(s);const spin=new THREE.Group();s.add(spin);
 add(spin,new THREE.TorusGeometry(.42,.13,6,16),M(0x5a5e66),0,0,0);add(spin,new THREE.CylinderGeometry(.16,.16,.3,10),STEEL,0,0,0).rotation.x=Math.PI/2;
 for(let k=0;k<4;k++){const sp=add(spin,new THREE.BoxGeometry(.05,.62,.05),STEEL,0,0,0);sp.rotation.z=k*Math.PI/4}
 wheels.push({s,spin,front:x<0})}
// Fahrer: der Astronaut, sitzend, Hände am Lenkrad (sein Golfbag liegt hinten auf dem Buggy)
const A=makeAstronaut();A.pack.visible=false;A.astro.position.set(.22,.08,0);chassis.add(A.astro);
function seat(steer){for(const l of A.legs){l.hip.rotation.set(0,0,-1.5);l.kn.rotation.set(0,0,1.45)}
 for(const a of A.arms){a.sh.rotation.set(-a.side*.15,0,-1.05-a.side*steer*.25);a.el.rotation.set(0,0,-.55)}A.head.rotation.set(0,-steer*.25,0)}
seat(0);
// Staub hinter den Rädern: kleine Wolken, fliegen im Vakuum auf Bahnen und verblassen
const dustTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,30);
 g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.5,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
const dustMat=new THREE.SpriteMaterial({map:dustTex,color:0xb9bbc0,transparent:true,opacity:.6,depthWrite:false});
const dust=Array.from({length:70},()=>{const s=new THREE.Sprite(dustMat.clone());s.visible=false;scene.add(s);return{s,v:new THREE.Vector3(),life:0}});
let dustI=0;function puff(x,y,z,vx,vy,vz){const d=dust[dustI++%dust.length];d.s.position.set(x,y,z);d.v.set(vx,vy,vz);d.life=1;d.s.visible=true}

// ---------- Zustand ----------
let T=null,TS=null,base=null;
const st={on:false,phase:'',pos:new THREE.Vector3(),vel:new THREE.Vector3(),vy:0,yaw:0,air:false,steer:0,pitch:0,roll:0,susp:0,suspV:0,
 t:0,raceT:0,lap:0,next:0,lapStart:0,laps:[],sNear:0,count:0,penalty:0,lastGate:0,spin:0};
const keys={};const touch={steer:0,gas:false,brake:false};let orient=null,orientRef=null;
const best=()=>{try{return JSON.parse(localStorage.golfBuggy||'{}')}catch(e){return{}}};
export const buggyOn=()=>st.on;
const fmt=t=>{if(t==null)return'–';const m=Math.floor(t/60),s=t-m*60;return`${m}:${s.toFixed(1).padStart(4,'0')}`};
let msgUntil=0;const msg=(t,sec=3)=>{$('bMsg').textContent=t;msgUntil=performance.now()/1000+sec};

export function startBuggy(){
 // Kraterebene unter der Rennstrecke einebnen, dann den Mond bauen
 plainHook.f=(x,z,y)=>{const r=Math.hypot(x-C.x,z-C.z);if(r>RAD+200)return y;const tg=plainH(x,z)-.5;return r<RAD?tg:tg+(y-tg)*ease((r-RAD)/200)};
 buildWorld('mond',0,true);
 S.buggy=true;st.on=true;document.documentElement.classList.add('buggy');show(null);
 $('buggy').hidden=false;$('bResult').hidden=true;golfer.visible=false;flagPin.visible=false;
 T??=buildTrack();
 if(!TS){TS=buildTrackScene(T,Q().quads)}if(!TS.group.parent)scene.add(TS.group);
 base??=buildLunaBase(hole.pin,hole.height);if(!base.group.parent)scene.add(base.group);
 reset(T.N-6,true);
 st.loop=null;st.fall=false;st.phase='count';st.t=0;st.count=3.2;st.lap=0;st.next=1;st.laps=[];st.penalty=0;st.raceT=0;st.lastGate=0;
 for(const g of TS.gates){g.mat.color.setHex(0x3aa0ff)}
 camSt.uy=camSt.up=0;camSt.zoom=1;camSt.shot='';setCam(camMode,false);
 msg(matchMedia('(pointer:fine)').matches?'W/S Gas und Bremse, A/D lenken, Leertaste Handbremse, R zurück auf die Strecke. 3 Runden, alle Tore durchfahren!':'Gas und Bremse rechts, lenken links (oder Gerät kippen). 3 Runden, alle Tore durchfahren!',6);
}
// Buggy auf die Strecke stellen (Index i), stehend, in Fahrtrichtung
function reset(i,start=false){
 i=(i+T.N)%T.N;st.loop=null;st.fall=false;st.pos.set(T.X[i],T.HS[i],T.Z[i]);st.yaw=Math.atan2(T.TX[i],-T.TZ[i]);st.vel.set(0,0,0);st.vy=0;st.air=false;st.pitch=st.roll=0;st.steer=0;
 if(!start){st.penalty+=PENALTY;msg(`Zurück auf die Strecke (+${PENALTY} s)`,2)}
}
function stopBuggy(){st.on=false;S.buggy=false;document.documentElement.classList.remove('buggy');$('buggy').hidden=true;car.visible=false;buggySound(0,0,true)}

// ---------- Eingabe ----------
addEventListener('keydown',e=>{if(!st.on)return;keys[e.code]=true;if(e.code==='KeyC'&&!e.repeat)nextCam();if(e.code==='KeyR'&&!e.repeat&&st.phase==='race')toTrack();
 if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()});
addEventListener('keyup',e=>{keys[e.code]=false});
function bindHold(id,on,off){const b=$(id);b.onpointerdown=e=>{b.setPointerCapture?.(e.pointerId);on()};b.onpointerup=b.onpointercancel=b.onpointerleave=off;b.oncontextmenu=e=>e.preventDefault()}
bindHold('bLeft',()=>touch.steer=-1,()=>{if(touch.steer<0)touch.steer=0});bindHold('bRight',()=>touch.steer=1,()=>{if(touch.steer>0)touch.steer=0});
bindHold('bGas',()=>touch.gas=true,()=>touch.gas=false);bindHold('bBrake',()=>touch.brake=true,()=>touch.brake=false);
$('bReset').onclick=()=>{if(st.phase==='race')toTrack()};
$('bCam').onclick=()=>nextCam();
$('bAgain').onclick=()=>startBuggy();
$('bMenu').onclick=$('bQuit').onclick=()=>location.replace(location.pathname);
$('bTilt').onclick=async()=>{
 try{if(window.DeviceOrientationEvent?.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted')return msg('Neigungssensor abgelehnt. Die Lenkknöpfe gehen weiterhin.')}catch(e){return msg('Neigungssensor ist hier gesperrt.')}
 orientRef=null;addEventListener('deviceorientation',e=>{if(e.beta==null)return;if(!orientRef)orientRef={b:e.beta,g:e.gamma};orient={b:e.beta-orientRef.b,g:e.gamma-orientRef.g}});
 msg('Lenken mit dem Gerät: wie ein Lenkrad nach links oder rechts kippen.');$('bTilt').hidden=true;
};
function toTrack(){const q=T.nearest(st.pos.x,st.pos.z);reset(q?q.i:Math.round(st.sNear/T.ds))}
function input(){
 let steer=touch.steer,gas=touch.gas,brake=touch.brake;
 if(keys.ArrowLeft||keys.KeyA)steer=-1;if(keys.ArrowRight||keys.KeyD)steer=1;if(keys.ArrowUp||keys.KeyW)gas=true;if(keys.ArrowDown||keys.KeyS)brake=true;
 if(orient&&!steer){const land=Math.abs(screen.orientation?.angle||0)===90,lr=land?orient.b*(screen.orientation.angle===90?1:-1):orient.g;steer=Math.max(-1,Math.min(1,lr/30))}
 return{steer,gas,brake,hand:!!keys.Space};
}

// ---------- Fahren ----------
// Looping: Fahrt auf der Kreisbahn. Damit man mindestens 65 km/h braucht, rechnet der Looping mit einer
// „Ersatzschwerkraft“ (bei echter Mondschwere reichten gut 30 km/h). Ist er oben zu langsam, fällt er herunter.
const GL=LOOP.vmin*LOOP.vmin/(5*LOOP.R);
function loopStep(dt){
 const L=st.loop,R=LOOP.R,h=R*(1-Math.cos(L.th)),v=Math.sqrt(Math.max(.25,L.v0*L.v0-2*GL*h));L.v=v;
 if(Math.cos(L.th)<0&&v*v/R<-GL*Math.cos(L.th)){ // fällt herunter: weiter mit der Bahngeschwindigkeit, jetzt frei
  const t=new THREE.Vector3(T.TX[T.iL],0,T.TZ[T.iL]);st.vel.copy(t).multiplyScalar(Math.cos(L.th)*v);st.vy=Math.sin(L.th)*v;st.loop=null;st.air=true;st.fall=true;st.pitch=L.th;return}
 L.th+=v/R*dt;
 if(L.th>=Math.PI*2){const i=(T.iL+Math.round((L.th-Math.PI*2)*R/T.ds))%T.N;st.loop=null;st.pitch=0;st.air=false;st.vy=0;
  st.pos.copy(T.loopPoint(Math.PI*2,L.lat)).addScaledVector(new THREE.Vector3(T.TX[T.iL],0,T.TZ[T.iL]),(L.th-Math.PI*2)*R);st.vel.set(T.TX[T.iL],0,T.TZ[T.iL]).multiplyScalar(v);msg('Looping geschafft!',1.5);tone(660,1320,.3,.08);return}
 st.pos.copy(T.loopPoint(L.th,L.lat));st.pitch=L.th;
}
function physics(dt,inp){
 if(st.loop){loopStep(dt);return{vf:st.loop?st.loop.v:st.vel.length(),vl:0,onTrack:true,q:T.nearest(st.pos.x,st.pos.z),loop:true}}
 const fwd=new THREE.Vector3(Math.sin(st.yaw),0,-Math.cos(st.yaw)),right=new THREE.Vector3(Math.cos(st.yaw),0,Math.sin(st.yaw));
 let vf=st.vel.dot(fwd),vl=st.vel.dot(right);
 const q=T.nearest(st.pos.x,st.pos.z),onTrack=q&&Math.abs(q.lat)<T.W/2+1.5;
 st.steer+=(inp.steer-st.steer)*Math.min(1,dt*(Math.abs(inp.steer)>Math.abs(st.steer)?4:6));
 if(!st.air){
  const vmax=onTrack?26:15;let a=0;
  if(inp.gas)a+=7.5*Math.max(0,1-Math.max(0,vf)/vmax);
  if(inp.brake){if(vf>.4)a-=13;else a-=5*Math.max(0,1+vf/7)}
  a-=vf*(onTrack?.05:.22)+Math.sign(vf)*(onTrack?.25:.9);
  if(!inp.gas&&!inp.brake&&Math.abs(vf)<.5)vf*=.9;
  vf+=a*dt;
  const ang=st.steer*.55/(1+vf*vf/320);st.yaw+=vf*Math.tan(ang)/WB*dt;
  const grip=inp.hand?1.1:onTrack?5:2.6;vl*=Math.exp(-grip*dt);
  if(inp.hand)vf*=Math.exp(-.35*dt);
  // Staub: hinten an den Rädern, je schneller desto mehr, beim Driften viel
  const n=(Math.abs(vf)>3?1:0)+(Math.abs(vl)>2?2:0);
  for(let k=0;k<n;k++)if(Math.random()<.55){const sd=Math.random()<.5?-1:1,p=st.pos.clone().addScaledVector(fwd,-1.4).addScaledVector(right,sd*1);puff(p.x,p.y+.3,p.z,-fwd.x*vf*.25+(Math.random()-.5)*2,1+Math.random()*2.5,-fwd.z*vf*.25+(Math.random()-.5)*2)}
 } // in der Luft: keine Lenkung, keine Haftung – er fliegt geradeaus weiter
 const f2=new THREE.Vector3(Math.sin(st.yaw),0,-Math.cos(st.yaw)),r2=new THREE.Vector3(Math.cos(st.yaw),0,Math.sin(st.yaw));
 st.vel.copy(f2).multiplyScalar(vf).addScaledVector(r2,vl);
 // waagerecht bewegen, Hindernisse und Rand
 st.pos.x+=st.vel.x*dt;st.pos.z+=st.vel.z*dt;
 for(const o of TS.obst){const dx=st.pos.x-o.x,dz=st.pos.z-o.z,d=Math.hypot(dx,dz),m=o.r+1.3;
  if(d<m&&st.pos.y<T.height(o.x,o.z)+o.r*1.5+1){const nx=dx/(d||1),nz=dz/(d||1),vn=st.vel.x*nx+st.vel.z*nz;st.pos.x=o.x+nx*m;st.pos.z=o.z+nz*m;
   if(vn<0){st.vel.x-=1.35*vn*nx;st.vel.z-=1.35*vn*nz;st.vel.multiplyScalar(.6);if(-vn>4){st.suspV-=2;tone(140,60,.18,.12)}}}}
 const r=Math.hypot(st.pos.x-C.x,st.pos.z-C.z);if(r>RAD-12){const nx=(st.pos.x-C.x)/r,nz=(st.pos.z-C.z)/r;st.pos.x=C.x+nx*(RAD-12);st.pos.z=C.z+nz*(RAD-12);const vn=st.vel.x*nx+st.vel.z*nz;if(vn>0){st.vel.x-=vn*nx*1.3;st.vel.z-=vn*nz*1.3}if(performance.now()/1000>msgUntil)msg('Hier ist das Gelände zu Ende. Zurück zur Strecke!',2)}
 // Looping-Einstieg und Tunnelwände
 const q2=T.nearest(st.pos.x,st.pos.z);
 // Einfahrt nur von der rechten Spur (Mitte bei -shift/2); auf der linken Spur kommt man aus dem Looping heraus
 const inLane=q2?q2.lat+LOOP.shift/2:99;
 if(q&&q2&&!st.air&&vf>2&&q.s<LOOP.s&&q2.s>=LOOP.s&&q2.s-q.s<10&&Math.abs(inLane)<LOOP.w/2+1.5){
  st.loop={th:(q2.s-LOOP.s)/LOOP.R,v0:Math.hypot(st.vel.x,st.vel.z),v:0,lat:Math.max(-LOOP.w/2+1.2,Math.min(LOOP.w/2-1.2,inLane))};
  if(st.loop.v0<LOOP.vmin)msg(`Zu langsam: ${Math.round(st.loop.v0*3.6)} km/h – der Looping braucht 65!`,2);return{vf,vl:0,onTrack:true,q:q2,loop:true}}
 if(q2&&T.inTunnel(q2.s)&&Math.abs(q2.lat)>T.W/2+.6){const sg=Math.sign(q2.lat),nx=-T.TZ[q2.i],nz=T.TX[q2.i],over=q2.lat-sg*(T.W/2+.6);
  st.pos.x-=nx*over;st.pos.z-=nz*over;const vn=st.vel.x*nx+st.vel.z*nz;if(vn*sg>0){st.vel.x-=vn*nx*1.3;st.vel.z-=vn*nz*1.3;st.vel.multiplyScalar(.85)}}
 // senkrecht: dem Boden folgen, über Kuppen und Schanzen abheben (Mondschwerkraft)
 // Bodengeschwindigkeit senkrecht aus der Steigung in Fahrtrichtung (begrenzt), nicht aus Höhensprüngen
 const g1=T.height(st.pos.x,st.pos.z),hv=Math.hypot(st.vel.x,st.vel.z),ux=hv>.1?st.vel.x/hv:0,uz=hv>.1?st.vel.z/hv:0;
 const slope=Math.max(-.8,Math.min(.8,(T.height(st.pos.x+ux*.6,st.pos.z+uz*.6)-T.height(st.pos.x-ux*.6,st.pos.z-uz*.6))/1.2)),vg=hv*slope;
 st.vy-=G*dt;let y=st.pos.y+st.vy*dt;
 if(y<=g1){const was=st.air;if(st.vy<vg){const hit=vg-st.vy;if(was&&hit>2.5){st.suspV-=Math.min(6,hit*.6);if(hit>5)tone(110,50,.2,.1)}st.vy=vg}y=g1;st.air=false}
 else st.air=y>g1+.05;
 st.pos.y=y;
 return{vf,vl,onTrack,q};
}

// ---------- Rennen ----------
function race(dt,q){
 if(st.phase!=='race'||!q)return;
 const prev=st.sNear,s=q.s;st.sNear=s;const near=Math.abs(q.lat)<T.W/2+6,crossed=gs=>near&&((prev<gs&&s>=gs&&s-prev<40)||(prev>s+T.L-40&&(gs>prev||gs<=s)));
 if(st.next<=TS.gates.length){const g=TS.gates[st.next-1];if(crossed(g.s)){g.mat.color.setHex(0x3aff7a);tone(880,1320,.12,.07);st.lastGate=g.i;st.next++}}
 // Ziellinie (s = 0): über das Streckenende hinweg
 if(prev>T.L-40&&s<40&&near){
  if(st.next>TS.gates.length){const lt=st.raceT-st.lapStart;st.laps.push(lt);st.lapStart=st.raceT;st.lap++;st.next=1;for(const g of TS.gates)g.mat.color.setHex(0x3aa0ff);
   tone(660,990,.15,.08);tone(990,1320,.2,.08,.15);
   if(st.lap>=LAPS)finish();else msg(`Runde ${st.lap}: ${fmt(lt)}${st.lap===LAPS-1?' – letzte Runde!':''}`,3)}
  else msg(`Tor ${st.next} verpasst! Zurück und durchfahren.`,3);
 }
}
function finish(){
 st.phase='done';const total=st.raceT+st.penalty,b=best(),bl=Math.min(...st.laps),rec=!(b.total<=total),recL=!(b.lap<=bl);
 try{localStorage.golfBuggy=JSON.stringify({total:Math.min(total,b.total??Infinity),lap:Math.min(bl,b.lap??Infinity)})}catch(e){}
 $('bTitle').textContent=rec?'Neue Bestzeit!':'Im Ziel!';
 $('bLines').replaceChildren(...[`Gesamtzeit ${fmt(total)}`+(st.penalty?` (davon ${st.penalty} s Strafe)`:''),'Runden: '+st.laps.map(fmt).join(' · '),
  `Beste Runde ${fmt(bl)}`+(recL?' – Rundenrekord!':` (Rekord ${fmt(b.lap)})`),rec?'':`Bestzeit ${fmt(b.total)}`].filter(Boolean).map(t=>{const p=document.createElement('p');p.textContent=t;return p}));
 setTimeout(()=>{$('bResult').hidden=false},1200);
}

// ---------- Pro Bild ----------
export function buggyTick(dt,sec){
 if(!st.on)return;
 dt=Math.min(dt,.05);st.t+=dt;
 if(msgUntil&&sec>msgUntil){msgUntil=0;$('bMsg').textContent=''}
 let inp=input();
 if(st.phase==='count'){
  const before=Math.ceil(st.count);st.count-=dt;const now=Math.ceil(st.count);
  if(now!==before&&now>0)tone(520,520,.15,.08);
  TS.lights.forEach((l,i)=>l.material.color.setHex(st.count<=0?0x30ff60:st.count<3.2-i?0xff2a20:0x330000)); // Ampel: rot, rot, rot – grün
  $('bBig').textContent=st.count>0?String(Math.max(1,now)):'';
  if(st.count<=0){st.phase='race';st.raceT=0;st.lapStart=0;st.sNear=T.L-6*T.ds;tone(880,880,.4,.1);$('bBig').textContent='Los!';setTimeout(()=>{if($('bBig').textContent==='Los!')$('bBig').textContent=''},900)}
  inp={steer:0,gas:false,brake:true,hand:false};
 }else if(st.phase==='done')inp={steer:0,gas:false,brake:true,hand:false};
 if(st.phase==='race')st.raceT+=dt;
 let res;for(let k=0;k<2;k++)res=physics(dt/2,inp);
 race(dt,res.q);
 // Lage: Neigung nach Boden unter den Rädern, in der Luft nach der Flugbahn
 const fwd=new THREE.Vector3(Math.sin(st.yaw),0,-Math.cos(st.yaw)),right=new THREE.Vector3(Math.cos(st.yaw),0,Math.sin(st.yaw));
 let tp=st.pitch,tr=0;
 if(st.fall&&!st.air&&!st.loop){st.fall=false;msg('Zu langsam für den Looping! Mindestens 65 km/h, also Anlauf nehmen.',3);tone(200,80,.4,.1);setTimeout(()=>{if(st.on&&st.phase==='race'){reset(T.iL-45,true);st.penalty+=PENALTY}},1300)}
 if(st.loop){}else if(!st.air){const H=(f,r)=>T.height(st.pos.x+fwd.x*f+right.x*r,st.pos.z+fwd.z*f+right.z*r);tp=Math.atan((H(1.25,0)-H(-1.25,0))/2.5);tr=Math.atan((H(0,1)-H(0,-1))/2)}
 else tp=Math.max(-.5,Math.min(.5,Math.atan2(st.vy,Math.max(4,Math.abs(res.vf)))*.6));
 if(!st.loop){if(st.pitch>Math.PI)st.pitch-=Math.PI*2;st.pitch+=(tp-st.pitch)*Math.min(1,dt*(st.air?1.5:10))}st.roll+=(tr-st.roll)*Math.min(1,dt*10);
 TS.tick(sec);
 // Federung
 st.suspV+=(-st.susp*60-st.suspV*7)*dt;st.susp+=st.suspV*dt;
 car.visible=true;car.position.copy(st.pos);car.rotation.set(0,0,0);car.rotateY(-st.yaw-Math.PI/2);car.rotateZ(-st.pitch);car.rotateX(st.roll);
 chassis.position.y=Math.max(-.25,Math.min(.25,st.susp))+(st.air?-.08:0);
 for(const w of wheels){w.spin.rotation.z+=res.vf*dt/.5;if(w.front)w.s.rotation.y=-st.steer*.5;w.s.position.y=.5+(st.air?-.12:0)}
 wheelG.rotation.x=st.steer*1.2;seat(st.steer);
 // Staub
 for(const d of dust){if(!d.s.visible)continue;d.life-=dt*.8;if(d.life<=0){d.s.visible=false;continue}d.v.y-=G*dt;d.s.position.addScaledVector(d.v,dt);const gy=T.height(d.s.position.x,d.s.position.z);if(d.s.position.y<gy){d.s.position.y=gy;d.v.multiplyScalar(.3)}
  d.s.material.opacity=.5*d.life;d.s.scale.setScalar(.6+(1-d.life)*2.4)}
 buggySound(Math.abs(res.vf),inp.gas?1:0,false,st.air);
 camera(dt,sec,fwd,right,res.vf);
 followSun(st.pos);
 hud(res.vf);
}
function hud(vf){
 const b=best(),lapT=st.phase==='race'?st.raceT-st.lapStart:null;
 $('bHud').innerHTML=`<span>Runde <b>${Math.min(LAPS,st.lap+1)}/${LAPS}</b></span><span>Zeit <b>${fmt(st.phase==='count'?0:st.raceT+st.penalty)}</b></span>`+
  `<span>Runde <b>${fmt(lapT)}</b></span><span>Tor <b>${st.next<=TS.gates.length?st.next:'Ziel'}</b></span>`+(b.total?`<span>Bestzeit <b>${fmt(b.total)}</b></span>`:'');
 $('bSpeed').textContent=Math.round(Math.abs(vf)*3.6)+' km/h';
}

// ---------- Kamera ----------
const CAMS={verfolger:'Verfolger',fahrer:'Fahrer',hoch:'Hoch'},ORDER=Object.keys(CAMS);
let camMode=(()=>{try{return CAMS[localStorage.golfBuggyCam]?localStorage.golfBuggyCam:'verfolger'}catch(e){return'verfolger'}})();
const camSt={pos:new THREE.Vector3(),look:new THREE.Vector3(),shot:'',uy:0,up:0,zoom:1,fov0:null};
function setCam(m,say=true){camMode=m;try{localStorage.golfBuggyCam=m}catch(e){}$('bCam').textContent='🎥 '+CAMS[m];if(say)msg('Kamera: '+CAMS[m],1.5)}
function nextCam(){setCam(ORDER[(ORDER.indexOf(camMode)+1)%ORDER.length])}
{const el=$('view'),pts=new Map();let pinch=0;
 el.addEventListener('pointerdown',e=>{if(!st.on||e.target.closest('button'))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY})});
 addEventListener('pointerup',e=>{pts.delete(e.pointerId);pinch=0});addEventListener('pointercancel',e=>{pts.delete(e.pointerId);pinch=0});
 addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p||!st.on)return;
  if(pts.size===2){const [a,b]=[...pts.values()];p.x=e.clientX;p.y=e.clientY;const d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)camSt.zoom=Math.max(.4,Math.min(3,camSt.zoom*pinch/d));pinch=d;return}
  camSt.uy-=(e.clientX-p.x)*.006;camSt.up=Math.max(-.4,Math.min(1.2,camSt.up+(e.clientY-p.y)*.004));p.x=e.clientX;p.y=e.clientY});
 el.addEventListener('wheel',e=>{if(!st.on)return;e.preventDefault();camSt.zoom=Math.max(.4,Math.min(3,camSt.zoom*Math.pow(1.0012,e.deltaY)))},{passive:false});
 el.addEventListener('dblclick',()=>{if(st.on){camSt.uy=camSt.up=0;camSt.zoom=1}});
}
function camera(dt,sec,fwd,right,vf){
 camSt.fov0??=cam.fov;
 const p=st.pos,want=new THREE.Vector3(),look=new THREE.Vector3();let fov=60,k=1-Math.pow(.9,dt*60),shot=camMode;
 if(st.loop||st.fall){shot='looping';const top=T.loopPoint(Math.PI),nx=-T.TZ[T.iL],nz=T.TX[T.iL];want.set(top.x-nx*30,T.HS[T.iL]+LOOP.R*.8,top.z-nz*30);look.copy(p);fov=55}
 else if(st.phase==='count'){shot='start';want.copy(p).addScaledVector(fwd,9-st.count*1.5).addScaledVector(right,5).addScaledVector(UP,2);look.copy(p).addScaledVector(UP,1)}
 else if(shot==='fahrer'){want.copy(p).addScaledVector(fwd,.1).addScaledVector(UP,2.1+chassis.position.y);look.copy(p).addScaledVector(fwd,20).addScaledVector(UP,1.2);fov=72;k=1}
 else{const back=shot==='hoch'?14:7.5,up=shot==='hoch'?8:2.8;const dir=st.vel.lengthSq()>4&&vf>2?st.vel.clone().setY(0).normalize().lerp(fwd,.5).normalize():fwd;
  want.copy(p).addScaledVector(dir,-back).addScaledVector(UP,up);look.copy(p).addScaledVector(fwd,shot==='hoch'?8:5).addScaledVector(UP,1);fov=60+Math.min(14,Math.abs(vf)*.5)}
 if(shot!=='fahrer'&&shot!=='looping'&&(camSt.uy||camSt.up||camSt.zoom!==1)){const off=want.clone().sub(p);off.applyAxisAngle(UP,camSt.uy);
  const h=Math.hypot(off.x,off.z)||1,L=off.length()*camSt.zoom,a=Math.max(-.1,Math.min(1.45,Math.atan2(off.y,h)+camSt.up));off.set(off.x/h*Math.cos(a)*L,Math.sin(a)*L,off.z/h*Math.cos(a)*L);want.copy(p).add(off)}
 if(shot!==camSt.shot&&(camSt.shot===''||shot==='fahrer'||camSt.shot==='fahrer'||shot==='looping')){camSt.pos.copy(want);camSt.look.copy(look)}camSt.shot=shot;
 camSt.pos.lerp(want,k);camSt.look.lerp(look,Math.min(1,k*1.5));
 cam.position.copy(camSt.pos);cam.position.y=Math.max(cam.position.y,T.height(cam.position.x,cam.position.z)+.6);cam.lookAt(camSt.look);
 cam.fov+=(fov-cam.fov)*Math.min(1,dt*3);cam.updateProjectionMatrix();
 A.astro.visible=shot!=='fahrer';
}
