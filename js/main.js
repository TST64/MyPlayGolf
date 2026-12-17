// Einstieg: lädt alle Teile und betreibt die Bildschleife.
import * as THREE from 'three';
import {$,seeded} from './util.js';
import {S} from './state.js';
import {scene,cam,ren,mesh} from './scene.js';
import {course,hole,loadCourse} from './courses/index.js';
import {wind} from './wind.js';
import {buildTerrain} from './world/terrain.js';
import {buildScenery,trees,clouds,bird,wings,flag,wave} from './world/scenery.js';
import {updateGolfer} from './golfer.js';
import {step,trace,takeTurn} from './game.js';
import {addPlayer,focus,current} from './players.js';
import {mark} from './clubs.js';
import {info} from './hud.js';
import {norm} from './input.js';
import {windSound} from './audio.js';
import './net.js';

// Ziellinie vor dem Ball
const aimLine=mesh(new THREE.BoxGeometry(.2,.05,6),0xffffff,0,0,0);

$('reload').onclick=()=>location.replace(location.pathname+'?v='+Date.now());

// Platz laden und aufbauen. Später wählt der Splash-Screen den Platz aus.
loadCourse('testplatz');
{const rng=seeded(course.seed);buildTerrain(course,rng);buildScenery(course,hole,rng)}

let prev=performance.now();
// Ohne Handy spielt ein Spieler direkt an diesem Gerät. Wird das Gerät zum Bildschirm für Handys,
// ersetzt net.js ihn durch die verbundenen Spieler.
takeTurn(addPlayer({id:'local',name:'Spieler 1',local:true}));mark(4);
(function loop(now=prev){
 const dt=Math.min(.033,(now-prev)/1000);prev=now;
 if(S.flying){if(now-S.swingAt>180){step(dt);info()}}else S.aim+=S.turn*dt*.6;
 if(S.holding)S.charge=(S.remote||S.motion)?(S.remote?S.remotePeak:norm()):(1-Math.cos((now-S.t0)/450))/2;
 $('fill').style.width=S.charge*100+'%';
 const fx=Math.sin(S.aim),fz=-Math.cos(S.aim),b=focus();
 // Kamera hinter dem Ball
 cam.position.lerp(new THREE.Vector3(b.x-fx*11,6+b.y*.25,b.z-fz*11),.1);
 cam.lookAt(b.x+fx*12,b.y*.85,b.z+fz*12);
 aimLine.visible=!S.flying&&!S.roundOver&&!!current;aimLine.position.set(b.x+fx*5,b.y+.3,b.z+fz*5);aimLine.rotation.y=-S.aim;
 // Wind: Bäume, Fahne, Wolken
 const sec=now/1000,wa=Math.atan2(-wind.z,wind.x);
 trees.forEach((g,i)=>{const k=wind.v*.008*(.6+Math.sin(sec*1.8+i));g.rotation.z=-k*wind.x/wind.v;g.rotation.x=k*wind.z/wind.v});
 flag.rotation.y=wa+Math.sin(sec*2)*.08;wave(sec);
 for(const c of clouds){c.position.x+=wind.x*dt*.4;c.position.z+=wind.z*dt*.4;if(Math.abs(c.position.x)>170)c.position.x*=-.98;if(c.position.z<-260||c.position.z>40)c.position.z=-110-c.position.z*.1}
 if(!S.flying)info();else trace(b);
 // Vogel fliegt alle 23 s vorbei
 const bt=sec%23;bird.visible=bt<9;bird.position.set(-90+bt*20,18+Math.sin(sec*.7)*3,b.z-55);
 wings.forEach((w,i)=>w.rotation.x=(i?1:-1)*Math.sin(sec*11)*.6);
 updateGolfer(now,sec,b);
 windSound(sec);
 // Bäume zwischen Kamera und Ball durchsichtig machen
 const ax=cam.position.x,az=cam.position.z,dx=b.x-ax,dz=b.z-az,len=dx*dx+dz*dz||1;
 for(const g of trees){const u=Math.max(0,Math.min(1,((g.position.x-ax)*dx+(g.position.z-az)*dz)/len)),hide=Math.hypot(g.position.x-ax-u*dx,g.position.z-az-u*dz)<3.4*g.scale.x;
  if(hide!==!!g.userData.hide){g.userData.hide=hide;for(const m of g.children){m.material.transparent=hide;m.material.opacity=hide?.18:1;m.material.depthWrite=!hide;m.material.needsUpdate=true}}}
 cam.position.y=Math.max(cam.position.y,course.height(cam.position.x,cam.position.z)+2.5);
 ren.render(scene,cam);requestAnimationFrame(loop);
})();
