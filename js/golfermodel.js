// Golfer als animiertes 3D-Modell (models/golfer.glb, aus LIEGolfer.fbx: gut 3.000 Dreiecke, 54 Knochen).
// Enthaltene Animationen: 02_Idle_1 … 02_Idle_4, 04_Walk, 10_DriverPrepare (Schläger nehmen, Probeschwung,
// Ansprechen) und 10_DriverSwing. Der Schwung läuft nicht einfach ab, sondern folgt dem Spiel:
//   Knopf gehalten: Ausholen im Verhältnis zur Kraft (beim Putter nur ein kleiner Teil)
//   losgelassen:    180 ms zurück bis zum Ball (Treffmoment), dann Durchschwung je nach Kraft, Finish halten
//   am Zug:         einmal 10_DriverPrepare, danach Ansprechhaltung; lange Wartezeit: eine Idle-Animation
//   sonst:          Idle-Animationen im Wechsel
// Der Schläger in der Hand ist eines der fünf Modelle aus dem Bag (Driver, Eisen 5, Eisen 7, PW, Putter): sein
// Knochen wird gegen den Knochen des Drivers getauscht, so liegt er in der Hand wie der Driver.
// Bis das Modell geladen ist (und auf dem Mond im Raumanzug) zeigt golfer.js die gebaute Figur.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {S} from './state.js';

const SIZE=1.1;                       // Modell ist gut 1,58 m groß, so wird es gut 1,75 m
const BALL=[1.425,-0.107];            // Schlägerkopf beim Ansprechen in Modellkoordinaten nach dem Drehen (x, z)
const T={addr:.17,top:1.4,impact:1.66,end:2.33}; // Zeitpunkte im Clip 10_DriverSwing (Sekunden)
const PREP_SPEED=1.6;
// Schläger im Spiel (Index in CLUBS) -> Modell im Bag
const CLUB_MESH=['Driver001','Iron5001','Driver001','Iron5001','Iron5001','Iron7001','Iron7001','Iron7001','PW001','PW001','Putter001'];
const CLUB_BONE={Driver001:'BoneDriver',Iron5001:'BoneIron5',Iron7001:'BoneIron7',PW001:'BonePW',Putter001:'BonePutter'};

export let model=null;
// parent: Gruppe des Golfers (Ball im Ursprung, Blick zum Ball +x, Ziel -z), scale = deren Maßstab
export function loadModel(parent,scale,onReady){
 new GLTFLoader().load(new URL('../models/golfer.glb',import.meta.url).href,g=>{
  const inner=g.scene;inner.rotation.x=-Math.PI/2;
  const rig=new THREE.Group();rig.add(inner);rig.rotation.y=Math.PI/2;
  const k=SIZE/scale;rig.scale.setScalar(k);rig.position.set(-BALL[0]*SIZE/scale,0,-BALL[1]*SIZE/scale);
  const meshes={};
  inner.traverse(o=>{
   if(!o.isMesh)return;
   // Gleiches Licht wie der Rest der Szene (Lambert, keine Farbraum-Umrechnung)
   const map=o.material.map;if(map)map.colorSpace=THREE.NoColorSpace;
   o.material=new THREE.MeshLambertMaterial({map,color:0xffffff});
   o.castShadow=true;o.frustumCulled=false;meshes[o.name]=o;
  });
  const bones={};inner.traverse(o=>{if(o.isBone)bones[o.name]=o});
  // Originalknochen der Schläger merken, damit man sie zurücktauschen kann
  const clubs={};for(const [name,bone] of Object.entries(CLUB_BONE)){const m=meshes[name];if(!m)continue;const i=m.skeleton.bones.findIndex(b=>b.name===bone);clubs[name]={mesh:m,i,own:m.skeleton.bones[i]}}
  const mixer=new THREE.AnimationMixer(inner),acts={};
  for(let c of g.animations){
   // 02_Idle_2 (Knie zum Ellbogen): Am Ende knickt das linke Bein beim Absetzen nach hinten weg und der Fuß verdreht
   // sich (die Fußknochen haben in diesem Clip keine eigene Bewegung). Darum endet der Clip, solange das Knie noch
   // oben ist; das Absetzen übernimmt die Überblendung zurück zu 02_Idle_1.
   if(c.name==='02_Idle_2')c=THREE.AnimationUtils.subclip(c,c.name,0,121,30);
   acts[c.name]=mixer.clipAction(c);
  }
  model={rig,inner,mixer,acts,meshes,bones,clubs,cur:null,mode:'',prepAt:-1e9,readyKey:'',idleName:'02_Idle_1',idleAt:0,hold:T.addr,club:-1};
  parent.add(rig);
  setClub(4);
  onReady&&onReady();
 },undefined,e=>console.warn('Golfer-Modell nicht geladen, es bleibt die gebaute Figur.',e));
}

