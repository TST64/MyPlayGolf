// Verbindung Bildschirm (Host) <-> Handy (Schläger) über PeerJS.
// Der Bildschirm meldet sich als ID+Code an, das Handy verbindet sich mit diesem Code.
import {$} from './util.js';
import {S,send} from './state.js';
import {say} from './hud.js';
import {press,release} from './game.js';
import {setClub,mark} from './clubs.js';

const ID='myplaygolf-tst64-';
function load(k){try{return localStorage.getItem(k)||''}catch(e){return''}}
function save(k,v){try{localStorage.setItem(k,v)}catch(e){}}
$('code').value=load('golfPad');

// Dieses Gerät ist der Bildschirm.
$('pair').onclick=()=>{
 if(!window.Peer)return say('Verbindungsbibliothek nicht geladen.');
 const code=load('golfCode')||String(Math.floor(1000+Math.random()*9000));save('golfCode',code);const peer=new Peer(ID+code);
 say('Verbindung wird vorbereitet …');
 peer.on('open',()=>say(`Öffne diese Seite auf dem Handy und gib den Code ${code} ein.`));
 peer.on('error',e=>{if(e.type==='unavailable-id')save('golfCode','');say('Verbindung fehlgeschlagen. Tippe nochmal auf „Handy verbinden“.')});
 peer.on('connection',c=>{
  S.link=c;
  c.on('open',()=>{say('Handy verbunden. Los geht’s!');for(const i of['reload','cal','club','swing','left','right','sens','pair','code','join'])$(i).hidden=true});
  c.on('data',m=>{
   if(m.t==='down'){S.remote=m.motion;press()}
   if(m.t==='peak')S.remotePeak=m.v;
   if(m.t==='up')release(m.motion,m.p,m.peak);
   if(m.t==='cancel')S.holding=false;
   if(m.t==='turn')S.turn=m.v;
   if(m.t==='club'){if(S.flying)send({t:'club',v:S.shown});else setClub(m.v)}
  });
  c.on('close',()=>{say('Handy getrennt. Lade die Seite neu.');S.holding=false;S.turn=0});
 });
};

// Dieses Gerät ist der Schläger.
$('join').onclick=()=>{
 const code=$('code').value.trim();
 if(!window.Peer||code.length!==4)return say('Gib den vierstelligen Code vom Tablet ein.');
 save('golfPad',code);const peer=new Peer();say('Verbinde …');
 if(!S.motion)$('sens').onclick();
 navigator.wakeLock&&navigator.wakeLock.request('screen').catch(()=>{});
 peer.on('error',()=>say('Nicht gefunden. Prüfe den Code.'));
 peer.on('open',()=>{
  S.link=peer.connect(ID+code,{reliable:true});
  S.link.on('open',()=>{S.pad=true;document.documentElement.classList.add('pad');for(const i of['pair','code','join'])$(i).hidden=true;say(S.motion?'Verbunden. Handyschwung ist an.':'Verbunden. Schalte den Handyschwung ein.')});
  S.link.on('data',m=>{if(m.t==='msg')say(m.v);if(m.t==='club'){$('club').value=m.v;mark(m.v)}});
  S.link.on('close',()=>say('Verbindung getrennt. Lade die Seite neu.'));
 });
};
