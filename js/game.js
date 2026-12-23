// Schlag, Flug- und Rollphysik, Strafschläge, Einlochen, Spielerwechsel, Lochfolge und neue Runde.
// Gespielt wird immer mit dem Ball des aktuellen Spielers (players.js).
import * as THREE from 'three';
import {$} from './util.js';
import {S,R} from './state.js';
import {launch,advanceBall,final,faceStart,faceCurve} from './physics.js';
import {settings,maxScoreFor} from './settings.js';
import {analyse,showShot,hideShot} from './feedback.js';
import {scene} from './scene.js';
import {course,hole,holeIndex,theme,target,holeCount} from './courses/index.js';
import {buildWorld} from './world/index.js';
import {players,current,setCurrent,whoIsNext,toTee,broadcast,css,tell} from './players.js';
import {wind,newWind} from './wind.js';
import {noise,tone,ladyTune,applause,sound} from './audio.js';
import {fireworks} from './world/fireworks.js';
import {cam} from './scene.js';
import {project,pathLength} from './courses/builder.js';
import {setShirt} from './golfer.js';
import {CLUBS,PUTTER,PUTT_GAIN,PUTT_AMP,puttPower,setClub,autoClub,onGreen,teeShot,maxReach} from './clubs.js';
import {info,say} from './hud.js';
import {updateCard,showCard,recordBest} from './scorecard.js';
import {showBoard} from './ui/board.js';
import {topGolf,submitGolf} from './online.js';

const v=new THREE.Vector3();
const many=()=>players.length>1;

// Flugbahn als weiße Linie
const trail=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xffffff}));trail.frustumCulled=false;scene.add(trail);let path=[];
export function trace(b){if(path.length<1500){path.push(b.clone());trail.geometry.dispose();trail.geometry=new THREE.BufferGeometry().setFromPoints(path)}}

// Zielen: auf den nächsten Knick des Lochs (Dogleg) bzw. auf die Fahne.
export function face(){if(!current)return;const b=current.ball.position,t=target(b.x,b.z,maxReach());S.aim=Math.atan2(t.x-b.x,-(t.z-b.z))}

// Schwung über 100 % des Vollschwungs kostet Kontrolle: Was über 100 % liegt, wird abgezogen
// (115 % wirkt wie 85 %), und der Ball wird seitlich verzogen, je mehr, desto stärker (bis gut 11°).
// Die Seite ist zufällig, solange der Sensor die Schlagfläche noch nicht erkennt.
// Ist die Schlagfläche eingelernt (side = Vorzeichen der Schlagfläche), verzieht der Überschwung in deren Richtung.
export function overswing(raw,side=0){
 if(raw<=1)return{power:raw,spray:0};
 return{power:Math.max(.05,2-raw),spray:(side||(Math.random()<.5?-1:1))*Math.min(.2,(raw-1)*.4)};
}

// Gemessene Schlagfläche {deg,dz} vom Handy in die wirksame Schlagfläche umrechnen: Totzone dz (Streuung
// gerader Schwünge) abziehen, auf ±25° begrenzen, mit der eingestellten Wirkung (settings.face) multiplizieren.
export function faceEffect(f){
 if(!f||!settings.face||!isFinite(f.deg))return 0;
 const a=Math.max(0,Math.abs(f.deg)-(f.dz||0));
 return Math.sign(f.deg)*Math.min(25,a)*settings.face;
}

// swing = {raw, spray} beim Handyschwung (raw = ungekappter Anteil am Vollschwung), sonst null (Knopf)
let shot=null;
// Stand zum Ball (-1 links, 0 Mitte, 1 rechts): ändert den wirksamen Loft um 6° (Abflug etwa 3,3° flacher bzw.
// steiler, mit weniger bzw. mehr Rückdrall). Gilt für den nächsten Schlag, danach wieder Mitte.
export const STANCE_LOFT=6;
export function setStance(v){S.stance=Math.max(-1,Math.min(1,v|0));if(current)tell(current,{t:'stance',v:S.stance});
 for(const b of $('stance').querySelectorAll('button'))b.classList.toggle('on',+b.dataset.v===S.stance);info()}

