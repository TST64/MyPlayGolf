// Spielmodus „Mondbuggy-Rennen“: drei Runden auf der Rennstrecke neben dem GC Luna 1 (world/racetrack.js).
// Der Astronaut sitzt am Steuer, hinten das Golfbag. Geringe Schwerkraft (1,62 m/s²): weite Sprünge über die Schanzen,
// der Buggy driftet im Staub. Alle Kontrolltore müssen durchfahren werden, sonst zählt die Runde nicht.
// Looping: mit mindestens 65 km/h hinein, sonst fällt der Buggy oben herunter. Tunnel mit Lauflichtern.
// In der Luft lässt sich nicht lenken (er fliegt geradeaus weiter).
//
// Allein (startBuggy()): gegen die Uhr, Bestzeiten bleiben auf dem Gerät (localStorage golfBuggy). Dazu die
//   Online-Bestenliste (online.js): Nach dem Rennen kann man seine Zeit eintragen; der Geist der schnellsten Zeit
//   fährt halb durchsichtig mit.
//   Steuerung: W/S bzw. Pfeil hoch/runter Gas und Bremse (rückwärts), A/D bzw. Pfeil links/rechts lenken, Leertaste
//   Handbremse (Drift), R zurück auf die Strecke (3 s Strafe), C Kamera. Am Bildschirm Lenkknöpfe, Gas- und Bremspedal;
//   auf Handy und Tablet kann man auch durch Kippen des Geräts lenken. Kamera frei: ziehen dreht, Rad/zwei Finger zoomen.
// Mit mehreren (über die Lobby wie beim Golf): Jedes Handy zeigt sein eigenes Rennen in 3D und rechnet seinen Buggy
//   selbst (startBuggyClient, keine Verzögerung beim Lenken); es schickt etwa 15-mal je Sekunde Lage, Runde und Tore
//   an den Bildschirm (Nachricht car). Der Bildschirm (startBuggy(players)) rechnet nichts, setzt die Buggys an die
//   gemeldeten Stellen (weich nachgeführt), verteilt alle Positionen an die Handys (cars) und zeigt das Rennen. Eine Regie wechselt
//   die Kamera: Führender von hinten, Hubschrauber über dem Feld, Fahrersicht, Verfolger; Looping und Ziel werden
//   automatisch gezeigt. Tabelle mit Platzierung, Runde und Abstand; am Ende Siegerehrung.
import * as THREE from 'three';
import {$} from './util.js';
import {S} from './state.js';
import {scene,cam,followSun} from './scene.js';
import {golfer} from './golfer.js';
import {hole} from './courses/index.js';
import {buildWorld} from './world/index.js';
import {show} from './ui/screens.js';
import {plainHook} from './world/terrain.js';
import {C,RAD,LOOP,plainH,buildTrack,buildTrackScene} from './world/racetrack.js';
import {buildLunaBase} from './world/lunabase.js';
import {makeAstronaut} from './world/astronaut.js';
import {pin as flagPin} from './world/scenery.js';
import {buggySound,tone} from './audio.js';
import {Q} from './quality.js';
import {topTimes,submitTime,bestGhost,packGhost} from './online.js';

const G=1.62,LAPS=3,PENALTY=3,WB=2.5; // Schwerkraft, Runden, Strafsekunden fürs Zurücksetzen, Radstand (m)
const AFTER_WIN=40;                    // so lange nach dem Sieger dürfen die anderen noch ins Ziel (s)
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const UP=new THREE.Vector3(0,1,0);
const css=c=>'#'+c.toString(16).padStart(6,'0');

// ---------- Buggy mit Fahrer (Blick nach -x wie der Astronaut); Lack in der Farbe des Spielers ----------
const M=(c,o={})=>new THREE.MeshLambertMaterial({color:c,...o});
function add(par,geo,mat,x,y,z){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;par.add(m);return m}
const GREY=M(0xb4b8c0),DARK=M(0x34383f),STEEL=M(0x8a8f98);
function makeCar(color){
 const car=new THREE.Group(),chassis=new THREE.Group();car.add(chassis);car.visible=false;scene.add(car);
 const PAINT=M(color);
 add(chassis,new THREE.BoxGeometry(3.4,.22,1.7),GREY,0,.72,0);
 add(chassis,new THREE.BoxGeometry(.9,.42,1.6),PAINT,-1.4,.98,0);add(chassis,new THREE.BoxGeometry(.5,.1,1.3),DARK,-1.75,1.2,0);
 add(chassis,new THREE.BoxGeometry(1.1,.36,1.6),PAINT,1.15,.95,0);
 for(const z of[-.95,.95])for(const x of[-1.25,1.25])add(chassis,new THREE.BoxGeometry(1.15,.08,.55),PAINT,x,1.12,z);           // Kotflügel
 add(chassis,new THREE.BoxGeometry(.75,.14,.8),DARK,.15,.98,0);add(chassis,new THREE.BoxGeometry(.14,.75,.8),DARK,.5,1.35,0);       // Sitz
 for(const z of[-.75,.75]){add(chassis,new THREE.CylinderGeometry(.04,.04,1.5,6),STEEL,.62,1.55,z);add(chassis,new THREE.CylinderGeometry(.04,.04,1.3,6),STEEL,-.35,1.45,z).rotation.z=-.5}
 add(chassis,new THREE.CylinderGeometry(.04,.04,1.5,6),STEEL,.62,2.3,0).rotation.x=Math.PI/2;
 add(chassis,new THREE.CylinderGeometry(.04,.04,1.05,6),STEEL,.12,2.3,.75).rotation.z=Math.PI/2;add(chassis,new THREE.CylinderGeometry(.04,.04,1.05,6),STEEL,.12,2.3,-.75).rotation.z=Math.PI/2;
 const wheelG=new THREE.Group();wheelG.position.set(-.55,1.5,0);wheelG.rotation.z=-.9;chassis.add(wheelG);                       // Lenkrad
 add(wheelG,new THREE.TorusGeometry(.22,.035,6,18),DARK,0,0,0).rotation.y=Math.PI/2;add(chassis,new THREE.CylinderGeometry(.03,.03,.6,6),STEEL,-.75,1.3,0).rotation.z=-.9;
 for(const z of[-.55,.55]){const l=add(chassis,new THREE.CylinderGeometry(.12,.12,.1,10),new THREE.MeshBasicMaterial({color:0xfff6d0}),-1.86,1.0,z);l.rotation.z=Math.PI/2}
 add(chassis,new THREE.CylinderGeometry(.02,.02,1.6,4),STEEL,1.3,1.9,-.65);
 {const d=add(chassis,new THREE.SphereGeometry(.38,12,6,0,6.283,0,1.2),M(0xf0f1f3,{side:THREE.DoubleSide}),1.3,2.75,-.65);d.rotation.x=-.8}
 // Wimpel in der Spielerfarbe an der Antenne (von weitem erkennbar)
 {const f=add(chassis,new THREE.BoxGeometry(.6,.4,.03),new THREE.MeshBasicMaterial({color}),1.6,2.5,-.65);f.castShadow=false}
 {const bag=add(chassis,new THREE.CylinderGeometry(.2,.17,1.1,10),M(0x1f5fa8),1.45,1.55,.45);bag.rotation.z=.3;                    // Golfbag
  for(let i=0;i<4;i++){add(chassis,new THREE.BoxGeometry(.05,.4,.05),M(0xcccccc),1.27+i*.02,2.2,.38+(i%2)*.12).rotation.z=.3;add(chassis,new THREE.BoxGeometry(.1,.1,.13),i<2?M(0x8b1e1e):M(0x555555),1.2+i*.02,2.42,.38+(i%2)*.12)}}
 const wheels=[];
 for(const [x,z] of[[-1.25,1.0],[-1.25,-1.0],[1.25,1.0],[1.25,-1.0]]){const s=new THREE.Group();s.position.set(x,.5,z);car.add(s);const spin=new THREE.Group();s.add(spin);
  add(spin,new THREE.TorusGeometry(.42,.13,6,16),M(0x5a5e66),0,0,0);add(spin,new THREE.CylinderGeometry(.16,.16,.3,10),STEEL,0,0,0).rotation.x=Math.PI/2;
  for(let k=0;k<4;k++){const sp=add(spin,new THREE.BoxGeometry(.05,.62,.05),STEEL,0,0,0);sp.rotation.z=k*Math.PI/4}
  wheels.push({s,spin,front:x<0})}
 const A=makeAstronaut();A.pack.visible=false;A.astro.position.set(.22,.08,0);chassis.add(A.astro);
 return{car,chassis,wheels,wheelG,A};
}
function seat(A,steer){for(const l of A.legs){l.hip.rotation.set(0,0,-1.5);l.kn.rotation.set(0,0,1.45)}
 for(const a of A.arms){a.sh.rotation.set(-a.side*.15,0,-1.05-a.side*steer*.25);a.el.rotation.set(0,0,-.55)}A.head.rotation.set(0,-steer*.25,0)}
