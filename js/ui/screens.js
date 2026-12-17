// Bildschirme vor dem Spiel: Start (Rolle wählen), Platzwahl, Lobby (Bildschirm), Beitreten und Warten (Handy).
import {$} from '../util.js';
import {COURSES} from '../courses/index.js';
import {buildWorld} from '../world/index.js';
import {addPlayer} from '../players.js';
import {takeTurn} from '../game.js';
import {say} from '../hud.js';
import {host,startRound,join,load} from '../net.js';

const IDS=['start','course','lobby','join','wait'];
// Einen Bildschirm zeigen (id=null: alle aus, Spiel sichtbar). note = Hinweiszeile darin.
export function show(id,note){
 $('screens').hidden=!id;
 for(const s of IDS)$('s-'+s).hidden=s!==id;
 if(id&&note!==undefined){const n=$('s-'+id).querySelector('.note');if(n)n.textContent=note}
}

let mode='';// 'host' oder 'solo'

// ---------- Start ----------
$('goHost').onclick=()=>{mode='host';courses()};
$('goSolo').onclick=()=>{mode='solo';courses()};
$('goJoin').onclick=()=>show('join','');

// ---------- Platzwahl ----------
function courses(){
 $('courseList').replaceChildren(...COURSES.map(c=>{
  const b=document.createElement('button');b.className='card';
  const h=document.createElement('b'),p=document.createElement('small');h.textContent=c.name;p.textContent=c.description||'';
  b.append(h,p);b.onclick=()=>chosen(c.id);return b;
 }));
 show('course');
}
$('courseBack').onclick=()=>show('start');

function chosen(id){
 buildWorld(id);
 if(mode==='solo'){
  takeTurn(addPlayer({id:'local',name:'Spieler 1',local:true}));
  show(null);say('Halte den roten Knopf, um die Kraft zu laden. Loslassen schlägt.');
  return;
 }
 // Bildschirm: keine eigenen Knöpfe, gespielt wird mit den Handys
 for(const i of['reload','cal','club','swing','left','right','sens'])$(i).hidden=true;
 $('lobbyCode').textContent='…';$('lobbyLink').textContent='';$('startRound').disabled=true;
 $('lobbyCourse').textContent=`Platz: ${COURSES.find(c=>c.id===id).name}`;
 show('lobby','Verbindung wird vorbereitet …');
 host(code=>{
  $('lobbyCode').textContent=code;
  $('lobbyLink').textContent=`${location.origin}${location.pathname}?join=${code}`;
  show('lobby','Öffne diese Seite auf den Handys, tippe auf „Ich bin Spieler“ und gib den Code ein.');
 },text=>show('lobby',text));
}

$('startRound').onclick=()=>{startRound();show(null)};
$('lobbyCancel').onclick=()=>location.replace(location.pathname);

// ---------- Beitreten (Handy) ----------
$('code').value=load('golfPad');$('name').value=load('golfName');
$('joinBtn').onclick=()=>{
 const code=$('code').value.trim(),name=$('name').value.trim();
 if(!/^\d{4}$/.test(code))return show('join','Gib den vierstelligen Code vom Bildschirm ein.');
 show('join','Verbinde …');join(code,name);
};
$('joinBack').onclick=()=>show('start');

// Handy: angemeldet, wartet auf den Start
export function showWelcome(name,color){
 const me=$('waitMe');me.replaceChildren();const dot=document.createElement('i');dot.style.background=color;me.append(dot,`Du bist ${name}`);
 show('wait','Warte, bis der Bildschirm die Runde startet …');
}

// Spielerliste in Lobby (Bildschirm) und Warteraum (Handy)
export function renderLobby(list,courseName){
 for(const id of['lobbyList','waitList'])$(id).replaceChildren(...list.map(p=>{
  const li=document.createElement('li'),dot=document.createElement('i');dot.style.background=p.color;li.append(dot,p.name);
  if(!p.on)li.className='off';return li;
 }));
 for(const id of['lobbyCourse','waitCourse'])$(id).textContent=courseName?`Platz: ${courseName}`:'';
 $('startRound').disabled=!list.length;
 $('startRound').textContent=list.length?`Runde starten (${list.length} Spieler)`:'Runde starten';
}

// Handy: Runde läuft, Schläger-Ansicht zeigen
export function enterPad(){document.documentElement.classList.add('pad');show(null)}

// Einstieg: mit ?join=1234 direkt zum Beitreten, sonst Startbildschirm
export function boot(){
 const code=new URLSearchParams(location.search).get('join');
 if(code&&/^\d{4}$/.test(code)){$('code').value=code;show('join','')}
 else show('start');
}
