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
import {pin as flagPin} from './world/scenery.js';
let base=null;const gnd=(x,z)=>base?base.ground(x,z):hole.height(x,z);

const G=1.62,THRUST=6,FUEL=100,BURN=3.6,MAX_TILT=.6; // MAX_TILT in rad (gut 34°)
const SAFE={vy:3,vh:2.5,tilt:22},RCS_BURN=.5; // Steuerdüsen: Treibstoff je Sekunde bei vollem Stoß (%)
const TURN=1.1; // Drehen um die Hochachse, rad/s

// ---------- Astronaut mit Golfbag-Rakete ----------
// Rundlicher Astronaut im gepolsterten Anzug, großer Helm mit Goldvisier (dahinter Gesicht mit Schnurrbart),
// Gelenke an Schultern, Ellbogen, Hüften und Knien für die Bewegungen (siehe animate). Blick nach -x, Rücken +x,
// rechte Körperseite -z. Das Golfbag auf dem Rücken ist die Rakete, die Hände halten die Griffe daran.
const astro=new THREE.Group();astro.visible=false;scene.add(astro);
const body=new THREE.Group();astro.add(body);                       // federt und geht in die Knie
const P=(geo,c,x,y,z,par=body,o)=>{const m=mesh(geo,c,x,y,z);if(o)Object.assign(m.material,o);par.add(m);return m};
const SUIT=0xf1f2f4,PAD=0xc9cdd4,GLOVE=0x8d97a6,BOOT=0x5c6068,BALL=new THREE.SphereGeometry(1,14,10);
const blob3=(c,x,y,z,sx,sy,sz,par=body)=>{const m=P(BALL,c,x,y,z,par);m.scale.set(sx,sy,sz);return m};
blob3(SUIT,-.04,1.12,0,.44,.46,.43);                                // Bauch
blob3(SUIT,0,1.43,0,.38,.33,.41);                                   // Brust
{const r=P(new THREE.TorusGeometry(.41,.05,6,20),PAD,0,1.0,0);r.rotation.x=Math.PI/2;r.scale.set(1.04,1,1)} // Gürtel-Polster
{const r=P(new THREE.TorusGeometry(.3,.045,6,18),PAD,0,1.68,0);r.rotation.x=Math.PI/2}                        // Halsring
P(new THREE.BoxGeometry(.1,.2,.32),0x3b5b8a,-.37,1.36,0);                                                      // Bedienteil auf der Brust
for(const [z,c] of[[-.08,0xe8503a],[0,0xffd24a],[.08,0x7dffb0]])P(new THREE.BoxGeometry(.03,.05,.05),c,-.425,1.4,z);
{const d=P(new THREE.CylinderGeometry(.09,.09,.02,16),0x2a5fb0,.02,1.52,.4);d.rotation.x=Math.PI/2}            // Aufnäher links
{const d=P(new THREE.CylinderGeometry(.07,.07,.02,4),0xe8503a,.02,1.52,-.4);d.rotation.x=Math.PI/2}            // Aufnäher rechts
// Helm: Schale mit Fensteröffnung vorn, Goldvisier halb durchsichtig, darunter das Gesicht
const head=new THREE.Group();head.position.set(0,1.95,0);body.add(head);
const R=.34;
P(new THREE.SphereGeometry(R,20,14,.85,Math.PI*2-1.7),SUIT,0,0,0,head);
P(new THREE.SphereGeometry(R,10,4,-.85,1.7,0,.55),SUIT,0,0,0,head);P(new THREE.SphereGeometry(R,10,4,-.85,1.7,2.05,Math.PI-2.05),SUIT,0,0,0,head);
const visor=P(new THREE.SphereGeometry(R*1.01,16,10,-.85,1.7,.55,1.5),0xe8c060,0,0,0,head,{transparent:true,opacity:.3,depthWrite:false});
visor.material.emissive.setHex(0x3a2800);visor.castShadow=false;
blob3(0xf1c39e,-.06,-.03,0,.21,.22,.21,head);                                          // Gesicht
for(const z of[-.075,.075]){P(new THREE.SphereGeometry(.028,8,6),0x1b1b1b,-.25,.04,z,head);P(new THREE.BoxGeometry(.02,.015,.07),0x5a3a22,-.25,.085,z,head)} // Augen, Brauen
P(new THREE.SphereGeometry(.045,8,6),0xe5a07f,-.275,-.01,0,head);                     // Nase
for(const s of[-1,1]){const m=blob3(0x6b4426,-.25,-.075,s*.065,.035,.03,.075,head);m.rotation.x=s*.45} // Schnurrbart, nach außen hängend
for(const z of[-.135,.135])blob3(0xf3a7a0,-.19,0,z,.035,.03,.035,head);                  // rote Backen
P(new THREE.BoxGeometry(.06,.05,.1),0x777b82,-.02,-.36,0,head);                          // Kinnstück
P(new THREE.CylinderGeometry(.012,.012,.42,5),0x9aa0a8,.12,.42,-.16,head);P(new THREE.SphereGeometry(.035,8,6),0xe8503a,.12,.64,-.16,head); // Antenne
for(const z of[-.24,.24])P(new THREE.BoxGeometry(.08,.06,.06),0x3a3d44,-.1,.2,z,head);  // Helmlampen
// Arme: Schulter- und Ellbogengelenk, dicke Handschuhe
const limb=(r,l,c,y,par)=>{const m=P(new THREE.CapsuleGeometry(r,l,4,8),c,0,y,0,par);return m};
const arms=[1,-1].map(side=>{
 const sh=new THREE.Group();sh.position.set(.02,1.52,side*.44);body.add(sh);
 limb(.11,.2,SUIT,-.16,sh);blob3(PAD,0,-.33,0,.12,.07,.12,sh);
 const el=new THREE.Group();el.position.y=-.34;sh.add(el);limb(.095,.18,SUIT,-.15,el);
 blob3(GLOVE,0,-.32,0,.12,.11,.11,el);blob3(PAD,0,-.22,0,.11,.05,.11,el);
 return{sh,el,side};
});
// Beine: Hüfte und Knie, dicke Stiefel
const legs=[1,-1].map(side=>{
 const hip=new THREE.Group();hip.position.set(0,.95,side*.18);body.add(hip);
 limb(.15,.26,SUIT,-.2,hip);
 const kn=new THREE.Group();kn.position.y=-.4;hip.add(kn);blob3(PAD,0,0,0,.15,.08,.15,kn);
 limb(.13,.22,SUIT,-.19,kn);
 P(new THREE.BoxGeometry(.38,.17,.26),BOOT,-.06,-.42,0,kn);P(new THREE.BoxGeometry(.4,.05,.28),0xe9eaee,-.06,-.5,0,kn);
 return{hip,kn,side};
});
// Golfbag als Rakete, senkrecht auf dem Rücken, mit Schlägern oben und Düse unten
const pack=new THREE.Group();pack.position.set(.62,1.12,0);body.add(pack);
P(new THREE.CylinderGeometry(.2,.17,1.1,12),0x1f5fa8,0,0,0,pack);
P(new THREE.CylinderGeometry(.22,.22,.1,12),0xffffff,0,.55,0,pack);
for(let i=0;i<4;i++){P(new THREE.BoxGeometry(.04,.4,.04),0xcccccc,(i%2-.5)*.14,.75,(i-1.5)*.08,pack);P(new THREE.BoxGeometry(.1,.1,.14),i<2?0x8b1e1e:0x555555,(i%2-.5)*.14,.97,(i-1.5)*.08,pack)}
P(new THREE.CylinderGeometry(.12,.2,.22,12),0x55575c,0,-.66,0,pack);
// Grundhaltung, dann die Griffe genau dorthin, wo die Hände sind
function pose0(){for(const a of arms){a.sh.rotation.set(-a.side*.32,0,-.42);a.el.rotation.set(0,0,-1.05)}for(const l of legs){l.hip.rotation.set(0,0,0);l.kn.rotation.set(0,0,0)}}
pose0();astro.updateMatrixWorld(true);
for(const a of arms){const g=new THREE.Vector3(0,-.32,0);a.el.localToWorld(g);body.worldToLocal(g);const from=new THREE.Vector3(.45,g.y,g.z*.75),L=from.distanceTo(g);
 const rod=P(new THREE.CylinderGeometry(.035,.035,L,6),0x2a2c30,(from.x+g.x)/2,(from.y+g.y)/2,(from.z+g.z)/2);rod.lookAt(body.localToWorld(g.clone()));rod.rotateX(Math.PI/2)}