// Staub hinter den Rädern: kleine Wolken, fliegen im Vakuum auf Bahnen und verblassen
const dustTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,30);
 g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.5,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
const dustMat=new THREE.SpriteMaterial({map:dustTex,color:0xb9bbc0,transparent:true,opacity:.6,depthWrite:false});
const dust=Array.from({length:120},()=>{const s=new THREE.Sprite(dustMat.clone());s.visible=false;scene.add(s);return{s,v:new THREE.Vector3(),life:0}});
let dustI=0;function puff(x,y,z,vx,vy,vz){const d=dust[dustI++%dust.length];d.s.position.set(x,y,z);d.v.set(vx,vy,vz);d.life=1;d.s.visible=true}

// ---------- Zustand ----------
let T=null,TS=null,base=null;
const cars=[];                     // je Fahrer: Modell, Lage, Eingabe, Rundenstand
const race={on:false,multi:false,client:false,me:null,ready:new Set(),wait:0,phase:'',t:0,count:0,raceT:0,winT:null,order:[],ended:false,rec:[]};
// Geist: die Spur der schnellsten Online-Zeit, als durchsichtiger weißer Buggy
let ghost=null,ghostCar=null;const GHOST_HZ=10;
function ghostModel(){if(ghostCar)return ghostCar;const m=makeCar(0xffffff);
 m.car.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.3;o.material.depthWrite=false;o.castShadow=false}});
 m.A.astro.visible=true;seat(m.A,0);return ghostCar=m}
function showGhost(){
 if(!ghost||race.multi||race.client||!ghostCar){if(ghostCar)ghostCar.car.visible=false;return}
 const f=(race.phase==='count'?0:race.raceT)*ghost.hz,i=Math.floor(f),u=f-i,a=ghost.samples[Math.min(i,ghost.samples.length-1)],b=ghost.samples[Math.min(i+1,ghost.samples.length-1)];
 if(i>=ghost.samples.length){ghostCar.car.visible=false;return}
 let dy=b[3]-a[3];dy=Math.atan2(Math.sin(dy),Math.cos(dy));
 ghostCar.car.visible=true;ghostCar.car.position.set(a[0]+(b[0]-a[0])*u,a[2]+(b[2]-a[2])*u,a[1]+(b[1]-a[1])*u);ghostCar.car.rotation.set(0,0,0);ghostCar.car.rotateY(-(a[3]+dy*u)-Math.PI/2);
}
const keys={};const touch={steer:0,gas:false,brake:false};let orient=null,orientRef=null;
const best=()=>{try{return JSON.parse(localStorage.golfBuggy||'{}')}catch(e){return{}}};
export const buggyOn=()=>race.on;
const fmt=t=>{if(t==null||!isFinite(t))return'–';const m=Math.floor(t/60),s=t-m*60;return`${m}:${s.toFixed(1).padStart(4,'0')}`};
let msgUntil=0;const msg=(t,sec=3)=>{$('bMsg').textContent=t;msgUntil=performance.now()/1000+sec};
let tellPlayer=()=>{},hooks={};   // Nachricht an ein Handy (setzt net.js), Rückmeldungen ans Netz

function newCar(p,k){
 const c={remote:false,tgt:null,id:p.id,name:p.name,color:p.color,p,m:makeCar(p.color),input:{steer:0,gas:false,brake:false,hand:false},
  pos:new THREE.Vector3(),vel:new THREE.Vector3(),vy:0,yaw:0,air:false,steer:0,pitch:0,roll:0,susp:0,suspV:0,loop:null,fall:false,
  sNear:0,lap:0,next:1,lapStart:0,laps:[],penalty:0,done:null,progress:0,res:{vf:0},k};
 cars.push(c);return c;
}

