// Spielmodus „Mondlandung“ (Lunar Lander): Der Astronaut springt aus der Raumkapsel, das Golfbag auf dem Rücken
// wird zur Rakete. Mit Neigen und Schub soll er sanft auf dem Landeplatz des Golfclubs GC Luna 1 aufsetzen (an der Stelle
// des Grüns von Loch 1 der Mondbasis, siehe world/lunabase.js). Wer gegen eine Station fliegt, macht eine Bruchlandung.
//
// Physik: Mondschwerkraft 1,62 m/s², Schub bis 6 m/s² entlang der Körperachse (gut das 3,7-Fache der Mondschwere: senkrecht bremst er mit 4,4 m/s²), begrenzter Treibstoff.
// Gültige Landung: Sinken bis 3 m/s, seitlich bis 2,5 m/s, höchstens 22° Neigung. Sonst purzelt er in den Staub.
// Nach der Landung geht er in den Telemark (wie ein Skispringer) und winkt dann.
// Wertung: Nähe zum Ziel, übriger Treibstoff, Weichheit. Bestwert bleibt auf dem Gerät (localStorage golfLander).
//
// Steuerung: W/S bzw. Pfeil hoch/runter kippen nach vorn/hinten, A/D bzw. Pfeil links/rechts drehen um die Hochachse,
// Q/E kippen zur Seite, Leertaste gibt Schub, C wechselt die Kamera. Kamera frei: mit Maus oder Finger ziehen dreht sie
// um den Astronauten, Mausrad bzw. zwei Finger zoomen, Doppelklick stellt sie zurück. Am Bildschirm Steuerkreuz
// (▲▼ kippen, ↺↻ drehen, ⇠⇢ seitlich), Schubknopf und Kameraknopf.
// Kameras: Verfolger (schwingt beim Neigen mit), Seite, Helm (durchs Visier), Landeplatz (vom Boden aus) und
// Automatisch (wechselt je nach Flugphase). Die Wahl bleibt auf dem Gerät (localStorage golfLanderCam).
// Auf Handy und Tablet kann man stattdessen das Gerät neigen („Neigen mit dem Gerät“).
// Am Bildschirm mit Handys (net.js, ui/pilot.js): ein Handy ist die Steuerung (Kippen, Drehen, Schub, Kamera), reihum nach
// jedem Versuch. Der Bildschirm rechnet und schickt die Fluglage an die Handys ({t:'lander',…}).
import * as THREE from 'three';
import {$} from './util.js';
import {S} from './state.js';
import {scene,cam,mesh,followSun} from './scene.js';
import {golfer} from './golfer.js';
import {hole} from './courses/index.js';
import {buildWorld} from './world/index.js';
import {show} from './ui/screens.js';
import {spaceSound} from './audio.js';
import {buildLunaBase} from './world/lunabase.js';
import {makeAstronaut} from './world/astronaut.js';
import {showBoard} from './ui/board.js';
import {topLander,submitLander} from './online.js';
import {pin as flagPin} from './world/scenery.js';
let base=null;const gnd=(x,z)=>base?base.ground(x,z):hole.height(x,z);

const G=1.62,THRUST=6,FUEL=100,BURN=3.6,MAX_TILT=.6; // MAX_TILT in rad (gut 34°)
const SAFE={vy:3,vh:2.5,tilt:22},RCS_BURN=.5; // Steuerdüsen: Treibstoff je Sekunde bei vollem Stoß (%)
const TURN=1.1; // Drehen um die Hochachse, rad/s