const flameMat=new THREE.MeshBasicMaterial({color:0xffb347,transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending});
const flame=new THREE.Mesh(new THREE.ConeGeometry(.17,1,10,1,true),flameMat);flame.rotation.x=Math.PI;flame.position.y=-1.25;pack.add(flame);
const core=new THREE.Mesh(new THREE.ConeGeometry(.08,.6,8,1,true),new THREE.MeshBasicMaterial({color:0xfff6d0,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
core.rotation.x=Math.PI;core.position.y=-1.05;pack.add(core);
// Steuerdüsen zum Drehen: je Seite des Golfbags ein Block mit einer Düse nach vorn und einer nach hinten. Im luftleeren
// Raum dreht nur Rückstoß: Zum Anfahren und Abbremsen der Drehung zünden zwei gegenüberliegende Düsen (links hinten und
// rechts vorn oder umgekehrt) und blasen einen kurzen Gasstoß aus.
const puffMat=new THREE.MeshBasicMaterial({color:0xdcecff,transparent:true,opacity:.75,depthWrite:false,blending:THREE.AdditiveBlending});
const rcs=[];
for(const side of[1,-1]){P(new THREE.BoxGeometry(.16,.1,.1),0x8d939c,0,.3,side*.24,pack);
 for(const dir of[1,-1]){const n=P(new THREE.CylinderGeometry(.025,.035,.06,8),0x3a3d42,dir*.1,.3,side*.24,pack);n.rotation.z=Math.PI/2;
  const m=new THREE.Mesh(new THREE.ConeGeometry(.07,.45,8,1,true),puffMat);m.rotation.z=dir*Math.PI/2;m.position.set(dir*.355,.3,side*.24);m.visible=false;pack.add(m);
  rcs.push({m,side,dir})}}
// Schatten-Fleck, Landeplatz, Kapsel
const blob=new THREE.Mesh(new THREE.CircleGeometry(.8,20),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:.45,depthWrite:false}));blob.rotation.x=-Math.PI/2;blob.visible=false;scene.add(blob);
const pad=new THREE.Group();pad.visible=false;scene.add(pad);
for(const [r,w,c] of[[6,.35,0xffd24a],[3,.25,0xffffff],[.6,.6,0xe8503a]]){const m=new THREE.Mesh(new THREE.RingGeometry(r-w,r,40),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.9,depthWrite:false}));m.rotation.x=-Math.PI/2;pad.add(m)}
const dust=new THREE.Mesh(new THREE.RingGeometry(.5,3,24),new THREE.MeshBasicMaterial({color:0xcfd1d6,transparent:true,opacity:0,depthWrite:false}));dust.rotation.x=-Math.PI/2;scene.add(dust);
const pod=new THREE.Group();pod.visible=false;scene.add(pod);
P(new THREE.ConeGeometry(1.6,2.6,10),0xb9bcc2,0,1.3,0,pod);P(new THREE.CylinderGeometry(1.65,1.65,.3,10),0x5a3a22,0,0,0,pod);
P(new THREE.BoxGeometry(.9,1.2,.1),0x111111,0,1,1.25,pod); // offene Luke