// players: [{id,name,color,conn}] für das Rennen mit Handys; ohne: allein gegen die Uhr
export function startBuggy(players=null,opt={}){
 // Kraterebene unter der Rennstrecke einebnen, dann den Mond bauen
 plainHook.f=(x,z,y)=>{const r=Math.hypot(x-C.x,z-C.z);if(r>RAD+200)return y;const tg=plainH(x,z)-.5;return r<RAD?tg:tg+(y-tg)*ease((r-RAD)/200)};
 buildWorld('mond',0,true);
 S.buggy=true;race.on=true;race.multi=!!players;race.client=false;document.documentElement.classList.add('buggy');document.documentElement.classList.toggle('buggyMulti',race.multi);show(null);
 $('buggy').hidden=false;$('bResult').hidden=true;golfer.visible=false;flagPin.visible=false;
 if(opt.tell)tellPlayer=opt.tell;hooks=opt;
 T??=buildTrack();
 if(!TS){TS=buildTrackScene(T,Q().quads)}if(!TS.group.parent)scene.add(TS.group);
 base??=buildLunaBase(hole.pin,hole.height);if(!base.group.parent)scene.add(base.group);
 for(const c of cars){scene.remove(c.m.car)}cars.length=0;
 (players||[{id:'local',name:'Du',color:0xe8503a}]).forEach((p,k)=>{newCar(p,k).remote=race.multi});
 // Startaufstellung: zwei nebeneinander, alle 9 m eine Reihe dahinter
 cars.forEach((c,k)=>{placeAt(c,T.N-6-Math.floor(k/2)*5,cars.length>1?(k%2?3:-3):0)});
 race.phase=race.multi?'wait':'count';race.ready=new Set();race.wait=0;race.t=0;race.count=3.2;race.raceT=0;race.winT=null;race.ended=false;race.order=cars.slice();race.rec=[];
 $('bBoard').hidden=true;
 // Geist der schnellsten Online-Zeit holen (allein; ohne Internet einfach ohne Geist)
 if(!race.multi&&!opt.client&&!ghost)bestGhost().then(g=>{if(!g)return;ghost=g;ghostModel();if(race.on&&!race.multi)msg(`Der Geist fährt mit: ${g.name} (${fmt(g.total)})`,4)}).catch(e=>console.warn('Keine Online-Bestenliste',e));
 for(const g of TS.gates)g.mat.color.setHex(0x3aa0ff);
 camSt.uy=camSt.up=0;camSt.zoom=1;camSt.shot='';dir.t=0;dir.i=0;setCam(race.multi?camMulti:camMode,false);
 if(race.multi)msg(`${cars.length} Fahrer am Start. Warte auf die Handys …`,15);
 else if(!opt.client)msg(matchMedia('(pointer:fine)').matches?'W/S Gas und Bremse, A/D lenken, Leertaste Handbremse, R zurück auf die Strecke. 3 Runden, alle Tore durchfahren!':'Gas und Bremse rechts, lenken links (oder Gerät kippen). 3 Runden, alle Tore durchfahren!',6);
 standings();
}
// Handy: eigenes Rennen in 3D. me = eigene Spieler-id, roster = [{id,name,color}] in Startreihenfolge.
// opt: send(m) an den Bildschirm, input() → {steer,gas,brake,hand}, update(m) für die Anzeige am Handy (wie race-Nachrichten)
export function startBuggyClient(me,roster,opt){
 startBuggy(null,{client:true});race.client=true;race.me=me;hooks=opt;tellPlayer=(c,m)=>opt.update(m);
 for(const c of cars){scene.remove(c.m.car)}cars.length=0;
 roster.forEach((p,k)=>{newCar(p,k).remote=p.id!==me});
 cars.forEach((c,k)=>{placeAt(c,T.N-6-Math.floor(k/2)*5,cars.length>1?(k%2?3:-3):0)});
 race.phase='wait';race.order=cars.slice();$('bMsg').textContent='';
 opt.send({t:'ready'});
}
// Nachrichten an das Handy-Rennen: count (Ampel startet), cars (Lage der anderen), race mit end (Rennen vorbei)
export function raceNet(m){
 if(!race.on||!race.client)return;
 if(m.t==='count'&&race.phase==='wait'){race.phase='count';race.count=3.2}
 if(m.t==='cars')for(const r of m.l){const c=cars.find(c=>c.id===r[0]);if(c&&c.remote)setTgt(c,r)}
 if(m.t==='race'&&m.end)race.phase='done';
}
// Bildschirm: Nachrichten der Handys (ready, car)
export function raceMsg(id,m){
 if(!race.on||!race.multi)return;const c=cars.find(c=>c.id===id);if(!c)return;
 if(m.t==='ready')race.ready.add(id);
 if(m.t==='car'){setTgt(c,m.l);c.lap=m.lap;c.next=m.next;c.progress=m.prog;c.penalty=m.pen||0;if(m.laps)c.laps=m.laps;if(m.done!=null&&c.done==null)c.done=m.done}
}
// Lage eines anderen Buggys: [id,x,y,z,vx,vz,yaw,pitch,roll,lenkung,tempo,inDerLuft,looping]
function setTgt(c,r){c.tgt={pos:new THREE.Vector3(r[1],r[2],r[3]),vel:new THREE.Vector3(r[4],0,r[5]),yaw:r[6],p:r[7],r:r[8],s:r[9],vf:r[10],air:!!r[11],lp:r[12],t:performance.now()/1000}}
function stateOf(c){const f=x=>Math.round(x*100)/100;return[c.id,f(c.pos.x),f(c.pos.y),f(c.pos.z),f(c.vel.x),f(c.vel.z),f(c.yaw),f(c.pitch),f(c.roll),f(c.steer),f(c.res.vf),c.air?1:0,c.loop?f(c.loop.th):-1]}
// anderen Buggy weich an die gemeldete Stelle führen (mit dem gemeldeten Tempo vorausgerechnet)
function remoteStep(c,dt){
 const g=c.tgt;if(!g)return;const ahead=Math.min(.3,performance.now()/1000-g.t);
 const want=g.pos.clone().addScaledVector(g.vel,ahead);if(c.pos.distanceTo(want)>25)c.pos.copy(want);else c.pos.lerp(want,Math.min(1,dt*12));
 let d=g.yaw-c.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));c.yaw+=d*Math.min(1,dt*12);
 c.vel.copy(g.vel);c.steer=g.s;c.air=g.air;c.res={vf:g.vf};c.loop=g.lp>=0?{th:g.lp}:null;if(c.loop)c.pitch=g.lp;
}
const me=()=>race.client?cars.find(c=>c.id===race.me):cars[0];
// Buggy auf die Strecke stellen (Index i, seitlich lat), stehend, in Fahrtrichtung
function placeAt(c,i,lat=0){
 i=(i+T.N)%T.N;const nx=-T.TZ[i],nz=T.TX[i];
 c.loop=null;c.fall=false;c.pos.set(T.X[i]+nx*lat,T.HS[i],T.Z[i]+nz*lat);c.yaw=Math.atan2(T.TX[i],-T.TZ[i]);c.vel.set(0,0,0);c.vy=0;c.air=false;c.pitch=c.roll=0;c.steer=0;c.sNear=i*T.ds;
}
function toTrack(c){if(race.phase!=='race'||c.done!=null)return;const q=T.nearest(c.pos.x,c.pos.z);placeAt(c,q?q.i:Math.round(c.sNear/T.ds));c.penalty+=PENALTY;
 if(race.multi||race.client)tellPlayer(c,{t:'race',msg:`Zurück auf die Strecke (+${PENALTY} s)`});else msg(`Zurück auf die Strecke (+${PENALTY} s)`,2)}

// ---------- Eingabe ----------
// vom Handy (net.js): {s: Lenkung -1 … 1, g: Gas, b: Bremse, h: Handbremse}; reset: zurück auf die Strecke
export function driveInput(id,m){const c=cars.find(c=>c.id===id);if(!c)return;
 if(m.t==='reset')return toTrack(c);
 c.input={steer:Math.max(-1,Math.min(1,+m.s||0)),gas:!!m.g,brake:!!m.b,hand:!!m.h}}
addEventListener('keydown',e=>{if(!race.on)return;keys[e.code]=true;if(e.code==='KeyC'&&!e.repeat)nextCam();if(e.code==='KeyR'&&!e.repeat&&!race.multi)toTrack(me());
 if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()});
