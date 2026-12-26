// Verbindung Bildschirm (Host) <-> Handys (Schläger) über PeerJS.
// Der Bildschirm meldet sich als ID+Code an, beliebig viele Handys verbinden sich mit diesem Code.
//
// Nachrichten Handy -> Bildschirm
//   hello {id,name}            Anmelden bzw. Wiederverbinden (id bleibt im Handy gespeichert)
//   down {motion}              Schlagknopf gedrückt
//   peak {v}                   laufende Schwungstärke 0..1 für den Kraftbalken
//   up {motion,p,peak,raw,face} Schlagknopf losgelassen; p = Kraft 0..1, raw = Schwung/Vollschwung ungekappt,
//                              face = Schlagfläche {deg,dz} (positiv offen) oder null, solange nicht eingelernt (face.js),
//                              amp = Ausholweite in Grad (für Putts)
//   cancel                     Schwung abgebrochen
//   turn {v}                   Zielen: -1 links, 0 stopp, 1 rechts
//   club {v}                   Schläger gewählt
//   stance {v}                 Stand zum Ball: -1 links (flacher), 0 Mitte, 1 rechts (höher)
//   ready                      Buggy-Rennen: Handy hat die Strecke aufgebaut
//   car {l,lap,next,prog,pen,done,laps}  Buggy-Rennen: Lage des eigenen Buggys (das Handy rechnet ihn selbst, buggy.js)
//   pilot {f,r,turn,thrust}    Mondlandung: Steuerung des Piloten (f/r Neigung −1..1, turn −1/0/1, thrust an/aus), 15-mal je Sekunde
//   pilot {skip|cam|again}     Mondlandung: Anflug überspringen, Kamera wechseln, nächster Versuch
// Nachrichten Bildschirm -> Handy
//   welcome {id,name,color}    Anmeldung bestätigt
//   lobby {players,course}     Spielerliste [{name,color,on}] und Platzname, solange die Lobby offen ist
//   start {mode}               Runde läuft, Handy wechselt zur Schläger-Ansicht; mode 'buggy': Lenkrad fürs Rennen
//   start {mode:'buggy',roster} Buggy-Rennen: Fahrer in Startreihenfolge [{id,name,color}]
//   count                      Buggy-Rennen: alle bereit, Ampel läuft
//   cars {l}                   Buggy-Rennen: Lage aller Buggys (10-mal je Sekunde)
//   race {…}                   Buggy-Rennen: place/of, msg, end (Ergebnis)
//   start {mode:'lander',pilot} Mondlandung: pilot = {id,name,color} steuert diesen Versuch
//   lander {…}                 Mondlandung: Fluglage (alt, vy, vh, tilt, dist, fuel, phase, safe), msg oder result {title,lines}
//   turn {id,name,color}       wer jetzt dran ist; {all:true,label} = Loch vorbei, jeder darf weiterschalten
//   card {c,show}              Scorecard-Daten (siehe scorecard.js); show = ein- bzw. ausblenden
//   msg {v}                    Meldungstext
//   club {v}                   Schläger des Spielers wurde geändert
//   shot {lines}               Auswertung des eigenen Schlags (Textzeilen)
//   end                        Bildschirm hat das Spiel beendet, Handy geht zum Beitreten zurück
//
// Verbindungsweg (direkt oder umgeleitet) ermittelt jede Seite selbst aus den WebRTC-Statistiken (ice.js).
// Eingaben nimmt der Bildschirm nur vom Spieler an, der gerade dran ist.
import {$} from './util.js';
import {S,send} from './state.js';
import {say,info} from './hud.js';
import {press,release,advance,takeTurn,newRound,setStance} from './game.js';
import {markStance} from './input.js';
import {setClub,mark} from './clubs.js';
import {players,current,addPlayer,removePlayer,online,tell,broadcast,css} from './players.js';
import {course} from './courses/index.js';
import {show,renderLobby,showWelcome,enterPad} from './ui/screens.js';
import {renderShot} from './feedback.js';
import {updateCard,padCard} from './scorecard.js';
import {peerOptions,route,ROUTE_TEXT,HOTSPOT} from './ice.js';
import {startBuggy,raceMsg,raceNet} from './buggy.js';
import {enterDrive,leaveDrive,driveUpdate} from './ui/drive.js';
import {startLander,landerPilot} from './lander.js';
import {enterPilot,leavePilot,pilotUpdate} from './ui/pilot.js';

