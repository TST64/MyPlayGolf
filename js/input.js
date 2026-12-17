// Eingabe: roter Schlagknopf, Zielpfeile, Handyschwung über den Drehratensensor, Kalibrierung.
import {$} from './util.js';
import {S,send} from './state.js';
import {say} from './hud.js';
import {press,release} from './game.js';
import * as lab from './swinglab.js';

try{S.ref=+localStorage.golfRef||900}catch(e){}
// Schwungstärke 0..1 relativ zum kalibrierten Vollschwung
export const norm=()=>Math.min(1,S.peak/S.ref);

$('cal').onclick=()=>{S.cal=true;say('Kalibrierung: Knopf halten, so kräftig wie dein Vollschlag schwingen, loslassen.')};

addEventListener('devicemotion',e=>{
 const r=e.rotationRate;if(!r||r.alpha==null)return;
 if(S.holding&&S.motion){S.smooth=S.smooth*.7+Math.hypot(r.alpha,r.beta,r.gamma)*.3;S.peak=Math.max(S.peak,S.smooth)}
 lab.sample(e);
});

$('sens').onclick=async()=>{
 try{
  if(window.DeviceMotionEvent&&DeviceMotionEvent.requestPermission&&await DeviceMotionEvent.requestPermission()!=='granted')return say('Sensorzugriff abgelehnt. Der Knopf funktioniert weiterhin.');
 }catch(e){return say('Der Sensorzugriff ist hier gesperrt. Der Knopf funktioniert weiterhin.')}
 let got=false;const probe=e=>{if(e.rotationRate&&e.rotationRate.alpha!=null)got=true};
 addEventListener('devicemotion',probe);
 setTimeout(()=>{removeEventListener('devicemotion',probe);S.motion=got;$('sens').hidden=got;$('labBtn').hidden=!got;
  say(got?'Sensor aktiv. Handy gut festhalten, Knopf gedrückt halten, schwingen, loslassen.':'Keine Sensordaten. Hier geht nur der Knopf.');
  if(got&&(!S.pad||S.myTurn))$('swing').textContent='Halten und schwingen'},800);
};

// Schlagknopf: am Bildschirm direkt spielen, am Handy an den Bildschirm melden.
const sw=$('swing');
sw.onpointerdown=e=>{
 sw.setPointerCapture(e.pointerId);
 lab.begin(); // Sensorwerte dieses Schwungs aufzeichnen
 if(!S.pad){S.remote=false;return press()}
 if(!S.myTurn&&!S.cal)return; // Handy: nur wer dran ist (Kalibrieren geht immer)
 $('padShot').hidden=true;
 S.holding=true;S.peak=S.smooth=0;send({t:'down',motion:S.motion});
};
sw.onpointerup=()=>{
 if(S.cal&&S.holding){S.holding=false;if(S.pad)send({t:'cancel'});
  if(!S.motion||S.peak<60){lab.begin();return say('Kein Schwung erkannt. Tippe nochmal auf Kalibrieren.')}
  S.cal=false;S.ref=S.peak;try{localStorage.golfRef=S.ref}catch(e){}lab.finish({cal:true});return say('Kalibriert: Das ist jetzt 100 %.')}
 if(S.holding)lab.finish({raw:S.peak/S.ref});
 if(!S.pad)return release(S.motion,norm(),S.peak,S.peak/S.ref);
 if(S.holding){S.holding=false;send({t:'up',motion:S.motion,p:norm(),peak:S.peak,raw:S.peak/S.ref})}
};
sw.onpointercancel=()=>{S.holding=false;if(S.pad)send({t:'cancel'})};
sw.oncontextmenu=e=>e.preventDefault();

for(const[id,k]of[['left',-1],['right',1]]){
 const set=v=>S.pad?S.myTurn&&send({t:'turn',v}):S.turn=v;
 $(id).onpointerdown=()=>set(k);
 $(id).onpointerup=$(id).onpointerleave=$(id).onpointercancel=()=>set(0);
}

// Während des Schwungs schickt das Handy laufend die aktuelle Stärke für den Kraftbalken.
setInterval(()=>{if(S.pad&&S.holding&&S.motion)send({t:'peak',v:norm()})},80);
