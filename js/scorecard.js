// Scorecard: Schläge je Spieler und Loch, Par, Summe und Ergebnis gegenüber Par.
// Der Bildschirm führt sie, zeigt sie nach jedem Loch und schickt sie bei jeder Änderung an alle Handys.
import {$} from './util.js';
import {S} from './state.js';
import {course,holeIndex} from './courses/index.js';
import {players,broadcast,css} from './players.js';

// Daten, wie sie auch ans Handy gehen
export function cardData(){
 return{course:course.name,pars:course.holes.map(h=>h.par??3),hole:holeIndex,over:S.roundOver,
  players:players.map(p=>({id:p.id,name:p.name,color:css(p.color),scores:[...p.scores],now:p.done?null:p.strokes}))};
}

const sign=n=>n>0?`+${n}`:n<0?`−${-n}`:'±0';

// Tabelle in el zeichnen. me = eigene Spieler-ID (Handy), deren Zeile wird hervorgehoben.
export function renderCard(el,c,me=''){
 const t=document.createElement('table'),cap=t.createCaption();
 cap.textContent=`${c.course}: ${c.over&&c.hole===c.pars.length-1?'Runde beendet':`Loch ${c.hole+1} von ${c.pars.length}`}`;
 const head=t.createTHead().insertRow();
 for(const x of['Loch',...c.pars.map((_,i)=>i+1),'Ges.','±']){const th=document.createElement('th');th.textContent=x;head.append(th)}
 [...head.children].forEach((th,i)=>{if(i-1===c.hole)th.className='cur'});
 const par=c.pars.reduce((a,b)=>a+b,0);
 const body=t.createTBody(),add=(cells,cls)=>{const r=body.insertRow();if(cls)r.className=cls;cells.forEach((x,i)=>{const td=r.insertCell();if(x instanceof Node)td.append(x);else td.textContent=x;if(i-1===c.hole)td.classList.add('cur')});return r};
 add(['Par',...c.pars,par,''],'par');
 for(const p of c.players){
  const name=document.createElement('span'),dot=document.createElement('i');dot.style.background=p.color;name.append(dot,p.name);
  let sum=0,diff=0;
  const cells=c.pars.map((pp,i)=>{
   const s=p.scores[i];
   if(s){sum+=s;diff+=s-pp;const b=document.createElement('b');b.textContent=s;b.className=s-pp<=-2?'eagle':s-pp===-1?'birdie':s-pp===1?'bogey':s-pp>1?'double':'';return b}
   if(i===c.hole&&p.now!=null&&!c.over){const e=document.createElement('em');e.textContent=p.now||'·';e.title='läuft';return e}
   return '–';
  });
  add([name,...cells,sum||'–',sum?sign(diff):''],p.id===me?'me':'');
 }
 el.replaceChildren(t);
 const key=document.createElement('p');key.className='key';
 key.innerHTML='<span><b class="eagle">2</b> Eagle</span><span><b class="birdie">3</b> Birdie</span><span><b class="bogey">5</b> Bogey</span><span><b class="double">6</b> Doppel-Bogey oder mehr</span>';
 el.append(key);
}

// Bildschirm: neu zeichnen und an alle Handys schicken. show = true/false blendet sie überall ein/aus.
export function updateCard(show){
 if(S.pad)return;
 const c=cardData();
 renderCard($('scorecard'),c);
 if(show!==undefined)$('scorecard').hidden=!show;
 broadcast({t:'card',c,show});
}
export function showCard(on){updateCard(on)}

// Knopf „Scorecard“: am Bildschirm bzw. allein ein- und ausblenden
$('cardBtn').onclick=()=>{$('scorecard').hidden=!$('scorecard').hidden};
$('scorecard').onclick=()=>{$('scorecard').hidden=true};
// Handy
$('padCardBtn').onclick=()=>{$('padCard').hidden=!$('padCard').hidden;$('padCardBtn').textContent=$('padCard').hidden?'Scorecard':'Scorecard ausblenden'};
export function padCard(c,show){
 renderCard($('padCard'),c,S.myId);
 if(show===false)$('padShot').hidden=true; // neues Loch: alte Schlagauswertung weg
 if(show!==undefined){$('padCard').hidden=!show;$('padCardBtn').textContent=show?'Scorecard ausblenden':'Scorecard'}
}