addEventListener('keyup',e=>{keys[e.code]=false});
function bindHold(id,on,off){const b=$(id);b.onpointerdown=e=>{b.setPointerCapture?.(e.pointerId);on()};b.onpointerup=b.onpointercancel=b.onpointerleave=off;b.oncontextmenu=e=>e.preventDefault()}
bindHold('bLeft',()=>touch.steer=-1,()=>{if(touch.steer<0)touch.steer=0});bindHold('bRight',()=>touch.steer=1,()=>{if(touch.steer>0)touch.steer=0});
bindHold('bGas',()=>touch.gas=true,()=>touch.gas=false);bindHold('bBrake',()=>touch.brake=true,()=>touch.brake=false);
$('bReset').onclick=()=>{if(!race.multi)toTrack(me())};
export const raceReset=()=>{if(race.client)toTrack(me())};
$('bCam').onclick=()=>nextCam();
$('bAgain').onclick=()=>{if(race.multi&&hooks.again)hooks.again();else startBuggy()};
$('bMenu').onclick=$('bQuit').onclick=()=>{if(race.multi&&hooks.quit)hooks.quit();location.replace(location.pathname)};
$('bTilt').onclick=async()=>{
 try{if(window.DeviceOrientationEvent?.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted')return msg('Neigungssensor abgelehnt. Die Lenkknöpfe gehen weiterhin.')}catch(e){return msg('Neigungssensor ist hier gesperrt.')}
 orientRef=null;addEventListener('deviceorientation',e=>{if(e.beta==null)return;if(!orientRef)orientRef={b:e.beta,g:e.gamma};orient={b:e.beta-orientRef.b,g:e.gamma-orientRef.g}});
 msg('Lenken mit dem Gerät: wie ein Lenkrad nach links oder rechts kippen.');$('bTilt').hidden=true;
};
function localInput(){
 let steer=touch.steer,gas=touch.gas,brake=touch.brake;
 if(keys.ArrowLeft||keys.KeyA)steer=-1;if(keys.ArrowRight||keys.KeyD)steer=1;if(keys.ArrowUp||keys.KeyW)gas=true;if(keys.ArrowDown||keys.KeyS)brake=true;
 if(orient&&!steer){const land=Math.abs(screen.orientation?.angle||0)===90,lr=land?orient.b*(screen.orientation.angle===90?1:-1):orient.g;steer=Math.max(-1,Math.min(1,lr/30))}
 return{steer,gas,brake,hand:!!keys.Space};
}
const say=(c,t,sec)=>{if(race.multi||race.client)tellPlayer(c,{t:'race',msg:t});else msg(t,sec)};

// ---------- Fahren ----------
// Looping: Fahrt auf der Kreisbahn. Damit man mindestens 65 km/h braucht, rechnet der Looping mit einer
// „Ersatzschwerkraft“ (bei echter Mondschwere reichten gut 30 km/h). Ist er oben zu langsam, fällt er herunter.
const GL=LOOP.vmin*LOOP.vmin/(5*LOOP.R);
function loopStep(c,dt){
 const L=c.loop,R=LOOP.R,h=R*(1-Math.cos(L.th)),v=Math.sqrt(Math.max(.25,L.v0*L.v0-2*GL*h));L.v=v;
 if(Math.cos(L.th)<0&&v*v/R<-GL*Math.cos(L.th)){ // fällt herunter: weiter mit der Bahngeschwindigkeit, jetzt frei
  const t=new THREE.Vector3(T.TX[T.iL],0,T.TZ[T.iL]);c.vel.copy(t).multiplyScalar(Math.cos(L.th)*v);c.vy=Math.sin(L.th)*v;c.loop=null;c.air=true;c.fall=true;c.pitch=L.th;return}
 L.th+=v/R*dt;
 if(L.th>=Math.PI*2){c.loop=null;c.pitch=0;c.air=false;c.vy=0;
  c.pos.copy(T.loopPoint(Math.PI*2,L.lat)).addScaledVector(new THREE.Vector3(T.TX[T.iL],0,T.TZ[T.iL]),(L.th-Math.PI*2)*R);c.vel.set(T.TX[T.iL],0,T.TZ[T.iL]).multiplyScalar(v);
  say(c,'Looping geschafft!',1.5);if(!race.multi||c===camCar())tone(660,1320,.3,.08);return}
 c.pos.copy(T.loopPoint(L.th,L.lat));c.pitch=L.th;
}
function physics(c,dt,inp){
 if(c.loop){loopStep(c,dt);return{vf:c.loop?c.loop.v:c.vel.length(),vl:0,onTrack:true,q:T.nearest(c.pos.x,c.pos.z),loop:true}}
 const fwd=new THREE.Vector3(Math.sin(c.yaw),0,-Math.cos(c.yaw)),right=new THREE.Vector3(Math.cos(c.yaw),0,Math.sin(c.yaw));
 let vf=c.vel.dot(fwd),vl=c.vel.dot(right);
 const q=T.nearest(c.pos.x,c.pos.z),onTrack=q&&Math.abs(q.lat)<T.W/2+1.5;
 c.steer+=(inp.steer-c.steer)*Math.min(1,dt*(Math.abs(inp.steer)>Math.abs(c.steer)?4:6));
 if(!c.air){
  const vmax=onTrack?26:15;let a=0;
  if(inp.gas)a+=7.5*Math.max(0,1-Math.max(0,vf)/vmax);
  if(inp.brake){if(vf>.4)a-=13;else if(!inp.park)a-=5*Math.max(0,1+vf/7)}
  if(inp.park&&Math.abs(vf)<.4)vf=0; // vor dem Start und im Ziel: stehen bleiben, nicht rückwärts rollen
  a-=vf*(onTrack?.05:.22)+Math.sign(vf)*(onTrack?.25:.9);
  if(!inp.gas&&!inp.brake&&Math.abs(vf)<.5)vf*=.9;
  vf+=a*dt;
  const ang=c.steer*.55/(1+vf*vf/320);c.yaw+=vf*Math.tan(ang)/WB*dt;
  const grip=inp.hand?1.1:onTrack?5:2.6;vl*=Math.exp(-grip*dt);
  if(inp.hand)vf*=Math.exp(-.35*dt);
  // Staub: hinten an den Rädern, je schneller desto mehr, beim Driften viel
  const n=(Math.abs(vf)>3?1:0)+(Math.abs(vl)>2?2:0);
  for(let k=0;k<n;k++)if(Math.random()<(cars.length>3?.3:.55)){const sd=Math.random()<.5?-1:1,p=c.pos.clone().addScaledVector(fwd,-1.4).addScaledVector(right,sd*1);puff(p.x,p.y+.3,p.z,-fwd.x*vf*.25+(Math.random()-.5)*2,1+Math.random()*2.5,-fwd.z*vf*.25+(Math.random()-.5)*2)}
 } // in der Luft: keine Lenkung, keine Haftung – er fliegt geradeaus weiter
 const f2=new THREE.Vector3(Math.sin(c.yaw),0,-Math.cos(c.yaw)),r2=new THREE.Vector3(Math.cos(c.yaw),0,Math.sin(c.yaw));
 c.vel.copy(f2).multiplyScalar(vf).addScaledVector(r2,vl);
 // waagerecht bewegen, Hindernisse und Rand
 c.pos.x+=c.vel.x*dt;c.pos.z+=c.vel.z*dt;
 const hit=(nx,nz,vn,lim)=>{ // Aufprall mit Normale (nx,nz): frontal bremst stark, streifen kaum (dann an der Wand entlang ausrichten)
  const hard=-vn>lim;c.vel.x-=(hard?1.35:1.05)*vn*nx;c.vel.z-=(hard?1.35:1.05)*vn*nz;c.vel.multiplyScalar(hard?.6:.99);
  if(!hard){const sg=Math.sign(c.vel.z*nx-c.vel.x*nz)||1;let dy=Math.atan2(-nz*sg,-nx*sg)-c.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));if(Math.abs(dy)<.6)c.yaw+=dy*.35}
  if(-vn>4){c.suspV-=2;if(!race.multi||c===camCar())tone(140,60,.18,.12)}};
 for(const o of TS.obst){const dx=c.pos.x-o.x,dz=c.pos.z-o.z,d=Math.hypot(dx,dz),m=o.r+1.3;
  if(d<m&&c.pos.y<T.height(o.x,o.z)+o.r*1.5+1){const nx=dx/(d||1),nz=dz/(d||1),vn=c.vel.x*nx+c.vel.z*nz;c.pos.x=o.x+nx*m;c.pos.z=o.z+nz*m;if(vn<0)hit(nx,nz,vn,4.5)}}
 if(!c.air)for(const [x0,z0,x1,z1] of TS.walls){const ex=x1-x0,ez=z1-z0,l2=ex*ex+ez*ez,t=Math.max(0,Math.min(1,((c.pos.x-x0)*ex+(c.pos.z-z0)*ez)/l2)),px=x0+ex*t,pz=z0+ez*t,dx=c.pos.x-px,dz=c.pos.z-pz,d=Math.hypot(dx,dz),m=1.5;
  if(d<m){const nx=dx/(d||1),nz=dz/(d||1),vn=c.vel.x*nx+c.vel.z*nz;c.pos.x=px+nx*m;c.pos.z=pz+nz*m;if(vn<0)hit(nx,nz,vn,7)}}
 const r=Math.hypot(c.pos.x-C.x,c.pos.z-C.z);if(r>RAD-12){const nx=(c.pos.x-C.x)/r,nz=(c.pos.z-C.z)/r;c.pos.x=C.x+nx*(RAD-12);c.pos.z=C.z+nz*(RAD-12);const vn=c.vel.x*nx+c.vel.z*nz;if(vn>0){c.vel.x-=vn*nx*1.3;c.vel.z-=vn*nz*1.3}
  if(!race.multi&&performance.now()/1000>msgUntil)msg('Hier ist das Gelände zu Ende. Zurück zur Strecke!',2)}
 // Looping-Einstieg und Tunnelwände
 const q2=T.nearest(c.pos.x,c.pos.z);
 // Einfahrt nur von der rechten Spur (Mitte bei -shift/2); auf der linken Spur kommt man aus dem Looping heraus
 const inLane=q2?q2.lat+LOOP.shift/2:99;
 if(q&&q2&&!c.air&&vf>2&&q.s<LOOP.s&&q2.s>=LOOP.s&&q2.s-q.s<10&&Math.abs(inLane)<LOOP.w/2+1.5){
  c.loop={th:(q2.s-LOOP.s)/LOOP.R,v0:Math.hypot(c.vel.x,c.vel.z),v:0,lat:Math.max(-LOOP.w/2+1.2,Math.min(LOOP.w/2-1.2,inLane))};
  if(c.loop.v0<LOOP.vmin)say(c,`Zu langsam: ${Math.round(c.loop.v0*3.6)} km/h – der Looping braucht 65!`,2);return{vf,vl:0,onTrack:true,q:q2,loop:true}}
 if(q2&&T.inTunnel(q2.s)&&Math.abs(q2.lat)>T.W/2+.6){const sg=Math.sign(q2.lat),nx=-T.TZ[q2.i],nz=T.TX[q2.i],over=q2.lat-sg*(T.W/2+.6);
  c.pos.x-=nx*over;c.pos.z-=nz*over;const vn=c.vel.x*nx+c.vel.z*nz;if(vn*sg>0){c.vel.x-=vn*nx*1.3;c.vel.z-=vn*nz*1.3;c.vel.multiplyScalar(.85)}}
 // senkrecht: dem Boden folgen, über Kuppen und Schanzen abheben (Mondschwerkraft)
 // Bodengeschwindigkeit senkrecht aus der Steigung in Fahrtrichtung (begrenzt), nicht aus Höhensprüngen
 const g1=T.height(c.pos.x,c.pos.z),hv=Math.hypot(c.vel.x,c.vel.z),ux=hv>.1?c.vel.x/hv:0,uz=hv>.1?c.vel.z/hv:0;
 const slope=Math.max(-.8,Math.min(.8,(T.height(c.pos.x+ux*.6,c.pos.z+uz*.6)-T.height(c.pos.x-ux*.6,c.pos.z-uz*.6))/1.2)),vg=hv*slope;
 c.vy-=G*dt;let y=c.pos.y+c.vy*dt;
 if(y<=g1){const was=c.air;if(c.vy<vg){const hit=vg-c.vy;if(was&&hit>2.5){c.suspV-=Math.min(6,hit*.6);if(hit>5&&(!race.multi||c===camCar()))tone(110,50,.2,.1)}c.vy=vg}y=g1;c.air=false}
 else c.air=y>g1+.05;
 c.pos.y=y;
 return{vf,vl,onTrack,q};
}
// Buggys untereinander: als Kreise (Radius 1,7 m) auseinanderschieben, Stoß gleich aufteilen
function bump(){
 for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){const a=cars[i],b=cars[j];if(a.loop||b.loop)continue;
  const dx=b.pos.x-a.pos.x,dz=b.pos.z-a.pos.z,d=Math.hypot(dx,dz);if(d>3.4||d<1e-3||Math.abs(a.pos.y-b.pos.y)>1.6)continue;
  if(a.remote&&b.remote)continue;
  // mit einem anderen Handy-Buggy: nur den eigenen wegschieben (der andere wird auf seinem Handy gerechnet)
  const wa=a.remote?0:b.remote?1:.5,wb=1-wa,nx=dx/d,nz=dz/d,o=3.4-d;a.pos.x-=nx*o*wa;a.pos.z-=nz*o*wa;b.pos.x+=nx*o*wb;b.pos.z+=nz*o*wb;
  const rv=(b.vel.x-a.vel.x)*nx+(b.vel.z-a.vel.z)*nz;if(rv<0){const k=-rv*.85*2;if(!a.remote){a.vel.x-=nx*k*wa;a.vel.z-=nz*k*wa;a.suspV-=1}if(!b.remote){b.vel.x+=nx*k*wb;b.vel.z+=nz*k*wb;b.suspV-=1}}}
}

