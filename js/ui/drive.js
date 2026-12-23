// Handy als Lenkrad für das Mondbuggy-Rennen mit mehreren (buggy.js rechnet auf dem Bildschirm).
// Lenken: Handy quer halten und wie ein Lenkrad drehen (Lagesensor) oder mit den Knöpfen ◀ ▶.
// Gas und Bremse rechts, dazu Handbremse und „zurück auf die Strecke“. Schickt {t:'drive',s,g,b,h} an den Bildschirm,
// bei jeder Änderung und sonst alle 150 ms; bekommt {t:'race',…} mit Platz, Runde, Tor, Tempo und Meldungen zurück.
import {$} from '../util.js';
import {S,send} from '../state.js';
import {show} from './screens.js';

const inp={s:0,g:false,b:false,h:false};let btn=0,tilt=false,zero=null,ang=0,timer=0,last='',msgT=0;

export function enterDrive(){
 document.documentElement.classList.add('drive');show(null);$('drive').hidden=false;$('dEnd').hidden=true;
 $('dMe').textContent=$('me').textContent;$('dPos').textContent='–';$('dLap').textContent='';$('dKmh').textContent='';
 inp.s=0;inp.g=inp.b=inp.h=false;btn=0;zero=null;
 $('dMsg').textContent=tilt?'Gleich geht’s los. Handy quer halten wie ein Lenkrad.':'Gleich geht’s los. Tippe auf „Lenken: Kippen“ und halte das Handy quer wie ein Lenkrad – oder lenke mit ◀ ▶.';
 clearInterval(timer);timer=setInterval(()=>sendNow(true),150);
}
export function leaveDrive(){clearInterval(timer);document.documentElement.classList.remove('drive');$('drive').hidden=true}

// Nachricht vom Bildschirm
export function driveUpdate(m){
 if(m.place)$('dPos').textContent=`P${m.place}/${m.of}`;
 if(m.lap)$('dLap').textContent=`Runde ${m.lap}/${m.laps}`;
 if(m.kmh!=null)$('dKmh').textContent=`${m.kmh} km/h`;
 if(m.gate&&!m.place)$('dLap').textContent+=` · Tor ${m.gate}`;
 if(m.msg){$('dMsg').textContent=m.msg;clearTimeout(msgT);msgT=setTimeout(()=>$('dMsg').textContent='',3500);navigator.vibrate&&navigator.vibrate(40)}
 if(m.end){const e=$('dEnd');e.hidden=false;e.textContent=`${m.place}. Platz von ${m.of}`+(m.time?` · ${m.time}`:'');navigator.vibrate&&navigator.vibrate(m.place===1?[80,60,80,60,200]:[80])}
}

function steer(){const s=btn||(tilt?Math.max(-1,Math.min(1,ang/28)):0);inp.s=Math.round(s*100)/100;$('dWheel').style.transform=`rotate(${inp.s*90}deg)`}
function sendNow(beat=false){steer();const k=`${inp.s}|${inp.g}|${inp.b}|${inp.h}`;if(!beat&&k===last)return;last=k;send({t:'drive',...inp})}

// Lagesensor: Winkel der Schwerkraft in der Bildschirmebene, bezogen auf die Haltung beim Einschalten bzw. Antippen
function motion(e){
 const g=e.accelerationIncludingGravity;if(!g||g.x==null)return;
 const a=Math.atan2(g.y,g.x)*180/Math.PI;if(zero==null)zero=a;
 let d=a-zero;d=((d+540)%360)-180;ang=d;sendNow();
}
$('dTilt').onclick=async()=>{
 if(tilt){tilt=false;removeEventListener('devicemotion',motion);$('dTilt').textContent='Lenken: Kippen';$('dTilt').classList.remove('on');sendNow();return}
 try{if(window.DeviceMotionEvent?.requestPermission&&await DeviceMotionEvent.requestPermission()!=='granted'){$('dMsg').textContent='Lagesensor abgelehnt. Lenke mit ◀ ▶.';return}}catch(e){$('dMsg').textContent='Lagesensor ist hier gesperrt. Lenke mit ◀ ▶.';return}
 tilt=true;zero=null;addEventListener('devicemotion',motion);$('dTilt').textContent='Kippen an';$('dTilt').classList.add('on');
 $('dMsg').textContent='Handy quer halten: so ist geradeaus. Auf das Lenkrad tippen setzt die Mitte neu.';
};
$('dWheel').onclick=()=>{zero=null;$('dMsg').textContent='Mitte neu gesetzt.'};
function hold(id,on,off){const b=$(id);b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);on();b.classList.add('on');sendNow()};
 b.onpointerup=b.onpointercancel=b.onpointerleave=()=>{off();b.classList.remove('on');sendNow()};b.oncontextmenu=e=>e.preventDefault()}
hold('dLeft',()=>btn=-1,()=>{if(btn<0)btn=0});hold('dRight',()=>btn=1,()=>{if(btn>0)btn=0});
hold('dGas',()=>inp.g=true,()=>inp.g=false);hold('dBrake',()=>inp.b=true,()=>inp.b=false);hold('dHand',()=>inp.h=true,()=>inp.h=false);
$('dReset').onclick=()=>send({t:'reset'});
