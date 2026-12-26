// Minimap wie ein kleines Birdiebook: das aktuelle Loch von oben, Abschlag unten, Grün oben.
// Der Hintergrund ist ein einmaliges Foto der 3D-Welt von oben (je Loch, ohne Nebel und Wolken, mit Schatten
// über das ganze Loch). Darüber werden laufend gezeichnet: Entfernungsringe um die Fahne (50, 100, 150 … m),
// Abschlag, Fahne, die Bälle aller Spieler (Farbe des Spielers), die Ziellinie mit der Weite des gewählten
// Schlägers und die Flugbahn des letzten Schlags.
// Antippen vergrößert bzw. verkleinert die Karte; im Menü lässt sie sich ganz abschalten (bleibt gespeichert).
import * as THREE from 'three';
import {$} from './util.js';
import {S} from './state.js';
import {scene,ren,sun,followSun} from './scene.js';
import {course,hole,holeIndex,theme} from './courses/index.js';
import {worldGen} from './world/index.js';
import {clouds,bird,pin} from './world/scenery.js';
import {players,current,css} from './players.js';
import {CLUBS,PUTTER} from './clubs.js';
import {reach} from './physics.js';

const RW=320,RH=640;        // Auflösung des Fotos (Seitenverhältnis 1:2 wie die Karte)
const RINGS=[50,100,150,200,250,300,350,400,450,500];
const cvs=$('mini'),ctx=cvs.getContext('2d'),bg=document.createElement('canvas');bg.width=RW;bg.height=RH;
let gen=-1,again=0,view=null,last=0,trace=[],flying=false;

export const mini={get on(){try{return localStorage.golfMini!=='0'}catch(e){return true}},
 set on(v){try{localStorage.golfMini=v?'1':'0'}catch(e){}show()}};
const show=()=>{cvs.hidden=!mini.on||!hole};
cvs.onclick=()=>cvs.classList.toggle('big');

// Ausschnitt des Lochs: Richtung Abschlag→Fahne zeigt nach oben, Rand rundherum, Seitenverhältnis 1:2
function frame(){
 const T=hole.tee,P=hole.pin,L=Math.hypot(P.x-T.x,P.z-T.z)||1,f={x:(P.x-T.x)/L,z:(P.z-T.z)/L},r={x:-f.z,z:f.x};
 let a0=0,a1=0,l0=0,l1=0;
 for(const p of hole.path){const a=(p.x-T.x)*f.x+(p.z-T.z)*f.z,l=(p.x-T.x)*r.x+(p.z-T.z)*r.z;a0=Math.min(a0,a);a1=Math.max(a1,a);l0=Math.min(l0,l);l1=Math.max(l1,l)}
 a0-=22;a1+=32;l0-=42;l1+=42;
 const mpp=Math.max((a1-a0)/RH,(l1-l0)/RW),am=(a0+a1)/2,lm=(l0+l1)/2;
 return{f,r,mpp,c:{x:T.x+f.x*am+r.x*lm,z:T.z+f.z*am+r.z*lm}};
}