export function hit(power,swing=null){
 const p=current;if(!p||S.flying||p.done)return;
 if(onGreen()&&+$('club').value!==PUTTER)setClub(PUTTER);
 const b=p.ball.position,clubIndex=+$('club').value,spray=swing?.spray||0,face=swing?.face||0;
 // Driver vom Boden (nicht am Abschlag): in drei von vier Fällen fährt der Schläger in den Boden,
 // der Ball macht nur einen kleinen, flachen Hüpfer
 const fluff=clubIndex===0&&!teeShot()&&Math.random()<.75;
 if(fluff){power=.03+Math.random()*.05}
 // Hohes Rough: Je mehr Loft, desto besser kommt der Schläger durchs Gras. Gelingt der Schlag (Chance nach DEEP_OK),
 // fliegt der Ball etwas höher und gut 80 % so weit; sonst bleibt der Schläger hängen, der Ball kommt nur wenige Meter
 // und springt zur Seite.
 const deep=!fluff&&clubIndex!==PUTTER&&hole.surface(b.x,b.z)==='deep',stuck=deep&&Math.random()>(DEEP_OK[clubIndex]??.5);
 if(deep){S.deepSpray=(Math.random()-.5)*(stuck?.4:.08);power*=stuck?.08+Math.random()*.12:.8}
 p.last={x:b.x,y:b.y,z:b.z};
 shot={start:{...p.last},aim:S.aim,spray:spray+(deep?S.deepSpray:0),face,power,clubIndex,fluff,deep,stuck,wind:{x:wind.x,z:wind.z},swing,target:{...target(b.x,b.z,maxReach())}};
 const base0=CLUBS[clubIndex],base=deep&&!stuck?[base0[0],base0[1],base0[2]+4]:base0,club=fluff?['Driver',CLUBS[0][1],4]:base[2]>0&&S.stance?[base[0],base[1],Math.max(2,base[2]+S.stance*STANCE_LOFT)]:base;
 shot.club=club;if(S.stance)setStance(0);
 const l=launch(b,S.aim+shot.spray+faceStart(face),power,club);v.set(l.x,l.y,l.z);v.spin=l.spin;v.side=faceCurve(face);
 p.strokes++;S.flying=true;S.swingAt=performance.now();path=[b.clone()];dropMark.visible=false;S.swingPow=power;strike(clubIndex,power);say(fluff?'Driver vom Boden: Schläger in den Rasen gerammt, der Ball hüpft nur ein Stück.':stuck?'Hohes Rough: Der Schläger bleibt im Gras hängen.':deep?'Hohes Rough: schwer zu spielen.':`Kraft ${Math.round(power*100)} %`);if(fluff)noise(160,.25,.8);
 hideShot();updateCard();
 navigator.vibrate&&navigator.vibrate(40);
}

// Pro Bild: Physik in Teilschritten, auf dem Mond im Zeitraffer (theme.timeScale).
export function tick(dt){
 const k=theme.timeScale,n=Math.ceil(k);
 for(let i=0;i<n&&S.flying;i++)step(dt*k/n);
}

// Ein Physikschritt von dt Sekunden.
function step(dt){
 const p=current,b=p.ball.position,e=advanceBall(b,v,dt,wind);
 if(e==='bounce')return noise(250,.1,.4);
 if(e==='tree')return noise(1600,.35,.35);
 if(e==='rock')return noise(380,.12,.7);
 if(!final(e))return;
 const at={x:b.x,z:b.z}; // Ruhe- bzw. Landepunkt für die Auswertung
 if(e==='out'){p.strokes++;b.set(p.last.x,p.last.y,p.last.z);return stop('out','Im Aus! Ein Strafschlag.',at)}
 if(e==='water'){p.strokes++;const marsh=hole.surface(b.x,b.z)==='marsh',r=waterRelief(p,path,marsh);b.set(r.x,hole.height(r.x,r.z)+R,r.z);if(r.drop)showDrop(r.x,r.z);return stop(marsh?'marsh':'water',r.text,at)}
 if(e==='holed'){const {x,z}=hole.pin;b.set(x,hole.height(x,z)-.5,z);p.done=true;p.scores[holeIndex]=p.strokes;return stop('holed',`Eingelocht mit ${p.strokes} ${p.strokes===1?'Schlag':'Schlägen'} (${toPar(p.strokes-hole.par)}).`,at)}
 stop('rest','Nächster Schlag.',at);
}

