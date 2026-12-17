// Anzeige oben links (info) und Meldungszeile (say).
import {$,d} from './util.js';
import {S} from './state.js';
import {wind} from './wind.js';
import {hole} from './courses/testplatz.js';
import {CLUBS} from './clubs.js';
import {ball} from './game.js';

export function info(){const arrow='↑↗→↘↓↙←↖'[((Math.round((Math.atan2(wind.x,-wind.z)-S.aim)/.7854)%8)+8)%8];
$('info').textContent=`Wind ${Math.round(wind.v)} m/s ${arrow}, Schläge ${S.strokes}, noch ${Math.round(d(hole,ball.position.x,ball.position.z))} m, ${CLUBS[$('club').value][0]} (${CLUBS[$('club').value][2]}°)`}

// Meldung anzeigen; der Bildschirm schickt sie auch ans verbundene Handy.
export function say(t){$('msg').textContent=t;if(S.link&&!S.pad&&S.link.open)S.link.send({t:'msg',v:t})}