// ---------- Rennen ----------
function lapLogic(c,q){
 if(race.phase!=='race'||!q||c.done!=null)return;
 const prev=c.sNear,s=q.s;c.sNear=s;const near=Math.abs(q.lat)<T.W/2+6,crossed=gs=>near&&((prev<gs&&s>=gs&&s-prev<40)||(prev>s+T.L-40&&(gs>prev||gs<=s)));
 if(c.next<=TS.gates.length){const g=TS.gates[c.next-1];if(crossed(g.s)){if(!race.multi)g.mat.color.setHex(0x3aff7a);if(!race.multi)tone(880,1320,.12,.07);c.next++;if(race.multi)tellPlayer(c,{t:'race',gate:c.next})}}
 // Ziellinie (s = 0): über das Streckenende hinweg
 if(prev>T.L-40&&s<40&&near){
  if(!c.started){c.started=true;return} // erstes Überfahren direkt nach dem Start
  if(c.next>TS.gates.length){const lt=race.raceT-c.lapStart;c.laps.push(lt);c.lapStart=race.raceT;c.lap++;c.next=1;if(!race.multi)for(const g of TS.gates)g.mat.color.setHex(0x3aa0ff);
   if(!race.multi){tone(660,990,.15,.08);tone(990,1320,.2,.08,.15)}
   if(c.lap>=LAPS){c.done=race.raceT+c.penalty;if(race.winT==null){race.winT=race.raceT;if(race.multi){msg(`${c.name} gewinnt!`,4);tone(660,990,.2,.1);tone(990,1320,.4,.1,.2)}}
    if(!race.multi&&!race.client)return finishSolo();say(c,`Im Ziel! Zeit ${fmt(c.done)}`,4)}
   else say(c,`Runde ${c.lap}: ${fmt(lt)}${c.lap===LAPS-1?' – letzte Runde!':''}`,3)}
  else say(c,`Tor ${c.next} verpasst! Zurück und durchfahren.`,3);
 }
 // Fortschritt für die Reihenfolge: fertige Runden und Strecke, mit dem nächsten Tor begrenzt (Abkürzen zählt nicht)
 const gateS=c.next<=TS.gates.length?TS.gates[c.next-1].s:T.L;let sp=s;if(sp>T.L-40&&c.next===1)sp=0;
 c.progress=c.lap*T.L+Math.min(sp,gateS+5);
}
function finishSolo(){
 race.phase='done';const c=cars[0],total=c.done,b=best(),bl=Math.min(...c.laps),rec=!(b.total<=total),recL=!(b.lap<=bl);
 try{localStorage.golfBuggy=JSON.stringify({total:Math.min(total,b.total??Infinity),lap:Math.min(bl,b.lap??Infinity)})}catch(e){}
 $('bTitle').textContent=rec?'Neue Bestzeit!':'Im Ziel!';
 $('bLines').replaceChildren(...[`Gesamtzeit ${fmt(total)}`+(c.penalty?` (davon ${c.penalty} s Strafe)`:''),'Runden: '+c.laps.map(fmt).join(' · '),
  `Beste Runde ${fmt(bl)}`+(recL?' – Rundenrekord!':` (Rekord ${fmt(b.lap)})`),rec?'':`Bestzeit ${fmt(b.total)}`].filter(Boolean).map(t=>{const p=document.createElement('p');p.textContent=t;return p}));
 setTimeout(()=>{$('bResult').hidden=false},1200);
 board({name:'',total,lap:bl,laps:c.laps.map(t=>Math.round(t*100)/100),penalty:c.penalty});
}
// Online-Bestenliste im Ergebnis: Top 10, eigene Zeit eintragen (Name wie beim Mitspielen)
async function board(entry){
 const el=$('bBoard');el.hidden=false;el.replaceChildren(Object.assign(document.createElement('h3'),{textContent:'Weltrangliste'}),Object.assign(document.createElement('p'),{textContent:'Lade …'}));
 const list=document.createElement('ol'),row=document.createElement('div'),name=document.createElement('input'),go=document.createElement('button');
 row.className='row';name.maxLength=16;name.placeholder='Dein Name';try{name.value=localStorage.golfName||''}catch(e){}go.textContent='Zeit eintragen';row.append(name,go);
 const show=(top,mine)=>{list.replaceChildren(...top.map((t,i)=>{const li=document.createElement('li');li.textContent=`${t.name} – ${fmt(t.total)}`;if(t.id===mine)li.className='me';return li}))};
 let top=[];
 try{top=await topTimes(10);el.replaceChildren(el.firstChild,list,row);show(top,null);
  if(top.length>=10&&entry.total>=top[9].total){const p=document.createElement('p');p.textContent=`Platz 10 hat ${fmt(top[9].total)}. Eintragen kannst du trotzdem.`;el.append(p)}}
 catch(e){console.warn(e);el.lastChild.textContent='Die Online-Bestenliste ist gerade nicht erreichbar.';return}
 go.onclick=async()=>{
  const n=name.value.trim();if(!n){name.focus();return}
  try{localStorage.golfName=n}catch(e){}
  go.disabled=true;go.textContent='Trage ein …';
  try{const id=await submitTime({...entry,total:Math.round(entry.total*100)/100,lap:Math.round(entry.lap*100)/100,name:n},packGhost(race.rec),GHOST_HZ);
   top=await topTimes(10);show(top,id);const at=top.findIndex(t=>t.id===id);go.textContent=at>=0?`Eingetragen: Platz ${at+1}`:'Eingetragen';ghost=null}
  catch(e){console.warn(e);go.disabled=false;go.textContent='Nochmal versuchen'}
 };
}
// Rennen mit mehreren: Ende, wenn alle im Ziel sind oder AFTER_WIN Sekunden nach dem Sieger; dann Siegerehrung
function finishMulti(){
 race.phase='done';race.ended=true;
 const fin=cars.filter(c=>c.done!=null).sort((a,b)=>a.done-b.done),rest=cars.filter(c=>c.done==null).sort((a,b)=>b.progress-a.progress),all=[...fin,...rest];
 $('bTitle').textContent='Siegerehrung';
 $('bLines').replaceChildren(...all.map((c,i)=>{const p=document.createElement('p'),dot=document.createElement('i');dot.className='dot';dot.style.background=css(c.color);
  p.append(`${i+1}. `,dot,` ${c.name} – `+(c.done!=null?fmt(c.done)+(c.penalty?` (inkl. ${c.penalty} s Strafe)`:'')+(c.laps.length?`, beste Runde ${fmt(Math.min(...c.laps))}`:''):'nicht im Ziel'));return p}));
 $('bAgain').textContent='Neues Rennen';$('bMenu').textContent='Beenden';
 setTimeout(()=>{$('bResult').hidden=false},1500);
 all.forEach((c,i)=>tellPlayer(c,{t:'race',end:true,place:i+1,of:all.length,time:c.done!=null?fmt(c.done):null}));
}
// Tabelle: Platz, Farbe, Name, Runde, Abstand zum Führenden
function standings(){
 if(!race.multi){$('bTable').hidden=true;return}
 const o=race.order;$('bTable').hidden=false;
 $('bTable').replaceChildren(...o.map((c,i)=>{const li=document.createElement('li'),dot=document.createElement('i');dot.className='dot';dot.style.background=css(c.color);
  const gap=i===0?(c.done!=null?'Ziel':`Runde ${Math.min(LAPS,c.lap+1)}`):c.done!=null?'+'+(c.done-o[0].done).toFixed(1)+' s':o[0].progress-c.progress>T.L*.9?'+1 Runde':`+${Math.max(0,Math.round(o[0].progress-c.progress))} m`;
  li.append(`${i+1}`,dot,c.name,Object.assign(document.createElement('small'),{textContent:gap}));if(c===camCar())li.className='cam';return li}));
}