// ---------- Wasser: Erleichterung nach Regel 17 (ein Strafschlag) ----------
// Gesucht ist der Punkt, an dem der Ball zuletzt die Grenze zum Wasser überquert hat (aus der aufgezeichneten
// Flugbahn, verfeinert durch Halbieren). Dann je nach Pfahlfarbe (hole.penalty):
//   rot:  Drop innerhalb von zwei Schlägerlängen von diesem Punkt, nicht näher zur Fahne
//   gelb: zurück auf der Linie Fahne -> Kreuzungspunkt, Drop hinter dem Wasser
// Immer erlaubt ist Schlag und Distanz (von der letzten Stelle). Das Spiel wählt die Möglichkeit, die näher zur
// Fahne liegt, und bevorzugt einen Drop außerhalb von Bunkern.
const CLUB_LEN=1.1; // eine Schlägerlänge (Driver, ohne Putter) in Metern
const wet=(x,z)=>{const s=hole.surface(x,z);return s==='water'||s==='marsh'};
const dry=(x,z)=>!wet(x,z)&&!hole.isOut(x,z)&&!hole.steep?.(x,z); // nicht an einer Klippe droppen
// Rundherum trocken im Abstand R (der Golfer steht gut 1,5 m neben dem Ball, er soll nicht im Wasser stehen)
const clear=(q,R)=>{for(let a=0;a<6.283;a+=.524)for(const r of[R,R/2])if(!dry(q.x+Math.cos(a)*r,q.z+Math.sin(a)*r))return false;return true};
function crossing(pts){
 for(let i=pts.length-1;i>0;i--){
  const a=pts[i-1],b=pts[i];
  if(wet(b.x,b.z)&&!wet(a.x,a.z)){
   let lo={x:a.x,z:a.z},hi={x:b.x,z:b.z};
   for(let k=0;k<20;k++){const m={x:(lo.x+hi.x)/2,z:(lo.z+hi.z)/2};if(wet(m.x,m.z))hi=m;else lo=m}
   return lo;
  }
 }
 return null;
}
export function waterRelief(p,pts,marsh=false){
 const last={x:p.last.x,z:p.last.z},pin=hole.pin,dp=q=>Math.hypot(q.x-pin.x,q.z-pin.z);
 const hit=marsh?'Im Morast!':'Platsch!';
 const back={...last,drop:false,text:`${hit} Ein Strafschlag, zurück zur letzten Stelle.`};
 const e=crossing(pts);if(!e)return back;
 const color=hole.penalty(e.x,e.z),cost=q=>dp(q)+(hole.surface(q.x,q.z)==='sand'?15:0);
 let best=null;
 if(color==='yellow'){
  // Linie von der Fahne durch den Kreuzungspunkt nach hinten verlängern bis auf trockenen Boden
  const L=dp(e)||1,ux=(e.x-pin.x)/L,uz=(e.z-pin.z)/L;
  for(const R of[2,1.2,0])for(let t=.5;t<80&&!best;t+=.25){const q={x:e.x+ux*t,z:e.z+uz*t};if(dry(q.x,q.z)&&(!R||clear(q,R)))best=q}
 }else{
  const lim=dp(e);
  // innerhalb von zwei Schlägerlängen, nicht näher zur Fahne; erst mit 2 m Platz rundherum, sonst weniger
  for(const R of[2,1.2,0]){
   for(let r=.3;r<=2*CLUB_LEN+R;r+=.2)for(let a=0;a<6.283;a+=.2){
    const q={x:e.x+Math.cos(a)*r,z:e.z+Math.sin(a)*r};
    if(dry(q.x,q.z)&&dp(q)>=lim-.01&&(!R||clear(q,R))&&(!best||cost(q)<cost(best)))best=q;
   }
   if(best)break;
  }
 }
 if(!best||cost(best)>=cost(last))return back;
 return{...best,drop:true,text:color==='yellow'
  ?`${hit} Ein Strafschlag. Drop dahinter auf der Linie zur Fahne (gelbe Pfähle).`
  :`${hit} Ein Strafschlag. Drop neben der Stelle, an der der Ball hineinging (rote Pfähle, zwei Schlägerlängen).`};
}
// Markierung „Drop hier“: ein Ring am Boden, bis zum nächsten Schlag
const dropMark=new THREE.Mesh(new THREE.RingGeometry(.35,.5,28),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85,depthWrite:false}));
dropMark.rotation.x=-Math.PI/2;dropMark.visible=false;scene.add(dropMark);
function showDrop(x,z){dropMark.position.set(x,hole.height(x,z)+.03,z);dropMark.visible=true}