// ---------- Astronaut mit Golfbag-Rakete (world/astronaut.js) ----------
const {astro,body,head,arms,legs,pack,flame,core,rcs,pose0}=makeAstronaut();astro.visible=false;scene.add(astro);
const P=(geo,c,x,y,z,par,o)=>{const m=mesh(geo,c,x,y,z);if(o)Object.assign(m.material,o);par.add(m);return m};
// Schatten-Fleck, Landeplatz, Kapsel
const blob=new THREE.Mesh(new THREE.CircleGeometry(.8,20),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.45,depthWrite:false}));blob.rotation.x=-Math.PI/2;blob.visible=false;scene.add(blob);
const pad=new THREE.Group();pad.visible=false;scene.add(pad);
for(const [r,w,c] of[[6,.35,0xffd24a],[3,.25,0xffffff],[.6,.6,0xe8503a]]){const m=new THREE.Mesh(new THREE.RingGeometry(r-w,r,40),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.9,depthWrite:false}));m.rotation.x=-Math.PI/2;pad.add(m)}
const dust=new THREE.Mesh(new THREE.RingGeometry(.5,3,24),new THREE.MeshBasicMaterial({color:0xcfd1d6,transparent:true,opacity:0,depthWrite:false}));dust.rotation.x=-Math.PI/2;scene.add(dust);
// ---------- Raumfähre für den Anflug ----------
// Liegende Röhre mit runder Nase (Blick nach -x wie der Astronaut), Cockpitfenster, roter Ring, zwei Triebwerke an den
// Seiten, hinten offen mit heruntergeklappter Rampe; innen dunkel mit Licht. Der Astronaut steht an der Öffnung.
const pod=new THREE.Group();pod.visible=false;scene.add(pod);
const podFlames=[];
{const W=0xdfe2e7,hull=P(new THREE.CylinderGeometry(1.5,1.5,6,24,1,true),W,0,0,0,pod);hull.rotation.z=Math.PI/2;
 const inner=P(new THREE.CylinderGeometry(1.46,1.46,6,24,1,true),0x2a2e36,0,0,0,pod,{side:THREE.BackSide});inner.rotation.z=Math.PI/2;
 const nose=P(new THREE.SphereGeometry(1.5,24,12,0,Math.PI*2,0,Math.PI/2),W,-3,0,0,pod);nose.rotation.z=Math.PI/2;
 P(new THREE.BoxGeometry(5.6,.1,2.4),0x4a4e56,.2,-1.05,0,pod);                                                  // Boden
 const lamp=P(new THREE.BoxGeometry(3,.06,.4),0xfff3c8,.5,1.38,0,pod);lamp.material.emissive.setHex(0xfff0b0);lamp.castShadow=false;
 for(const z of[-1,1]){const w=P(new THREE.BoxGeometry(1.3,.55,.1),0x1a2a3a,-2.3,.55,z*1.47,pod);w.material.emissive.setHex(0x0b2a40);w.rotation.x=z*.35} // Cockpitfenster
 const ring=P(new THREE.TorusGeometry(1.52,.09,6,28),0xc8302a,-1.2,0,0,pod);ring.rotation.y=Math.PI/2;
 const rim=P(new THREE.TorusGeometry(1.5,.12,6,28),0x8a8f98,3,0,0,pod);rim.rotation.y=Math.PI/2;
 const ramp=P(new THREE.BoxGeometry(1.8,.1,2),0x8a8f98,3.75,-1.6,0,pod);ramp.rotation.z=-.75;                  // Rampe hinten
 for(const z of[-1,1]){const e=P(new THREE.CylinderGeometry(.45,.45,2.8,12),0xb9bcc2,1.2,-.3,z*1.85,pod);e.rotation.z=Math.PI/2;
  const bell=P(new THREE.CylinderGeometry(.32,.5,.6,12,1,true),0x55575c,2.9,-.3,z*1.85,pod,{side:THREE.DoubleSide});bell.rotation.z=Math.PI/2;
  P(new THREE.BoxGeometry(1.2,.12,.6),0x8a8f98,1.2,-.3,z*1.5,pod);
  const f=new THREE.Mesh(new THREE.ConeGeometry(.3,1.8,12,1,true),new THREE.MeshBasicMaterial({color:0x6fb0ff,transparent:true,opacity:.6,depthWrite:false,blending:THREE.AdditiveBlending}));
  f.rotation.z=-Math.PI/2;f.position.set(4.5,-.3,z*1.85);pod.add(f);podFlames.push(f)}
}
const INTRO_DETACH=4.6,POD_SPEED=30; // Absprung nach so vielen Sekunden; Fahrt der Fähre (m/s)

// ---------- Zustand ----------
const st={on:false,phase:'',jumpAt:0,start:new THREE.Vector3(),pos:new THREE.Vector3(),vel:new THREE.Vector3(),tilt:{f:0,r:0},want:{f:0,r:0},thrust:0,fuel:FUEL,t:0,heading:0,spin:null,result:null};
const keys={};let touch={f:0,r:0,turn:0,thrust:false},orient=null,orientRef=null;
// Steuerung vom Handy: net = {pilot:{id,name,color}, send(m) an alle Handys, again() nächster Versuch, quit()}
let net=null,rin={f:0,r:0,turn:0,thrust:false,at:0},sentAt=0;
const best=()=>{try{return+localStorage.golfLander||0}catch(e){return 0}};

export const landerOn=()=>st.on;

export function startLander(opt={}){
 net=opt.net||null;rin={f:0,r:0,turn:0,thrust:false,at:0};document.documentElement.classList.toggle('lremote',!!net);
 buildWorld('mond',0);
 S.lander=true;st.on=true;document.documentElement.classList.add('lander');show(null);
 $('lander').hidden=false;$('lResult').hidden=true;$('lBoard').hidden=true;
 const pin=hole.pin,tee=hole.tee,dx=pin.x-tee.x,dz=pin.z-tee.z,L=Math.hypot(dx,dz);
 st.heading=Math.atan2(dx,-dz);
 const back=200+Math.random()*60,side=(Math.random()-.5)*80,fx=dx/L,fz=dz/L;
 st.pos.set(pin.x-fx*back-fz*side,0,pin.z-fz*back+fx*side);st.pos.y=hole.height(st.pos.x,st.pos.z)+110+Math.random()*30;
 st.vel.set(fx*(4+Math.random()*3),0,fz*(4+Math.random()*3));
 st.tilt={f:0,r:0};st.want={f:0,r:0};st.turn=0;st.wantTurn=0;st.rcs=0;st.thrust=0;st.fuel=FUEL;st.t=0;st.spin=null;st.result=null;st.empty=false;
 // Anflug: Die Fähre kommt im Mondorbit von hinten, über der Station springt der Astronaut hinten heraus
 st.start.copy(st.pos);st.phase='intro';st.jumpAt=INTRO_DETACH;pod.visible=true;
 // GC Luna 1 rund um das Ziel (einmal je Seitenaufruf gebaut), Fahne des Golflochs weg
 base??=buildLunaBase(pin,hole.height);if(!base.group.parent)scene.add(base.group);flagPin.visible=false;
 pad.position.set(pin.x,base.deckY+.06,pin.z);pad.visible=true;
 astro.visible=blob.visible=true;golfer.visible=false;
 an.landT=-1;an.lf=an.lfv=an.lr=an.lrv=an.bob=an.bobv=0;an.vf=0;an.vr=0;an.thr=0;pose0();
 camSt.shot='';camSt.fov0??=cam.fov;camSt.pos.set(st.pos.x-fx*14,st.pos.y+6,st.pos.z-fz*14);camSt.look.copy(st.pos);setCam(camMode,false);
 camSt.uy=0;camSt.up=0;camSt.zoom=1;
 msg('Anflug auf den GC Luna 1 … (Tippen oder Taste überspringt)',INTRO_DETACH);
 st.hello=net?`${net.pilot.name} fliegt! Handy kippen neigt den Astronauten, ↺ ↻ dreht, Schub hält er mit dem großen Knopf. Ziel: der gelbe Ring.`:matchMedia('(pointer:fine)').matches?'Willkommen beim GC Luna 1! W/S kippen, A/D drehen, Q/E seitlich, Leertaste Schub. Maus ziehen dreht die Kamera. Ziel: der gelbe Ring.':'Willkommen beim GC Luna 1! ▲▼ kippen, ↺↻ drehen, ⇠⇢ seitlich, Schub bremst. Wischen dreht die Kamera. Ziel: der gelbe Ring.';
}
export function stopLander(){
 st.on=false;S.lander=false;document.documentElement.classList.remove('lander');$('lander').hidden=true;
 astro.visible=blob.visible=pad.visible=pod.visible=false;dust.material.opacity=0;golfer.visible=true;$('lVisor').hidden=true;
 if(camSt.fov0){cam.fov=camSt.fov0;cam.updateProjectionMatrix()}
 spaceSound(0,0,true);
}
// Meldung oben; verschwindet nach ein paar Sekunden von selbst
let msgUntil=0;
const msg=(t,sec=6)=>{$('lMsg').textContent=t;msgUntil=performance.now()/1000+sec;net?.send({t:'lander',msg:t})};

