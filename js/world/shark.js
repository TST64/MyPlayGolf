// Haifischflosse: ab und zu zieht auf einem Teich in der Nähe eine dunkle Rückenflosse ihre Bahn, mit einer kleinen
// Bugwelle, und taucht nach einer Weile wieder ab. Teiche meldet scenery.js an (Kreis oder Umriss).
import * as THREE from 'three';
import {scene,mesh} from '../scene.js';
import {inside} from '../courses/real.js';

export const ponds=[];
// Köder: ducks.js meldet hier den Teich der Entenfamilie und wo sie gerade schwimmt (at() liefert {x,z} oder null).
// Die Flosse taucht dann meist dort auf und hält auf die Enten zu.
export const lure={p:null,at:()=>null};
export function resetPonds(){ponds.length=0;if(fin){fin.g.visible=false;fin.on=false}}
// circle: {x,z,r,y}  oder  shape: {pts:[[x,z],…],y}
export function addPond(p){
 if(p.pts){const xs=p.pts.map(q=>q[0]),zs=p.pts.map(q=>q[1]);p.bb=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];
  p.x=(p.bb[0]+p.bb[1])/2;p.z=(p.bb[2]+p.bb[3])/2;p.size=Math.min(p.bb[1]-p.bb[0],p.bb[3]-p.bb[2])}
 else p.size=2*p.r;
 if(p.size>=7)ponds.push(p);
}
export const inPond=(p,x,z,m=1.5)=>p.pts?[[0,0],[m,0],[-m,0],[0,m],[0,-m]].every(([a,b])=>inside(p.pts,x+a,z+b)):Math.hypot(x-p.x,z-p.z)<p.r-m;

let fin=null,next=0;
// Zum Ausprobieren (Konsole): import('./js/world/shark.js').then(m=>m.callShark())
export function callShark(){next=0}
// Für die Enten: wo die Flosse gerade ist (nur, wenn sie aufgetaucht ist)
export const sharkAt=()=>fin&&fin.on&&fin.rise>.5?{x:fin.x,z:fin.z,p:fin.p}:null;
function makeFin(){
 const g=new THREE.Group(),s=new THREE.Shape();s.moveTo(-.35,0);s.quadraticCurveTo(-.1,.25,.15,.65);s.quadraticCurveTo(.12,.3,.35,0);s.lineTo(-.35,0);
 const m=mesh(new THREE.ExtrudeGeometry(s,{depth:.06,bevelEnabled:false}),0x4a5560,0,0,-.03);g.add(m);
 const wake=new THREE.Mesh(new THREE.RingGeometry(.35,.6,20),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.5,depthWrite:false}));
 wake.rotation.x=-Math.PI/2;wake.scale.set(1.4,.7,1);g.add(wake);
 g.scale.setScalar(1.6); // gut 1 m hohe Flosse, damit man sie auch vom Abschlag aus sieht
 g.visible=false;scene.add(g);return{g,wake,on:false};
}

// Pro Bild: b = Ball (Blickpunkt)
export function updateShark(sec,dt,b){
 if(!fin)fin=makeFin();
 if(!fin.on){
  if(sec<next||!ponds.length)return;
  next=sec+40+Math.random()*50;
  const near=ponds.filter(p=>Math.hypot(p.x-b.x,p.z-b.z)<140);if(!near.length)return;
  const p=lure.p&&near.includes(lure.p)&&Math.random()<.7?lure.p:near[Math.floor(Math.random()*near.length)];
  Object.assign(fin,{on:true,p,t:0,dur:15+Math.random()*10,goal:null,x:p.x,z:p.z,dir:Math.random()*6.283});
  // Startpunkt im Teich
  for(let k=0;k<40;k++){const x=p.x+(Math.random()-.5)*p.size,z=p.z+(Math.random()-.5)*p.size;if(inPond(p,x,z)){fin.x=x;fin.z=z;break}}
 }
 const f=fin,p=f.p;f.t+=dt;
 // Enten im Teich: geradewegs auf sie zu (etwas schneller), sonst ziellos umher
 const prey=lure.p===p?lure.at():null;if(prey&&f.t>1)f.goal={x:prey.x,z:prey.z};
 if(!f.goal||Math.hypot(f.goal.x-f.x,f.goal.z-f.z)<1){for(let k=0;k<40;k++){const x=p.x+(Math.random()-.5)*p.size,z=p.z+(Math.random()-.5)*p.size;if(inPond(p,x,z)){f.goal={x,z};break}}}
 if(f.goal){const want=Math.atan2(f.goal.z-f.z,f.goal.x-f.x);let d=want-f.dir;d=Math.atan2(Math.sin(d),Math.cos(d));f.dir+=Math.max(-1,Math.min(1,d))*dt*1.4;
  const sp=prey?2.3:1.6,nx=f.x+Math.cos(f.dir)*sp*dt,nz=f.z+Math.sin(f.dir)*sp*dt;if(inPond(p,nx,nz,.8)){f.x=nx;f.z=nz}else f.goal=null}
 // auf- und abtauchen
 const rise=Math.min(1,f.t/1.5,(f.dur-f.t)/1.5);f.rise=rise;
 f.g.visible=rise>0;f.g.position.set(f.x,p.y-.05-(1-rise)*1.1,f.z);f.g.rotation.y=Math.PI-f.dir; // runde Vorderkante der Flosse zeigt in Schwimmrichtung
 f.wake.material.opacity=.45*rise*(.7+.3*Math.sin(sec*6));
 if(f.t>=f.dur){f.on=false;f.g.visible=false}
}