// ---------- Pro Bild ----------
export function buggyTick(dt,sec){
 if(!race.on)return;
 dt=Math.min(dt,.05);race.t+=dt;
 if(msgUntil&&sec>msgUntil){msgUntil=0;$('bMsg').textContent=''}
 const solo=race.multi?null:race.client?hooks.input():localInput();
 // Bildschirm: Ampel, sobald alle Handys bereit sind (spätestens nach 15 s)
 if(race.multi&&race.phase==='wait'){race.wait+=dt;if(race.ready.size>=cars.length||race.wait>15){race.phase='count';race.count=3.2;hooks.broadcast?.({t:'count'});$('bMsg').textContent=''}}
 if(race.phase==='count'){
  const before=Math.ceil(race.count);race.count-=dt;const now=Math.ceil(race.count);
  if(now!==before&&now>0)tone(520,520,.15,.08);
  TS.lights.forEach((l,i)=>l.material.color.setHex(race.count<=0?0x30ff60:race.count<3.2-i?0xff2a20:0x330000)); // Ampel: rot, rot, rot – grün
  $('bBig').textContent=race.count>0?String(Math.max(1,now)):'';
  if(race.count<=0){race.phase='race';race.raceT=0;for(const c of cars){c.lapStart=0;c.sNear=c.sNear||T.L-6*T.ds}tone(880,880,.4,.1);$('bBig').textContent='Los!';setTimeout(()=>{if($('bBig').textContent==='Los!')$('bBig').textContent=''},900)}
 }
 if(race.phase==='race'){race.raceT+=dt;
  // Spur für den Geist mitschreiben (10-mal je Sekunde)
  if(!race.multi&&!race.client&&race.rec.length<race.raceT*GHOST_HZ){const c=cars[0];race.rec.push([c.pos.x,c.pos.z,c.pos.y,c.yaw])}}
 for(const c of cars){
  const stop={steer:0,gas:false,brake:true,hand:false,park:true};
  if(c.remote){remoteStep(c,dt);continue}
  const inp=race.phase!=='race'||c.done!=null?stop:solo||c.input;
  let res;for(let k=0;k<2;k++)res=physics(c,dt/2,inp);
  c.res=res;lapLogic(c,res.q);
 }
 if(cars.length>1)bump();
 // Reihenfolge: Fertige nach Zielzeit, dann nach Fortschritt
 race.order=cars.slice().sort((a,b)=>(a.done!=null||b.done!=null)?((a.done??1e9)-(b.done??1e9)):b.progress-a.progress);
 if(race.multi&&race.phase==='race'){
  // Sieger: der erste, der eine Zielzeit meldet
  if(race.winT==null){const w=cars.filter(c=>c.done!=null).sort((a,b)=>a.done-b.done)[0];if(w){race.winT=race.raceT;msg(`${w.name} gewinnt!`,4);tone(660,990,.2,.1);tone(990,1320,.4,.1,.2);for(const c of cars)if(c!==w)tellPlayer(c,{t:'race',msg:`${w.name} gewinnt! Fahr ins Ziel.`})}}
  const all=cars.every(c=>c.done!=null);if(all||(race.winT!=null&&race.raceT-race.winT>AFTER_WIN))finishMulti();
  // alle halbe Sekunde jedem Handy Platz, Runde, Tor und Tempo schicken
  if(Math.floor(race.t*2)!==Math.floor((race.t-dt)*2))race.order.forEach((c,i)=>tellPlayer(c,{t:'race',place:i+1,of:cars.length,lap:Math.min(LAPS,c.lap+1),laps:LAPS,gate:c.next,kmh:Math.round(Math.abs(c.res.vf)*3.6),done:c.done!=null}));
 }
 // Handy: eigene Lage an den Bildschirm (15-mal je Sekunde), Anzeige am Handy (4-mal je Sekunde)
 if(race.client){const c=me(),tick=n=>Math.floor(race.t*n)!==Math.floor((race.t-dt)*n);
  if(tick(15))hooks.send({t:'car',l:stateOf(c),lap:c.lap,next:c.next,prog:Math.round(c.progress),pen:c.penalty,done:c.done,laps:c.laps.map(t=>Math.round(t*100)/100)});
  if(tick(4))hooks.update({t:'race',lap:Math.min(LAPS,c.lap+1),laps:LAPS,kmh:Math.round(Math.abs(c.res.vf)*3.6)})}
 // Bildschirm: Lage aller Buggys an alle Handys (10-mal je Sekunde)
 if(race.multi&&Math.floor(race.t*10)!==Math.floor((race.t-dt)*10))hooks.broadcast?.({t:'cars',l:cars.map(stateOf)});
 if(Math.floor(race.t*4)!==Math.floor((race.t-dt)*4))standings();
 for(const c of cars)pose(c,dt);
 showGhost();
 // Staub
 for(const d of dust){if(!d.s.visible)continue;d.life-=dt*.8;if(d.life<=0){d.s.visible=false;continue}d.v.y-=G*dt;d.s.position.addScaledVector(d.v,dt);const gy=T.height(d.s.position.x,d.s.position.z);if(d.s.position.y<gy){d.s.position.y=gy;d.v.multiplyScalar(.3)}
  d.s.material.opacity=.5*d.life;d.s.scale.setScalar(.6+(1-d.life)*2.4)}
 TS.tick(sec);
 const cc=camCar();buggySound(Math.abs(cc.res.vf),(race.multi?cc.tgt?.vf>0:solo?.gas)?1:0,false,cc.air);
 camera(dt,sec);
 followSun(cc.pos);
 hud();
}
// Lage und Bewegung eines Buggys im Bild
function pose(c,dt){
 const fwd=new THREE.Vector3(Math.sin(c.yaw),0,-Math.cos(c.yaw)),right=new THREE.Vector3(Math.cos(c.yaw),0,Math.sin(c.yaw));
 let tp=c.pitch,tr=0;
 if(c.fall&&!c.air&&!c.loop){c.fall=false;say(c,'Zu langsam für den Looping! Mindestens 65 km/h, also Anlauf nehmen.',3);if(!race.multi)tone(200,80,.4,.1);
  setTimeout(()=>{if(race.on&&race.phase==='race'&&c.done==null){placeAt(c,T.iL-45,-LOOP.shift/2);c.penalty+=PENALTY}},1300)}
 if(c.loop){}else if(!c.air){const H=(f,r)=>T.height(c.pos.x+fwd.x*f+right.x*r,c.pos.z+fwd.z*f+right.z*r);tp=Math.atan((H(1.25,0)-H(-1.25,0))/2.5);tr=Math.atan((H(0,1)-H(0,-1))/2)}
 else tp=Math.max(-.5,Math.min(.5,Math.atan2(c.vy,Math.max(4,Math.abs(c.res.vf)))*.6));
 if(!c.loop){if(c.pitch>Math.PI)c.pitch-=Math.PI*2;c.pitch+=(tp-c.pitch)*Math.min(1,dt*(c.air?1.5:10))}c.roll+=(tr-c.roll)*Math.min(1,dt*10);
 c.suspV+=(-c.susp*60-c.suspV*7)*dt;c.susp+=c.suspV*dt;
 const m=c.m;m.car.visible=true;m.car.position.copy(c.pos);m.car.rotation.set(0,0,0);m.car.rotateY(-c.yaw-Math.PI/2);m.car.rotateZ(-c.pitch);m.car.rotateX(c.roll);
 m.chassis.position.y=Math.max(-.25,Math.min(.25,c.susp))+(c.air?-.08:0);
 for(const w of m.wheels){w.spin.rotation.z+=c.res.vf*dt/.5;if(w.front)w.s.rotation.y=-c.steer*.5;w.s.position.y=.5+(c.air?-.12:0)}
 m.wheelG.rotation.x=c.steer*1.2;seat(m.A,c.steer);
}
function hud(){
 const b=best(),c=me();
 if(race.multi){const cc=camCar(),i=race.order.indexOf(cc);
  $('bHud').innerHTML=`<span>Zeit <b>${fmt(race.phase==='count'?0:race.raceT)}</b></span><span>${LAPS} Runden</span>`+(dir.label?`<span>Kamera <b>${dir.label}</b></span>`:'');
  $('bSpeed').textContent=`${cc.name} · P${i+1} · ${Math.round(Math.abs(cc.res.vf)*3.6)} km/h`;return}
 const lapT=race.phase==='race'?race.raceT-c.lapStart:null;
 $('bHud').innerHTML=`<span>Runde <b>${Math.min(LAPS,c.lap+1)}/${LAPS}</b></span><span>Zeit <b>${fmt(race.phase==='count'?0:race.raceT+c.penalty)}</b></span>`+
  `<span>Runde <b>${fmt(lapT)}</b></span><span>Tor <b>${c.next<=TS.gates.length?c.next:'Ziel'}</b></span>`+(b.total?`<span>Bestzeit <b>${fmt(b.total)}</b></span>`:'');
 $('bSpeed').textContent=Math.round(Math.abs(c.res.vf)*3.6)+' km/h';
}