// Liegt der Ball (gemessen entlang der Bahnlinie) vor dem roten Damenabschlag? Ohne eingezeichneten
// Damenabschlag gilt eine Stelle nach 12 % der Bahn (mindestens 20 m).
function shortOfLadies(b){
 const path=hole.path,lt=hole.ladyTee,at=lt?project(path,lt.x,lt.z).s:Math.max(20,pathLength(path)*.12);
 return project(path,b.x,b.z).s<at-1;
}
function lady(){
 ladyTune();
 const el=$('lady');if(!el)return;el.hidden=false;el.classList.remove('go');void el.offsetWidth;el.classList.add('go');
 clearTimeout(lady.t);lady.t=setTimeout(()=>el.hidden=true,3200);
}

// Schlaggeräusch zum Treffmoment (180 ms nach dem Loslassen): Aufnahme je Schlägerart, sonst erzeugt
function strike(i,power){
 const name=i===PUTTER?'treffer-putter':i===0||i===2?'treffer-driver':i>=8?'treffer-wedge':'treffer-eisen';
 const vol=i===PUTTER?.35+.5*Math.min(1,power):.45+.55*Math.min(1,power);
 if(sound(name,vol,.18,.96+Math.random()*.08))return;
 noise(900,.18,.3*power);noise(3500,.06,.9,.18);tone(1400,300,.07,.5*power+.1,.18);
}
// Chance, den Ball sauber aus dem hohen Rough zu schlagen, je Schläger (Index in CLUBS): Driver kaum, Eisen 5 10 %,
// Eisen 7 gut ein Drittel, Pitching Wedge 80 %, Sand Wedge 95 %
export const DEEP_OK=[.04,.07,.15,.1,.2,.35,.5,.65,.8,.95,1];
// Ergebnis gegenüber Par in Worten
export function toPar(n){return n===0?'Par':n===-1?'Birdie':n===-2?'Eagle':n<-2?`${-n} unter Par`:n===1?'Bogey':n===2?'Doppel-Bogey':`${n} über Par`}

