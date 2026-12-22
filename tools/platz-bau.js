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
const PROPS=['tiefe','wellen','dh','plateau','rand','geschosse','pfahl','farbe','aus','pferde','zaun','hoehe','belegung','hmin','hmax','dichte','art'];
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
 const pts=[...path,...h.shapes.filter(s=>s.type!=='land').flatMap(s=>s.pts)],es=pts.map(p=>p[0]),ns=pts.map(p=>p[1]);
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
 const all=ed.holes.flatMap(h=>h.shapes).filter(s=>s.type!=='land'),nrOf=new Map(ed.holes.flatMap(h=>h.shapes.map(s=>[s,h.nr])));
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
  // frei gestalteter Platz an der Küste: Meeresspiegel über der Grundhöhe (siehe synthDgm)
  ...(G.meta.frei?{meer:Math.round(((G.meta.meer??20)-base)*100)/100}:{}),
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
 // Frei gestaltete Plätze: Raster über den ganzen Platz (Land und Küste ringsum sind auch außerhalb der Bahnen zu sehen)
 const B=G.meta.frei?[[G.meta.e0+1,G.meta.e0+G.N-3,G.meta.n0+3,G.meta.n0+G.N-1]]:pre.boxes,S=STEP;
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
  ...(g.meer!=null?{meer:g.meer}:{}),holes:g.holes,shapes:g.shapes,trees:g.trees,bushes:g.bushes,bridges:g.bridges,walls:g.walls,fences:g.fences,paths:g.paths,formen:g.formen};
 const own=ed.holes.reduce((s,h)=>s+(h.baeume||[]).length,0),gone=ed.holes.reduce((s,h)=>s+(h.weg||[]).length,0);
 log.push(`Höhenraster ${nx} x ${nz} (${S} m), Grundhöhe ${base} m, ${g.shapes.length} Flächen, ${g.trees.length} Bäume (davon ${own} gesetzt, ${gone}x Baum weg), ${g.bushes.length} Büsche (mit Hecken)`);
 for(const h of g.holes)log.push(`  Loch ${h.nr}: Par ${h.par}, ${h.length} m, Boden ${h.ground.width} x ${h.ground.depth} m`+(h.vorlaeufig?`  (${h.vorlaeufig})`:''));
 return{data,hoehen,log:log.join('\n')};
}

// ---------- Frei gestaltete Plätze (ohne Geodaten), z. B. an der Küste ----------
// meta.frei: Das Gelände entsteht aus den im Editor gezeichneten Landflächen (Flächenart 'land', in irgendeinem Loch
// gezeichnet, gilt für den ganzen Platz). Außerhalb ist Meer (Wasserspiegel meta.meer, absolute Höhe in m).
// Je Landfläche: hoehe = Höhe über dem Meer (m), kueste = 'klippe' (Steilküste), 'fels' (Felsküste) oder 'strand'.
// Überlappende Landflächen: die höhere gilt, Höhenunterschiede gehen über gut 40 m weich ineinander über.
export const KUESTE={klippe:'Steilklippe',fels:'Felsküste',strand:'Sandstrand'};
const hash=(i,j)=>{let h=(i*374761393+j*668265263)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296};
// Wertrauschen 0 … 1, weich zwischen ganzzahligen Gitterpunkten
function noise(x,y){const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,s=u*u*(3-2*u),t=v*v*(3-2*v);
 return(hash(i,j)*(1-s)+hash(i+1,j)*s)*(1-t)+(hash(i,j+1)*(1-s)+hash(i+1,j+1)*s)*t}
const fbm=(x,y)=>(noise(x,y)*.6+noise(x*2.1+5.3,y*2.1+1.7)*.28+noise(x*4.3+9.1,y*4.3+3.2)*.12);
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
// Abstandstransformation (Felzenszwalb): f = 0 an Zielzellen, sonst groß; ergibt quadrierte Abstände in Zellen
const BIG=1e20;
function dt1(f,n,d,v,z){let k=0;v[0]=0;z[0]=-BIG;z[1]=BIG;
 for(let q=1;q<n;q++){let p=v[k],s=((f[q]+q*q)-(f[p]+p*p))/(2*q-2*p);while(s<=z[k]){k--;p=v[k];s=((f[q]+q*q)-(f[p]+p*p))/(2*q-2*p)}k++;v[k]=q;z[k]=s;z[k+1]=BIG}
 k=0;for(let q=0;q<n;q++){while(z[k+1]<q)k++;d[q]=(q-v[k])*(q-v[k])+f[v[k]]}}
