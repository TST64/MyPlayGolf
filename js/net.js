// Verbindung Bildschirm (Host) <-> Handys (Schläger) über PeerJS.
// Der Bildschirm meldet sich als ID+Code an, beliebig viele Handys verbinden sich mit diesem Code.
//
// Nachrichten Handy -> Bildschirm
//   hello {id,name}            Anmelden bzw. Wiederverbinden (id bleibt im Handy gespeichert)
//   down {motion}              Schlagknopf gedrückt
//   peak {v}                   laufende Schwungstärke 0..1 für den Kraftbalken
//   up {motion,p,peak}         Schlagknopf losgelassen
//   cancel                     Schwung abgebrochen
//   turn {v}                   Zielen: -1 links, 0 stopp, 1 rechts
//   club {v}                   Schläger gewählt
// Nachrichten Bildschirm -> Handy
//   welcome {id,name,color}    Anmeldung bestätigt
//   turn {id,name,color}       wer jetzt dran ist
//   msg {v}                    Meldungstext
//   club {v}                   Schläger des Spielers wurde geändert
// Eingaben nimmt der Bildschirm nur vom Spieler an, der gerade dran ist.
import {$} from './util.js';
import {S,send} from './state.js';
import {say,info} from './hud.js';
import {press,release,advance,takeTurn} from './game.js';
import {setClub,mark} from './clubs.js';
import {players,current,addPlayer,removePlayer,tell,css} from './players.js';

const ID='myplaygolf-tst64-';
function load(k){try{return localStorage.getItem(k)||''}catch(e){return''}}
function save(k,v){try{localStorage.setItem(k,v)}catch(e){}}
$('code').value=load('golfPad');
$('name').value=load('golfName');

// ---------- Dieses Gerät ist der Bildschirm ----------
$('pair').onclick=()=>{
 if(!window.Peer)return say('Verbindungsbibliothek nicht geladen.');
 const code=load('golfCode')||String(Math.floor(1000+Math.random()*9000));save('golfCode',code);const peer=new Peer(ID+code);
 // Der lokale Spieler macht Platz für die Handy-Spieler.
 S.host=true;S.flying=S.holding=false;for(const p of players.filter(p=>p.local))removePlayer(p);S.roundOver=false;info();
 $('pair').hidden=true;
 say('Verbindung wird vorbereitet …');
 peer.on('open',()=>say(`Öffne diese Seite auf den Handys und gib den Code ${code} ein.`));
 peer.on('error',e=>{if(e.type==='unavailable-id')save('golfCode','');$('pair').hidden=false;say('Verbindung fehlgeschlagen. Tippe nochmal auf „Handy verbinden“.')});
 peer.on('connection',c=>{
  c.on('data',m=>{
   if(m.t==='hello')return hello(c,m);
   const p=players.find(p=>p.conn===c);if(!p)return;
   // Nach Rundenende darf jeder die neue Runde starten, sonst nur wer dran ist.
   if(p!==current&&!(S.roundOver&&m.t==='down'))return;
   if(m.t==='down'){S.remote=m.motion;press()}
   if(m.t==='peak')S.remotePeak=m.v;
   if(m.t==='up')release(m.motion,m.p,m.peak);
   if(m.t==='cancel')S.holding=false;
   if(m.t==='turn')S.turn=m.v;
   if(m.t==='club'){if(S.flying)tell(p,{t:'club',v:S.shown});else setClub(m.v)}
  });
  c.on('close',()=>{
   const p=players.find(p=>p.conn===c);if(!p)return;
   p.conn=null;const t=`${p.name} ist getrennt.`;
   if(p===current&&!S.flying&&!S.roundOver){S.holding=false;S.turn=0;advance(t)}
   else say(t);
   info();
  });
 });
};

// Handy meldet sich an. Bekannte ID: Spieler bekommt seinen Ball zurück. Neue ID: neuer Spieler am Abschlag.
function hello(c,m){
 const name=String(m.name||'').trim().slice(0,16);
 let p=players.find(p=>p.id===m.id);
 if(p){if(p.conn&&p.conn!==c)p.conn.close();p.conn=c;if(name)p.name=name}
 else p=addPlayer({id:String(m.id),name,conn:c});
 for(const i of['reload','cal','club','swing','left','right','sens','pair','code','name','join'])$(i).hidden=true;
 tell(p,{t:'welcome',id:p.id,name:p.name,color:css(p.color)});
 // Erster Spieler, oder alle anderen sind schon fertig: der Neue ist sofort dran.
 if(!current||(S.roundOver&&!p.done)){S.roundOver=false;takeTurn(p)}
 else if(S.roundOver)tell(p,{t:'turn',all:true});
 else tell(p,{t:'turn',id:current.id,name:current.name,color:css(current.color)});
 say(`${p.name} ist dabei.${p===current?' Los geht’s!':''}`);
 info();
}

// ---------- Dieses Gerät ist ein Schläger ----------
$('join').onclick=()=>{
 const code=$('code').value.trim(),name=$('name').value.trim();
 if(!window.Peer||code.length!==4)return say('Gib den vierstelligen Code vom Bildschirm ein.');
 save('golfPad',code);save('golfName',name);
 S.myId=load('golfId')||Math.random().toString(36).slice(2,10);save('golfId',S.myId);
 const peer=new Peer();say('Verbinde …');
 if(!S.motion)$('sens').onclick();
 navigator.wakeLock&&navigator.wakeLock.request('screen').catch(()=>{});
 peer.on('error',()=>say('Nicht gefunden. Prüfe den Code.'));
 peer.on('open',()=>{
  S.link=peer.connect(ID+code,{reliable:true});
  S.link.on('open',()=>{S.pad=true;document.documentElement.classList.add('pad');for(const i of['pair','code','name','join'])$(i).hidden=true;send({t:'hello',id:S.myId,name})});
  S.link.on('data',m=>{
   if(m.t==='msg')say(m.v);
   if(m.t==='club'){$('club').value=m.v;mark(m.v)}
   if(m.t==='welcome'){$('me').innerHTML='';const dot=document.createElement('i');dot.style.background=m.color;$('me').append(dot,`Du bist ${m.name}`)}
   if(m.t==='turn'){S.myTurn=!!m.all||m.id===S.myId;padTurn(m.name,m.all)}
  });
  S.link.on('close',()=>{S.myTurn=false;padTurn('');say('Verbindung getrennt. Tippe auf „Neu laden“ und verbinde dich wieder.')});
 });
};

// Schlagknopf am Handy zeigt, ob man dran ist. all = Runde vorbei, jeder darf neu starten.
function padTurn(name,all){
 const sw=$('swing');sw.classList.toggle('wait',!S.myTurn);
 sw.textContent=all?'Neue Runde':S.myTurn?(S.motion?'Halten und schwingen':'Halten und schlagen'):name?`Warte, ${name} ist dran`:'Nicht verbunden';
 if(S.myTurn&&!all)navigator.vibrate&&navigator.vibrate([60,60,60]);
}