// ---------- Zustand ----------
const st={on:false,phase:'',pos:new THREE.Vector3(),vel:new THREE.Vector3(),tilt:{f:0,r:0},want:{f:0,r:0},thrust:0,fuel:FUEL,t:0,heading:0,spin:null,result:null};
const keys={};let touch={f:0,r:0,turn:0,thrust:false},orient=null,orientRef=null;
const best=()=>{try{return+localStorage.golfLander||0}catch(e){return 0}};

export const landerOn=()=>st.on;

export function startLander(){
 buildWorld('mond',0);
 S.lander=true;st.on=true;document.documentElement.classList.add('lander');show(null);
 $('lander').hidden=false;$('lResult').hidden=true;
 const pin=hole.pin,tee=hole.tee,dx=pin.x-tee.x,dz=pin.z-tee.z,L=Math.hypot(dx,dz);
 st.heading=Math.atan2(dx,-dz);
 const back=200+Math.random()*60,side=(Math.random()-.5)*80,fx=dx/L,fz=dz/L;
 st.pos.set(pin.x-fx*back-fz*side,0,pin.z-fz*back+fx*side);st.pos.y=hole.height(st.pos.x,st.pos.z)+110+Math.random()*30;
 st.vel.set(fx*(4+Math.random()*3),0,fz*(4+Math.random()*3));
 st.tilt={f:0,r:0};st.want={f:0,r:0};st.turn=0;st.wantTurn=0;st.rcs=0;st.thrust=0;st.fuel=FUEL;st.t=0;st.phase='jump';st.spin=null;st.result=null;st.empty=false;
 pod.position.set(st.pos.x-fx*4,st.pos.y+.5,st.pos.z-fz*4);pod.rotation.set(Math.PI/2,st.heading,0);pod.visible=true;
 // GC Luna 1 rund um das Ziel (einmal je Seitenaufruf gebaut), Fahne des Golflochs weg
 base??=buildLunaBase(pin,hole.height);if(!base.group.parent)scene.add(base.group);flagPin.visible=false;
 pad.position.set(pin.x,base.deckY+.06,pin.z);pad.visible=true;
 astro.visible=blob.visible=true;golfer.visible=false;
 an.landT=-1;an.lf=an.lfv=an.lr=an.lrv=an.bob=an.bobv=0;an.vf=0;an.vr=0;an.thr=0;pose0();
 camSt.shot='';camSt.fov0??=cam.fov;camSt.pos.set(st.pos.x-fx*14,st.pos.y+6,st.pos.z-fz*14);camSt.look.copy(st.pos);setCam(camMode,false);
 camSt.uy=0;camSt.up=0;camSt.zoom=1;
 msg(matchMedia('(pointer:fine)').matches?'Willkommen beim GC Luna 1! W/S kippen, A/D drehen, Q/E seitlich, Leertaste Schub. Maus ziehen dreht die Kamera. Ziel: der gelbe Ring.':'Willkommen beim GC Luna 1! ▲▼ kippen, ↺↻ drehen, ⇠⇢ seitlich, Schub bremst. Wischen dreht die Kamera. Ziel: der gelbe Ring.',8);
}
export function stopLander(){
 st.on=false;S.lander=false;document.documentElement.classList.remove('lander');$('lander').hidden=true;
 astro.visible=blob.visible=pad.visible=pod.visible=false;dust.material.opacity=0;golfer.visible=true;$('lVisor').hidden=true;
 if(camSt.fov0){cam.fov=camSt.fov0;cam.updateProjectionMatrix()}
 spaceSound(0,0,true);
}
// Meldung oben; verschwindet nach ein paar Sekunden von selbst
let msgUntil=0;
const msg=(t,sec=6)=>{$('lMsg').textContent=t;msgUntil=performance.now()/1000+sec};