// Foto von oben in ein Bild rendern und auf die Hintergrund-Leinwand kopieren
function snapshot(){
 view=frame();const {f,mpp,c}=view,w=RW*mpp/2,h=RH*mpp/2;
 const cam=new THREE.OrthographicCamera(-w,w,h,-h,1,3000);cam.position.set(c.x,1500,c.z);cam.up.set(f.x,0,f.z);cam.lookAt(c.x,0,c.z);
 const rt=new THREE.WebGLRenderTarget(RW,RH,{samples:4});
 const fog=scene.fog,back=scene.background,hid=[...clouds,bird,pin].filter(o=>o.visible),sc=sun.shadow.camera,keep=[sc.left,sc.right,sc.top,sc.bottom,sc.far],tgt=sun.target.position.clone();
 scene.fog=null;if(!theme.space)scene.background=new THREE.Color(0x5d8a4c);hid.forEach(o=>o.visible=false);
 // Schatten über das ganze Loch (gröber, reicht für die Karte)
 const R=Math.hypot(w,h)+10;sc.left=sc.bottom=-R;sc.right=sc.top=R;sc.far=400;sc.updateProjectionMatrix();followSun({x:c.x,y:hole.height(c.x,c.z),z:c.z});
 ren.setRenderTarget(rt);ren.render(scene,cam);
 const px=new Uint8Array(RW*RH*4);ren.readRenderTargetPixels(rt,0,0,RW,RH,px);ren.setRenderTarget(null);rt.dispose();
 [sc.left,sc.right,sc.top,sc.bottom,sc.far]=keep;sc.updateProjectionMatrix();followSun(tgt);
 scene.fog=fog;scene.background=back;hid.forEach(o=>o.visible=true);
 const img=new ImageData(RW,RH),row=RW*4;for(let y=0;y<RH;y++)img.data.set(px.subarray((RH-1-y)*row,(RH-y)*row),y*row); // WebGL zählt Zeilen von unten
 bg.getContext('2d').putImageData(img,0,0);
}

// Welt (x,z) → Punkt auf der Karte (in Pixeln der Leinwand)
function toMap(x,z){const {f,r,mpp,c}=view,s=cvs.width/RW,dx=x-c.x,dz=z-c.z;return[(RW/2+(dx*r.x+dz*r.z)/mpp)*s,(RH/2-(dx*f.x+dz*f.z)/mpp)*s]}

// Punkt auf der Mittellinie im Abstand d von der Fahne (für die Ringbeschriftung)
function onPath(d){const p=hole.path,P=hole.pin;
 for(let i=p.length-1;i>0;i--){const a=p[i],b=p[i-1],da=Math.hypot(a.x-P.x,a.z-P.z),db=Math.hypot(b.x-P.x,b.z-P.z);
  if(da<=d&&db>=d){let lo=0,hi=1;for(let k=0;k<20;k++){const m=(lo+hi)/2,x=a.x+(b.x-a.x)*m,z=a.z+(b.z-a.z)*m;if(Math.hypot(x-P.x,z-P.z)<d)lo=m;else hi=m}return{x:a.x+(b.x-a.x)*lo,z:a.z+(b.z-a.z)*lo}}}
 return null}