const ID='myplaygolf-tst64-';
export function load(k){try{return localStorage.getItem(k)||''}catch(e){return''}}
export function save(k,v){try{localStorage.setItem(k,v)}catch(e){}}

// ================= Bildschirm =================

// Sitzung eröffnen. onCode(code) sobald der Code gilt, onFail(text) bei Fehler.
export function host(onCode,onFail){
 if(!window.Peer)return onFail('Verbindungsbibliothek nicht geladen. Prüfe die Internetverbindung.');
 S.host=true;S.lobby=true;
 const code=load('golfCode')||String(Math.floor(1000+Math.random()*9000));save('golfCode',code);
 const peer=new Peer(ID+code,peerOptions());
 peer.on('open',()=>onCode(code));
 peer.on('error',e=>{if(e.type==='unavailable-id')save('golfCode','');onFail(e.type==='network'||e.type==='server-error'||e.type==='socket-error'?'Der Vermittlungsdienst ist nicht erreichbar. Prüfe die Internetverbindung.':'Verbindung fehlgeschlagen. Bitte nochmal versuchen.')});
 peer.on('connection',c=>{
  // Sobald die Verbindung steht: Weg ermitteln und in der Lobby anzeigen
  c.on('open',()=>setTimeout(async()=>{const p=players.find(p=>p.conn===c);if(p){p.via=await route(c);if(S.lobby)lobbyUpdate()}},1500));
  c.on('data',m=>{
   if(m.t==='hello')return hello(c,m);
   const p=players.find(p=>p.conn===c);if(!p||S.lobby)return;
   if(S.race){if(m.t==='car'||m.t==='ready')raceMsg(p.id,m);return}
   if(S.lunar){if(m.t==='pilot')landerPilot(p.id,m);return}
   // Nach Rundenende darf jeder die neue Runde starten, sonst nur wer dran ist.
   if(p!==current&&!(S.roundOver&&m.t==='down'))return;
   if(m.t==='down'){S.remote=m.motion;press()}
   if(m.t==='peak')S.remotePeak=m.v;
   if(m.t==='up')release(m.motion,m.p,m.peak,m.raw,m.face,m.amp);
   if(m.t==='cancel')S.holding=false;
   if(m.t==='turn')S.turn=m.v;
   if(m.t==='stance')setStance(m.v);
   if(m.t==='club'){if(S.flying)tell(p,{t:'club',v:S.shown});else{setClub(m.v);if(+$('club').value!==+m.v)tell(p,{t:'club',v:+$('club').value})}}
  });
  c.on('close',()=>{
   const p=players.find(p=>p.conn===c);if(!p)return;
   p.conn=null;
   // In der Lobby einfach austragen, im Spiel bleibt der Ball liegen (Wiederverbinden möglich).
   if(S.lobby){removePlayer(p);return lobbyUpdate()}
   const t=`${p.name} ist getrennt.`;
   if(p===current&&!S.flying&&!S.roundOver){S.holding=false;S.turn=0;advance(t)}
   else say(t);
   info();
  });
 });
}

// Spielerliste an Lobby-Anzeige und Handys
function lobbyUpdate(){
 const list=players.map(p=>({name:p.name,color:css(p.color),on:online(p),via:p.via||''}));
 const label=S.lunar?'Mondlandung · das Handy ist die Steuerung':S.race?'Mondbuggy-Rennen · das Handy ist das Lenkrad':'';
 renderLobby(list,course.name,label);
 if(S.lobby)broadcast({t:'lobby',players:list,course:course.name,label});
}