// ---------- Eingabe ----------
addEventListener('keydown',e=>{if(!st.on)return;keys[e.code]=true;if(e.code==='KeyC'&&!e.repeat)nextCam();if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()});
addEventListener('keyup',e=>{keys[e.code]=false});
function bindHold(id,on,off){const b=$(id);b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);on()};b.onpointerup=b.onpointercancel=b.onpointerleave=off;b.oncontextmenu=e=>e.preventDefault()}
bindHold('lThrust',()=>touch.thrust=true,()=>touch.thrust=false);
for(const[id,k,v]of[['lUp','f',1],['lDown','f',-1],['lLeft','turn',-1],['lRight','turn',1],['lSL','r',-1],['lSR','r',1]])bindHold(id,()=>touch[k]=v,()=>{if(touch[k]===v)touch[k]=0});
$('lTiltDev').onclick=async()=>{
 try{if(window.DeviceOrientationEvent?.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted')return msg('Neigungssensor abgelehnt. Das Steuerkreuz geht weiterhin.')}catch(e){return msg('Neigungssensor ist hier gesperrt.')}
 orientRef=null;addEventListener('deviceorientation',e=>{if(e.beta==null)return;if(!orientRef)orientRef={b:e.beta,g:e.gamma};orient={b:e.beta-orientRef.b,g:e.gamma-orientRef.g}});
 msg('Neigen mit dem Gerät: so halten wie jetzt = gerade. Nach vorn kippen fliegt vorwärts.');$('lTiltDev').hidden=true;
};
$('lAgain').onclick=()=>startLander();
$('lCam').onclick=()=>nextCam();
$('lMenu').onclick=()=>location.replace(location.pathname);
$('lQuit').onclick=()=>location.replace(location.pathname);

function input(){
 let f=touch.f,r=touch.r,turn=touch.turn;
 if(keys.ArrowUp||keys.KeyW)f=1;if(keys.ArrowDown||keys.KeyS)f=-1;if(keys.KeyQ)r=-1;if(keys.KeyE)r=1;if(keys.ArrowLeft||keys.KeyA)turn=-1;if(keys.ArrowRight||keys.KeyD)turn=1;
 st.wantTurn=turn;
 // Gerät: 25° Kippen = voller Ausschlag; vorn/hinten am Querformat-Tablet über gamma, sonst beta
 if(orient&&!f&&!r){const land=Math.abs(screen.orientation?.angle||0)===90,fb=land?-orient.g:-orient.b,lr=land?orient.b*(screen.orientation.angle===90?1:-1):orient.g;
  f=Math.max(-1,Math.min(1,fb/25));r=Math.max(-1,Math.min(1,lr/25))}
 st.want.f=f*MAX_TILT;st.want.r=r*MAX_TILT;
 return touch.thrust||keys.Space;
}

// ---------- Pro Bild ----------
export function landerTick(dt,sec){
 if(!st.on)return;
 st.t+=dt;
 if(msgUntil&&sec>msgUntil){msgUntil=0;$('lMsg').textContent=''}
 const F=new THREE.Vector3(Math.sin(st.heading),0,-Math.cos(st.heading)),Rt=new THREE.Vector3(Math.cos(st.heading),0,Math.sin(st.heading));
 const ground=gnd(st.pos.x,st.pos.z),alt=st.pos.y-ground;
 base?.tick(sec);
 if(st.phase==='jump'||st.phase==='fly'){
  if(st.phase==='jump'&&st.t>1.2){st.phase='fly'}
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
 spaceSound(st.thrust,Math.abs(rq));
 // Flamme flackert mit dem Schub
 const fl=st.thrust*(.85+.3*Math.sin(sec*55)+.15*Math.sin(sec*31));flame.scale.set(.6+fl*.6,Math.max(.01,fl*1.4),.6+fl*.6);flame.visible=core.visible=st.thrust>.02;core.scale.set(1,Math.max(.01,fl),1);
 // Schatten und Staub unter dem Astronauten
 const gy=gnd(st.pos.x,st.pos.z),a2=st.pos.y-gy;
 blob.position.set(st.pos.x,gy+.05,st.pos.z);blob.scale.setScalar(.6+Math.min(3,a2*.03));blob.material.opacity=Math.max(.1,.55-a2*.004);
 dust.position.set(st.pos.x,gy+.08,st.pos.z);dust.material.opacity=a2<12?st.thrust*(1-a2/12)*.5:0;dust.scale.setScalar(1+Math.sin(sec*9)*.1+(12-Math.min(12,a2))*.12);
 camera(dt,sec,F,Rt,gy,a2);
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
 if(st.t<3.5)return'seite';return alt<16?'tief':'verfolger';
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
 }else{
  st.phase='crash';st.spin=new THREE.Vector3((Math.random()-.5)*8,0,3+Math.random()*4);st.vel.y=Math.abs(st.vel.y)*.4;
  const why=vy>SAFE.vy?`zu schnell gesunken (${vy.toFixed(1)} m/s)`:vh>SAFE.vh?`zu schnell seitlich (${vh.toFixed(1)} m/s)`:`zu schief (${tilt.toFixed(0)}°)`;
  setTimeout(()=>result('Bruchlandung',[`Der Astronaut purzelt durch den Staub: ${why}.`,`Erlaubt: Sinken bis ${SAFE.vy} m/s, seitlich bis ${SAFE.vh} m/s, Neigung bis ${SAFE.tilt}°.`]),1800);
 }
}
function result(title,lines){
 $('lTitle').textContent=title;$('lLines').replaceChildren(...lines.map(t=>{const p=document.createElement('p');p.textContent=t;return p}));$('lResult').hidden=false;
}
