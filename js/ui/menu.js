// Spielmenü am Bildschirm (und beim Alleinspielen): weiterspielen, Runde neu starten, Spiel beenden.
// Beenden schickt allen Handys „end“, dann geht es zurück zum Hauptmenü. Die Handys landen
// im Beitreten-Bildschirm und können mit demselben Code wieder einsteigen.
// Neu starten und Beenden brauchen ein zweites Antippen, damit nichts aus Versehen passiert.
import {$} from '../util.js';
import {S} from '../state.js';
import {newRound} from '../game.js';
import {broadcast} from '../players.js';
import {settings,save,DEFAULTS} from '../settings.js';
import {info} from '../hud.js';
import {fps,setFps} from '../fps.js';
import {fly,setFlyAuto,startFly,stopFly} from '../flyover.js';
import {startOverview} from '../overview.js';
import {course} from '../courses/index.js';
import {mini} from '../minimap.js';

const LABELS={menuRestart:'Runde neu starten',menuEnd:'Spiel beenden'};
let armed='';
const arm=id=>{armed=id;for(const k in LABELS)$(k).textContent=k===id?'Wirklich? Nochmal tippen':LABELS[k]};

export function openMenu(on=true){
 $('menu').hidden=!on;arm('');
 $('menuRestart').disabled=S.flying||S.lobby;
 if($('setFace'))$('setFace').value=String(settings.face);
 if($('setMax'))$('setMax').value=String(settings.maxScore);
 if($('setFps'))$('setFps').checked=fps.on;
 if($('setFly'))$('setFly').checked=fly.auto;
 if($('setMini'))$('setMini').checked=mini.on;
 if($('menuFly'))$('menuFly').disabled=S.flying||S.lobby;
 if($('menuOv'))$('menuOv').hidden=!course?.overview;
 if($('setDriver')){$('setDriver').value=settings.driver;$('setPutter').value=settings.putter;$('setSave').textContent='Übernehmen'}
}

// Alte index.html aus dem Browser-Cache ohne Menü: dann nichts tun statt das ganze Spiel anzuhalten.
if($('menuBtn'))init();
function init(){
$('menuBtn').onclick=()=>openMenu(true);
$('menuResume').onclick=()=>openMenu(false);
$('menu').onclick=e=>{if(e.target===$('menu'))openMenu(false)};
$('menuRestart').onclick=()=>{
 if(armed!=='menuRestart')return arm('menuRestart');
 openMenu(false);newRound();
};
$('menuEnd').onclick=()=>{
 if(armed!=='menuEnd')return arm('menuEnd');
 if(S.host)broadcast({t:'end'});
 // kurz warten, damit die Nachricht die Handys erreicht, bevor die Verbindung abreißt
 setTimeout(()=>location.replace(location.pathname),S.host?300:0);
};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('menu').hidden)openMenu(false)});
if($('setFps'))$('setFps').onchange=()=>setFps($('setFps').checked);
if($('setFly'))$('setFly').onchange=()=>setFlyAuto($('setFly').checked);
if($('setMini'))$('setMini').onchange=()=>{mini.on=$('setMini').checked};
if($('menuFly'))$('menuFly').onclick=()=>{openMenu(false);startFly()};
if($('menuOv'))$('menuOv').onclick=()=>{openMenu(false);startOverview(course)};
// Tippen ins Bild oder eine Taste beendet den Überflug
if($('view'))$('view').addEventListener('pointerdown',e=>{if(fly.on&&e.target.id!=='menuBtn'&&e.target.id!=='cardBtn')stopFly()});
addEventListener('keydown',()=>{if(fly.on)stopFly()});
// Wirkung der Schlagfläche (Slice/Draw)
if($('setFace'))$('setFace').onchange=()=>save({face:$('setFace').value});
if($('setMax'))$('setMax').onchange=()=>save({maxScore:$('setMax').value});
// Schlagweiten einstellen (gespeichert auf diesem Gerät)
if($('setSave')){
 const done=()=>{$('setDriver').value=settings.driver;$('setPutter').value=settings.putter;$('setSave').textContent='Gespeichert ✓';info()};
 $('setSave').onclick=()=>{save({driver:$('setDriver').value,putter:$('setPutter').value});done()};
 $('setReset').onclick=()=>{save(DEFAULTS);done()};
}
}
