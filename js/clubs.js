// Schläger: Liste, Auswahl (Dropdown am Bildschirm, Knöpfe am Handy) und automatische Wahl.
import {$} from './util.js';
import {S,send} from './state.js';
import {dress} from './golfer.js';
import {info} from './hud.js';
import {current,distance,tell} from './players.js';
import {target,hole} from './courses/index.js';
import {reach} from './physics.js';

// [Name, Höchstgeschwindigkeit in m/s, Loft in Grad]
// Reihenfolge nach Weite, vom weitesten zum kürzesten (die Caddie-Wahl unten setzt das voraus)
export const CLUBS=[['Driver',72,11],['Eisen 4',46,22],['Holz 5',55,17],['Eisen 5',42,26],['Eisen 6',38,30],['Eisen 7',35,34],['Eisen 8',32,38],['Eisen 9',29.5,43],['Pitching Wedge',27,49],['Sand Wedge',24,56],['Putter',11,0]];
// Ein Putt ist ein kurzer, sanfter Schwung: beim Putter zählt der gemessene Schwung doppelt
// (ein halber Vollschwung ist volle Putterkraft).
export const PUTTER=CLUBS.length-1,PUTT_GAIN=2;
// Putten mit Handyschwung: so viel Grad Ausholen ergeben volle Putterkraft (siehe release in game.js)
export const PUTT_AMP=40;
// Putten quadratisch: Länge wächst mit dem Quadrat des Schwungs (kleiner Schwung sehr fein, großer Schwung weit).
// PUTT_AMP Grad = Putterweite aus den Einstellungen (Standard 30 m), mehr Ausholen bis PUTT_MAX (gut 1,6fach).
export const PUTT_MAX=1.6,puttPower=x=>Math.min(PUTT_MAX,Math.max(.03,x*x));
CLUBS.forEach((c,i)=>$('club').add(new Option(c[0],i)));$('club').value=4;
const wear=i=>dress(i,CLUBS[i][2]);
wear(4);

export const mark=i=>[...$('clubs').children].forEach((x,k)=>x.classList.toggle('on',k===+i));
CLUBS.forEach((c,i)=>{const x=document.createElement('button');x.textContent=c[0].replace('Pitching Wedge','PW').replace('Sand Wedge','SW');x.onclick=()=>{if(!S.myTurn)return;if(S.pad){$('club').value=i;mark(i);send({t:'club',v:i})}else setClub(i)};$('clubs').append(x)});

// Abschlag: erster Schlag am Loch oder der Ball liegt (nach Strafschlag) wieder auf der Abschlagfläche.
// Nur dort darf der Ball aufgeteet werden; der Driver passt nur dann.
export const teeShot=()=>{const p=current,b=p?.ball?.position;return!!(p&&(p.strokes===0||hole.surface(b.x,b.z)==='tee'))};
// Liegt der Ball des aktuellen Spielers auf dem Grün, ist nur der Putter erlaubt.
export const onGreen=()=>{const b=current?.ball?.position;return!!(b&&hole&&hole.surface(b.x,b.z)==='green')};
// Schläger des aktuellen Spielers wechseln; der Golfer greift dabei zum Bag (changeAt), der Kopf wechselt nach 0,7 s.
export function setClub(i){if(onGreen())i=PUTTER;mark(i);$('club').value=i;if(current)current.club=+i;if(+i!==S.shown){S.shown=+i;S.changeAt=performance.now();setTimeout(()=>wear(S.shown),700)}info()}
$('club').onchange=()=>{const i=+$('club').value;if(S.pad)send({t:'club',v:i});else setClub(i)};

// Schläger vorschlagen wie ein Caddie: auf dem Grün und nahe am Loch den Putter, sonst den kürzesten Schläger, der das Ziel
// (Fahne bzw. Knick der Bahn) mit voller Kraft erreicht; reicht keiner, den längsten. Den Driver nur am Abschlag
// (vom Boden ist er kaum zu treffen, siehe teeShot und game.js). Das Handy erfährt die Wahl.
// Weite des längsten Schlägers, der hier erlaubt ist (Driver nur vom Abschlag)
export function maxReach(){const from=teeShot()?0:1;let m=0;for(let i=from;i<PUTTER;i++)m=Math.max(m,reach(CLUBS[i],i));return m}
export function pickClub(x,z){
 const t=target(x,z,maxReach()),dist=Math.hypot(t.x-x,t.z-z);
 if(onGreen()||distance(current)<12)return PUTTER;
 const tee=teeShot(),last=tee?0:1;
 // Im hohen Rough rät der Caddie zu einem Wedge (mit wenig Loft bleibt der Schläger im Gras hängen)
 const deep=hole.surface(x,z)==='deep';
 for(let i=9;i>=last;i--)if(reach(CLUBS[i],i)>=dist*.97)return deep?Math.max(i,8):i;
 return deep?8:last;
}
export function autoClub(){if(!current)return;const b=current.ball.position,i=pickClub(b.x,b.z);setClub(i);tell(current,{t:'club',v:i})}