function draw(){
 const W=Math.round(cvs.clientWidth*Math.min(2,devicePixelRatio||1)),H=W*2;if(!W)return;
 if(cvs.width!==W){cvs.width=W;cvs.height=H}
 const s=W/RW,u=Math.max(1,s*1.4); // Strichstärke
 ctx.drawImage(bg,0,0,W,H);
 const [px,pz]=toMap(hole.pin.x,hole.pin.z);
 // Entfernungsringe um die Fahne
 ctx.save();ctx.lineWidth=u*.8;ctx.setLineDash([u*3,u*3]);ctx.strokeStyle='rgba(255,255,255,.55)';
 ctx.font=`bold ${Math.round(9*u)}px system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';
 const len=Math.hypot(hole.pin.x-hole.tee.x,hole.pin.z-hole.tee.z);
 for(const d of RINGS){if(d>len+10)break;ctx.beginPath();ctx.arc(px,pz,d/view.mpp*s,0,Math.PI*2);ctx.stroke()}
 ctx.setLineDash([]);
 for(const d of RINGS){if(d>len-15)break;const q=onPath(d);if(!q)continue;const [x,y]=toMap(q.x,q.z);
  ctx.lineWidth=u*3;ctx.strokeStyle='rgba(0,0,0,.6)';ctx.strokeText(d,x,y);ctx.fillStyle='#fff';ctx.fillText(d,x,y)}
 ctx.restore();
 // Abschlag
 {const [x,y]=toMap(hole.tee.x,hole.tee.z);ctx.fillStyle='#fff';ctx.strokeStyle='#1d3b22';ctx.lineWidth=u;ctx.fillRect(x-3*u,y-2*u,6*u,4*u);ctx.strokeRect(x-3*u,y-2*u,6*u,4*u)}
 // Fahne
 ctx.strokeStyle='#fff';ctx.lineWidth=u*1.2;ctx.beginPath();ctx.moveTo(px,pz);ctx.lineTo(px,pz-12*u);ctx.stroke();
 ctx.fillStyle='#e23b2e';ctx.beginPath();ctx.moveTo(px,pz-12*u);ctx.lineTo(px+8*u,pz-9.5*u);ctx.lineTo(px,pz-7*u);ctx.fill();
 ctx.fillStyle='#111';ctx.beginPath();ctx.arc(px,pz,1.8*u,0,7);ctx.fill();
 // Flugbahn des letzten Schlags
 if(trace.length>1){ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=u*1.2;ctx.beginPath();trace.forEach(([x,z],i)=>{const [a,b]=toMap(x,z);i?ctx.lineTo(a,b):ctx.moveTo(a,b)});ctx.stroke()}
 // Ziellinie mit der Weite des gewählten Schlägers
 if(current&&!S.flying&&!S.roundOver&&!current.done){
  const b=current.ball.position,i=current.club??0,dist=i===PUTTER?Math.min(current.ball.position.distanceTo(new THREE.Vector3(hole.pin.x,b.y,hole.pin.z)),30):reach(CLUBS[i],i);
  const ex=b.x+Math.sin(S.aim)*dist,ez=b.z-Math.cos(S.aim)*dist,[x0,y0]=toMap(b.x,b.z),[x1,y1]=toMap(ex,ez);
  ctx.strokeStyle='#ffd23c';ctx.lineWidth=u*1.4;ctx.setLineDash([u*4,u*3]);ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();ctx.setLineDash([]);
  ctx.beginPath();ctx.arc(x1,y1,Math.max(3*u,dist*.06/view.mpp*s),0,7);ctx.stroke();
 }
 // Bälle (wer eingelocht hat, fehlt); der Spieler am Zug mit weißem Ring und Entfernung zur Fahne
 for(const p of players){if(p.done||!p.ball)continue;const b=p.ball.position,[x,y]=toMap(b.x,b.z),me=p===current;
  ctx.fillStyle=css(p.color);ctx.strokeStyle=me?'#fff':'rgba(0,0,0,.7)';ctx.lineWidth=me?u*1.6:u;ctx.beginPath();ctx.arc(x,y,(me?4.2:3.4)*u,0,7);ctx.fill();ctx.stroke();
  if(me&&!S.flying){const d=Math.round(Math.hypot(hole.pin.x-b.x,hole.pin.z-b.z));ctx.font=`bold ${Math.round(10*u)}px system-ui,sans-serif`;ctx.textAlign=x>W*.7?'right':'left';ctx.textBaseline='middle';
   const tx=x+(x>W*.7?-7:7)*u;ctx.lineWidth=u*3;ctx.strokeStyle='rgba(0,0,0,.65)';ctx.strokeText(`${d} m`,tx,y);ctx.fillStyle='#fff';ctx.fillText(`${d} m`,tx,y)}}
}

// jedes Bild aus der Hauptschleife (nur beim Golfspielen am Bildschirm bzw. allein)
export function miniTick(now){
 show();if(cvs.hidden||!hole||S.pad||!$('screens').hidden)return; // nicht im Menü und nicht auf dem Handy
 if(gen!==worldGen){gen=worldGen;snapshot();again=now+1500;trace=[];last=0}
 else if(again&&now>again){again=0;snapshot()} // zweites Foto, falls Teile der Welt nachgeladen wurden
 // Flugbahn mitschreiben
 const b=current?.ball?.position;
 if(S.flying&&b){if(!flying)trace=[];const t=trace[trace.length-1];if(!t||Math.hypot(t[0]-b.x,t[1]-b.z)>.8)trace.push([b.x,b.z])}
 flying=S.flying;
 if(now-last<66)return;last=now;draw();
}
