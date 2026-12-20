// Baut aus den im Platz-Editor gezeichneten Bahnen die Spieldaten eines Platzes.
// Genutzt vom Editor (Knopf „Im Spiel veröffentlichen“) und von der 3D-Vorschau (ein Loch).
//
// Eingaben: Platzdatei des Editors (Format schwungloch-platz-1) und die aufbereiteten Geodaten aus
//   geodaten/<platz>/editor/: meta.json, dgm.bin (Geländehöhe in cm, Uint16, 1 m, Zeilen von Nord nach Süd)
//   und baumkronen.json ([Ost, Nord, Höhe, Kronenradius, Nadelbaum], aus dem Laserscan erkannt).
// Ausgabe: js/courses/data/<platz>.json (Bahnen, Flächen, Bäume in Spielkoordinaten) und
//   <platz>-hoehen.bin (Geländehöhen, Uint16 in cm über "base", 2-m-Raster).
//
// Spielkoordinaten: x = Ost - origin[0], z = origin[1] - Nord (Meter), Spielrichtung ist -z (Norden).
import {hedgeBushes,vegetation} from '../js/courses/real.js';

export const STEP=2;      // Raster der Geländehöhen im Spiel (m)
export const MARGIN=70;   // Rand um eine Bahn für Bodennetz, Wald und Hänge (m)
export const OAK=.35;     // eigene Bäume (große Laubbäume): Krone beginnt bei 35 % der Höhe
const PROPS=['tiefe','wellen','dh','plateau','rand','geschosse','pfahl','farbe','aus','pferde','zaun','hoehe','belegung','hmin','hmax','dichte'];
const KEEP=['green','bunker','abschlag','wasser','gebaeude','terrasse','parkplatz'];

// Geodaten eines Platzes: Höhen im 1-m-Raster und Umrechnung in Spielkoordinaten
export function geo(meta,dgm,found=[]){
 // Bezugspunkt der Spielkoordinaten: aus meta.json, sonst die Mitte des Ausschnitts.
 // Ältere Bremer-Schweiz-Daten haben keinen; dort gilt der bisherige Punkt 473000 / 5895400.
 const N=meta.size,baseH=Math.floor(meta.hoehe.min);
 const [OE,ON]=meta.origin||(meta.e0===472000&&meta.n0===5894500?[473000,5895400]:[meta.e0+N/2,meta.n0+N/2]);
 const raw=(c,r)=>dgm[Math.max(0,Math.min(N-1,r))*N+Math.max(0,Math.min(N-1,c))]/100;
 // Höhe der 1-m-Zelle, in der Punkt (Ost, Nord) liegt
 const at=(e,n)=>raw(Math.floor(e-meta.e0),Math.floor(meta.n0+N-n));
 // Gelände in Spielkoordinaten, bilinear zwischen den Mitten der 1-m-Zellen, über baseH
 function terrain(x,z){
  const c=x+OE-meta.e0-.5,r=meta.n0+N-(ON-z)-.5,i=Math.floor(c),j=Math.floor(r),u=c-i,v=r-j;
  return(raw(i,j)*(1-u)*(1-v)+raw(i+1,j)*u*(1-v)+raw(i,j+1)*(1-u)*v+raw(i+1,j+1)*u*v)-baseH;
 }
 const local=p=>[Math.round((p[0]-OE)*10)/10,Math.round((ON-p[1])*10)/10];
 return{meta,dgm,found,N,origin:[OE,ON],baseH,raw,at,terrain,local};
}

export function inside(pts,e,n){
 let c=false;
 for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if((a[1]>n)!==(b[1]>n)&&e<(b[0]-a[0])*(n-a[1])/(b[1]-a[1])+a[0])c=!c}
 return c;
}

// Doppelt geklickte Punkte der Bahnlinie (weniger als 1 m Abstand) weglassen, sonst stünden Zielpfosten am Grün
function cleanPath(path){
 const p=[];
 for(const q of path){const l=p[p.length-1];if(!l||Math.hypot(q[0]-l[0],q[1]-l[1])>=1)p.push(q);else if(p.length>1)p[p.length-1]=q}
 return p;
}

// Bodenrechteck einer Bahn (Ost/Nord) um Linie und eigene Flächen
function box(h,path){
 const pts=[...path,...h.shapes.flatMap(s=>s.pts)],es=pts.map(p=>p[0]),ns=pts.map(p=>p[1]);
 return[Math.min(...es)-MARGIN,Math.max(...es)+MARGIN,Math.min(...ns)-MARGIN,Math.max(...ns)+MARGIN];
}

