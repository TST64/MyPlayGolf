// Einstieg: lädt alle Teile und betreibt die Bildschleife.
import * as THREE from 'three';
import {$} from './util.js';
import {S} from './state.js';
import {scene,cam,ren,mesh,followSun} from './scene.js';
import {hole,COURSES} from './courses/index.js';
import {wind,gust} from './wind.js';
import {buildWorld} from './world/index.js';
import {trees,fades,clouds,bird,wings,flag,pin,wave,SWAY,meteorTick} from './world/scenery.js';
import {updateGolfer} from './golfer.js';
import {updateDeer} from './world/deer.js';
import {updateHorses} from './world/horses.js';
import {updateShark} from './world/shark.js';
import {updateDucks} from './world/ducks.js';
import {updateGulls} from './world/gulls.js';
import {updateFireworks,fireworksActive} from './world/fireworks.js';
import {tick,trace} from './game.js';
import {focus,current} from './players.js';
import {mark} from './clubs.js';
import {info} from './hud.js';
import {norm} from './input.js';
import './swinglab.js';
import {windSound} from './audio.js';
import {fps,frameDone} from './fps.js';
import {miniTick} from './minimap.js';
import {fly,flyTick,stopFly} from './flyover.js';
import {ov,overviewTick} from './overview.js';
import {landerTick} from './lander.js';
import {buggyTick} from './buggy.js';
import {boot} from './ui/screens.js';
import './ui/menu.js';
import {graphicsTick} from './ui/graphics.js';
import {probe} from './quality.js';

// Ziellinie vor dem Ball
const aimLine=mesh(new THREE.BoxGeometry(.2,.05,6),0xffffff,0,0,0);aimLine.castShadow=false;

$('reload').onclick=()=>location.replace(location.pathname);

// Installierbar und offline startfähig (nur über https, also z. B. auf GitHub Pages; lokal ohne, damit nichts hängen bleibt)
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});

// Der erste Platz steht als Hintergrund hinter dem Startbildschirm; die Platzwahl kann ihn austauschen.
buildWorld(COURSES[0].id);
S.aim=hole.teeDir;
mark(4);info();
boot();

