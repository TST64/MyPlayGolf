// Feuerwerk über dem Grün (Birdie: drei Raketen, Eagle oder besser: acht). Jede Rakete steigt mit einer kleinen
// Leuchtspur auf und zerplatzt in eine Kugel aus farbigen Funken, die fallen und verglühen.
import * as THREE from 'three';
import {scene} from '../scene.js';
import {noise} from '../audio.js';

const live=[];
const COLORS=[0xff4d4d,0xffd23a,0x4dd2ff,0x8dff6a,0xff7eef,0xffffff,0xffa040];
export const fireworksActive=()=>live.length>0;

// center = Punkt am Boden (Fahne), dir = Blickrichtung der Kamera (das Feuerwerk steht dahinter), eye = Kamera:
// die Raketen zerplatzen höchstens 12° über der Blickhöhe, damit man sie im Bild sieht
export function fireworks(center,n,dir={x:0,z:-1},eye=null){
 for(let i=0;i<n;i++){
  const delay=i*.45+Math.random()*.3,side=(Math.random()-.5)*60,back=25+Math.random()*30;
  const x=center.x+dir.x*back-dir.z*side,z=center.z+dir.z*back+dir.x*side;
  let top=center.y+28+Math.random()*18;
  if(eye){const dist=Math.hypot(x-eye.x,z-eye.z);top=Math.max(center.y+14,Math.min(top,eye.y+dist*Math.tan((7+Math.random()*5)*Math.PI/180)))}
  live.push({t:-delay,x,z,y0:center.y,top,boom:null,trail:null,col:COLORS[Math.floor(Math.random()*COLORS.length)]});
 }
}

function burst(f){
 const N=140,pos=new Float32Array(N*3),vel=[];
 for(let i=0;i<N;i++){const u=Math.random()*2-1,a=Math.random()*6.283,r=Math.sqrt(1-u*u),s=9+Math.random()*4;vel.push([Math.cos(a)*r*s,u*s,Math.sin(a)*r*s]);pos.set([f.x,f.top,f.z],i*3)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
 const m=new THREE.Points(g,new THREE.PointsMaterial({color:f.col,size:5,sizeAttenuation:false,transparent:true,opacity:1,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
 m.frustumCulled=false;scene.add(m);f.boom={m,vel,age:0};
 noise(120,.5,.7);noise(2500,.9,.25,.05);
}

// Pro Bild
export function updateFireworks(dt){
 for(let i=live.length-1;i>=0;i--){
  const f=live[i];f.t+=dt;if(f.t<0)continue;
  if(!f.boom){
   // Aufstieg: kleiner leuchtender Punkt
   if(!f.trail){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(3),3));
    f.trail=new THREE.Points(g,new THREE.PointsMaterial({color:0xffe0a0,size:4,sizeAttenuation:false,fog:false,transparent:true,depthWrite:false}));f.trail.frustumCulled=false;scene.add(f.trail);noise(1800,1.1,.08)}
   const k=Math.min(1,f.t/1.1),y=f.y0+(f.top-f.y0)*(1-(1-k)*(1-k));
   f.trail.geometry.attributes.position.array.set([f.x,y,f.z]);f.trail.geometry.attributes.position.needsUpdate=true;
   if(k>=1){scene.remove(f.trail);f.trail.geometry.dispose();f.trail.material.dispose();burst(f)}
   continue;
  }
  const b=f.boom;b.age+=dt;const p=b.m.geometry.attributes.position.array;
  for(let j=0;j<b.vel.length;j++){const v=b.vel[j];v[1]-=6*dt;v[0]*=.985;v[1]*=.985;v[2]*=.985;p[j*3]+=v[0]*dt;p[j*3+1]+=v[1]*dt;p[j*3+2]+=v[2]*dt}
  b.m.geometry.attributes.position.needsUpdate=true;b.m.material.opacity=Math.max(0,1-b.age/2.2);
  if(b.age>2.2){scene.remove(b.m);b.m.geometry.dispose();b.m.material.dispose();live.splice(i,1)}
 }
}
