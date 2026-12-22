// Meer für frei gestaltete Küstenplätze (Platz-Editor, Werkzeug „Land“): weite Wasserfläche bis zum Horizont,
// grobes Umland rund um das Loch (Küste, Klippen, Inseln bleiben sichtbar), Brandung entlang der Küstenlinie
// und Möwen (gulls.js). Aufgerufen aus decorate() eines Lochs über kit.sea (siehe scenery.js und real.js).
import * as THREE from 'three';
import {scene} from '../scene.js';
import {setCoast} from './gulls.js';
import {Q} from '../quality.js';

// level = Meeresspiegel (m), height(x,z) = Bodenhöhe des Lochs, raw(x,z) = Gelände ohne Flächen (für Küstenlinie
// und Farben), g = Bodenrechteck des Lochs, rough = Farbe des Roughs, time = Uniform mit der Zeit in s
export function buildSea({level,height,raw,g,rough,time}){
 const q=Q();
 // Wasser: glänzend, leicht durchsichtig (im Flachen schimmert der Grund durch)
 const water=new THREE.Mesh(new THREE.PlaneGeometry(14000,14000).rotateX(-Math.PI/2),
  new THREE.MeshPhongMaterial({color:0x2a6d93,specular:0x223844,shininess:40,transparent:true,opacity:.86,depthWrite:false}));
 water.position.set(g.x,level,g.z);water.renderOrder=1;scene.add(water);

 // Umland: grobes Netz um das Bodenrechteck herum (Vierecke ganz im Rechteck fallen weg, dort liegt das feine Netz)
 const R=700,step=q.quads<50000?16:10,nx=Math.round((g.width+2*R)/step),nz=Math.round((g.depth+2*R)/step);
 const x0=g.x-g.width/2-R,z0=g.z-g.depth/2-R,sx=(g.width+2*R)/nx,sz=(g.depth+2*R)/nz;
 const pos=[],col=[],idx=[],c=new THREE.Color(),sand=new THREE.Color(0xd9c48a),rock=new THREE.Color(0x857e74),deep=new THREE.Color(0x1c4650),grass=new THREE.Color(rough);
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const x=x0+i*sx,z=z0+j*sz,t=raw(x,z),hs=step/2;
  // Steigung über die halbe Maschenweite in alle Richtungen (sonst wird eine schmale Klippe streifig)
  let s=0;for(const [dx,dz] of[[hs,0],[-hs,0],[0,hs],[0,-hs]])s=Math.max(s,Math.abs(raw(x+dx,z+dz)-t)/hs);
  pos.push(x,Math.max(height(x,z),level-1.2),z);
  if(s>.6)c.copy(grass).lerp(rock,Math.min(1,(s-.6)/.3));else if(t<level)c.copy(deep);else if(t<level+1.2&&s<.35)c.copy(sand);else c.copy(grass);
  col.push(c.r,c.g,c.b);
 }
 const inBox=(x,z)=>Math.abs(x-g.x)<g.width/2&&Math.abs(z-g.z)<g.depth/2;
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const a=j*(nx+1)+i,b=a+1,d=a+nx+1,e=d+1;
  if(inBox(x0+i*sx,z0+j*sz)&&inBox(x0+(i+1)*sx,z0+(j+1)*sz))continue;
  idx.push(a,d,b,b,d,e);
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
 geo.setIndex(idx);geo.computeVertexNormals();
 const land=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:4}));
 land.receiveShadow=true;scene.add(land);

 // Küstenlinie: Höhenlinie auf Meereshöhe (Marching Squares im 2-m-Raster) im Bodenrechteck und 200 m drumherum
 const M=200,S=2,cx0=g.x-g.width/2-M,cz0=g.z-g.depth/2-M,cw=Math.round((g.width+2*M)/S),ch=Math.round((g.depth+2*M)/S);
 const v=new Float32Array((cw+1)*(ch+1));for(let j=0;j<=ch;j++)for(let i=0;i<=cw;i++)v[j*(cw+1)+i]=raw(cx0+i*S,cz0+j*S)-level;
 const segs=[],P=(i,j)=>[cx0+i*S,cz0+j*S],cut=(p,a,q,b)=>{const t=a/(a-b);return[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]};
 for(let j=0;j<ch;j++)for(let i=0;i<cw;i++){
  const a=v[j*(cw+1)+i],b=v[j*(cw+1)+i+1],d=v[(j+1)*(cw+1)+i],e=v[(j+1)*(cw+1)+i+1];
  const pts=[];const A=P(i,j),B=P(i+1,j),D=P(i,j+1),E=P(i+1,j+1);
  if((a<0)!==(b<0))pts.push(cut(A,a,B,b));if((b<0)!==(e<0))pts.push(cut(B,b,E,e));if((e<0)!==(d<0))pts.push(cut(E,e,D,d));if((d<0)!==(a<0))pts.push(cut(D,d,A,a));
  for(let k=0;k+1<pts.length;k+=2)segs.push([pts[k],pts[k+1]]);
 }
 // Brandung: je Stück ein Band vom Ufer 7 m aufs Meer hinaus; Wellenkämme laufen darin aufs Ufer zu (Shader)
 const fp=[],fu=[],fph=[],coast=[];
 const W=7,phase=(x,z)=>.5+.5*Math.sin(x*.019+Math.cos(z*.011)*2)*Math.cos(z*.023);
 for(const [a,b] of segs){
  const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,gx=raw(mx+1,mz)-raw(mx-1,mz),gz=raw(mx,mz+1)-raw(mx,mz-1),L=Math.hypot(gx,gz)||1,nx2=-gx/L*W,nz2=-gz/L*W;
  const y=level+.04,quad=[[a[0],a[1],0],[b[0],b[1],0],[b[0]+nx2,b[1]+nz2,1],[a[0],a[1],0],[b[0]+nx2,b[1]+nz2,1],[a[0]+nx2,a[1]+nz2,1]];
  for(const [x,z,u] of quad){fp.push(x,y,z);fu.push(u);fph.push(phase(x,z))}
  if(segs.length<400||Math.random()<400/segs.length)coast.push({x:mx+nx2*2,z:mz+nz2*2});
 }
 if(fp.length){
  const fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.Float32BufferAttribute(fp,3));
  fg.setAttribute('aU',new THREE.Float32BufferAttribute(fu,1));fg.setAttribute('aPh',new THREE.Float32BufferAttribute(fph,1));
  const mat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  mat.onBeforeCompile=s=>{
   s.uniforms.uT=time;
   s.vertexShader='attribute float aU;\nattribute float aPh;\nvarying float vU;\nvarying float vPh;\nvarying vec2 vW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvU=aU;vPh=aPh;vW=position.xz;');
   s.fragmentShader='uniform float uT;\nvarying float vU;\nvarying float vPh;\nvarying vec2 vW;\n'+s.fragmentShader.replace('#include <dithering_fragment>',`
   float w=fract(uT*.11+vPh*3.);
   float crest=smoothstep(.22,0.,abs(vU-(1.-w)))*(1.-w*.4);
   float shore=smoothstep(.3,0.,vU)*(.55+.45*sin(uT*1.4+vPh*12.));
   float brk=.55+.45*sin(vW.x*.9+uT*.6)*sin(vW.y*1.1-uT*.5);
   gl_FragColor.a*=clamp(max(crest*brk,shore),0.,1.)*.9;
   #include <dithering_fragment>`);
  };
  mat.customProgramCacheKey=()=>'foam';
  const foam=new THREE.Mesh(fg,mat);foam.renderOrder=2;foam.frustumCulled=false;scene.add(foam);
 }
 setCoast(coast,level,height);
}
