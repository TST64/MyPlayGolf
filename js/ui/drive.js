// Handy im Buggy-Rennen mit mehreren: zeigt das eigene Rennen in 3D (buggy.js, startBuggyClient) und ist das Lenkrad.
// Lenken: Handy quer halten und wie ein Lenkrad drehen (Lagesensor) oder mit den Knöpfen ◀ ▶.
// Gas und Bremse rechts, dazu Handbremse, „zurück auf die Strecke“ und Kamera. Der eigene Buggy wird hier gerechnet;
// Platz, Sieger und Ergebnis kommen vom Bildschirm ({t:'race',…}).
import {$} from '../util.js';
import {S,send} from '../state.js';
import {show} from './screens.js';
import {startBuggyClient,raceNet,raceReset,nextBuggyCam} from '../buggy.js';

const inp={steer:0,gas:false,brake:false,hand:false};let btn=0,tilt=false,zero=null,ang=0,msgT=0;

// roster = [{id,name,color}] in Startreihenfolge (vom Bildschirm)
export function enterDrive(roster){
 document.documentElement.classList.add('drive');show(null);$('drive').hidden=false;$('dEnd').hidden=true;
 $('dMe').textContent=$('me').textContent;$('dPos').textContent='–';$('dLap').textContent='';$('dKmh').textContent='';
 inp.steer=0;inp.gas=inp.brake=inp.hand=false;btn=0;zero=null;
 $('dMsg').textContent=tilt?'Gleich geht’s los. Handy quer halten wie ein Lenkrad.':'Gleich geht’s los. Tippe auf „Lenken: Kippen“ und halte das Handy quer wie ein Lenkrad – oder lenke mit ◀ ▶.';
 clearTimeout(msgT);msgT=setTimeout(()=>$('dMsg').textContent='',9000);
 if(roster)startBuggyClient(S.myId,roster,{send,input:()=>{steer();return inp},update:driveUpdate});
}
export function leaveDrive(){document.documentElement.classList.remove('drive');$('drive').hidden=true}

// Nachricht vom Bildschirm bzw. vom eigenen Rennen
export function driveUpdate(m){
 if(m.t&&m.t!=='race')return raceNet(m);
 raceNet(m);
 if(m.place)$('dPos').textContent=`P${m.place}/${m.of}`;
 if(m.lap&&m.laps)$('dLap').textContent=`Runde ${m.lap}/${m.laps}`;
 if(m.kmh!=null)$('dKmh').textContent=`${m.kmh} km/h`;
 if(m.msg){$('dMsg').textContent=m.msg;clearTimeout(msgT);msgT=setTimeout(()=>$('dMsg').textContent='',3500);navigator.vibrate&&navigator.vibrate(40)}
 if(m.end){const e=$('dEnd');e.hidden=false;e.textContent=`${m.place}. Platz von ${m.of}`+(m.time?` · ${m.time}`:'');navigator.vibrate&&navigator.vibrate(m.place===1?[80,60,80,60,200]:[80])}
}

function steer(){inp.steer=Math.round((btn||(tilt?Math.max(-1,Math.min(1,ang/28)):0))*100)/100;$('dWheel').style.transform=`rotate(${inp.steer*90}deg)`}

// Lagesensor: Winkel der Schwerkraft in der Bildschirmebene, bezogen auf die Haltung beim Einschalten bzw. Antippen
function motion(e){
 const g=e.accelerationIncludingGravity;if(!g||g.x==null)return;
 const a=Math.atan2(g.y,g.x)*180/Math.PI;if(zero==null)zero=a;
 let d=a-zero;d=((d+540)%360)-180;ang=d;
}
$('dTilt').onclick=async()=>{
 if(tilt){tilt=false;removeEventListener('devicemotion',motion);$('dTilt').textContent='Lenken: Kippen';$('dTilt').classList.remove('on');return}
 try{if(window.DeviceMotionEvent?.requestPermission&&await DeviceMotionEvent.requestPermission()!=='granted'){$('dMsg').textContent='Lagesensor abgelehnt. Lenke mit ◀ ▶.';return}}catch(e){$('dMsg').textContent='Lagesensor ist hier gesperrt. Lenke mit ◀ ▶.';return}
 tilt=true;zero=null;addEventListener('devicemotion',motion);$('dTilt').textContent='Kippen an';$('dTilt').classList.add('on');
 $('dMsg').textContent='Handy quer halten: so ist geradeaus. Auf das Lenkrad tippen setzt die Mitte neu.';
};
$('dWheel').onclick=()=>{zero=null;$('dMsg').textContent='Mitte neu gesetzt.'};
function hold(id,on,off){const b=$(id);b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);on();b.classList.add('on')};
 b.onpointerup=b.onpointercancel=b.onpointerleave=()=>{off();b.classList.remove('on')};b.oncontextmenu=e=>e.preventDefault()}
hold('dLeft',()=>btn=-1,()=>{if(btn<0)btn=0});hold('dRight',()=>btn=1,()=>{if(btn>0)btn=0});
hold('dGas',()=>inp.gas=true,()=>inp.gas=false);hold('dBrake',()=>inp.brake=true,()=>inp.brake=false);hold('dHand',()=>inp.hand=true,()=>inp.hand=false);
$('dReset').onclick=()=>raceReset();
$('dCam').onclick=()=>nextBuggyCam();
