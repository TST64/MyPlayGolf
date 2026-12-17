// Schläger: Liste, Auswahl (Dropdown am Bildschirm, Knöpfe am Handy) und automatische Wahl.
import {$} from './util.js';
import {S,send} from './state.js';
import {dress} from './golfer.js';
import {info} from './hud.js';
import {current,distance,tell} from './players.js';

// [Name, Höchstgeschwindigkeit in m/s, Loft in Grad]
export const CLUBS=[['Driver',72,11],['Holz 5',55,17],['Eisen 4',46,22],['Eisen 5',42,26],['Eisen 6',38,30],['Eisen 7',35,34],['Eisen 8',32,38],['Eisen 9',29.5,43],['Pitching Wedge',27,49],['Sand Wedge',24,56],['Putter',11,0]];
CLUBS.forEach((c,i)=>$('club').add(new Option(c[0],i)));$('club').value=4;
const wear=i=>dress(i,CLUBS[i][2]);
wear(4);

export const mark=i=>[...$('clubs').children].forEach((x,k)=>x.classList.toggle('on',k===+i));
CLUBS.forEach((c,i)=>{const x=document.createElement('button');x.textContent=c[0].replace('Pitching Wedge','PW').replace('Sand Wedge','SW');x.onclick=()=>{if(!S.myTurn)return;$('club').value=i;mark(i);send({t:'club',v:i})};$('clubs').append(x)});

// Schläger des aktuellen Spielers wechseln; der Golfer greift dabei zum Bag (changeAt), der Kopf wechselt nach 0,7 s.
export function setClub(i){mark(i);$('club').value=i;if(current)current.club=+i;if(+i!==S.shown){S.shown=+i;S.changeAt=performance.now();setTimeout(()=>wear(S.shown),700)}info()}
$('club').onchange=()=>{const i=+$('club').value;if(S.pad)send({t:'club',v:i});else setClub(i)};

// Nahe am Loch den Putter nehmen, danach wieder Eisen 7. Das Handy des Spielers erfährt die Wahl.
export function autoClub(){if(!current)return;const i=distance(current)<12?10:current.club===10?5:current.club;setClub(i);tell(current,{t:'club',v:i})}
