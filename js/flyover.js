// Bahnüberflug: Die Kamera fliegt wie im Fernsehen vom Abschlag die Bahn entlang zum Grün und kreist einmal ums Loch.
// Start über das Menü („Bahn ansehen“) oder automatisch zu Beginn jeder Bahn (Menü → Einstellungen: Anzeige).
// Tippen ins Bild oder eine Taste beendet ihn; wer zum Schlag ansetzt, beendet ihn auch.
import * as THREE from 'three';
import {$} from './util.js';
import {S} from './state.js';
import {cam} from './scene.js';
import {course,hole,holeIndex} from './courses/index.js';

const KEY='golfFlyover';
export const fly={auto:(()=>{try{return localStorage[KEY]==='1'}catch(e){return false}})(),on:false};
export function setFlyAuto(on){fly.auto=on;try{localStorage[KEY]=on?'1':'0'}catch(e){}}

const SPEED=32,ORBIT_S=7,ORBIT_R=24;
let t0=0,pts=[],cum=[],L=0,flyEnd=0,lastKey='';
const pos=new THREE.Vector3(),look=new THREE.Vector3(),focus={x:0,y:0,z:0};

// Punkt auf der Bahnlinie bei Strecke s (vor dem Abschlag und hinter dem Grün geradeaus verlängert)
function at(s){
 let i=1;while(i<pts.length-1&&cum[i]<s)i++;
 const a=pts[i-1],b=pts[i],len=cum[i]-cum[i-1]||1,t=(s-cum[i-1])/len;
 return{x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};
}
const ease=t=>t<0?0:t>1?1:t*t*(3-2*t);

export function startFly(){
 if(S.pad||!hole?.path||hole.path.length<2)return;
 pts=hole.path;cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z));L=cum[cum.length-1];
 t0=performance.now();flyEnd=t0+((L+40)/SPEED+ORBIT_S)*1000;fly.on=true;
 const el=$('flyInfo');if(el){el.textContent=`Bahn ${holeIndex+1} · Par ${hole.par} · ${Math.round(hole.length??L)} m — Tippen beendet den Überflug`;el.hidden=false}
}
export function stopFly(){if(!fly.on)return;fly.on=false;const el=$('flyInfo');if(el)el.hidden=true}

// Pro Bild aus main.js: setzt die Kamera, solange der Überflug läuft. Liefert den Blickpunkt (für Sonne und Schatten) oder null.
export function flyTick(now,dt){
 // automatisch bei jeder neuen Bahn
 const key=course?.id+'#'+holeIndex;if(key!==lastKey){lastKey=key;stopFly();if(fly.auto&&course)setTimeout(()=>{if($('screens')?.hidden)startFly()},900)}
 if(!fly.on)return null;
 if(S.holding||S.flying||now>flyEnd){stopFly();return null}
 const t=(now-t0)/1000,tA=(L+40)/SPEED,H=(x,z)=>hole.height(x,z);
 if(t<tA){
  // die Bahn entlang: von 40 m hinter dem Abschlag bis kurz vors Grün, oben 32 m, zum Grün hin tiefer
  const s=-40+t*SPEED,p=at(s),q=at(s+70),k=ease((s+40)/(L+40));
  pos.set(p.x,H(p.x,p.z)+32-18*k,p.z);look.set(q.x,H(q.x,q.z),q.z);
  if(s>L-40){const g=hole.pin,m=ease((s-L+40)/40);look.lerp(new THREE.Vector3(g.x,H(g.x,g.z),g.z),m)}
 }else{
  // einmal ums Loch
  const g=hole.pin,a0=Math.atan2(at(L).x-at(L-20).x,at(L).z-at(L-20).z)+Math.PI,u=(t-tA)/ORBIT_S,a=a0+u*Math.PI*2;
  pos.set(g.x+Math.sin(a)*ORBIT_R,H(g.x,g.z)+14-4*ease(u),g.z+Math.cos(a)*ORBIT_R);look.set(g.x,H(g.x,g.z),g.z);
 }
 pos.y=Math.max(pos.y,H(pos.x,pos.z)+4);
 cam.position.lerp(pos,1-Math.pow(.85,dt*60));cam.lookAt(look);
 focus.x=look.x;focus.y=look.y;focus.z=look.z;return focus;
}