// Spielerfarbe: das Bag trägt sie (das Modell hat nur eine Farbtextur)
export function modelColor(c){const b=model?.meshes.EmptyBag001;if(b){b.material.map=null;b.material.color.setHex(c);b.material.needsUpdate=true}}

// Schläger i in die Hand: dessen Knochen gegen den Driver-Knochen tauschen (mit eigener Bindung, so sitzt er wie der Driver)
export function setClub(i){
 if(!model||model.club===i)return;model.club=i;
 const want=CLUB_MESH[i]??'Driver001',drv=model.clubs.Driver001;
 for(const [name,c] of Object.entries(model.clubs)){
  if(name==='Driver001')continue;
  c.mesh.skeleton.bones[c.i]=name===want?drv.own:c.own;
 }
 drv.mesh.visible=want==='Driver001';
}

function play(name,{loop=true,speed=1,manual=false,fade=.3}={}){
 const a=model.acts[name];if(!a)return null;
 if(model.cur!==a){
  a.reset();a.setLoop(loop?THREE.LoopRepeat:THREE.LoopOnce,Infinity);a.clampWhenFinished=true;a.play();
  if(model.cur)a.crossFadeFrom(model.cur,fade,false);
  model.cur=a;
 }
 a.timeScale=manual?0:speed;a.paused=false;
 return a;
}
const ease=x=>x*x*(3-2*x);

// Pro Bild. ready = dieser Golfer ist am Zug und der Ball liegt still; putt = Putter in der Hand
export function animateModel(now,dt,{ready,putt}){
 if(!model)return;
 const t=now-S.swingAt;
 if(S.holding){
  // Ausholen: Kraftbalken 0..1 -> Clipzeit Ansprechen..oben; Putt nur ein Drittel
  const a=play('10_DriverSwing',{manual:true}),c=Math.min(1,S.charge)*(putt?.35:1);
  model.hold+=(T.addr+(T.top-T.addr)*ease(c)-model.hold)*Math.min(1,dt*10);
  a.time=model.hold;model.mode='swing';
 }else if(t<1800&&model.mode==='swing'||t<1800&&t>=0&&S.flying){
  const a=play('10_DriverSwing',{manual:true});
  if(t<180)a.time=model.hold+(T.addr-model.hold)*ease(t/180);  // Abschwung bis zum Ball
  else{const fin=T.impact+(T.end-T.impact)*Math.max(.3,putt?.3:Math.min(1,S.swingPow));a.time=Math.min(fin,T.impact+(t-180)/1000*1.6)}
  model.mode='swing';
 }else if(ready){
  // neu am Zug oder anderer Schläger: Schläger nehmen und ansprechen, dann ruhig stehen
  const key=`${S.changeAt}|${S.swingAt}`;
  if(key!==model.readyKey){model.readyKey=key;model.prepAt=now;model.mode='prep'}
  const p=(now-model.prepAt)/1000*PREP_SPEED;
  if(model.mode==='prep'&&p<model.acts['10_DriverPrepare'].getClip().duration-.05){const a=play('10_DriverPrepare',{loop:false,speed:PREP_SPEED})}
  else if(now-model.prepAt>30000&&now-model.prepAt<30000+model.acts['02_Idle_2'].getClip().duration*1000){play('02_Idle_2',{loop:false});model.mode='wait'}
  else if(now-model.prepAt>=30000+model.acts['02_Idle_2'].getClip().duration*1000){model.prepAt=now;model.mode='prep'}
  else{const a=play('10_DriverSwing',{manual:true});a.time=T.addr*.5;model.hold=T.addr;model.mode='addr'}
 }else{
  // zuschauen: ruhig stehen (02_Idle_1); alle 15 bis 25 Sekunden einmal eine kleine Bewegung (02_Idle_3 oder 02_Idle_2),
  // danach wieder ruhig. 02_Idle_4 (Arme weit ausbreiten, sah wie eine T-Pose aus) wird nicht mehr gezeigt.
  if(model.mode!=='idle'){model.idleName='02_Idle_1';model.idleAt=now+15000+Math.random()*10000}
  else if(model.idleName!=='02_Idle_1'&&now>model.idleEnd){model.idleName='02_Idle_1';model.idleAt=now+15000+Math.random()*10000;model.idleFade=.7}
  else if(model.idleName==='02_Idle_1'&&now>model.idleAt){model.idleName=Math.random()<.6?'02_Idle_3':'02_Idle_2';model.idleEnd=now+model.acts[model.idleName].getClip().duration*1000-150}
  play(model.idleName,{loop:model.idleName==='02_Idle_1',fade:model.idleFade??.3});model.idleFade=.3;model.mode='idle';
 }
 model.mixer.update(dt);
}