// Ball liegt still: Geräusch, Auswertung, dann ist der Nächste dran.
function stop(kind,t,at){
 if(kind==='water'){noise(700,.7,.8);noise(2000,.4,.4,.1)}
 if(kind==='marsh'){noise(220,.35,.7);noise(500,.25,.3,.05);kind='water'} // dumpfes Plumpsen, sonst wie Wasser
 if(kind==='holed'){if(!sound('loch',.9)){tone(500,200,.15,.4);[523,659,784,1047].forEach((f,i)=>tone(f,f,.35,.25,.3+i*.14))}
  // Par: Applaus. Birdie: dazu ein kleines Feuerwerk hinter dem Grün, Eagle oder besser: ein großes
  const diff=current.strokes-hole.par;
  if(diff<=0)applause(diff===0?1:diff===-1?1.3:1.7);
  if(diff<0){const d=new THREE.Vector3();cam.getWorldDirection(d);d.y=0;d.normalize();
   fireworks({x:hole.pin.x,y:hole.height(hole.pin.x,hole.pin.z),z:hole.pin.z},diff===-1?3:8,{x:d.x,z:d.z},cam.position)}}
 S.flying=false;v.set(0,0,0);
 if(shot){showShot(current,analyse(shot,kind,at));shot=null}
 // Max-Score: Wer mit dem nächsten Schlag nicht mehr unter der Grenze bleiben kann, nimmt auf (zählt die Grenze)
 const cap=maxScoreFor(hole.par),capped=kind!=='holed'&&cap&&!current.done&&current.strokes>=cap-1;
 if(capped){current.done=true;current.scores[holeIndex]=cap;
  const {x,z}=hole.pin;current.ball.position.set(x,hole.height(x,z)-.5,z);
  t=`${kind==='rest'?'':t+' '}Max-Score erreicht: Ball aufgenommen, die Bahn zählt ${cap} Schläge (${toPar(cap-hole.par)}).`}
 // Damenabschlag nicht erreicht: kleine Melodie und „Lady!“ im Bild
 if(kind==='rest'&&current.strokes===1&&!theme.space&&shortOfLadies(current.ball.position)){lady();t=`Lady! ${t}`}
 if(many()&&(kind!=='rest'||capped))t=`${current.name}: ${t}`;
 advance(kind==='rest'&&many()&&!capped?'':t);
}

const last=()=>holeIndex>=(S.range?.to??holeCount()-1);
// ganze Runde gespielt (nur dann zählt sie für die Bestenliste des Platzes)
const fullRound=()=>!S.range||S.range.from===0&&S.range.to>=holeCount()-1;
const total=p=>p.scores.reduce((s,x)=>s+(x||0),0);
const parTo=p=>course.holes.reduce((s,h,i)=>s+(p.scores[i]?p.scores[i]-h.par:0),0);
const sign=n=>n>0?`+${n}`:n<0?`−${-n}`:'±0';

// Ganze Runde gespielt: Online-Bestenliste des Platzes zeigen, jeder Spieler kann seine Runde eintragen
function onlineBoard(){
 const el=$('gBoard'),pars=course.holes.map(h=>h.par??3),par=pars.reduce((a,b)=>a+b,0),n=pars.length;
 const done=players.filter(p=>pars.every((_,i)=>p.scores[i]>0));if(!done.length)return;
 showBoard(el,{title:`Weltrangliste ${course.name}`,load:()=>topGolf(course.id,10),
  line:t=>`${t.name} – ${t.strokes} Schläge (${sign(t.toPar)})`,
  entries:done.map(p=>({label:`${p.name}: ${total(p)} eintragen`,name:p.name,submit:nm=>submitGolf(course.id,{name:nm,strokes:total(p),par,holes:n})}))});
 const x=Object.assign(document.createElement('button'),{className:'x',textContent:'✕',onclick:()=>{el.hidden=true}});el.prepend(x);
}

// Zug weitergeben. t = Meldung zum letzten Schlag (kann leer sein).
export function advance(t=''){
 const n=whoIsNext();
 if(!n){
  // Loch fertig: Scorecard zeigen, mit dem roten Knopf geht es weiter
  S.roundOver=true;const end=last(),label=end?'Neue Runde':'Nächstes Loch';
  broadcast({t:'turn',all:true,label});if(!S.host)$('swing').textContent=label;
  let m;
  // Runde komplett: in die Platz-Bestenliste eintragen
  const fresh=end&&fullRound()?recordBest():[];
  if(fresh.length)t=`${t} ${fresh.join(' und ')} ${fresh.length>1?'stehen':'steht'} jetzt in der Bestenliste dieses Platzes!`;
  if(end&&holeCount()>1)m=`${t} Runde beendet: ${players.map(p=>`${p.name} ${total(p)} (${sign(parTo(p))})`).join(', ')}. Tippe auf den roten Knopf für eine neue Runde.`;
  else if(end)m=`${t}${many()?' '+players.map(p=>`${p.name} ${p.strokes}`).join(', ')+'.':''} Tippe auf den roten Knopf für eine neue Runde.`;
  else m=`${t} Loch ${holeIndex+1} beendet. Tippe auf den roten Knopf für Loch ${holeIndex+2}.`;
  if(end&&fullRound())onlineBoard();
  say(m.trim());info();updateCard();if(holeCount()>1||fresh.length)showCard(true);return;
 }
 const same=n===current;
 takeTurn(n);
 say(many()&&!same?`${t} ${n.name} ist dran.`.trim():t||'Nächster Schlag.');
}

