// Handy als Steuerung der Mondlandung am Bildschirm (lander.js rechnet und zeigt den Flug, net.js leitet weiter).
// Wer Pilot ist, bekommt Steuerkreuz, Drehknöpfe und den großen Schubknopf; Neigen geht auch durch Kippen des Handys
// (Lagesensor, „Neigen: Kippen“; die Haltung beim Einschalten ist gerade, Antippen der Anzeige setzt sie neu).
// Alle anderen sehen, wer fliegt, und die Fluglage. Die Eingabe geht 15-mal je Sekunde an den Bildschirm.
import {$} from '../util.js';
import {S,send} from '../state.js';
import {show} from './screens.js';

const inp={f:0,r:0,turn:0,thrust:false},btn={f:0,r:0};
let me=false,tilt=false,zero=null,ang={f:0,r:0},timer=0,phase='',safe={vy:3,vh:2.5,tilt:22},msgT=0;
const MAX=25; // Grad Kippen für vollen Ausschlag

export function enterPilot(p){
 document.documentElement.classList.add('pilot');show(null);$('pilot').hidden=false;$('pResult').hidden=true;
 me=p?.id===S.myId;$('pilot').classList.toggle('me',me);
 $('pMe').textContent=$('me').textContent;
 $('pWho').textContent=me?'Du fliegst!':`${p?.name||'Jemand'} fliegt – schau auf den Bildschirm`;$('pWho').style.color=p?.color||'';
 $('pMsg').textContent=me?(tilt?'Handy so halten wie jetzt = gerade. Kippen neigt den Astronauten.':'Tippe auf „Neigen: Kippen“ und neige das Handy – oder nimm das Steuerkreuz.'):'Nach dem Versuch ist der Nächste dran.';
 inp.f=inp.r=inp.turn=0;inp.thrust=false;btn.f=btn.r=0;zero=null;phase='';
 clearInterval(timer);if(me)timer=setInterval(tick,66);
 if(me)navigator.vibrate&&navigator.vibrate([60,60,60]);
}
export function leavePilot(){document.documentElement.classList.remove('pilot');$('pilot').hidden=true;clearInterval(timer);me=false}

// Fluglage, Meldung oder Ergebnis vom Bildschirm
export function pilotUpdate(m){
 if(m.msg){$('pMsg').textContent=m.msg;clearTimeout(msgT);msgT=setTimeout(()=>$('pMsg').textContent='',6000)}
 if(m.result){$('pTitle').textContent=m.result.title;$('pLines').replaceChildren(...m.result.lines.map(t=>{const p=document.createElement('p');p.textContent=t;return p}));$('pResult').hidden=false;
  navigator.vibrate&&navigator.vibrate(/Bruch/.test(m.result.title)?[300]:[80,60,80,60,200])}
 if(m.phase){
  if(m.safe)safe=m.safe;
  if(phase!=='crash'&&m.phase==='crash')navigator.vibrate&&navigator.vibrate(200);
  phase=m.phase;
  const cell=(id,v,lim)=>{const e=$(id);e.textContent=v;e.parentNode.className=lim==null?'':v<=lim?'ok':'bad'};
  cell('pAlt',m.alt);cell('pVy',m.vy,safe.vy);cell('pVh',m.vh,safe.vh);cell('pTiltV',m.tilt,safe.tilt);cell('pDist',m.dist);
  $('pFuel').style.width=m.fuel+'%';$('pFuel').classList.toggle('low',m.fuel<20);
 }
}

function tick(){
 if(tilt&&!btn.f&&!btn.r){inp.f=clamp(ang.f/MAX);inp.r=clamp(ang.r/MAX)}else{inp.f=btn.f;inp.r=btn.r}
 $('pDot').style.transform=`translate(${inp.r*34}px,${-inp.f*34}px)`;
 send({t:'pilot',f:Math.round(inp.f*100)/100,r:Math.round(inp.r*100)/100,turn:inp.turn,thrust:inp.thrust});
}
const clamp=v=>Math.max(-1,Math.min(1,v));

// Lagesensor: Schwerkraft in Bildschirmachsen, Kippwinkel vor/zurück und seitlich gegenüber der Nullhaltung
function motion(e){
 const g=e.accelerationIncludingGravity;if(!g||g.x==null)return;
 const a=(screen.orientation?.angle??window.orientation??0)*Math.PI/180,sx=g.x*Math.cos(a)-g.y*Math.sin(a),sy=g.x*Math.sin(a)+g.y*Math.cos(a);
 const f=Math.atan2(sy,g.z)*180/Math.PI,r=Math.atan2(sx,g.z)*180/Math.PI;if(!zero)zero={f,r};
 const w=d=>((d+540)%360)-180;ang={f:-w(f-zero.f),r:-w(r-zero.r)};
}
$('pTilt').onclick=async()=>{
 if(tilt){tilt=false;removeEventListener('devicemotion',motion);$('pTilt').textContent='Neigen: Kippen';$('pTilt').classList.remove('on');return}
 try{if(window.DeviceMotionEvent?.requestPermission&&await DeviceMotionEvent.requestPermission()!=='granted'){$('pMsg').textContent='Lagesensor abgelehnt. Neige mit dem Steuerkreuz.';return}}catch(e){$('pMsg').textContent='Lagesensor ist hier gesperrt. Neige mit dem Steuerkreuz.';return}
 tilt=true;zero=null;addEventListener('devicemotion',motion);$('pTilt').textContent='Kippen an';$('pTilt').classList.add('on');
 $('pMsg').textContent='So wie du das Handy jetzt hältst, ist gerade. Nach vorn kippen fliegt vorwärts. Tippen auf den Kreis setzt die Mitte neu.';
};
$('pBall').onclick=()=>{zero=null;$('pMsg').textContent='Mitte neu gesetzt.'};
function hold(id,on,off){const b=$(id);b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);on();b.classList.add('on');if(phase==='intro'||!phase)send({t:'pilot',skip:true})};
 b.onpointerup=b.onpointercancel=b.onpointerleave=()=>{off();b.classList.remove('on')};b.oncontextmenu=e=>e.preventDefault()}
for(const [id,k,v] of [['pUp','f',1],['pDown','f',-1],['pSL','r',-1],['pSR','r',1]])hold(id,()=>btn[k]=v,()=>{if(btn[k]===v)btn[k]=0});
hold('pLeft',()=>inp.turn=-1,()=>{if(inp.turn<0)inp.turn=0});hold('pRight',()=>inp.turn=1,()=>{if(inp.turn>0)inp.turn=0});
hold('pThrust',()=>inp.thrust=true,()=>inp.thrust=false);
$('pCam').onclick=()=>send({t:'pilot',cam:true});
$('pAgain').onclick=()=>{send({t:'pilot',again:true});$('pResult').hidden=true};
$('pilot').addEventListener('pointerdown',e=>{if(me&&!e.target.closest('button,#pBall'))send({t:'pilot',skip:true})});