// Lobby schließen, Runde beginnen
export function startRound(){
 S.lobby=false;
 if(S.race)return startRace();
 if(S.lunar)return startLunar();
 broadcast({t:'start'});
 newRound();
}
// Buggy-Rennen: jeder Spieler bekommt einen Buggy, die Handys werden zu Lenkrädern
function startRace(){
 for(const p of players){if(p.ball)p.ball.visible=false;p.raced=true}
 const roster=players.map(p=>({id:p.id,name:p.name,color:p.color}));
 broadcast({t:'start',mode:'buggy',roster});
 startBuggy(roster,{
  tell:(c,m)=>tell(players.find(p=>p.id===c.id),m),
  broadcast,
  again:startRace,
  quit:()=>broadcast({t:'end'})});
}

// Mondlandung: ein Handy steuert, nach jedem Versuch ist der Nächste dran (wer verbunden ist)
let pilotNo=-1,pilot=null;
function startLunar(){
 for(const p of players)if(p.ball)p.ball.visible=false;
 const on=players.filter(online),list=on.length?on:players;
 pilotNo=(pilotNo+1)%Math.max(1,list.length);const p=list[pilotNo];
 pilot=p?{id:p.id,name:p.name,color:css(p.color)}:{id:'',name:'Niemand',color:'#fff'};
 broadcast({t:'start',mode:'lander',pilot});
 startLander({net:{pilot,send:broadcast,again:startLunar,quit:()=>broadcast({t:'end'})}});
}

// Handy meldet sich an. Bekannte ID: Spieler bekommt seinen Ball zurück. Neue ID: neuer Spieler am Abschlag.
function hello(c,m){
 const name=String(m.name||'').trim().slice(0,16);
 let p=players.find(p=>p.id===m.id);
 if(p){if(p.conn&&p.conn!==c)p.conn.close();p.conn=c;if(name)p.name=name}
 else p=addPlayer({id:String(m.id),name,conn:c});
 tell(p,{t:'welcome',id:p.id,name:p.name,color:css(p.color)});
 if(S.lobby)return lobbyUpdate();
 // Mondlandung läuft: Steuerung bzw. Zuschauen
 if(S.lunar){tell(p,{t:'start',mode:'lander',pilot});return}
 // Rennen läuft: zurück ans Lenkrad (wer neu ist, fährt ab dem nächsten Rennen mit)
 if(S.race){tell(p,{t:'race',msg:p.raced?'Wieder verbunden. Ab dem nächsten Rennen fährst du wieder mit.':'Du bist dabei. Mit „Neues Rennen“ am Bildschirm fährst du mit.'});return}
 // Runde läuft schon: direkt ins Spiel
 tell(p,{t:'start'});
 if(!current||(S.roundOver&&!p.done)){S.roundOver=false;takeTurn(p)}  // allein oder alle anderen fertig
 else if(S.roundOver)tell(p,{t:'turn',all:true,label:'Weiter'});
 else tell(p,{t:'turn',id:current.id,name:current.name,color:css(current.color)});
 say(`${p.name} ist dabei.${p===current?' Los geht’s!':''}`);
 info();updateCard();
}

// ================= Handy =================

