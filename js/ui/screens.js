// Bildschirme vor dem Spiel: Start (Rolle wählen), Platzwahl, Lobby (Bildschirm), Beitreten und Warten (Handy).
import {$} from '../util.js';
import {S} from '../state.js';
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
import {startBuggy} from '../buggy.js';
import {loadTurn,saveTurn,ROUTE_TEXT} from '../ice.js';

const IDS=['start','course','part','lobby','join','wait'];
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
$('goBuggy').onclick=()=>startBuggy();
$('goJoin').onclick=()=>show('join','');

// ---------- Platzwahl ----------
function courses(){
 // Mondbuggy-Rennen: allein gegen die Uhr oder (als Bildschirm) mit den Handys als Lenkrad
 const race=document.createElement('button');race.className='card moon';
 race.innerHTML=mode==='host'?'<b>Mondbuggy-Rennen</b><small>Jeder fährt seinen Buggy mit dem Handy als Lenkrad. Drei Runden neben dem GC Luna 1, mit Looping, Tunnel und Schanzen.</small>'
  :'<b>Mondbuggy-Rennen</b><small>Drei Runden gegen die Uhr neben dem GC Luna 1, mit Looping, Tunnel und Schanzen.</small>';
 race.onclick=()=>mode==='host'?raceLobby():startBuggy();
 // Mondlandung am Bildschirm, gesteuert mit dem Handy
 const moon=document.createElement('button');moon.className='card moon';
 moon.innerHTML='<b>Mondlandung</b><small>Der Astronaut fliegt hier auf dem Bildschirm, gesteuert wird mit dem Handy: kippen, drehen, Schub. Mit mehreren reihum.</small>';
 moon.onclick=()=>raceLobby('lunar');
 $('courseList').replaceChildren(race,...(mode==='host'?[moon]:[]),...COURSES.map(c=>{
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
 // Plätze mit mehr als 9 Bahnen: ganze Runde, vordere oder hintere Neun oder eine einzelne Bahn
 if(c.holes.length>9){pickPart(c);return}
 begin(id,null);
}
function pickPart(c){
 $('partTitle').textContent=`${c.name}: Was spielst du?`;
 const n=c.holes.length,par=(a,b)=>c.holes.slice(a,b+1).reduce((s,h)=>s+(h.par??3),0);
 const card=(t,sub,range)=>{const b=document.createElement('button');b.className='card';const h=document.createElement('b'),p=document.createElement('small');h.textContent=t;p.textContent=sub;b.append(h,p);b.onclick=()=>begin(c.id,range);return b};
 $('partList').replaceChildren(card(`Alle ${n} Bahnen`,`Par ${par(0,n-1)} · zählt für die Bestenliste`,null),
  card('Vordere Neun',`Bahn 1–9 · Par ${par(0,8)}`,{from:0,to:8}),card('Hintere Neun',`Bahn 10–${n} · Par ${par(9,n-1)}`,{from:9,to:n-1}));
 $('partHoles').replaceChildren(...c.holes.map((h,i)=>{const b=document.createElement('button');b.className='hole';b.innerHTML=`<b>${i+1}</b><small>Par ${h.par??3}</small>`;b.onclick=()=>begin(c.id,{from:i,to:i});return b}));
 show('part');
}
$('partBack').onclick=()=>courses();
// Lobby fürs Buggy-Rennen: wie beim Golf, die Handys verbinden sich mit dem Code
// Lobby für die Mondlandung: ein Handy steuert den Astronauten, reihum nach jedem Versuch
function raceLobby(kind='race'){
 if(kind==='lunar')S.lunar=true;else S.race=true;
 for(const i of['reload','cal','club','swing','aim','stance','optBtn','sens'])$(i).hidden=true;
 $('lobbyCode').textContent='…';$('lobbyLink').textContent='';$('startRound').disabled=true;$('startRound').textContent=kind==='lunar'?'Mondlandung starten':'Rennen starten';
 $('lobbyCourse').textContent=kind==='lunar'?'Mondlandung · das Handy ist die Steuerung · reihum nach jedem Versuch':'Mondbuggy-Rennen · 3 Runden · die Handys sind die Lenkräder';
 show('lobby','Verbindung wird vorbereitet …');
 host(code=>{
  $('lobbyCode').textContent=code;
  const url=`${location.origin}${location.pathname}?join=${code}`;
  $('lobbyLink').textContent=url;qr($('lobbyQr'),url);
  show('lobby','Öffne diese Seite auf den Handys, tippe auf „Ich bin Spieler“ und gib den Code ein.');
 },text=>show('lobby',text));
}
function begin(id,range){
 S.range=range;
 buildWorld(id,range?.from??0);newWind(theme.wind);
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
export function renderLobby(list,courseName,label){
 for(const id of['lobbyList','waitList'])$(id).replaceChildren(...list.map(p=>{
  const li=document.createElement('li'),dot=document.createElement('i');dot.style.background=p.color;li.append(dot,p.name);
  if(p.via){const v=document.createElement('small');v.textContent=` · ${ROUTE_TEXT[p.via]}`;li.append(v)}
  if(!p.on)li.className='off';return li;
 }));
 for(const id of['lobbyCourse','waitCourse'])$(id).textContent=label||(courseName?`Platz: ${courseName}`:'');
 $('startRound').disabled=!list.length;
 const go=S.lunar?'Mondlandung starten':S.race?'Rennen starten':'Runde starten';
 $('startRound').textContent=list.length?`${go} (${list.length} Spieler)`:go;
}

// Handy: Runde läuft, Schläger-Ansicht zeigen
export function enterPad(){document.documentElement.classList.add('pad');show(null)}

// Einstieg: mit ?join=1234 direkt zum Beitreten, sonst Startbildschirm
export function boot(){
 const code=new URLSearchParams(location.search).get('join');
 if(code&&/^\d{4}$/.test(code)){$('code').value=code;show('join','')}
 else show('start');
}
