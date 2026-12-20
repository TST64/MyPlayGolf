// Höhenlinien auf dem Grün: feine, gestrichelte dunkle Linien in gleichen Höhenabständen (wie auf einer Karte).
// Eng beieinander = steiler. So kann man die Neigung beim Putten einschätzen. Für alle Plätze: abgetastet wird
// hole.surface/hole.height im Umkreis der Fahne.
import * as THREE from 'three';
import {scene} from '../scene.js';

const STEP=.4,RADIUS=32;
export function buildContours(hole){
 const {x:px,z:pz}=hole.pin,n=Math.round(2*RADIUS/STEP)+1,x0=px-RADIUS,z0=pz-RADIUS;
 const h=new Float32Array(n*n),on=new Uint8Array(n*n);let lo=Infinity,hi=-Infinity;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=x0+i*STEP,z=z0+j*STEP,k=j*n+i;
  if(hole.surface(x,z)!=='green')continue;on[k]=1;h[k]=hole.height(x,z);lo=Math.min(lo,h[k]);hi=Math.max(hi,h[k])}
 if(!(hi>lo))return;
 // Abstand der Linien: etwa acht Linien über das Grün, mindestens 1,5 cm
 const dz=Math.max(.015,(hi-lo)/8),pos=[];
 const P=(i,j,a,b,t)=>{const ka=a,kb=b;return[x0+(i+ka[0]+(kb[0]-ka[0])*t)*STEP,z0+(j+ka[1]+(kb[1]-ka[1])*t)*STEP]};
 for(let lv=Math.ceil(lo/dz)*dz;lv<hi;lv+=dz){
  for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){
   const k=[j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i];if(!on[k[0]]||!on[k[1]]||!on[k[2]]||!on[k[3]])continue;
   const c=[[0,0],[1,0],[1,1],[0,1]],v=k.map(q=>h[q]),pts=[];
   for(let e=0;e<4;e++){const a=v[e],b=v[(e+1)%4];if((a<lv)!==(b<lv)){const t=(lv-a)/(b-a);pts.push(P(i,j,c[e],c[(e+1)%4],t))}}
   for(let q=0;q+1<pts.length;q+=2)for(const [x,z] of[pts[q],pts[q+1]])pos.push(x,hole.height(x,z)+.03,z);
  }
 }
 if(!pos.length)return;
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 const m=new THREE.LineSegments(g,new THREE.LineDashedMaterial({color:0x163a10,dashSize:.2,gapSize:.12,transparent:true,opacity:.6,depthWrite:false}));
 m.computeLineDistances();scene.add(m);
}