let padPeer=null;
// Mit dem Bildschirm verbinden. Fehler und Trennung landen wieder im Beitreten-Bildschirm.
export function join(code,name){
 if(!window.Peer)return show('join','Verbindungsbibliothek nicht geladen. Prüfe die Internetverbindung.');
 save('golfPad',code);save('golfName',name);
 S.myId=load('golfId')||Math.random().toString(36).slice(2,10);save('golfId',S.myId);
 if(padPeer)padPeer.destroy();
 const peer=padPeer=new Peer(peerOptions());
 if(!S.motion)$('sens').onclick();
 navigator.wakeLock&&navigator.wakeLock.request('screen').catch(()=>{});
 // Kommt die Verbindung nicht zustande, liegt es fast immer am Netz: Hinweis auf den Hotspot.
 const fail=t=>{if(peer===padPeer){clearTimeout(slow);show('join',t)}};
 const slow=setTimeout(()=>{if(!S.link||!S.link.open)fail(`Keine Verbindung zum Bildschirm. ${HOTSPOT}`)},15000);
 peer.on('error',e=>fail(e.type==='peer-unavailable'?'Bildschirm nicht gefunden. Prüfe den Code.':
  e.type==='network'||e.type==='server-error'||e.type==='socket-error'?'Der Vermittlungsdienst ist nicht erreichbar. Prüfe die Internetverbindung.':
  `Verbindung fehlgeschlagen. ${HOTSPOT}`));
 peer.on('open',()=>{
  const link=S.link=peer.connect(ID+code,{reliable:true});
  link.on('iceStateChanged',s=>{if(s==='failed'&&link===S.link)fail(`Die direkte Verbindung ist gescheitert. ${HOTSPOT}`)});
  link.on('open',async()=>{clearTimeout(slow);S.pad=true;send({t:'hello',id:S.myId,name});
   await new Promise(r=>setTimeout(r,1500));const via=await route(link);
   if(via&&link===S.link)$('me').title=$('waitVia').textContent=`Verbindung: ${ROUTE_TEXT[via]}`});
  link.on('data',m=>{
   if(m.t==='welcome'){$('me').innerHTML='';const dot=document.createElement('i');dot.style.background=m.color;$('me').append(dot,`Du bist ${m.name}`);showWelcome(m.name,m.color)}
   if(m.t==='lobby')renderLobby(m.players,m.course,m.label);
   if(m.t==='start'){if(m.mode==='buggy')enterDrive(m.roster);else if(m.mode==='lander')enterPilot(m.pilot);else{leaveDrive();leavePilot();enterPad()}}
   if(m.t==='lander')pilotUpdate(m);
   if(m.t==='race')driveUpdate(m);
   if(m.t==='count'||m.t==='cars')raceNet(m);
   if(m.t==='msg')say(m.v);
   if(m.t==='stance')markStance(m.v);
   if(m.t==='club'){$('club').value=m.v;mark(m.v)}
   if(m.t==='shot')renderShot($('padShot'),m.lines);
   if(m.t==='card')padCard(m.c,m.show);
   if(m.t==='turn'){S.myTurn=!!m.all||m.id===S.myId;padTurn(m.name,m.all&&(m.label||'Neue Runde'))}
   if(m.t==='end')ended();
  });
  link.on('close',()=>{if(link!==S.link)return;S.myTurn=false;padTurn('');show('join','Verbindung getrennt. Tippe auf „Verbinden“, um weiterzuspielen.')});
 });
}

// Bildschirm hat das Spiel beendet: Verbindung lösen und zum Beitreten zurück (gleicher Code geht wieder).
function ended(){
 S.link=null;S.myTurn=false;S.pad=false;padTurn('');leaveDrive();leavePilot();
 if(padPeer){padPeer.destroy();padPeer=null}
 document.documentElement.classList.remove('pad');
 for(const id of['padShot','padCard'])$(id).hidden=true;
 show('join','Der Bildschirm hat das Spiel beendet. Mit dem Code kannst du wieder beitreten.');
}

// Schlagknopf am Handy zeigt, ob man dran ist. all = Beschriftung, wenn das Loch vorbei ist (jeder darf weiter).
function padTurn(name,all){
 const sw=$('swing');sw.classList.toggle('wait',!S.myTurn);
 sw.textContent=all?all:S.myTurn?(S.motion?'Halten und schwingen':'Halten und schlagen'):name?`Warte, ${name} ist dran`:'Nicht verbunden';
 if(S.myTurn&&!all)navigator.vibrate&&navigator.vibrate([60,60,60]);
}
