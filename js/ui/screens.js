// Bildschirme vor dem Spiel: Start (Rolle wählen), Platzwahl, Lobby (Bildschirm), Beitreten und Warten (Handy).
import {$} from '../util.js';
import {COURSES} from '../courses/index.js';
import {startOverview} from '../overview.js';
import {buildWorld} from '../world/index.js';
import {addPlayer} from '../players.js';
import {takeTurn} from '../game.js';
import {say} from '../hud.js';
import {theme} from '../courses/index.js';
import {newWind} from '../wind.js';
import {updateCard,bestOf} from '../scorecard.js';
import {host,startRound,join,load} from '../net.js';
import {startLander} from '../lander.js';
import {loadTurn,saveTurn,ROUTE_TEXT} from '../ice.js';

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
$('goLander').onclick=()=>startLander();
$('goJoin').onclick=()=>show('join','');

// ---------- Platzwahl ----------
function courses(){
 $('courseList').replaceChildren(...COURSES.map(c=>{
  const b=document.createElement('button');b.className='card';
  const h=document.createElement('b'),p=document.createElement('small');h.textContent=c.name;p.textContent=c.description||'';
  if(c.theme?.space)b.classList.add('moon');
  b.append(h,p);
  // echte Plätze: vorher überfliegen
  if(c.overview){const f=document.createElement('span');f.className='flyBtn';f.setAttribute('role','button');f.textContent='✈ Überfliegen';
   f.onclick=e=>{e.stopPropagation();startOverview(c)};b.append(f)}
  // Bestleistung auf diesem Gerät
  const top=bestOf(c.id)[0];if(top){const r=document.createElement('small');r.className='rec';const d=top.toPar;r.textContent=`Platzrekord: ${top.name}, ${top.total} (${d===0?'Par':d>0?'+'+d:'−'+(-d)})`;b.append(r)}
  b.onclick=()=>chosen(c.id);return b;
 }));
 show('course');
}
$('courseBack').onclick=()=>show('start');

async function chosen(id){
 // Plätze mit Messdaten laden diese erst jetzt nach
 const c=COURSES.find(c=>c.id===id);
 if(c.prepare){
  $('courseList').style.opacity=.5;$('courseList').style.pointerEvents='none';document.body.style.cursor='progress';
  try{await c.prepare()}catch(e){console.error(e);alert('Die Platzdaten konnten nicht geladen werden.');return}
  finally{$('courseList').style.opacity='';$('courseList').style.pointerEvents='';document.body.style.cursor=''}
 }
 buildWorld(id);newWind(theme.wind);
 if(mode==='solo'){
  $('reload').hidden=true; // zum Hauptmenü geht es über das Menü oben im Bild
  takeTurn(addPlayer({id:'local',name:'Spieler 1',local:true}));
  show(null);updateCard();say('Halte den roten Knopf, um die Kraft zu laden. Loslassen schlägt.');
  return;
 }
 // Bildschirm: keine eigenen Knöpfe, gespielt wird mit den Handys
 for(const i of['reload','cal','club','swing','aim','stance','optBtn','sens'])$(i).hidden=true;
 $('lobbyCode').textContent='…';$('lobbyLink').textContent='';$('startRound').disabled=true;
 $('lobbyCourse').textContent=`Platz: ${COURSES.find(c=>c.id===id).name}`;
 show('lobby','Verbindung wird vorbereitet …');
 host(code=>{
  $('lobbyCode').textContent=code;
  const url=`${location.origin}${location.pathname}?join=${code}`;
  $('lobbyLink').textContent=url;qr($('lobbyQr'),url);
  show('lobby','Öffne diese Seite auf den Handys, tippe auf „Ich bin Spieler“ und gib den Code ein.');
 },text=>show('lobby',text));
}

// QR-Code mit dem Beitreten-Link: Handykamera drauf, Seite öffnet sich mit eingetragenem Code.
// Die Bibliothek wird erst hier geladen; ohne Internet bleibt es beim Code und Link.
function qr(canvas,url){
 const draw=()=>{
  const q=window.qrcode(0,'M');q.addData(url);q.make();
  const n=q.getModuleCount(),cell=Math.max(3,Math.floor(220/(n+8))),size=(n+8)*cell,g=canvas.getContext('2d');
  canvas.width=canvas.height=size;g.fillStyle='#fff';g.fillRect(0,0,size,size);g.fillStyle='#000';
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))g.fillRect((c+4)*cell,(r+4)*cell,cell,cell);
  canvas.hidden=false;
 };
 if(window.qrcode)return draw();
 const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';s.onload=draw;document.head.append(s);
}

$('startRound').onclick=()=>{startRound();show(null)};
$('lobbyCancel').onclick=()=>location.replace(location.pathname);

// ---------- Verbindungseinstellungen (eigener TURN-Server) ----------
{const t=loadTurn()||{};$('turnUrls').value=t.urls||'';$('turnUser').value=t.username||'';$('turnPass').value=t.credential||''}
$('turnSave').onclick=()=>{
 const urls=$('turnUrls').value.trim();
 saveTurn(urls?{urls,username:$('turnUser').value.trim(),credential:$('turnPass').value}:null);
 $('turnNote').textContent=urls?'Gespeichert. Gilt ab der nächsten Verbindung.':'Entfernt. Es gelten wieder die Standardserver.';
};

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
  if(p.via){const v=document.createElement('small');v.textContent=` · ${ROUTE_TEXT[p.via]}`;li.append(v)}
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