// Eingabe vom Handy (nur vom Piloten; „Nochmal“ nach dem Ergebnis darf jeder)
export function landerPilot(id,m){
 if(!net||!st.on)return;
 if(m.again){if(!$('lResult').hidden)net.again();return}
 if(id!==net.pilot.id)return;
 if(m.skip)skipIntro();
 if(m.cam)nextCam();
 if(m.f!=null){rin={f:+m.f||0,r:+m.r||0,turn:+m.turn||0,thrust:!!m.thrust,at:performance.now()}}
}

// ---------- Eingabe ----------
addEventListener('keydown',e=>{if(!st.on)return;if(st.phase==='intro'){skipIntro();e.preventDefault();return}keys[e.code]=true;if(e.code==='KeyC'&&!e.repeat)nextCam();if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()});
addEventListener('keyup',e=>{keys[e.code]=false});
function bindHold(id,on,off){const b=$(id);b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);on()};b.onpointerup=b.onpointercancel=b.onpointerleave=off;b.oncontextmenu=e=>e.preventDefault()}
bindHold('lThrust',()=>touch.thrust=true,()=>touch.thrust=false);
for(const[id,k,v]of[['lUp','f',1],['lDown','f',-1],['lLeft','turn',-1],['lRight','turn',1],['lSL','r',-1],['lSR','r',1]])bindHold(id,()=>touch[k]=v,()=>{if(touch[k]===v)touch[k]=0});
$('lTiltDev').onclick=async()=>{
 try{if(window.DeviceOrientationEvent?.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted')return msg('Neigungssensor abgelehnt. Das Steuerkreuz geht weiterhin.')}catch(e){return msg('Neigungssensor ist hier gesperrt.')}
 orientRef=null;addEventListener('deviceorientation',e=>{if(e.beta==null)return;if(!orientRef)orientRef={b:e.beta,g:e.gamma};orient={b:e.beta-orientRef.b,g:e.gamma-orientRef.g}});
 msg('Neigen mit dem Gerät: so halten wie jetzt = gerade. Nach vorn kippen fliegt vorwärts.');$('lTiltDev').hidden=true;
};
$('lAgain').onclick=()=>net?net.again():startLander();
$('lCam').onclick=()=>nextCam();
const quit=()=>{net?.quit();setTimeout(()=>location.replace(location.pathname),net?300:0)};
$('lMenu').onclick=quit;
$('lQuit').onclick=quit;

function input(){
 // Handy: ohne Nachricht seit einer Sekunde (Verbindung hakt) alles loslassen
 if(net&&performance.now()-rin.at>1000)rin={f:0,r:0,turn:0,thrust:false,at:rin.at};
 let f=net?rin.f:touch.f,r=net?rin.r:touch.r,turn=net?rin.turn:touch.turn;
 if(keys.ArrowUp||keys.KeyW)f=1;if(keys.ArrowDown||keys.KeyS)f=-1;if(keys.KeyQ)r=-1;if(keys.KeyE)r=1;if(keys.ArrowLeft||keys.KeyA)turn=-1;if(keys.ArrowRight||keys.KeyD)turn=1;
 st.wantTurn=turn;
 // Gerät: 25° Kippen = voller Ausschlag; vorn/hinten am Querformat-Tablet über gamma, sonst beta
 if(orient&&!f&&!r){const land=Math.abs(screen.orientation?.angle||0)===90,fb=land?-orient.g:-orient.b,lr=land?orient.b*(screen.orientation.angle===90?1:-1):orient.g;
  f=Math.max(-1,Math.min(1,fb/25));r=Math.max(-1,Math.min(1,lr/25))}
 st.want.f=f*MAX_TILT;st.want.r=r*MAX_TILT;
 return touch.thrust||rin.thrust||keys.Space;
}

// Anflug überspringen: gleich zum Absprung
function skipIntro(){if(st.phase==='intro'&&st.t<INTRO_DETACH-.3)st.t=INTRO_DETACH-.3}
$('lander').addEventListener('pointerdown',e=>{if(!e.target.closest('button'))skipIntro()});
$('view').addEventListener('pointerdown',()=>skipIntro());
// Fähre und Astronaut im Anflug; nach dem Absprung fliegt die Fähre steigend davon
function podAt(t,F){
 const dt=t-INTRO_DETACH,p=st.start.clone().addScaledVector(F,POD_SPEED*dt+(dt>0?dt*dt*6:0));
 p.y+=.6+(dt>0?dt*dt*2.2:Math.sin(t*1.3)*.4);
 pod.rotation.set(0,0,0);pod.rotateY(-st.heading-Math.PI/2);if(dt>0)pod.rotateZ(-Math.min(.45,dt*.2));
 pod.position.copy(p);pod.visible=dt<12;
 const fl=dt>0?1:.55;for(const f of podFlames){f.scale.set(1,fl*(.85+.3*Math.random()),1);f.position.x=3.2+.9*fl}
 return p;
}
function introCam(t,F,Rt,p){
 const ap=astro.position,want=new THREE.Vector3(),look=new THREE.Vector3(),g=x=>hole.height(x.x,x.z);
 if(t<2.4){want.copy(p).addScaledVector(F,22-4*t).addScaledVector(Rt,30).addScaledVector(UP,-9);look.copy(p)}                     // Totale von schräg vorn unten, schwenkt mit
 else if(t<INTRO_DETACH+.15){want.copy(p).addScaledVector(F,-11).addScaledVector(Rt,4.5).addScaledVector(UP,3);look.copy(p).addScaledVector(F,1.5).addScaledVector(UP,-.5)} // hinten oben: Blick in die offene Fähre
 else{want.copy(ap).addScaledVector(F,-8).addScaledVector(Rt,2.5).addScaledVector(UP,2.2);look.copy(ap).lerp(p,.35)}           // hinter dem Astronauten, die Fähre fliegt davon
 const k=t<.05?1:1-Math.pow(.9,60/60);camSt.pos.lerp(want,t<2.45&&t>2.35?1:k);camSt.look.lerp(look,k);
 cam.position.copy(camSt.pos);cam.lookAt(camSt.look);cam.fov+=(55-cam.fov)*.1;cam.updateProjectionMatrix();camSt.shot='verfolger';
}

// ---------- Pro Bild ----------
export function landerTick(dt,sec){
 if(!st.on)return;
 st.t+=dt;
 if(msgUntil&&sec>msgUntil){msgUntil=0;$('lMsg').textContent=''}
 // Fluglage an die Handys (5-mal je Sekunde)
 if(net&&sec-sentAt>.2){sentAt=sec;const g0=gnd(st.pos.x,st.pos.z);
  net.send({t:'lander',phase:st.phase,alt:Math.round(Math.max(0,st.pos.y-g0)),vy:+(-st.vel.y).toFixed(1),vh:+Math.hypot(st.vel.x,st.vel.z).toFixed(1),
   tilt:Math.round(Math.hypot(st.tilt.f,st.tilt.r)*180/Math.PI),dist:Math.round(Math.hypot(st.pos.x-hole.pin.x,st.pos.z-hole.pin.z)),fuel:Math.round(st.fuel),safe:SAFE})}
 const F=new THREE.Vector3(Math.sin(st.heading),0,-Math.cos(st.heading)),Rt=new THREE.Vector3(Math.cos(st.heading),0,Math.sin(st.heading));
 const ground=gnd(st.pos.x,st.pos.z),alt=st.pos.y-ground;
 base?.tick(sec);
 let podP=null;
 if(st.t<INTRO_DETACH+12&&pod.visible)podP=podAt(st.t,F);
 if(st.phase==='intro'){
  // in der Fähre: hinten an der Öffnung stehen, kurz vor dem Absprung in die Hocke, dann rückwärts hinaus
  st.pos.copy(pod.localToWorld(new THREE.Vector3(2.1,-1.0,0)));st.vel.copy(F).multiplyScalar(POD_SPEED);
  if(st.t>=INTRO_DETACH){st.phase='jump';st.jumpAt=st.t;st.vel.copy(F).multiplyScalar(5).addScaledVector(UP,1.2);msg(st.hello,8)}
 }
 if(st.phase==='jump'||st.phase==='fly'){
  if(st.phase==='jump'&&st.t-st.jumpAt>1.2){st.phase='fly'}
  const burn=input()&&st.fuel>0&&st.phase==='fly';
  st.thrust+=((burn?1:0)-st.thrust)*Math.min(1,dt*8);
  // Drehen um die Hochachse (weich an- und auslaufend)
  // Drehen geht nur mit den Steuerdüsen (Treibstoff); ohne Treibstoff dreht er sich mit gleichem Schwung weiter
  const torque=st.fuel>0?(st.wantTurn-st.turn)*Math.min(1,dt*4):0;st.turn+=torque;st.heading+=st.turn*TURN*dt;
  st.rcs=Math.min(1,Math.abs(torque)/Math.max(dt,1e-3)*.6)*Math.sign(torque);st.fuel=Math.max(0,st.fuel-RCS_BURN*Math.abs(st.rcs)*dt);
  F.set(Math.sin(st.heading),0,-Math.cos(st.heading));Rt.set(Math.cos(st.heading),0,Math.sin(st.heading));
  // Neigung folgt der Eingabe mit etwas Trägheit
  st.tilt.f+=(st.want.f-st.tilt.f)*Math.min(1,dt*3);st.tilt.r+=(st.want.r-st.tilt.r)*Math.min(1,dt*3);
  const dir=new THREE.Vector3().addScaledVector(F,Math.sin(st.tilt.f)).addScaledVector(Rt,Math.sin(st.tilt.r)).add(new THREE.Vector3(0,Math.cos(st.tilt.f)*Math.cos(st.tilt.r),0)).normalize();
  st.vel.addScaledVector(dir,THRUST*st.thrust*dt);st.vel.y-=G*dt;
  st.fuel=Math.max(0,st.fuel-BURN*st.thrust*dt);
  st.pos.addScaledVector(st.vel,dt);
  const g2=gnd(st.pos.x,st.pos.z);
  const bump=base?.hit(st.pos.x,st.pos.y,st.pos.z);
  if(bump)crashInto(bump);else if(st.pos.y<=g2){st.pos.y=g2;touchdown()}
  if(st.fuel<=0&&st.phase==='fly'&&!st.empty){st.empty=true;msg('Treibstoff leer!',4)}
 }else if(st.phase==='crash'){
  // purzeln und im Staub liegen bleiben
  st.vel.y-=G*dt;st.pos.addScaledVector(st.vel,dt);const g2=gnd(st.pos.x,st.pos.z);
  if(st.pos.y<g2){st.pos.y=g2;st.vel.y=Math.abs(st.vel.y)*.35;st.vel.x*=.6;st.vel.z*=.6;st.spin.multiplyScalar(.6)}
  astro.rotation.x+=st.spin.x*dt;astro.rotation.z+=st.spin.z*dt;
  st.thrust=0;
 }else st.thrust=0;
 // Figur ausrichten: Blickrichtung = Flugrichtung zum Ziel, gekippt nach Eingabe
 if(st.phase!=='crash'){astro.rotation.set(0,0,0);astro.rotateY(-st.heading-Math.PI/2);astro.rotateZ(st.tilt.f);astro.rotateX(-st.tilt.r)}
 astro.position.copy(st.pos);
 animate(dt,sec,F,Rt);
 // Gasstöße der Steuerdüsen: torque > 0 dreht im Uhrzeigersinn (von oben): links nach hinten, rechts nach vorn
 const rq=st.phase==='fly'||st.phase==='jump'?st.rcs||0:0;
 for(const r of rcs){const on=rq*r.side*r.dir>.03;r.m.visible=on;if(on){const k=Math.min(1,Math.abs(rq))*(.8+.4*Math.random());r.m.scale.set(.7+k*.5,.4+k,.7+k*.5)}}
 spaceSound(Math.max(st.thrust,st.t<INTRO_DETACH?.45:.45*Math.exp(-(st.t-INTRO_DETACH)*.8)),Math.abs(rq));
 // Flamme flackert mit dem Schub
 const fl=st.thrust*(.85+.3*Math.sin(sec*55)+.15*Math.sin(sec*31));flame.scale.set(.6+fl*.6,Math.max(.01,fl*1.4),.6+fl*.6);flame.visible=core.visible=st.thrust>.02;core.scale.set(1,Math.max(.01,fl),1);
 // Schatten und Staub unter dem Astronauten
 const gy=gnd(st.pos.x,st.pos.z),a2=st.pos.y-gy;
 blob.position.set(st.pos.x,gy+.05,st.pos.z);blob.scale.setScalar(.6+Math.min(3,a2*.03));blob.material.opacity=Math.max(.1,.55-a2*.004);
 dust.position.set(st.pos.x,gy+.08,st.pos.z);dust.material.opacity=a2<12?st.thrust*(1-a2/12)*.5:0;dust.scale.setScalar(1+Math.sin(sec*9)*.1+(12-Math.min(12,a2))*.12);
 if(st.t<INTRO_DETACH+2.2&&podP)introCam(st.t,F,Rt,podP);else camera(dt,sec,F,Rt,gy,a2);
 followSun(st.pos);
 hud(a2,gy);
}

// ---------- Bewegungen der Figur ----------
// Beine hängen der Schwerkraft nach und schwingen bei Beschleunigung nach (gedämpfte Feder), paddeln leicht;
// Schubstoß lässt den Körper federn; Landung: in die Knie und winken; Bruchlandung: mit den Armen rudern.
const an={lf:0,lfv:0,lr:0,lrv:0,bob:0,bobv:0,vf:0,vr:0,thr:0,landT:-1};
function spring(x,v,target,k,d,dt){v+=((target-x)*k-v*d)*dt;return[x+v*dt,v]}
function animate(dt,sec,F,Rt){
 dt=Math.min(dt,.05);
 const vf=st.vel.dot(F),vr=st.vel.dot(Rt),af=(vf-an.vf)/Math.max(dt,1e-3),ar=(vr-an.vr)/Math.max(dt,1e-3);an.vf=vf;an.vr=vr;
 const flying=st.phase==='jump'||st.phase==='fly',crash=st.phase==='crash',landed=st.phase==='landed';
 // Beine: senkrecht zur Schwerkraft (gegen die Neigung), hinter der Beschleunigung her
 const tf=flying?-st.tilt.f*.85+Math.max(-.5,Math.min(.5,af*.09)):0,tr=flying?st.tilt.r*.85-Math.max(-.4,Math.min(.4,ar*.07)):0;
 [an.lf,an.lfv]=spring(an.lf,an.lfv,tf,26,3,dt);[an.lr,an.lrv]=spring(an.lr,an.lrv,tr,26,3,dt);
 // Federn beim Schubstoß
 if(st.thrust>an.thr+.02)an.bobv-=(st.thrust-an.thr)*1.6;an.thr=st.thrust;
 [an.bob,an.bobv]=spring(an.bob,an.bobv,-.04*st.thrust,60,7,dt);
 // Landung: kurz tief in die Knie, dann wieder hoch
 if(landed&&an.landT<0)an.landT=st.t;
 // Landung: Telemark wie beim Skispringen (linkes Bein vor, rechtes Knie tief nach hinten, Arme seitlich ausgebreitet),
 // dazu ein kurzes Einfedern beim Aufsetzen
 const lt=an.landT<0?0:st.t-an.landT,tm=landed?(t=>t*t*(3-2*t))(Math.min(1,lt*3.5)):0,dip=landed?Math.min(1,lt*20)*Math.exp(-lt*6)*.12:0;
 const TM={1:{hip:-.9,kn:1.3},[-1]:{hip:.2,kn:1.1}};
 body.position.y=an.bob-.2*tm-dip;
 for(const l of legs){
  const pad=flying?Math.sin(sec*1.8+l.side*1.3)*.12*(1-st.thrust*.6):0;
  const hz=an.lf+pad,kz=flying?.28+.22*st.thrust-pad*.8:crash?.5:.05;
  l.hip.rotation.z=hz+(TM[l.side].hip-hz)*tm;l.hip.rotation.x=an.lr+l.side*.06*(1-tm);
  l.kn.rotation.z=kz+(TM[l.side].kn-kz)*tm;
 }
 // Arme: Hände an den Griffen; beim Purzeln rudern sie, nach der Landung winkt die rechte Hand
 for(const a of arms){
  if(crash){a.sh.rotation.set(-a.side*(.4+.9*Math.abs(Math.sin(sec*8+a.side))),0,-.4+Math.sin(sec*11+a.side*2)*1.3);a.el.rotation.set(0,0,-.4-.6*Math.abs(Math.sin(sec*9)))}
  else if(landed&&a.side<0&&lt>1.8){a.sh.rotation.set(2.5,0,-.25);a.el.rotation.set(Math.sin(lt*7)*.5,0,-.35)} // seitlich hoch, winken
  else if(landed){a.sh.rotation.set(-a.side*1.25*tm-a.side*.32*(1-tm),0,-.42+.15*tm);a.el.rotation.set(0,0,-1.05+.85*tm)} // Telemark: Arme ausgebreitet
  else{a.sh.rotation.set(-a.side*.32,0,-.42+Math.sin(sec*2.1+a.side)*.03+an.bob*.8);a.el.rotation.set(0,0,-1.05)}
 }
 head.rotation.set(crash?Math.sin(sec*10)*.3:0,flying?Math.sin(sec*.45)*.25:0,flying?-st.tilt.f*.3:0);
}

// ---------- Kamera ----------
const CAMS={auto:'Automatisch',verfolger:'Verfolger',seite:'Seite',helm:'Helm',boden:'Landeplatz'},CAM_ORDER=Object.keys(CAMS);
let camMode=(()=>{try{return CAMS[localStorage.golfLanderCam]?localStorage.golfLanderCam:'auto'}catch(e){return'auto'}})();
const camSt={pos:new THREE.Vector3(),look:new THREE.Vector3(),roll:0,shot:'',orbit:0,fov0:null,uy:0,up:0,zoom:1};
// Freie Kamera: Ziehen dreht um den Astronauten (seitlich und hoch/runter), Rad bzw. zwei Finger zoomen, Doppelklick zurück
{const el=$('view'),pts=new Map();let pinch=0;
 el.addEventListener('pointerdown',e=>{if(!st.on||e.target.closest('button'))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY})});
 addEventListener('pointerup',e=>{pts.delete(e.pointerId);pinch=0});addEventListener('pointercancel',e=>{pts.delete(e.pointerId);pinch=0});
 addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p||!st.on)return;
  if(pts.size===2){const [a,b]=[...pts.values()];p.x=e.clientX;p.y=e.clientY;const d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)camSt.zoom=Math.max(.35,Math.min(3,camSt.zoom*pinch/d));pinch=d;return}
  camSt.uy-=(e.clientX-p.x)*.006;camSt.up=Math.max(-.6,Math.min(1.2,camSt.up+(e.clientY-p.y)*.004));p.x=e.clientX;p.y=e.clientY});
 el.addEventListener('wheel',e=>{if(!st.on)return;e.preventDefault();camSt.zoom=Math.max(.35,Math.min(3,camSt.zoom*Math.pow(1.0012,e.deltaY)))},{passive:false});
 el.addEventListener('dblclick',()=>{if(st.on){camSt.uy=camSt.up=0;camSt.zoom=1}});
}
function setCam(m,say=true){camMode=m;try{localStorage.golfLanderCam=m}catch(e){}$('lCam').textContent='🎥 '+CAMS[m];if(say)msg('Kamera: '+CAMS[m]+' (Taste C wechselt)',2.5)}
function nextCam(){setCam(CAM_ORDER[(CAM_ORDER.indexOf(camMode)+1)%CAM_ORDER.length])}
// Welche Einstellung der Automatik: Absprung von der Seite, im Flug Verfolger, nah am Boden tief von hinten,
// nach der Landung im Kreis herum, bei der Bruchlandung von der Seite
function autoShot(alt){
 if(st.phase==='landed')return'orbit';if(st.phase==='crash')return'seite';
 if(st.t-st.jumpAt<2.5)return'verfolger';return alt<16?'tief':'verfolger';
}
const tmp=new THREE.Vector3(),tmp2=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
function camera(dt,sec,F,Rt,gy,alt){
 let shot=camMode==='auto'?autoShot(alt):camMode;
 if(st.phase==='landed'&&camMode!=='auto'&&shot==='helm')shot='orbit';
 const pos=st.pos,fn=st.tilt.f/MAX_TILT,rn=st.tilt.r/MAX_TILT,speed=st.vel.length(),pin=hole.pin,py=gnd(pin.x,pin.z);
 const want=new THREE.Vector3(),look=new THREE.Vector3();let roll=0,fov=58,k=1-Math.pow(.93,dt*60);
 if(shot==='verfolger'){
  // schwingt beim Vorkippen seitlich und tiefer nach vorn, legt sich beim seitlichen Neigen in die Kurve
  const back=11-2.5*fn+Math.min(6,Math.hypot(st.vel.x,st.vel.z)*.25),side=2.5+3*fn-2.5*rn-st.turn*2,up=4.5-1.8*fn+1.2*Math.max(0,-fn);
  want.copy(pos).addScaledVector(F,-back).addScaledVector(Rt,side).addScaledVector(UP,up);
  look.copy(pos).addScaledVector(F,6+3*fn).addScaledVector(st.vel,.5).addScaledVector(UP,-2.5);
  roll=-st.tilt.r*.45;fov=58+Math.min(16,speed*1.1);
 }else if(shot==='tief'){
  // nah am Boden: tief hinter dem Astronauten, Blick zu ihm hoch und zum Landeplatz
  want.copy(pos).addScaledVector(F,-11).addScaledVector(Rt,3.5);want.y=Math.max(gy+1.6,Math.min(pos.y-1,gy+6));
  look.copy(pos).multiplyScalar(.65).addScaledVector(tmp.set(pin.x,py,pin.z),.35);roll=-st.tilt.r*.25;fov=60;
 }else if(shot==='seite'){
  want.copy(pos).addScaledVector(Rt,10).addScaledVector(F,-1.5).addScaledVector(UP,1.6);look.copy(pos).addScaledVector(F,2.5);fov=52;
 }else if(shot==='helm'){
  // durchs Visier: nach vorn und unten zum Landeplatz, neigt sich mit dem Körper
  head.getWorldPosition(want);want.addScaledVector(F,.4);
  tmp.copy(pos).addScaledVector(F,30).addScaledVector(UP,-18-fn*14).addScaledVector(Rt,rn*10);
  look.set(pin.x,py,pin.z).lerp(tmp,.55);roll=-st.tilt.r*.7;fov=72;k=1;
 }else if(shot==='boden'){
  // Kamera am Landeplatz, schaut zum Astronauten hoch und zoomt ihn heran
  want.set(pin.x,py,pin.z).addScaledVector(F,-9).addScaledVector(Rt,5);want.y=py+1.6;look.copy(pos).addScaledVector(UP,1);
  const d=want.distanceTo(pos);fov=Math.max(12,Math.min(65,2*Math.atan(7/d)*180/Math.PI));
 }else{ // orbit: nach der Landung langsam um ihn herum
  camSt.orbit+=dt*.3;want.copy(pos).addScaledVector(F,Math.cos(camSt.orbit)*-9).addScaledVector(Rt,Math.sin(camSt.orbit)*9).addScaledVector(UP,2.8);
  look.copy(pos).addScaledVector(UP,1.2);fov=55;
 }
 // freie Kamera: um den Astronauten gedreht und gezoomt (nicht im Helm)
 if(shot!=='helm'&&shot!=='boden'&&(camSt.uy||camSt.up||camSt.zoom!==1)){
  const off=want.clone().sub(pos);off.applyAxisAngle(UP,camSt.uy);
  const h=Math.hypot(off.x,off.z)||1,L=off.length()*camSt.zoom,a=Math.max(-.15,Math.min(1.45,Math.atan2(off.y,h)+camSt.up));
  off.set(off.x/h*Math.cos(a)*L,Math.sin(a)*L,off.z/h*Math.cos(a)*L);want.copy(pos).add(off);
  if(shot==='verfolger')look.lerp(pos,.5);
 }
 // Schnitt beim Wechsel der Einstellung (außer zwischen Verfolger und tief: dort gleitet sie)
 const soft=['verfolger','tief'].includes(shot)&&['verfolger','tief'].includes(camSt.shot);
 if(shot!==camSt.shot&&!soft){camSt.pos.copy(want);camSt.look.copy(look);camSt.roll=roll}
 camSt.shot=shot;
 camSt.pos.lerp(want,k);camSt.look.lerp(look,shot==='helm'?1:Math.min(1,k*1.6));camSt.roll+=(roll-camSt.roll)*Math.min(1,dt*4);
 cam.position.copy(camSt.pos);
 cam.position.y=Math.max(cam.position.y,hole.height(cam.position.x,cam.position.z)+.8);
 // Wackeln bei vollem Schub
 if(st.thrust>.05&&shot!=='boden'){const q=st.thrust*(shot==='helm'?.025:.06);cam.position.x+=(Math.random()-.5)*q;cam.position.y+=(Math.random()-.5)*q;cam.position.z+=(Math.random()-.5)*q}
 cam.lookAt(camSt.look);cam.rotateZ(camSt.roll);
 cam.fov+=(fov-cam.fov)*Math.min(1,dt*3);cam.updateProjectionMatrix();
 const helm=shot==='helm';astro.visible=!helm;$('lVisor').hidden=!helm;
 base?.fade(cam.position,tmp.copy(st.pos).addScaledVector(UP,1));
}