// ---------- Kamera ----------
// Allein: Verfolger, Fahrer, Hoch (Taste C). Mit mehreren: Regie (wechselt selbst) oder fest eine Einstellung.
const CAMS={verfolger:'Verfolger',fahrer:'Fahrer',hoch:'Hoch'},CAMS_MULTI={regie:'Regie',fuehrung:'Führender',heli:'Hubschrauber',fahrer:'Fahrersicht'};
let camMode=(()=>{try{return CAMS[localStorage.golfBuggyCam]?localStorage.golfBuggyCam:'verfolger'}catch(e){return'verfolger'}})(),camMulti='regie';
const camSt={pos:new THREE.Vector3(),look:new THREE.Vector3(),shot:'',uy:0,up:0,zoom:1,fov0:null};
// Regie: Einstellungen nacheinander, je einige Sekunden; Looping, Sprung und Ziel haben Vorrang
const dir={t:0,i:0,car:null,label:'',shots:[['fuehrung',8],['heli',7],['fahrer',6],['jagd',7]]};
function setCam(m,say=true){
 if(race.multi){camMulti=m;$('bCam').textContent='🎥 '+CAMS_MULTI[m];if(say)msg('Kamera: '+CAMS_MULTI[m],1.5);return}
 camMode=m;try{localStorage.golfBuggyCam=m}catch(e){}$('bCam').textContent='🎥 '+CAMS[m];if(say)msg('Kamera: '+CAMS[m],1.5)}