function edt(f,w,h){
 const n=Math.max(w,h),g=new Float64Array(n),d=new Float64Array(n),v=new Int32Array(n),z=new Float64Array(n+1);
 for(let x=0;x<w;x++){for(let y=0;y<h;y++)g[y]=f[y*w+x];dt1(g,h,d,v,z);for(let y=0;y<h;y++)f[y*w+x]=d[y]}
 for(let y=0;y<h;y++){for(let x=0;x<w;x++)g[x]=f[y*w+x];dt1(g,w,d,v,z);for(let x=0;x<w;x++)f[y*w+x]=d[x]}
 return f;
}
// Polygon (Ost/Nord) ins Raster: Knoten (i,j) liegt bei Ost e0+(i+.5)*s, Nord n1-(j+.5)*s
function rasterize(pts,m,w,h,e0,n1,s){
 for(let j=0;j<h;j++){const n=n1-(j+.5)*s,xs=[];
  for(let a=0,b=pts.length-1;a<pts.length;b=a++){const p=pts[a],q=pts[b];if((p[1]>n)!==(q[1]>n))xs.push(p[0]+(n-p[1])*(q[0]-p[0])/(q[1]-p[1]))}
  xs.sort((x,y)=>x-y);
  for(let k=0;k+1<xs.length;k+=2){const i0=Math.max(0,Math.ceil((xs[k]-e0)/s-.5)),i1=Math.min(w-1,Math.floor((xs[k+1]-e0)/s-.5));for(let i=i0;i<=i1;i++)m[j*w+i]=1}}
}
// Weichzeichnen nur über die Zellen mit mask (normierte Faltung, zweimal Kastenfilter mit Radius r Zellen)
function boxBlur(f,n,r){
 const t=new Float32Array(n*n),o=new Float32Array(n*n);
 for(let j=0;j<n;j++){let s=0;for(let i=0;i<=r&&i<n;i++)s+=f[j*n+i];for(let i=0;i<n;i++){t[j*n+i]=s;if(i-r>=0)s-=f[j*n+i-r];if(i+r+1<n)s+=f[j*n+i+r+1]}}
 for(let i=0;i<n;i++){let s=0;for(let j=0;j<=r&&j<n;j++)s+=t[j*n+i];for(let j=0;j<n;j++){o[j*n+i]=s;if(j-r>=0)s-=t[(j-r)*n+i];if(j+r+1<n)s+=t[(j+r+1)*n+i]}}
 return o;
}
function blurOn(src,mask,n,r){
 let a=new Float32Array(n*n),w=new Float32Array(n*n);for(let k=0;k<n*n;k++){if(mask[k]){a[k]=src[k];w[k]=1}}
 for(let p=0;p<2;p++){a=boxBlur(a,n,r);w=boxBlur(w,n,r)}
 for(let k=0;k<n*n;k++)a[k]=w[k]>1e-6?a[k]/w[k]:src[k];
 return a;
}
export const landShapes=course=>course.holes.flatMap(h=>h.shapes.filter(s=>s.type==='land'&&s.pts.length>=3));
// Geländehöhe am Küstenabstand d (m, innen) für eine Landfläche; M = Meeresspiegel, nz = Rauschen 0 … 1 an der Stelle
function profile(kind,H,d,M,nz){
 const base=M-1.2;
 if(kind==='strand'){const B=28;if(d<B)return M-1+2.2*d/B;return M+1.2+(H-1.2)*ease((d-B)/45)+1.6*(nz-.5)*ease((d-B)/30)}
 const w=kind==='fels'?16:4,t=d/w;
 if(t<1)return base+(H-base+M)*(kind==='fels'?Math.pow(ease(t),.8)+.08*(nz-.5)*Math.sin(t*Math.PI):ease(t));
 return M+H+1.4*(nz-.5)*ease((d-w)/40);
}
// Höhenraster eines frei gestalteten Platzes: Uint16 in cm (absolut), 1 m, Zeilen von Nord nach Süd, wie dgm.bin.
// out: vorhandenes Feld (wird überschrieben). Gerechnet wird im 2-m-Raster, dann bilinear auf 1 m.
// Liefert {dgm, grid (Float32, 2 m), n (Knoten je Seite)}.
export function synthDgm(meta,course,out){
 const N=meta.size,S=2,n=Math.ceil(N/S),M=meta.meer??20,e0=meta.e0,n1=meta.n0+N;
 const grid=new Float32Array(n*n),land=new Uint8Array(n*n),lands=landShapes(course);
 // Meeresgrund: am Ufer gut 1 m tief, nach 60 m etwa 12 m
 const dOut=new Float64Array(n*n);
 for(const s of lands)rasterize(s.pts,land,n,n,e0,n1,S);
 for(let k=0;k<n*n;k++)dOut[k]=land[k]?0:BIG;
 if(lands.length)edt(dOut,n,n);
 for(let k=0;k<n*n;k++)grid[k]=M-1.2-10.8*ease(Math.sqrt(dOut[k])*S/60);
 // Land: Höhe und Küstenart je Zelle von der höchsten Fläche darüber. Die Höhe wird weich geglättet, so gehen Flächen
 // verschiedener Höhe über gut 40 m ineinander über (Landzunge am Festland, Hügel auf einer Insel). Der Küstenabstand
 // zählt bis zum Meer, nicht bis zum Rand der eigenen Fläche.
 if(lands.length){
  const Hc=new Float32Array(n*n),kc=new Uint8Array(n*n),K=['klippe','fels','strand'];
  for(const s of lands){
   const es=s.pts.map(p=>p[0]),ns=s.pts.map(p=>p[1]);
   const i0=Math.max(0,Math.floor((Math.min(...es)-e0)/S)-1),i1=Math.min(n-1,Math.ceil((Math.max(...es)-e0)/S)+1);
   const j0=Math.max(0,Math.floor((n1-Math.max(...ns))/S)-1),j1=Math.min(n-1,Math.ceil((n1-Math.min(...ns))/S)+1);
   const w=i1-i0+1,h=j1-j0+1;if(w<1||h<1)continue;
   const m=new Uint8Array(w*h);rasterize(s.pts,m,w,h,e0+i0*S,n1-j0*S,S);
   const H=Math.max(1,s.hoehe??25),k=Math.max(0,K.indexOf(s.kueste));
   for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(m[j*w+i]){const g=(j0+j)*n+i0+i;if(H>Hc[g]){Hc[g]=H;kc[g]=k}}
  }
  const Hs=blurOn(Hc,land,n,10),dIn=new Float64Array(n*n);for(let k=0;k<n*n;k++)dIn[k]=land[k]?BIG:0;edt(dIn,n,n);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i;if(!land[k])continue;
   const kind=K[kc[k]],jit=kind==='fels'?6:kind==='klippe'?4:3,e=e0+(i+.5)*S,nn=n1-(j+.5)*S;
   // Küstenlinie unregelmäßig: bis jit Meter nach innen gefressen
   const d=Math.max(0,Math.sqrt(dIn[k])*S-S/2-jit*fbm(e/22,nn/22)),v=profile(kind,Hs[k],d,M,fbm(e/60+3.1,nn/60+7.7));
   if(v>grid[k])grid[k]=v}
 }
 // auf 1 m (bilinear zwischen den 2-m-Knoten)
 const dgm=out||new Uint16Array(N*N);
 for(let r=0;r<N;r++){const gy=Math.max(0,Math.min(n-1.001,(r+.5)/S-.5)),j=Math.floor(gy),v=gy-j;
  for(let c=0;c<N;c++){const gx=Math.max(0,Math.min(n-1.001,(c+.5)/S-.5)),i=Math.floor(gx),u=gx-i,k=j*n+i,
   y=(grid[k]*(1-u)+grid[k+1]*u)*(1-v)+(grid[k+n]*(1-u)+grid[k+n+1]*u)*v;dgm[r*N+c]=Math.max(0,Math.min(65535,Math.round(y*100)))}}
 return{dgm,grid,n};
}
// Kartenbild dazu (RGBA, n x n, 2 m je Pixel, Norden oben): Meer nach Tiefe, Strand, Wiese mit Schummerung, Fels an Steilhängen
export function synthImage(meta,{grid,n}){
 const M=meta.meer??20,px=new Uint8ClampedArray(n*n*4),mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*Math.max(0,Math.min(1,t)));
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const k=j*n+i,h=grid[k],gx=(grid[j*n+Math.min(n-1,i+1)]-grid[j*n+Math.max(0,i-1)])/4,gz=(grid[Math.min(n-1,j+1)*n+i]-grid[Math.max(0,j-1)*n+i])/4;
  const slope=Math.hypot(gx,gz),shade=Math.max(.55,Math.min(1.25,1+(-gx+gz)*-.9*.5+(gx-gz)*.45));
  let c;
  if(h<M)c=mix([95,180,200],[24,74,120],(M-h)/10);
  else if(h<M+1.4&&slope<.35)c=[226,210,160];
  else{c=mix([112,160,74],[150,168,96],(h-M)/60);if(slope>.6)c=mix(c,[135,128,118],(slope-.6)/.5)}
  if(h>=M)c=c.map(x=>x*shade);
  px.set([c[0],c[1],c[2],255],k*4);
 }
 return px;
}