function hud(alt,gy){
 const vh=Math.hypot(st.vel.x,st.vel.z),vy=st.vel.y,dist=Math.hypot(st.pos.x-hole.pin.x,st.pos.z-hole.pin.z),tilt=Math.hypot(st.tilt.f,st.tilt.r)*180/Math.PI;
 const ok=(v,lim)=>v<=lim?'ok':'bad';
 $('lHud').innerHTML=`<span>Höhe <b>${Math.max(0,alt).toFixed(0)} m</b></span>`+
  `<span class="${ok(-vy,SAFE.vy)}">Sinken <b>${(-vy).toFixed(1)} m/s</b></span>`+
  `<span class="${ok(vh,SAFE.vh)}">Seitlich <b>${vh.toFixed(1)} m/s</b></span>`+
  `<span class="${ok(tilt,SAFE.tilt)}">Neigung <b>${tilt.toFixed(0)}°</b></span>`+
  `<span>Ziel <b>${dist.toFixed(0)} m</b></span>`;
 $('lFuel').style.width=st.fuel+'%';$('lFuel').classList.toggle('low',st.fuel<20);
}

// gegen eine Station geflogen: abprallen und purzeln
function crashInto(what){
 st.phase='crash';st.spin=new THREE.Vector3((Math.random()-.5)*8,0,3+Math.random()*4);st.vel.multiplyScalar(-.35);st.thrust=0;
 msg(`Rums! Gegen ${what} geflogen.`,3);
 setTimeout(()=>result('Bruchlandung',[`Der Astronaut ist gegen ${what} geflogen und purzelt in den Staub.`,'Die Bauten des GC Luna 1 sind Hindernisse: drumherum fliegen und mitten auf dem Landeplatz aufsetzen.']),1800);
}
function touchdown(){
 const vy=-st.vel.y,vh=Math.hypot(st.vel.x,st.vel.z),tilt=Math.hypot(st.tilt.f,st.tilt.r)*180/Math.PI,dist=Math.hypot(st.pos.x-hole.pin.x,st.pos.z-hole.pin.z);
 const soft=vy<=SAFE.vy&&vh<=SAFE.vh&&tilt<=SAFE.tilt;
 if(soft){
  st.phase='landed';st.vel.set(0,0,0);st.thrust=0;st.tilt={f:0,r:0};st.want={f:0,r:0};
  const precision=Math.max(0,600-dist*20),fuel=Math.round(st.fuel*4),soft2=Math.round((SAFE.vy-vy)/SAFE.vy*200),score=Math.round(precision)+fuel+soft2;
  const rec=score>best();if(rec)try{localStorage.golfLander=score}catch(e){}
  result(dist<6?'Punktlandung!':'Gelandet!',[`Abstand zum Ziel ${dist.toFixed(1)} m`,`Aufsetzen ${vy.toFixed(1)} m/s`,`Treibstoff übrig ${Math.round(st.fuel)} %`,`Punkte ${score}${rec?' – neuer Rekord!':` (Rekord ${best()})`}`]);
  // Online-Bestenliste: Punkte eintragen (Name wie beim Mitspielen)
  const e={score,dist:Math.round(dist*10)/10,vy:Math.round(vy*100)/100,fuel:Math.round(st.fuel)};
  showBoard($('lBoard'),{title:'Weltrangliste Mondlandung',load:()=>topLander(10),line:t=>`${t.name} – ${t.score} Punkte`,entries:[{label:'Punkte eintragen',name:net?.pilot.name,submit:n=>submitLander({...e,name:n})}]});
 }else{
  st.phase='crash';st.spin=new THREE.Vector3((Math.random()-.5)*8,0,3+Math.random()*4);st.vel.y=Math.abs(st.vel.y)*.4;
  const why=vy>SAFE.vy?`zu schnell gesunken (${vy.toFixed(1)} m/s)`:vh>SAFE.vh?`zu schnell seitlich (${vh.toFixed(1)} m/s)`:`zu schief (${tilt.toFixed(0)}°)`;
  setTimeout(()=>result('Bruchlandung',[`Der Astronaut purzelt durch den Staub: ${why}.`,`Erlaubt: Sinken bis ${SAFE.vy} m/s, seitlich bis ${SAFE.vh} m/s, Neigung bis ${SAFE.tilt}°.`]),1800);
 }
}
function result(title,lines){
 net?.send({t:'lander',result:{title,lines}});
 $('lTitle').textContent=title;$('lLines').replaceChildren(...lines.map(t=>{const p=document.createElement('p');p.textContent=t;return p}));$('lResult').hidden=false;
}