// Strom sparen:
// - Handy als Schläger (S.pad) zeigt im Spiel keine 3D-Ansicht: dann wird nichts berechnet und nichts gezeichnet,
//   nur der Kraftbalken läuft mit.
// - Liegt der Ball still und niemand schwingt oder zielt, reichen 30 Bilder pro Sekunde (auch hinter den Menüs).
// Kamera und Golfer gleichen sich über dt aus, damit sie bei 30 und 60 Bildern gleich schnell folgen.
let prev=performance.now(),lastFill=-1,lastTurn=0,turnAt=0;
const IDLE_MS=1000/30-4; // etwas Luft, sonst fällt man bei 60-Hz-Bildschirmen auf 20 Bilder
function bar(){const w=Math.round(S.charge*1000)/10;if(w!==lastFill){lastFill=w;$('fill').style.width=w+'%'}}
(function loop(now=prev){
 requestAnimationFrame(loop);
 const menus=!$('screens').hidden;
 if(S.pad&&!menus&&!S.buggy){prev=now;if(S.holding)S.charge=S.motion?norm():(1-Math.cos((now-S.t0)/450))/2;bar();return}
 const busy=probe.on||ov.on||fly.on||fps.on||S.lander||S.buggy||fireworksActive()||S.flying||S.holding||S.turn||now-S.swingAt<1800||now-S.changeAt<1600;
 if(!busy&&now-prev<IDLE_MS)return;
 const dt=Math.min(.05,(now-prev)/1000);prev=now;
 // Spielmodus Mondlandung: eigene Steuerung, Kamera und Anzeige (lander.js)
 if(S.lander){aimLine.visible=false;landerTick(dt,now/1000);meteorTick(now/1000,cam);ren.render(scene,cam);frameDone(ren,now);return}
 // Spielmodus Mondbuggy-Rennen (buggy.js)
 if(S.buggy){aimLine.visible=false;buggyTick(dt,now/1000);meteorTick(now/1000,cam);ren.render(scene,cam);frameDone(ren,now);return}
 // Platzüberflug: eigene Kamera über dem ganzen Platz (overview.js)
 if(ov.on){overviewTick(now,dt);ren.render(scene,cam);frameDone(ren,now);return}
 // Zielen: erst langsam (gut 3° pro Sekunde, kurzes Tippen = Feinkorrektur), nach einer halben Sekunde schneller bis 34°/s
 if(S.turn!==lastTurn){lastTurn=S.turn;turnAt=now}
 if(S.flying){if(now-S.swingAt>180){tick(Math.min(.033,dt));info()}}else if(S.turn){const t=(now-turnAt)/1000;S.aim+=S.turn*dt*(t<.5?.06:Math.min(.6,.06+(t-.5)*.7))}
 if(S.holding)S.charge=(S.remote||S.motion)?(S.remote?S.remotePeak:norm()):(1-Math.cos((now-S.t0)/450))/2;
 bar();
 const fx=Math.sin(S.aim),fz=-Math.cos(S.aim),b=focus();
 // Kamera hinter dem Ball, Höhe relativ zum Boden unter dem Ball (erhöhte Abschläge, Hügel)
 const gy=hole.height(b.x,b.z),air=Math.max(0,b.y-gy);
 cam.position.lerp(new THREE.Vector3(b.x-fx*7,gy+3.6+air*.25,b.z-fz*7),1-Math.pow(.9,dt*60));
 cam.lookAt(b.x+fx*12,gy+air*.85,b.z+fz*12);
 const flyAt=flyTick(now,dt); // Bahnüberflug übernimmt die Kamera (flyover.js)
 aimLine.visible=!S.flying&&!S.roundOver&&!!current;aimLine.position.set(b.x+fx*5,b.y+.3,b.z+fz*5);aimLine.rotation.y=-S.aim;
 // Wind: Bäume, Fahne, Wolken
 const sec=now/1000,wa=Math.atan2(-wind.z,wind.x);
 // Kronen schwingen im Shader (scenery.js): Ausschlag je Meter Kronengröße, mit Böen
 const sw=.016*(.35+.9*gust(sec));SWAY.uSwayT.value=sec;SWAY.uSwayW.value.set(wind.x*sw,wind.z*sw);
 // Fahne: weht mit dem Wind, aber nie genau auf die Kamera zu oder von ihr weg,
 // sonst sieht man nur die Kante (und trotzdem den vollen Schatten). Mindestens 40° zur Blickachse.
 const cy=Math.atan2(-fz,fx);let d=wa+Math.sin(sec*2)*.08-cy;d=Math.atan2(Math.sin(d),Math.cos(d));
 const base=Math.round(d/Math.PI)*Math.PI;let e=d-base;if(Math.abs(e)<.7)e=(e<0?-1:1)*.7;
 flag.rotation.y=cy+base+e;wave(sec);
 // Fahnenstock aus der Ferne größer zeichnen (ab 40 m), damit man das Ziel sieht; nah in echter Größe
 pin.scale.setScalar(Math.max(1,Math.hypot(pin.position.x-cam.position.x,pin.position.z-cam.position.z)/40));
 // Wolken ziehen mit dem Wind und kommen auf der anderen Seite des Lochs wieder herein
 const {x:gx,z:gz,depth:gd}=hole.ground,wrap=(v,c,h)=>c-h+(((v-c+h)%(2*h))+2*h)%(2*h);
 for(const c of clouds){c.position.x=wrap(c.position.x+wind.x*dt*.4,gx,170);c.position.z=wrap(c.position.z+wind.z*dt*.4,gz,gd/2+40)}
 if(!S.flying)info();else trace(b);
 // Vogel fliegt alle 23 s vorbei
 const bt=sec%23;bird.visible=bt<9;bird.position.set(b.x-90+bt*20,b.y+18+Math.sin(sec*.7)*3,b.z-55); // über dem Ball, nicht über Meereshöhe
 wings.forEach((w,i)=>w.rotation.x=(i?1:-1)*Math.sin(sec*11)*.6);
 updateGolfer(now,sec,b);
 updateDeer(sec,dt,b,S.aim,S.flying?b:null);
 meteorTick(sec,cam);
 updateHorses(sec,dt,b);
 updateShark(sec,dt,b);
 updateDucks(sec,dt,b);
 updateGulls(sec,dt,b);
 updateFireworks(dt);
 windSound(sec);
 // Bäume zwischen Kamera und Ball durchsichtig machen
 const ax=cam.position.x,az=cam.position.z,dx=b.x-ax,dz=b.z-az,len=dx*dx+dz*dz||1;
 if(!flyAt)for(const g of trees){const u=Math.max(0,Math.min(1,((g.position.x-ax)*dx+(g.position.z-az)*dz)/len)),hide=Math.hypot(g.position.x-ax-u*dx,g.position.z-az-u*dz)<3.4*g.scale.x;
  if(hide!==!!g.userData.hide){g.userData.hide=hide;for(const m of g.children){m.material.transparent=hide;m.material.opacity=hide?.18:1;m.material.depthWrite=!hide;m.material.needsUpdate=true}}}
 if(!flyAt)for(const f of fades){const u=Math.max(0,Math.min(1,((f.x-ax)*dx+(f.z-az)*dz)/len)),hide=Math.hypot(f.x-ax-u*dx,f.z-az-u*dz)<f.r+.8;if(hide!==f.hidden)f.set(hide)}
 cam.position.y=Math.max(cam.position.y,hole.height(cam.position.x,cam.position.z)+2.5);
 followSun(flyAt||b);
 miniTick(now);
 ren.render(scene,cam);frameDone(ren,now);graphicsTick(now,true);
})();