// n ist am Zug: Golfer wechselt Hemdfarbe, schaut zum Ziel, nimmt seinen Schläger.
export function takeTurn(n){
 setCurrent(n);S.holding=false;S.turn=0;setStance(0);
 setShirt(n.color);face();setClub(n.club);autoClub();
 broadcast({t:'turn',id:n.id,name:n.name,color:css(n.color)});
 info();updateCard();
}

// Loch i beginnen: Welt bauen, alle auf den Abschlag. Wer am letzten Loch am besten war, beginnt (Ehre).
function startHole(i){
 buildWorld(course.id,i);dropMark.visible=false;
 for(const p of players){p.strokes=0;p.done=false;p.club=4;toTee(p)}
 S.roundOver=false;newWind(theme.wind);hideShot();showCard(false);
 if(!S.host)$('swing').textContent=S.motion?'Halten und schwingen':'Halten und schlagen';
 if(!players.length){updateCard();return info()}
 const prev=i-1,first=prev<0?players[0]:[...players].sort((a,b)=>(a.scores[prev]??99)-(b.scores[prev]??99))[0];
 takeTurn(first);
 const head=holeCount()>1?`Loch ${i+1}, Par ${hole.par}, ${Math.round(hole.length??Math.hypot(hole.pin.x-hole.tee.x,hole.pin.z-hole.tee.z))} m.`:'Neue Runde.';
 say(many()?`${head} ${first.name} beginnt.`:head);
}
export function nextHole(){startHole(holeIndex+1)}
// Neue Runde ab Loch 1, Scorecard leeren.
export function newRound(){$('gBoard').hidden=true;for(const p of players)p.scores=[];startHole(S.range?.from??0)}

// Knopf gedrückt (am Bildschirm oder vom Handy gemeldet): Kraft laden, nächstes Loch oder neue Runde.
export function press(){
 if(S.roundOver)return last()?newRound():nextHole();
 if(!current||S.flying)return;S.holding=true;S.charge=0;S.peak=0;S.remotePeak=0;S.t0=performance.now();
}
// Knopf losgelassen: mit Knopfkraft (charge) oder mit gemessenem Schwung p schlagen.
// raw = Schwung geteilt durch kalibrierten Vollschwung, ungekappt (kann über 1 liegen).
// Putten: Schwung zu 70 % aus der Ausholweite (PUTT_AMP Grad = volle Putterkraft), zu 30 % aus dem Tempo;
// die Länge wächst mit dem Quadrat davon (puttPower in clubs.js)
export function release(isMotion,p,pk,raw,f=null,amp=null){
 if(!S.holding)return;S.holding=false;
 if(!isMotion)return hit(+$('club').value===PUTTER?puttPower(S.charge*1.15):Math.max(.05,S.charge));
 if(pk<60)return say('Zu wenig Schwung. Versuch es nochmal.');
 const r=raw??p;
 // Putter: Schwung zählt doppelt (PUTT_GAIN), ohne Überschwung (ein zu fester Putt rollt einfach weiter)
 if(+$('club').value===PUTTER){
  const byRate=Math.min(1.3,r*PUTT_GAIN),x=amp!=null?.7*Math.min(1.35,amp/PUTT_AMP)+.3*byRate:byRate;
  return hit(puttPower(x),{raw:r,spray:0,putt:true,amp});
 }
 const face=faceEffect(f),o=overswing(r,Math.sign(face));
 hit(o.power,{raw:r,spray:o.spray,face,measured:!!f&&!!settings.face});
}
