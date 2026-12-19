// Scorecard als Leaderboard im Stil der großen Anzeigetafel in Augusta: dunkelgrüne Tafel, weiße Namens- und
// Zahlenschilder, unter Par in Rot, Par und darüber in Grün. Die Spieler stehen nach Ergebnis sortiert.
// Darunter die Platz-Bestenliste („All-Time Best“): die besten vollständigen Runden je Platz, gespeichert auf
// dem Gerät, das rechnet (Bildschirm bzw. beim Alleinspielen).
// Der Bildschirm führt die Karte, zeigt sie nach jedem Loch und schickt sie bei jeder Änderung an alle Handys.
import {$} from './util.js';
import {S} from './state.js';
import {course,holeIndex} from './courses/index.js';
import {players,broadcast,css} from './players.js';

// ---------- Platz-Bestenliste ----------
const BEST_KEY='golfBest',KEEP=10;
function loadBest(){try{return JSON.parse(localStorage[BEST_KEY]||'{}')}catch(e){return{}}}
export function bestOf(id){return loadBest()[id]||[]}
// Nach der letzten Bahn: jede vollständige Runde eintragen. Liefert die Namen, die neu in die Liste kamen.
export function recordBest(){
 const all=loadBest(),list=all[course.id]||[],pars=course.holes.map(h=>h.par??3),par=pars.reduce((a,b)=>a+b,0),fresh=[];
 for(const p of players){
  if(p.scores.length<pars.length||pars.some((_,i)=>!p.scores[i]))continue;
  const total=p.scores.reduce((a,b)=>a+b,0),e={name:p.name,total,toPar:total-par,date:new Date().toISOString().slice(0,10)};
  list.push(e);fresh.push(e);
 }
 list.sort((a,b)=>a.total-b.total||a.date.localeCompare(b.date));list.length=Math.min(list.length,KEEP);
 all[course.id]=list;try{localStorage[BEST_KEY]=JSON.stringify(all)}catch(e){}
 return fresh.filter(e=>list.includes(e)).map(e=>e.name);
}

// Daten, wie sie auch ans Handy gehen
export function cardData(){
 return{course:course.name,pars:course.holes.map(h=>h.par??3),hole:holeIndex,over:S.roundOver,best:bestOf(course.id).slice(0,5),
  players:players.map(p=>({id:p.id,name:p.name,color:css(p.color),scores:[...p.scores],now:p.done?null:p.strokes}))};
}

// Ergebnis gegenüber Par wie in Augusta: Zahl ohne Vorzeichen, Rot unter Par, Grün Par und darüber (Par = E)
const par2=n=>n===0?'E':String(Math.abs(n));
const tone=n=>n<0?'under':'over';
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};

// Tafel in box zeichnen. me = eigene Spieler-ID (Handy), deren Zeile wird hervorgehoben.
export function renderCard(box,c,me=''){
 const n=c.pars.length,par=c.pars.reduce((a,b)=>a+b,0),done=c.over&&c.hole===n-1;
 const board=el('div','board');
 const head=el('div','bHead');head.append(el('b',null,'Leaders'),el('small',null,`${c.course} · ${done?'Runde beendet':`Loch ${c.hole+1} von ${n}`}`));
 board.append(head);
 // Stand je Spieler: Summe der fertigen Löcher, gegenüber Par
 const rows=c.players.map(p=>{let sum=0,diff=0,played=0;c.pars.forEach((pp,i)=>{const s=p.scores[i];if(s){sum+=s;diff+=s-pp;played++}});return{p,sum,diff,played}});
 rows.sort((a,b)=>(b.played>0)-(a.played>0)||a.diff-b.diff||b.played-a.played);
 const t=el('table');
 const hr=t.createTHead().insertRow();
 const th=(x,cls)=>{const h=el('th',cls,x);hr.append(h);return h};
 th('',null);th('Spieler','name');c.pars.forEach((_,i)=>th(i+1,i===c.hole&&!done?'cur':''));th('Ges.','tot');th('Par','topar');
 const pr=t.tBodies[0]??t.createTBody(),parRow=pr.insertRow();parRow.className='par';
 const td=(r,x,cls)=>{const d=r.insertCell();if(cls)d.className=cls;if(x instanceof Node)d.append(x);else d.textContent=x;return d};
 td(parRow,'');td(parRow,'Par','name');c.pars.forEach((pp,i)=>td(parRow,pp,i===c.hole&&!done?'cur':''));td(parRow,par,'tot');td(parRow,'','topar');
 let pos=0,lastKey=null;
 rows.forEach((r,k)=>{
  const row=pr.insertRow();if(r.p.id===me)row.className='me';
  const key=r.played?r.diff:'–';if(key!==lastKey){pos=k+1;lastKey=key}
  td(row,r.played?pos:'','pos');
  const nm=el('span','plate');const dot=el('i');dot.style.background=r.p.color;nm.append(dot,r.p.name);td(row,nm,'name');
  c.pars.forEach((pp,i)=>{
   const s=r.p.scores[i];let x='';
   if(s){x=el('span',`tile ${s<pp?'under':'over'} ${s-pp<=-2?'eagle':s-pp===-1?'birdie':s-pp===1?'bogey':s-pp>1?'double':''}`,s)}
   else if(i===c.hole&&r.p.now!=null&&!c.over)x=el('em',null,r.p.now||'·');
   td(row,x,i===c.hole&&!done?'cur':'');
  });
  td(row,r.played?r.sum:'','tot');
  td(row,r.played?el('span',`big ${tone(r.diff)}`,par2(r.diff)):'','topar');
 });
 const wrap=el('div','bScroll');wrap.append(t);board.append(wrap);
 // Platz-Bestenliste
 if(c.best?.length){
  const b=el('div','best');b.append(el('b',null,'All-Time Best'));
  const ol=el('ol');for(const e of c.best){const li=el('li');li.append(el('span','plate',e.name),el('span',`big ${tone(e.toPar)}`,par2(e.toPar)),el('small',null,`${e.total} · ${e.date.split('-').reverse().join('.')}`));ol.append(li)}
  b.append(ol);board.append(b);
 }
 const k=el('p','key');k.innerHTML='<span class="under">Rot</span> unter Par · <span class="over">Grün</span> Par und darüber · E = Par · Kreis Birdie, Doppelkreis Eagle, Rahmen Bogey, Doppelrahmen Doppel-Bogey oder mehr';
 board.append(k);
 box.replaceChildren(board);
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
