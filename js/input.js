// Eingabe: roter Schlagknopf, Zielpfeile, Handyschwung über den Drehratensensor, Kalibrierung.
import {$} from './util.js';
import {S,send} from './state.js';
import {say} from './hud.js';
import {press,release} from './game.js';
import * as lab from './swinglab.js';
import {twist,faceAngle,learning,learn,startLearning,stopLearning,learned,forget} from './face.js';

// Kalibrierter Vollschwung als ungeglättete Spitze in °/s. Ältere Werte (golfRef) waren geglättet
// und lagen etwa 20 % tiefer; sie werden umgerechnet, bis neu kalibriert wird.
try{S.ref=+localStorage.golfRefRaw||(+localStorage.golfRef||900)*1.2}catch(e){}
// Schwungstärke 0..1 relativ zum kalibrierten Vollschwung
export const norm=()=>Math.min(1,S.peak/S.ref);

$('cal').onclick=()=>{S.cal=true;say('Kalibrierung: Knopf halten, so kräftig wie dein Vollschlag schwingen, loslassen.')};

// Nachlauf: Wer den Knopf mitten im Abschwung loslässt, ist noch nicht am schnellsten.
// Darum wird nach dem Loslassen weitergemessen, bis die Drehrate klar unter die Spitze fällt
// (unter 70 %, frühestens nach 50 ms) oder spätestens nach TAIL ms. Erst dann zählt der Schwung.
const TAIL=350;
let tailTimer=0;

addEventListener('devicemotion',e=>{
 const r=e.rotationRate;if(!r||r.alpha==null)return;
 if(S.motion&&(S.holding||S.tail)){
  const m=Math.hypot(r.alpha,r.beta,r.gamma);S.peak=Math.max(S.peak,m); // ungeglättete Spitze
  lab.sample(e);
  if(S.tail){const dt=performance.now()-S.tail;if(dt>=50&&m<S.peak*.7)done()}
 }
});

$('sens').onclick=async()=>{
 try{
  if(window.DeviceMotionEvent&&DeviceMotionEvent.requestPermission&&await DeviceMotionEvent.requestPermission()!=='granted')return say('Sensorzugriff abgelehnt. Der Knopf funktioniert weiterhin.');
 }catch(e){return say('Der Sensorzugriff ist hier gesperrt. Der Knopf funktioniert weiterhin.')}
 let got=false;const probe=e=>{if(e.rotationRate&&e.rotationRate.alpha!=null)got=true};
 addEventListener('devicemotion',probe);
 setTimeout(()=>{removeEventListener('devicemotion',probe);S.motion=got;$('sens').hidden=got;$('labBtn').hidden=!got;$('learn').hidden=!got;learnLabel();
  say(got?'Sensor aktiv. Handy gut festhalten, Knopf gedrückt halten, schwingen, loslassen.':'Keine Sensordaten. Hier geht nur der Knopf.');
  if(got&&(!S.pad||S.myTurn))$('swing').textContent='Halten und schwingen'},800);
};

// Schlagknopf: am Bildschirm direkt spielen, am Handy an den Bildschirm melden.
const sw=$('swing');
sw.onpointerdown=e=>{
 if(S.tail)return; // vorheriger Schwung läuft noch nach
 sw.setPointerCapture(e.pointerId);
 lab.begin(); // Sensorwerte dieses Schwungs aufzeichnen
 if(!S.pad){S.remote=false;return press()}
 if(!S.myTurn&&!S.cal&&!learning())return; // Handy: nur wer dran ist (Kalibrieren und Einlernen gehen immer)
 $('padShot').hidden=true;
 S.holding=true;S.charge=0;S.peak=0;send({t:'down',motion:S.motion});
};
sw.onpointerup=()=>{
 if(S.tail)return;
 // Mit Sensor: Nachlauf starten, der Schwung wird in done() ausgewertet.
 if(S.holding&&S.motion){S.tail=performance.now();lab.mark();tailTimer=setTimeout(done,TAIL);return}
 done();
};
// Schwung auswerten: Kalibrierung speichern oder Schlag auslösen (am Bildschirm direkt, am Handy melden).
function done(){
 clearTimeout(tailTimer);S.tail=0;
 if(S.cal&&S.holding){S.holding=false;if(S.pad)send({t:'cancel'});
  if(!S.motion||S.peak<60){lab.begin();return say('Kein Schwung erkannt. Tippe nochmal auf Kalibrieren.')}
  S.cal=false;S.ref=S.peak;try{localStorage.golfRefRaw=S.ref}catch(e){}lab.finish({cal:true});return say('Kalibriert: Das ist jetzt 100 %.')}
 const rec=S.holding?lab.finish({raw:S.peak/S.ref}):null,tw=S.motion?twist(rec?.samples):null;
 // Einlernen der Schlagfläche: der Schwung schlägt nicht
 if(learning()&&S.holding){S.holding=false;if(S.pad)send({t:'cancel'});say(learn(S.peak<60?null:tw));return learnLabel()}
 const face=faceAngle(tw);
 if(!S.pad)return release(S.motion,norm(),S.peak,S.peak/S.ref,face);
 if(S.holding){S.holding=false;send({t:'up',motion:S.motion,p:norm(),peak:S.peak,raw:S.peak/S.ref,face})}
}

// Slice/Draw einlernen (Handy bzw. Alleinspielen). Ein zweites Tippen während des Einlernens bricht ab,
// nach dem Einlernen bietet der Knopf an, neu einzulernen.
function learnLabel(){$('learn').textContent=learning()?'Einlernen abbrechen':learned()?'Slice/Draw neu einlernen':'Slice/Draw einlernen'}
$('learn').onclick=()=>{
 if(learning()){stopLearning();say('Einlernen abgebrochen.')}
 else{if(learned())forget();say(startLearning())}
 learnLabel();
};
sw.onpointercancel=()=>{if(S.tail)return;S.holding=false;if(S.pad)send({t:'cancel'})};
sw.oncontextmenu=e=>e.preventDefault();

for(const[id,k]of[['left',-1],['right',1]]){
 const set=v=>S.pad?S.myTurn&&send({t:'turn',v}):S.turn=v;
 $(id).onpointerdown=()=>set(k);
 $(id).onpointerup=$(id).onpointerleave=$(id).onpointercancel=()=>set(0);
}

// Während des Schwungs schickt das Handy laufend die aktuelle Stärke für den Kraftbalken.
setInterval(()=>{if(S.pad&&S.holding&&S.motion)send({t:'peak',v:norm()})},80);
