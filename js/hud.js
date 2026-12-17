// Anzeige oben links (info), Spielerliste oben rechts (board) und Meldungszeile (say).
import {$} from './util.js';
import {S} from './state.js';
import {wind} from './wind.js';
import {CLUBS} from './clubs.js';
import {players,current,distance,online,broadcast,css} from './players.js';

let lastBoard='';
export function info(){
 const club=CLUBS[$('club').value],arrow='↑↗→↘↓↙←↖'[((Math.round((Math.atan2(wind.x,-wind.z)-S.aim)/.7854)%8)+8)%8];
 $('info').textContent=!current?`Wind ${Math.round(wind.v)} m/s. Warte auf Spieler …`
  :`${players.length>1?current.name+': ':''}Wind ${Math.round(wind.v)} m/s ${arrow}, Schläge ${current.strokes}, noch ${Math.round(distance(current))} m, ${club[0]} (${club[2]}°)`;
 // Liste nur bei mehreren Spielern und nur neu schreiben, wenn sich etwas geändert hat
 const esc=s=>s.replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
 const html=players.length<2?'':players.map(p=>`<div class="${p===current&&!S.roundOver?'now':''}${online(p)?'':' off'}"><i style="background:${css(p.color)}"></i>${esc(p.name)} <b>${p.strokes}</b>${p.done?' ✓':''}</div>`).join('');
 if(html!==lastBoard){lastBoard=html;$('board').innerHTML=html;$('board').hidden=!html}
}

// Meldung anzeigen; der Bildschirm schickt sie auch an alle Handys.
export function say(t){$('msg').textContent=t;if(!S.pad)broadcast({t:'msg',v:t})}