// Wasserspiegel: untere Höhen im Teich (das Laserscanning misst die Wasserfläche flach oder gar nicht)
function waterLevel(G,pts,base){
 const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),v=[];
 const e0=Math.floor(Math.min(...xs)),n1=Math.ceil(Math.max(...ys));
 for(let e=e0;e<=Math.ceil(Math.max(...xs));e++)for(let n=n1;n>=Math.floor(Math.min(...ys));n--)
  if(inside(pts,e,n))v.push(G.at(e+.5,n-.5)); // Zelle zählt, wenn ihre Nordwestecke im Teich liegt
 if(!v.length)return 0;
 v.sort((a,b)=>a-b);
 // 20. Perzentil mit linearer Interpolation (wie numpy.percentile)
 const k=(v.length-1)*.2,i=Math.floor(k);
 return Math.round(((v[i]+(v[Math.min(i+1,v.length-1)]-v[i])*(k-i))-base)*100)/100;
}

// Spieldaten ohne Höhenraster. only: Index eines Lochs (3D-Vorschau) oder null (alle Löcher mit Bahnlinie).
export function toGame(ed,G,only=null,base=G.baseH){
 const {local}=G,holes=[],boxes=[];
 ed.holes.forEach((h,i)=>{
  if(only!==null&&i!==only)return;
  const path=cleanPath(h.path);if(path.length<2)return;
  const b=box(h,path);boxes.push(b);
  const g=local([(b[0]+b[1])/2,(b[2]+b[3])/2]);
  const o={nr:h.nr,par:h.par,length:Math.round(path.slice(1).reduce((s,q,k)=>s+Math.hypot(q[0]-path[k][0],q[1]-path[k][1]),0)),
   path:path.map(local),ground:{x:g[0],z:g[1],width:Math.round(b[1]-b[0]),depth:Math.round(b[3]-b[2])}};
  if(h.vorlaeufig)o.vorlaeufig=h.vorlaeufig;
  if('wellen' in h)o.wellen=h.wellen;
  holes.push(o);
 });
 const inbox=(e,n)=>boxes.some(b=>b[0]<=e&&e<=b[1]&&b[2]<=n&&n<=b[3]);
 // Flächen aller Bahnen (auch die gerade nicht gespielte Nachbarbahn liegt im Bild)
 const all=ed.holes.flatMap(h=>h.shapes),nrOf=new Map(ed.holes.flatMap(h=>h.shapes.map(s=>[s,h.nr])));
 const shapes=all.map(s=>{
  const o={type:s.type,pts:s.pts.map(local)};
  for(const k of PROPS)if(s[k]!=null)o[k]=s[k];
  if(s.type==='wasser')o.level=waterLevel(G,s.pts,base);
  if(s.type==='aus')o.loch=nrOf.get(s); // Aus gilt nur für die Bahn, in der die Fläche gezeichnet ist
  return o;
 });
 // Bäume: im Editor gesetzte (Größe = Höhe = Kronendurchmesser) und aus dem Laserscan erkannte.
 // Erkannte fallen weg auf Grün, Bunker, Abschlag und Wasser, unter einer gesetzten Krone
 // und dort, wo im Editor "Baum weg" geklickt wurde.
 const own=ed.holes.flatMap(h=>h.baeume||[]),gone=ed.holes.flatMap(h=>h.weg||[]);
 const keep=all.filter(s=>KEEP.includes(s.type)).map(s=>s.pts);
 const trees=own.filter(t=>inbox(t.e,t.n)).map(t=>[...local([t.e,t.n]),t.size,Math.round(t.size/2*10)/10,0,OAK]);
 for(const [e,n,ht,r,c] of G.found){
  if(!inbox(e,n)||keep.some(p=>inside(p,e,n)))continue;
  if(own.some(t=>Math.hypot(e-t.e,n-t.n)<t.size/2)||gone.some(w=>Math.hypot(e-w[0],n-w[1])<w[2]))continue;
  trees.push([...local([e,n]),ht,r,c]);
 }
 // Vegetation-Flächen: zufällige Bäume und Büsche (siehe vegetation in real.js)
 const veg=all.filter(s=>s.type==='wald').flatMap(s=>vegetation(s.pts,s)).filter(p=>inbox(p.x,p.z));
 for(const p of veg)if(p.t==='baum')trees.push([...local([p.x,p.z]),p.h,p.r,p.nadel?1:0]);
 const lines=(k,f)=>ed.holes.flatMap(h=>(h[k]||[]).map(f));
 return{holes,boxes,shapes,trees,
  // Büsche und Hecken (als Büsche): [x, z, Höhe, Durchmesser]
  bushes:[...ed.holes.flatMap(h=>(h.buesche||[]).map(b=>[b.e,b.n,b.h,b.d])),...ed.holes.flatMap(h=>(h.hecken||[]).flatMap(k=>hedgeBushes(k.pts,k.h,k.w)))]
   .filter(([e,n])=>inbox(e,n)).map(([e,n,hh,d])=>[...local([e,n]),hh,d])
   .concat(veg.filter(p=>p.t==='busch').map(p=>[...local([p.x,p.z]),p.h,p.d])),
  // Steinbrücken (Breite, Bogenhöhe), Erdwälle (Höhe, Breite am Fuß), Holzzäune (Höhe), Schotterwege (Breite)
  bridges:lines('bruecken',b=>({pts:b.pts.map(local),w:b.w??3,bogen:b.bogen??1.5})),
  walls:lines('waelle',k=>({pts:k.pts.map(local),h:k.h??1.5,w:k.w??6})),
  fences:lines('zaeune',k=>({pts:k.pts.map(local),h:k.h??1.6})),
  paths:lines('wege',k=>({pts:k.pts.map(local),w:k.w??2.5})),
  // Kuppen und Mulden: [x, z, Radius, Höhe]
  formen:ed.holes.flatMap(h=>(h.formen||[]).map(f=>[...local([f.e,f.n]),f.r,f.dh]))};
}