export const nextBuggyCam=()=>nextCam();
function nextCam(){if(race.multi){const o=Object.keys(CAMS_MULTI);return setCam(o[(o.indexOf(camMulti)+1)%o.length])}const o=Object.keys(CAMS);setCam(o[(o.indexOf(camMode)+1)%o.length])}
function camCar(){return race.multi?(dir.car&&cars.includes(dir.car)?dir.car:race.order[0]||cars[0]):me()}
function director(dt){
 dir.t+=dt;const lead=race.order[0];
 // Vorrang: wer im Looping ist oder gerade hoch springt; im Ziel der Sieger
 const loopCar=cars.find(c=>c.loop||c.fall),air=cars.find(c=>c.air&&c.pos.y-T.height(c.pos.x,c.pos.z)>3);
 if(race.phase==='done'){dir.car=race.order[0];dir.label='Sieger';return'sieger'}
 if(race.phase==='count'||race.phase==='wait'){dir.car=lead;dir.label='Start';return'start'}
 if(camMulti!=='regie'){dir.car=camMulti==='fahrer'&&dir.car?dir.car:lead;dir.label=CAMS_MULTI[camMulti];return camMulti==='fuehrung'?'verfolger':camMulti}
 if(loopCar){dir.car=loopCar;dir.label=`Looping – ${loopCar.name}`;return'looping'}
 if(air&&dir.shot!=='heli'){dir.car=air;dir.label=`Sprung – ${air.name}`;return'verfolger'}
 let [shot,len]=dir.shots[dir.i%dir.shots.length];
 if(dir.t>len){dir.t=0;dir.i++;[shot,len]=dir.shots[dir.i%dir.shots.length];
  // Fahrersicht und Jagd: ein Fahrer aus dem Feld, nicht immer der Führende
  dir.car=shot==='fuehrung'||shot==='heli'?lead:race.order[Math.min(race.order.length-1,1+Math.floor(Math.random()*Math.max(1,race.order.length-1)))]||lead}
 if(shot==='fuehrung')dir.car=lead;
 dir.shot=shot;dir.label={fuehrung:`Führender – ${lead.name}`,heli:'Hubschrauber',fahrer:`Fahrersicht – ${dir.car?.name||''}`,jagd:`Verfolger – ${dir.car?.name||''}`}[shot];
 return shot==='fuehrung'||shot==='jagd'?'verfolger':shot;
}
{const el=$('view'),pts=new Map();let pinch=0;
 el.addEventListener('pointerdown',e=>{if(!race.on||e.target.closest('button'))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY})});
 addEventListener('pointerup',e=>{pts.delete(e.pointerId);pinch=0});addEventListener('pointercancel',e=>{pts.delete(e.pointerId);pinch=0});
 addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p||!race.on)return;
  if(pts.size===2){const [a,b]=[...pts.values()];p.x=e.clientX;p.y=e.clientY;const d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)camSt.zoom=Math.max(.4,Math.min(3,camSt.zoom*pinch/d));pinch=d;return}
  camSt.uy-=(e.clientX-p.x)*.006;camSt.up=Math.max(-.4,Math.min(1.2,camSt.up+(e.clientY-p.y)*.004));p.x=e.clientX;p.y=e.clientY});
 el.addEventListener('wheel',e=>{if(!race.on)return;e.preventDefault();camSt.zoom=Math.max(.4,Math.min(3,camSt.zoom*Math.pow(1.0012,e.deltaY)))},{passive:false});
 el.addEventListener('dblclick',()=>{if(race.on){camSt.uy=camSt.up=0;camSt.zoom=1}});
}
function camera(dt,sec){
 camSt.fov0??=cam.fov;
 let shot=race.multi?director(dt):camMode;const c=camCar();
 if(!race.multi&&(c.loop||c.fall))shot='looping';
 if(!race.multi&&(race.phase==='count'||race.phase==='wait'))shot='start';
 const p=c.pos,fwd=new THREE.Vector3(Math.sin(c.yaw),0,-Math.cos(c.yaw)),right=new THREE.Vector3(Math.cos(c.yaw),0,Math.sin(c.yaw)),vf=c.res.vf;
 const want=new THREE.Vector3(),look=new THREE.Vector3();let fov=60,k=1-Math.pow(.9,dt*60);
 if(shot==='looping'){const top=T.loopPoint(Math.PI),nx=-T.TZ[T.iL],nz=T.TX[T.iL];want.set(top.x-nx*30,T.HS[T.iL]+LOOP.R*.8,top.z-nz*30);look.copy(p);fov=55}
 else if(shot==='start'){
  if(race.multi){const mid=new THREE.Vector3();cars.forEach(c2=>mid.add(c2.pos));mid.divideScalar(cars.length);want.copy(mid).addScaledVector(fwd,14-race.count*2).addScaledVector(right,9).addScaledVector(UP,4);look.copy(mid).addScaledVector(UP,1)}
  else{want.copy(p).addScaledVector(fwd,9-race.count*1.5).addScaledVector(right,5).addScaledVector(UP,2);look.copy(p).addScaledVector(UP,1)}}
 else if(shot==='heli'){
  // über dem Feld: Mitte aller Buggys, so hoch, dass alle (bis 150 m auseinander) zu sehen sind
  const box=new THREE.Box3();for(const c2 of cars)box.expandByPoint(c2.pos);const mid=box.getCenter(new THREE.Vector3()),span=Math.min(150,box.getSize(new THREE.Vector3()).length());
  const h=28+span*.7,a=sec*.05;want.set(mid.x+Math.cos(a)*h*.6,mid.y+h,mid.z+Math.sin(a)*h*.6);look.copy(mid);fov=55;k=1-Math.pow(.97,dt*60)}
 else if(shot==='sieger'){const a=sec*.25;want.copy(p).add(new THREE.Vector3(Math.cos(a)*9,3.5,Math.sin(a)*9));look.copy(p).addScaledVector(UP,1.2);fov=50}
 else if(shot==='fahrer'){want.copy(p).addScaledVector(fwd,.1).addScaledVector(UP,2.1+c.m.chassis.position.y);look.copy(p).addScaledVector(fwd,20).addScaledVector(UP,1.2);fov=72;k=1}
 else{const back=shot==='hoch'?14:7.5,up=shot==='hoch'?8:2.8;const d=c.vel.lengthSq()>4&&vf>2?c.vel.clone().setY(0).normalize().lerp(fwd,.5).normalize():fwd;
  want.copy(p).addScaledVector(d,-back).addScaledVector(UP,up);look.copy(p).addScaledVector(fwd,shot==='hoch'?8:5).addScaledVector(UP,1);fov=60+Math.min(14,Math.abs(vf)*.5)}
 const free=!race.multi&&shot!=='fahrer'&&shot!=='looping';
 if(free&&(camSt.uy||camSt.up||camSt.zoom!==1)){const off=want.clone().sub(p);off.applyAxisAngle(UP,camSt.uy);
  const h=Math.hypot(off.x,off.z)||1,L=off.length()*camSt.zoom,a=Math.max(-.1,Math.min(1.45,Math.atan2(off.y,h)+camSt.up));off.set(off.x/h*Math.cos(a)*L,Math.sin(a)*L,off.z/h*Math.cos(a)*L);want.copy(p).add(off)}
 // Schnitt beim Wechsel der Einstellung oder des gezeigten Fahrers, sonst weich nachführen
 const key=shot+'|'+(shot==='heli'?'':c.id);
 if(key!==camSt.shot&&(camSt.shot===''||race.multi||shot==='fahrer'||camSt.shot.startsWith('fahrer')||shot==='looping')){camSt.pos.copy(want);camSt.look.copy(look)}camSt.shot=key;
 camSt.pos.lerp(want,k);camSt.look.lerp(look,Math.min(1,k*1.5));
 cam.position.copy(camSt.pos);cam.position.y=Math.max(cam.position.y,T.height(cam.position.x,cam.position.z)+.6);cam.lookAt(camSt.look);
 cam.fov+=(fov-cam.fov)*Math.min(1,dt*3);cam.updateProjectionMatrix();
 for(const c2 of cars)c2.m.A.astro.visible=!(shot==='fahrer'&&c2===c);
}
