// Bedienung der Grafikqualität (quality.js): Auswahl auf dem Startbildschirm und im Menü, Messung beim ersten Loch
// mit dem Vorschlag, eine Stufe niedriger zu gehen, wenn das Gerät zu wenige Bilder schafft.
import {$} from '../util.js';
import {S} from '../state.js';
import {LEVELS,ORDER,Q,level,setLevel,recommend,probe,startProbe,probeFrame,lower} from '../quality.js';
import {course,holeIndex} from '../courses/index.js';
import {buildWorld} from '../world/index.js';

const aaAtLoad=Q().aa;
function rebuild(){if(course&&$('screens').hidden)buildWorld(course.id,holeIndex,true)}
function change(l){
 setLevel(l);rebuild();paint();
 // Kantenglättung lässt sich nur beim Start des Renderers festlegen
 const note=Q().aa!==aaAtLoad?' Die Kantenglättung ändert sich nach dem Neuladen der Seite.':'';
 if($('gfxNote'))$('gfxNote').textContent=`Grafik: ${Q().label}.${note}`;
}
function paint(){
 const rec=recommend();
 const row=$('gfx');if(row){row.querySelectorAll('button').forEach(b=>{b.classList.toggle('on',b.dataset.q===level);b.querySelector('small').textContent=b.dataset.q===rec?'empfohlen':''})}
 if($('setGfx'))$('setGfx').value=level;
}
if($('gfx')){
 $('gfx').querySelector('.btns').replaceChildren(...ORDER.map(k=>{const b=document.createElement('button');b.dataset.q=k;b.innerHTML=`<b>${LEVELS[k].label}</b><small></small>`;
  b.onclick=()=>{const aa=LEVELS[k].aa!==aaAtLoad;change(k);if(aa)location.reload()};return b}));
}
if($('setGfx')){$('setGfx').replaceChildren(...ORDER.map(k=>new Option(LEVELS[k].label,k)));$('setGfx').onchange=()=>change($('setGfx').value)}
paint();

// Messung: zwei Sekunden nach Spielbeginn drei Sekunden lang die Bildrate; bei unter 35 Bildern eine Stufe niedriger vorschlagen
let since=0;
export function graphicsTick(now,rendered){
 const playing=$('screens').hidden&&!S.pad&&!S.lander&&course;
 if(!probe.done&&!probe.on){if(playing){since||=now;if(now-since>2000)startProbe()}else since=0}
 if(rendered)probeFrame(now,f=>{
  if(f>=35||level==='niedrig')return;
  const to=lower();$('qText').textContent=`Dieses Gerät schafft gerade ${Math.round(f)} Bilder pro Sekunde. Grafik auf „${LEVELS[to].label}“ stellen? Das Spiel läuft dann flüssiger (ändern lässt es sich jederzeit im Menü unter „Einstellungen: Anzeige“).`;
  $('qPrompt').hidden=false;
  $('qYes').onclick=()=>{$('qPrompt').hidden=true;change(to)};$('qNo').onclick=()=>{$('qPrompt').hidden=true};
 });
}