// Ganzer Platz fürs Spiel: {data, hoehen (Uint16Array), log}
export function build(ed,G,datei){
 const pre=toGame(ed,G);
 if(!pre.holes.length)throw new Error('Keine Bahn mit Bahnlinie gefunden.');
 const log=[`${pre.holes.length} Bahnen: ${pre.holes.map(h=>h.nr).join(', ')}`];
 // Höhenraster über alle Bahnen. Knoten (i,j) liegt bei Ost e0+i*STEP, Nord n1-j*STEP:
 // Mittel der vier 1-m-Zellen um den Knoten. Außerhalb der Geländedaten gilt die Randhöhe.
 const B=pre.boxes,S=STEP;
 const e0=Math.floor(Math.min(...B.map(b=>b[0]))/S)*S,e1=Math.ceil(Math.max(...B.map(b=>b[1]))/S)*S;
 const n0=Math.floor(Math.min(...B.map(b=>b[2]))/S)*S,n1=Math.ceil(Math.max(...B.map(b=>b[3]))/S)*S;
 const nx=(e1-e0)/S+1,nz=(n1-n0)/S+1,{meta,N}=G;
 const r0=meta.n0+N-n1,c0=e0-meta.e0;
 if(r0<0||c0<0||r0+(nz-1)*S+1>=N||c0+(nx-1)*S+1>=N)log.push('Hinweis: Bahnbereich reicht über die Geländedaten hinaus, Randhöhe wird fortgesetzt.');
 const hg=new Float32Array(nx*nz);let min=Infinity;
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const r=r0+j*S,c=c0+i*S;let s=0,k=0;
  for(const rr of j?[r-1,r]:[r])for(const cc of i?[c-1,c]:[c]){s+=G.raw(cc,rr);k++}
  const v=s/k;hg[j*nx+i]=v;if(v<min)min=v;
 }
 const base=Math.floor(min);
 const hoehen=new Uint16Array(nx*nz);
 for(let k=0;k<hg.length;k++)hoehen[k]=Math.max(0,Math.min(65535,Math.floor((hg[k]-base)*100+1e-6)));
 const g=base===G.baseH?pre:toGame(ed,G,null,base);
 const {local}=G;
 const data={name:ed.name||datei,quelle:ed.quelle||meta.quelle||'',origin:G.origin,base,
  hoehen:{datei:`${datei}-hoehen.bin`,x0:e0-G.origin[0],z0:G.origin[1]-n1,step:S,nx,nz},
  holes:g.holes,shapes:g.shapes,trees:g.trees,bushes:g.bushes,bridges:g.bridges,walls:g.walls,fences:g.fences,paths:g.paths,formen:g.formen};
 const own=ed.holes.reduce((s,h)=>s+(h.baeume||[]).length,0),gone=ed.holes.reduce((s,h)=>s+(h.weg||[]).length,0);
 log.push(`Höhenraster ${nx} x ${nz} (${S} m), Grundhöhe ${base} m, ${g.shapes.length} Flächen, ${g.trees.length} Bäume (davon ${own} gesetzt, ${gone}x Baum weg), ${g.bushes.length} Büsche (mit Hecken)`);
 for(const h of g.holes)log.push(`  Loch ${h.nr}: Par ${h.par}, ${h.length} m, Boden ${h.ground.width} x ${h.ground.depth} m`+(h.vorlaeufig?`  (${h.vorlaeufig})`:''));
 return{data,hoehen,log:log.join('\n')};
}
