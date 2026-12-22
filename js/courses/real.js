// Löcher eines echten Platzes aus gezeichneten Flächen und gemessenem Gelände bauen.
// Genutzt vom Spiel (echt.js, Daten aus dem Platz-Editor, gebaut mit tools/platz-bau.js) und von der 3D-Vorschau im Platz-Editor
// (tools/platz-vorschau.html, Daten direkt aus dem Editor). Beide sehen dadurch genau dasselbe.
//
// d = {holes:[{nr,par,length,path:[[x,z],…],ground:{x,z,width,depth},wellen}],
//      shapes:[{type,pts:[[x,z],…],level?,tiefe?,wellen?,dh?,plateau?,rand?}], trees:[[x,z,h,r,nadel,stamm?],…], formen:[[x,z,r,dh],…],
//      bushes:[[x,z,h,d],…],   (Büsche und die zu Büschen aufgeteilten Hecken)
//      bridges:[{pts:[[x,z],…],w,bogen}],   Steinbrücken (Breite, Bogenhöhe in m)
//      walls:[{pts,h,w}],   Erdwälle (Höhe, Breite am Fuß in m): heben das Gelände entlang der Linie
//      fences:[{pts,h}],    Zäune (Höhe 1 … 10 m): bis 2 m Holz, der Ball prallt ab; höher Maschendrahtnetz, das den Ball fängt
//      paths:[{pts,w}]}     Schotterwege (Breite in m): eigener Untergrund 'path', Ball rollt weit und springt
// Flächen "weide" (Pferdeweide): Wiese mit Pferden; aus (Standard true) = Ball darin im Aus, zaun = Zaunhöhe
// (0 = keiner, Standard 1,5 m), pferde = Anzahl (Standard 3). Abschläge haben farbe 'weiss'|'gelb'|'rot' (sonst alle);
// der rote Abschlag eines Lochs ist der Damenabschlag (hole.ladyTee).
// Flächen "parkplatz": ebene Asphaltfläche mit Stellplätzen (2,5 x 5 m, Fahrgassen 6,5 m) längs der längsten Kante;
// belegung (0 … 1, Standard .6) = Anteil der Stellplätze mit Auto, aus (Standard true) = Ball darauf im Aus.
// Bauwerke als Flächen in shapes: "gebaeude" (geschosse) und "terrasse"; sie ändern den Untergrund nicht.
// Ein Ball, der in einem Gebäude landet, ist im Aus.
// terrain(x,z) = gemessene Geländehöhe (m). Koordinaten: x nach Osten, -z nach Norden.
//
// Modellierung auf dem Gelände:
//   Bodenwellen  sanfte Wellen überall (je Loch "wellen" = Stärke in m, Wellenlänge um 25 m)
//   Grün         eigene, feinere Wellen ("wellen", Wellenlänge um 10 m), am Rand eingeblendet
//   Abschlag     ohne Bodenwellen
//   Bunker       Mulde mit "tiefe" (m) und steiler Kante
//   Kuppe/Mulde  formen: Glocke mit Radius r und Höhe dh (+ Kuppe, - Mulde)
//   Hügel/Tal    Flächen "huegel"/"tal" mit Höhe dh (m, + oder -): vom Rand zur Mitte sanft ansteigend bzw. fallend;
//                "plateau" (0 … 0,8) = Anteil, der oben flach bleibt (Kuppe oder Talsohle)
//   Plateau      Fläche "plateau": innen eben auf mittlerer Geländehöhe der Fläche + dh (m, -10 … +10),
//                am Rand über "rand" m (innen) weich ins Gelände übergeblendet
// Flächenränder werden geglättet (Chaikin), für Untergrund, Höhen und Bild gleichermaßen.
//
// Küstenplätze (frei gestaltet, d.meer = Meeresspiegel über der Grundhöhe): Gelände unter dem Meeresspiegel ist Meer
// (Untergrund 'water', rote Pfähle gedacht: seitlich droppen), der Boden darunter liegt flach 1,2 m unter Wasser.
// Sandstrand knapp über dem Wasser zählt als Sand. Dazu Wasser bis zum Horizont, Brandung und Möwen (world/sea.js).

const KIND={wasser:'water',morast:'marsh',bunker:'sand',green:'green',abschlag:'tee',hochrough:'deep',fairway:'fairway'};
// Abstand eines Punkts zur Linie pts (offen)
function lineDist(pts,x,z){let m=Infinity;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/L)),ex=a[0]+t*dx-x,ez=a[1]+t*dz-z,d=ex*ex+ez*ez;if(d<m)m=d}return Math.sqrt(m)}
const lineBox=(pts,m)=>{const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);return[Math.min(...xs)-m,Math.max(...xs)+m,Math.min(...zs)-m,Math.max(...zs)+m]};
const inBox=(b,x,z)=>x>=b[0]&&x<=b[1]&&z>=b[2]&&z<=b[3];
const ORDER=['wasser','morast','bunker','green','abschlag','hochrough','fairway']; // was zuerst zählt, wenn Flächen sich überlappen
const RELIEF=['huegel','tal','plateau'];
const OBJ=['gebaeude','terrasse','aus','weide','parkplatz','wald'];                             // Bauwerke: nur Schmuck (und Aus im Gebäude)                                // Geländeformen: ändern nur die Höhe, nicht den Untergrund
// Pfähle an Wasser und Morast: alle 18 m, schlank (7 cm dick, knapp 1 m hoch)
const PENALTY_STEP=18,PENALTY_SIZE=.55;
const GREEN_R=11;                                              // Ersatzgrün um die Fahne, wenn kein Grün gezeichnet ist
// Gebäudearten (Fläche „gebaeude“, Eigenschaft art; ohne art: Haus mit Walmdach), Bau siehe world/houses.js
export const GEBAEUDE={haus:'Haus mit Walmdach',einfamilienhaus:'Einfamilienhaus',scheune:'Scheune',garage:'Garage',kirche:'Kirche',leuchtturm:'Leuchtturm'};
export const DEFAULTS={wellen:.15,gruen:.04,tiefe:.7,gras:.5,belegung:.6,hmin:2,hmax:12,dichte:.5};

// Vegetation (Fläche "wald"): zufällige Bäume und Büsche in einem Polygon, immer gleich für dieselbe Fläche
// (Startwert aus den Eckpunkten). hmin/hmax = Höhenbereich in m, dichte 0 … 1 = Blickdichte.
// Unter 4 m wird es ein Busch, darüber ein Baum (gut ein Viertel Nadelbäume). Je dichter, desto mehr Pflanzen und
// desto enger stehen sie; ab dichte .4 wächst unter hohen Bäumen zusätzlich Unterholz.
// Liefert [{t:'baum',x,z,h,r,nadel} | {t:'busch',x,z,h,d}] in den Koordinaten der Eckpunkte.
export function vegetation(pts,o={}){
 const lo=Math.max(.3,Math.min(o.hmin??DEFAULTS.hmin,o.hmax??DEFAULTS.hmax)),hi=Math.max(lo,o.hmin??DEFAULTS.hmin,o.hmax??DEFAULTS.hmax),d=Math.max(0,Math.min(1,o.dichte??DEFAULTS.dichte));
 let q=Math.abs(Math.round(pts.reduce((s,p,i)=>s+p[0]*(31+i)+p[1]*(17+i),0)))%2147483646+1;const rnd=()=>(q=(q*16807)%2147483647)/2147483647;
 const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
 const area=Math.abs(pts.reduce((s,p,i)=>{const n=pts[(i+1)%pts.length];return s+p[0]*n[1]-n[0]*p[1]},0))/2;
 const radius=h=>h<4?h*.45:h*.28,rAvg=radius((lo+hi)/2),n=Math.min(2500,Math.round(area*(.15+1.25*d)/(Math.PI*rAvg*rAvg)));
 const minD=rAvg*(1.3-.9*d),grid=new Map(),cell=Math.max(.5,minD),key=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell),out=[];
 const free=(x,z)=>{for(let i=-1;i<=1;i++)for(let k=-1;k<=1;k++)for(const p of grid.get((Math.floor(x/cell)+i)+','+(Math.floor(z/cell)+k))||[])if(Math.hypot(p[0]-x,p[1]-z)<minD)return false;return true};
 for(let a=0;a<n*8&&out.length<n;a++){
  const x=x0+rnd()*(x1-x0),z=z0+rnd()*(z1-z0);if(!inside(pts,x,z)||!free(x,z))continue;
  (grid.get(key(x,z))||grid.set(key(x,z),[]).get(key(x,z))).push([x,z]);
  const h=Math.round((lo+(hi-lo)*rnd())*10)/10;
  out.push(h<4?{t:'busch',x,z,h,d:Math.round(h*(.8+.5*rnd())*10)/10}:{t:'baum',x,z,h,r:Math.round(h*(.22+.12*rnd())*10)/10,nadel:rnd()<.27});
 }
 // Unterholz: Büsche zwischen hohen Bäumen, damit man bei großer Dichte nicht durchsieht
 if(d>.4&&lo>=3){const m=Math.round(out.length*(d-.4)*2);for(let a=0,k=0;a<m*6&&k<m;a++){const x=x0+rnd()*(x1-x0),z=z0+rnd()*(z1-z0);if(!inside(pts,x,z))continue;k++;const h=Math.round((1+1.5*rnd())*10)/10;out.push({t:'busch',x,z,h,d:Math.round(h*(1+.6*rnd())*10)/10})}}
 return out;
}

// Stellplätze eines Parkplatzes: Reihen parallel zur längsten Kante, je zwei Reihen an einer Fahrgasse
// (Reihe 5 m, Gasse 6,5 m, Reihe 5 m), die nächste Doppelreihe Rücken an Rücken. Ein Stellplatz zählt, wenn er ganz
// in der Fläche liegt. Liefert bays [{x,z,dx,dz}] (Mitte und Blickrichtung des Autos zur Gasse) und lines (Markierung).
export function parkBays(pts){
 let best=0,ang=0;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L>best){best=L;ang=Math.atan2(b[1]-a[1],b[0]-a[0])}}
 const ux=Math.cos(ang),uz=Math.sin(ang),vx=-uz,vz=ux,U=p=>p[0]*ux+p[1]*uz,V=p=>p[0]*vx+p[1]*vz;
 const us=pts.map(U),vs=pts.map(V),u0=Math.min(...us),u1=Math.max(...us),v0=Math.min(...vs),v1=Math.max(...vs);
 const at=(u,v)=>[u*ux+v*vx,u*uz+v*vz],ok=(u,v)=>inside(pts,...at(u,v));
 const bays=[],lines=[],W=2.5,D=5,GAP=6.5;
 for(let v=v0+.6;v+D<=v1;v+=2*D+GAP)for(const [r,dir] of[[v,1],[v+D+GAP,-1]]){
  if(r+D>v1-.3)continue;
  for(let u=u0+.6;u+W<=u1;u+=W){
   if(!(ok(u,r)&&ok(u+W,r)&&ok(u,r+D)&&ok(u+W,r+D)))continue;
   const [x,z]=at(u+W/2,r+D/2);bays.push({x,z,dx:vx*dir,dz:vz*dir});
   for(const uu of[u,u+W]){const a=at(uu,r+(dir>0?0:.6)),b=at(uu,r+D-(dir>0?.6:0));lines.push([a[0],a[1],b[0],b[1]])}
  }
 }
 return{bays,lines};
}
// Hohes Rough: ab 20 cm Grashöhe wölbt sich der Boden darunter (70 cm Gras → gut 27 cm Buckel)
export const roughMound=g=>Math.max(0,g-.2)*.55;
// Grüns: Das gemessene Gelände ist oft steiler als ein bespielbares Grün. Die Grundneigung (Ebene durch das Grün)
// wird auf höchstens GREEN_TILT begrenzt, kleine Unebenheiten des Geländes bleiben zu 35 % erhalten; am Rand
// geht es über GREEN_EDGE Meter weich ins Gelände über (wie eine leichte Böschung am Vorgrün).
const GREEN_TILT=.025,GREEN_EDGE=4;
// Stufen für den Editor (Stärke in m; Gefälle meist unter 2 bis 3 %, an einzelnen Stellen bis etwa das Doppelte)
export const LEVELS={wellen:[["keine",0],["leicht",.15],["mittel",.3],["stark",.5]],gruen:[["flach",0],["sanft",.04],["mittel",.08],["stark",.13]]};

// Hecke als Reihe dicht gesetzter Büsche entlang der Linie pts (Höhe h, Breite w), Ergebnis [[x,z,h,d],…]
export function hedgeBushes(pts,h,w){
 const out=[],step=Math.max(.8,w*.55);
 for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(L/step));
  for(let k=i===1?0:1;k<=n;k++){const t=k/n;out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,h,w])}}
 return out;
}

// Ecken abrunden: jede Ecke wird durch zwei Punkte bei 1/4 und 3/4 der Kanten ersetzt, dreimal.
export function smooth(pts,n=3){
 let p=pts;
 for(let k=0;k<n;k++){const q=[];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];q.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75])}p=q}
 return p;
}
export function inside(pts,x,z){let c=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
function edgeDist(pts,x,z){
 let m=Infinity;
 for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[j],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],L=dx*dx+dz*dz||1;
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/L)),ex=a[0]+t*dx-x,ez=a[1]+t*dz-z,d=ex*ex+ez*ez;if(d<m)m=d}
 return Math.sqrt(m);
}
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);

// Sanfte Wellen: vier Sinuswellen in verschiedenen Richtungen, Ergebnis etwa -1 … 1
function waves(seed,L){
 const w=[1,.7,.5,.35].map((a,i)=>{const t=seed*2.399+i*1.91,l=L*(.7+.27*i);return{a,kx:Math.cos(t)*6.283/l,kz:Math.sin(t)*6.283/l,p:seed*1.3*(i+1)}});
 const s=w.reduce((s,c)=>s+c.a,0)*.6;
 return(x,z)=>{let v=0;for(const c of w)v+=c.a*Math.sin(c.kx*x+c.kz*z+c.p);return v/s};
}

// Flächen mit geglättetem Rand und Begrenzungsrechteck vorbereiten
export function prepareShapes(list){
 return list.map((s,i)=>{const pts=s.type==='wasser'||s.pts.length<4?smooth(s.pts,2):smooth(s.pts);
  const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);
  return{...s,pts,rank:ORDER.indexOf(s.type),bb:[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)],
   wave:s.type==='green'?waves(7+i*3.7+pts[0][0]*.013,10):null};
 });
}

// Hügel und Täler: Höhe dh innen, zum Rand hin sanft auf 0. Die Flanke ist so breit wie der größte Abstand
// vom Rand (runde Kuppe), mit Plateau entsprechend schmaler.
// Plateau: eben auf mittlerer Geländehöhe + dh, Übergang über "rand" Meter am Rand.
function prepareReliefs(list,terrain){
 return list.map(s=>{const pts=smooth(s.pts),xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);
  const bb=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)],st=Math.max(1,Math.min(bb[1]-bb[0],bb[3]-bb[2])/40);
  let maxD=0,sum=0,n=0;
  for(let x=bb[0];x<=bb[1];x+=st)for(let z=bb[2];z<=bb[3];z+=st)if(inside(pts,x,z)){maxD=Math.max(maxD,edgeDist(pts,x,z));sum+=terrain(x,z);n++}
  if(s.type==='plateau')return{pts,bb,flat:true,level:(n?sum/n:0)+(s.dh??0),ramp:Math.max(1,Math.min(s.rand??5,maxD))};
  return{pts,bb,dh:s.dh??0,ramp:Math.max(1,maxD*(1-Math.min(.8,Math.max(0,s.plateau??0))))};
 });
}

export function buildHoles(d,terrain){
 const meer=d.meer??null,SEA_FLOOR=1.2,raw0=terrain;
 const shapes=prepareShapes(d.shapes.filter(s=>!RELIEF.includes(s.type)&&!OBJ.includes(s.type))),formen=d.formen||[];
 const houses=d.shapes.filter(s=>s.type==='gebaeude'),decks=d.shapes.filter(s=>s.type==='terrasse');
 // Aus-Flächen (Editor: N): alles darin ist im Aus, an ihrem Rand stehen weiße Pfähle
 // Aus-Flächen gelten nur für die Bahn, in der sie gezeichnet sind (loch); ältere Daten ohne loch gelten überall
 const outsAll=d.shapes.filter(s=>s.type==='aus').map(s=>{const xs=s.pts.map(p=>p[0]),zs=s.pts.map(p=>p[1]);return{pts:s.pts,loch:s.loch,bb:[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)]}});
 const inOut=(outs,x,z)=>outs.some(o=>x>=o.bb[0]&&x<=o.bb[1]&&z>=o.bb[2]&&z<=o.bb[3]&&inside(o.pts,x,z));
 // Parkplätze: eben (wie ein Plateau mit 2 m Rand), Asphalt, Stellplätze und Autos
 const lots=d.shapes.filter(s=>s.type==='parkplatz').map(s=>({...s,bb:lineBox(s.pts,0),...parkBays(s.pts)}));
 const inLot=(x,z,outOnly)=>lots.some(s=>(!outOnly||s.aus!==false)&&inBox(s.bb,x,z)&&inside(s.pts,x,z));
 const reliefs=prepareReliefs([...d.shapes.filter(s=>RELIEF.includes(s.type)),...lots.map(s=>({type:'plateau',pts:s.pts,dh:0,rand:2}))],terrain);
 // Plateaus zuerst (ebnen das gemessene Gelände ein), Hügel und Täler kommen obendrauf
 const lift=(x,z,t)=>{let v=t;
  for(const flat of[true,false])for(const r of reliefs)if(!!r.flat===flat&&x>=r.bb[0]&&x<=r.bb[1]&&z>=r.bb[2]&&z<=r.bb[3]&&inside(r.pts,x,z)){
   const m=ease(edgeDist(r.pts,x,z)/r.ramp);v=flat?v+(r.level-v)*m:v+r.dh*m}
  return v};
 if(reliefs.length){const t0=terrain;terrain=(x,z)=>lift(x,z,t0(x,z))}
 // Erdwälle: entlang der Linie bis h hoch, zum Fuß (w/2 von der Mitte) weich auslaufend
 const walls=(d.walls||[]).map(w=>({...w,bb:lineBox(w.pts,w.w/2)}));
 if(walls.length){const t1=terrain;terrain=(x,z)=>{let v=t1(x,z);for(const w of walls)if(inBox(w.bb,x,z)){const q=lineDist(w.pts,x,z);if(q<w.w/2)v+=w.h*ease(1-q/(w.w/2))}return v}}
 // Schotterwege und Pferdeweiden
 const paths=(d.paths||[]).map(w=>({...w,bb:lineBox(w.pts,w.w/2)}));
 const onPath=(x,z)=>paths.some(w=>inBox(w.bb,x,z)&&lineDist(w.pts,x,z)<w.w/2);
 const pastures=d.shapes.filter(s=>s.type==='weide').map(s=>({...s,bb:lineBox(s.pts,0)}));
 const inPasture=(x,z,outOnly)=>pastures.some(s=>(!outOnly||s.aus!==false)&&inBox(s.bb,x,z)&&inside(s.pts,x,z));
 // Damenabschläge (rot)
 const redTees=d.shapes.filter(s=>s.type==='abschlag'&&s.farbe==='rot').map(s=>({x:s.pts.reduce((a,p)=>a+p[0],0)/s.pts.length,z:s.pts.reduce((a,p)=>a+p[1],0)/s.pts.length}));
 // Ebene je Grün: kleinste Quadrate über das Gelände im Grün (1-m-Raster)
 for(const s of shapes)if(s.type==='green'){let n=0,sx=0,sz=0,sh=0,sxx=0,szz=0,sxz=0,sxh=0,szh=0;
  for(let x=Math.floor(s.bb[0]);x<=s.bb[1];x++)for(let z=Math.floor(s.bb[2]);z<=s.bb[3];z++)if(inside(s.pts,x,z)){const h=terrain(x,z);n++;sx+=x;sz+=z;sh+=h;sxx+=x*x;szz+=z*z;sxz+=x*z;sxh+=x*h;szh+=z*h}
  if(n<3)continue;const cx=sx/n,cz=sz/n,ch=sh/n,a=sxx/n-cx*cx,b=sxz/n-cx*cz,c=szz/n-cz*cz,p=sxh/n-cx*ch,q=szh/n-cz*ch,det=a*c-b*b||1;
  let gx=(p*c-q*b)/det,gz=(a*q-b*p)/det;const gl=Math.hypot(gx,gz),k=gl>GREEN_TILT?GREEN_TILT/gl:1;
  s.plane={cx,cz,ch,gx,gz,k}}
 // Steigung des Geländes (ohne Flächen) und Strand: flach und knapp über dem Wasser
 const slopeAt=(x,z)=>Math.hypot(raw0(x+1,z)-raw0(x-1,z),raw0(x,z+1)-raw0(x,z-1))/2;
 const beachy=(x,z)=>slopeAt(x,z)<.35;
 const at=(x,z)=>{let best=null;for(const s of shapes)if(x>=s.bb[0]&&x<=s.bb[1]&&z>=s.bb[2]&&z<=s.bb[3]&&(!best||s.rank<best.rank)&&inside(s.pts,x,z))best=s;return best};
 const bumps=(x,z)=>{let v=0;for(const [fx,fz,r,dh] of formen){const q=Math.hypot(x-fx,z-fz);if(q<r)v+=dh*.5*(1+Math.cos(Math.PI*q/r))}return v};

 return d.holes.map(h=>{
  const path=h.path.map(([x,z])=>({x,z})),tee=path[0],pin=path[path.length-1],g=h.ground;
  // Eine Aus-Fläche kann auf zwei Arten gezeichnet sein: um das Gelände hinter der Ausgrenze (Ball darin im Aus)
  // oder als Grenze um die ganze Bahn (Abschlag liegt darin, Ball außerhalb im Aus). Das erkennt der Abschlag.
  const outs=outsAll.filter(o=>o.loch==null||o.loch===h.nr),inner=outs.filter(o=>o.loch!=null&&inside(o.pts,tee.x,tee.z)),outer=outs.filter(o=>!inner.includes(o));
  const offCourse=(x,z)=>inOut(outer,x,z)||(inner.length>0&&!inOut(inner,x,z));
  const hasGreen=shapes.some(s=>s.type==='green'&&inside(s.pts,pin.x,pin.z));
  const amp=h.wellen??DEFAULTS.wellen,fw=waves(h.nr*1.7+.3,25);
  const ground=(x,z)=>{
   const t=meer==null?terrain(x,z):Math.max(terrain(x,z),meer-SEA_FLOOR),s=at(x,z),u=amp*fw(x,z),b=bumps(x,z);
   if(!s)return t+u+b;
   switch(s.type){
    case'wasser':return Math.min(t+b,s.level-.6);
    case'morast':return t+b-(s.tiefe??.6)*ease(edgeDist(s.pts,x,z)/3); // flache, moorige Senke
    case'bunker':return t+u+b-(s.tiefe??DEFAULTS.tiefe)*ease(edgeDist(s.pts,x,z)/1.4);
    case'green':{const m=ease(edgeDist(s.pts,x,z)/3);let tg=t;
     if(s.plane){const P=s.plane,full=P.ch+P.gx*(x-P.cx)+P.gz*(z-P.cz),flat=P.ch+(P.gx*(x-P.cx)+P.gz*(z-P.cz))*P.k,w=ease(edgeDist(s.pts,x,z)/GREEN_EDGE);tg=t+(flat+(t-full)*.35-t)*w}
     return tg+b+u*(1-m)+(s.wellen??DEFAULTS.gruen)*s.wave(x,z)*m}
    case'abschlag':return t+b+u*(1-ease(edgeDist(s.pts,x,z)/2));
    case'hochrough':return t+u+b+roughMound(s.hoehe??DEFAULTS.gras)*ease(edgeDist(s.pts,x,z)/3);
    default:return t+u+b;
   }
  };
  // Rund ums Loch ist ein Grün fast eben (Fahnenpositionen liegen in echt auf höchstens 2 bis 3 % Gefälle):
  // bis 1 m vom Loch höchstens 2,5 % in Richtung des Geländes, bis 2,5 m weich in die gezeichneten Wellen übergehend.
  const PIN_FLAT=1,PIN_EDGE=2.5,PIN_TILT=.025;
  const pz0=ground(pin.x,pin.z),pgx=(ground(pin.x+.5,pin.z)-ground(pin.x-.5,pin.z)),pgz=(ground(pin.x,pin.z+.5)-ground(pin.x,pin.z-.5)),pg=Math.hypot(pgx,pgz),pk=pg>PIN_TILT?PIN_TILT/pg:1;
  const height=(x,z)=>{const h0=ground(x,z),q=Math.hypot(x-pin.x,z-pin.z);if(q>=PIN_EDGE)return h0;
   const w=ease(1-(q-PIN_FLAT)/(PIN_EDGE-PIN_FLAT)),plane=pz0+(pgx*(x-pin.x)+pgz*(z-pin.z))*pk;return h0+(plane-h0)*w};
  const surface=(x,z)=>{if(lots.length&&inLot(x,z))return'path';const s=at(x,z);if(s&&s.type!=='fairway')return KIND[s.type];if(paths.length&&onPath(x,z))return'path';if(s)return'fairway';
   if(meer!=null){const t=terrain(x,z);if(t<meer)return'water';if(t<meer+1&&beachy(x,z))return'sand'}return!hasGreen&&Math.hypot(x-pin.x,z-pin.z)<GREEN_R?'green':'rough'};
  // Damenabschlag dieses Lochs: der rote Abschlag nahe beim Abschlag (bis 150 m), weiter Richtung Fahne
  const lady=redTees.filter(t=>Math.hypot(t.x-tee.x,t.z-tee.z)<150&&Math.hypot(t.x-pin.x,t.z-pin.z)<Math.hypot(tee.x-pin.x,tee.z-pin.z)+5).sort((a,b)=>Math.hypot(a.x-tee.x,a.z-tee.z)-Math.hypot(b.x-tee.x,b.z-tee.z))[0]||null;
  // Pfahlfarbe am Wasser: rot, außer eine Wasserfläche hat im Editor pfahl:'gelb'
  const penalty=(x,z)=>{const s=at(x,z);return s&&s.pfahl==='gelb'?'yellow':'red'};
  // Rand des Bodennetzes ist Aus, außer dort ist Meer (dann zählt der Ball als im Wasser)
  const isOut=(x,z)=>(Math.abs(x-g.x)>g.width/2-6||Math.abs(z-g.z)>g.depth/2-6)&&!(meer!=null&&terrain(x,z)<meer)||houses.some(s=>inside(s.pts,x,z))||offCourse(x,z)||(pastures.length>0&&inPasture(x,z,true))||(lots.length>0&&inLot(x,z,true));
  const inG=(x,z,m=0)=>Math.abs(x-g.x)<g.width/2+m&&Math.abs(z-g.z)<g.depth/2+m;
  function decorate(k){
   // Bäume weg vom Abschlag und von der Fahne, sonst wie gemessen bzw. gesetzt
   // Grafikqualität (k.q, siehe quality.js): Bäume und Büsche nur bis veg Meter außerhalb der Spielfläche normal,
   // weiter draußen einfache Waldkulisse (Bäume) bzw. weggelassen (Büsche). Ohne Spielfläche zählt der Abstand zur
   // Bahnlinie (45 m gelten dann als Spielfläche).
   const q=k.q||{},veg=q.veg??Infinity,line=path.map(p=>[p.x,p.z]);
   const play=(x,z)=>veg===Infinity||(inner.length?inner.some(o=>inside(o.pts,x,z)||edgeDist(o.pts,x,z)<veg):lineDist(line,x,z)<45+veg);
   const tr=d.trees.filter(([x,z])=>inG(x,z)&&Math.hypot(x-tee.x,z-tee.z)>6&&Math.hypot(x-pin.x,z-pin.z)>8)
    .map(([x,z,h,r,c,trunk])=>({x,y:height(x,z),z,h,r,conifer:!!c,trunk}));
   k.forest(tr.filter(t=>play(t.x,t.z)));
   const far=tr.filter(t=>!play(t.x,t.z));if(far.length)(k.backdrop||k.forest)(far);
   k.bushes((d.bushes||[]).filter(([x,z])=>inG(x,z)&&play(x,z)).map(([x,z,h,dd])=>({x,y:height(x,z),z,h,d:dd})));
   const near=p=>p.some(([x,z])=>inG(x,z,40));
   for(const s of houses)if(near(s.pts))k.building(s.pts,s.geschosse??1,height,s.art,s.hoehe);
   for(const s of decks)if(near(s.pts))k.terrace(s.pts,height);
   for(const b of d.bridges||[])if(near(b.pts))k.bridge(b.pts,b.w??3,b.bogen??1.5,height);
   for(const f of d.fences||[])if(near(f.pts)){const fh=f.h??1.6;if(fh>2)k.netFence(f.pts,fh,height);else k.woodFence(f.pts,fh,height,false)} // über 2 m: Netz
   // Hohes Rough: Grasbüschel, etwa drei je m² (höchstens 12000 je Loch), dazwischen Stauden
   const tufts=[];for(const s of shapes)if(s.type==='hochrough'&&inG((s.bb[0]+s.bb[1])/2,(s.bb[2]+s.bb[3])/2,60)){
    const n=Math.min(12000-tufts.length,Math.round((s.bb[1]-s.bb[0])*(s.bb[3]-s.bb[2])*3*(q.grass??1)));
    for(let i=0;i<n;i++){const x=s.bb[0]+Math.random()*(s.bb[1]-s.bb[0]),z=s.bb[2]+Math.random()*(s.bb[3]-s.bb[2]);if(inside(s.pts,x,z)&&inG(x,z))tufts.push({x,y:height(x,z),z,h:s.hoehe??DEFAULTS.gras})}}
   if(tufts.length)k.grass(tufts);
   for(const s of pastures)if(near(s.pts)){if((s.zaun??1.5)>0)k.woodFence(s.pts,s.zaun??1.5,height,true);k.horses(s.pts,s.pferde??3,height)}
   // Autos: belegte Stellplätze nach festem Zufall je Parkplatz (sieht auf jeder Bahn gleich aus)
   lots.forEach((s,li)=>{if(!near(s.pts))return;let q=li*7919+13;const rr=()=>(q=(q*16807)%2147483647)/2147483647;
    const cars=s.bays.filter(()=>rr()<(s.belegung??DEFAULTS.belegung)).map(b=>({x:b.x,y:height(b.x,b.z),z:b.z,dx:b.dx,dz:b.dz,c:rr()}));
    if(cars.length)k.cars(cars)});
   // Morast: rote (oder gelbe) Pfähle am Rand wie beim Wasser, dazu Schilf und Binsen
   for(const s of shapes)if(s.type==='morast'&&inG((s.bb[0]+s.bb[1])/2,(s.bb[2]+s.bb[3])/2,200)){fence(s.pts,s.pfahl==='gelb'?'yellow':'red',PENALTY_STEP,0,PENALTY_SIZE);
    const reeds=[],n=Math.min(4000,Math.round((s.bb[1]-s.bb[0])*(s.bb[3]-s.bb[2])/1.2));
    for(let i=0;i<n;i++){const x=s.bb[0]+Math.random()*(s.bb[1]-s.bb[0]),z=s.bb[2]+Math.random()*(s.bb[3]-s.bb[2]);if(inside(s.pts,x,z)&&inG(x,z))reeds.push({x,y:height(x,z),z})}
    if(reeds.length)k.tufts(reeds,true)}
   for(const s of shapes)if(s.type==='wasser'&&inG((s.bb[0]+s.bb[1])/2,(s.bb[2]+s.bb[3])/2,200)){k.waterArea(s.pts,s.level);fence(s.pts,s.pfahl==='gelb'?'yellow':'red',PENALTY_STEP,1,PENALTY_SIZE)}
   // Weiße Pfähle an der Ausgrenze, rote bzw. gelbe am Wasser (etwa alle 10 bzw. 12 m)
   for(const o of outs)fence(o.pts,'white',10,0,.45); // Auspfähle schlanker als die am Wasser
   function fence(pts,color,step,outward,size=1){
    // Abstand läuft über die Ecken weiter (sonst stünde an jeder Ecke eines fein gezeichneten Ufers ein Pfahl)
    let next=0;
    for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
     for(let t=next;t<L;t=next){next=t+step;const x=a[0]+(b[0]-a[0])*t/L,z=a[1]+(b[1]-a[1])*t/L;
      if(!inG(x,z,-2))continue;
      // Wasser: Pfahl knapp außerhalb aufs Ufer, sonst stünde er im Teich
      let px=x,pz=z;if(outward){const nx=(b[1]-a[1])/L,nz=-(b[0]-a[0])/L;for(const sg of[1,-1]){const qx=x+nx*sg*.8,qz=z+nz*sg*.8;if(!inside(pts,qx,qz)){px=qx;pz=qz;break}}}
      k.stake(color,px,height(px,pz),pz,size)}
     next-=L}
   }
   if(meer!=null)k.sea?.({level:meer,height,raw:terrain,g});
   // Zielpfosten an den Knicken (gibt es in echt nicht, hilft aber beim Zielen)
   for(let j=1;j<path.length-1;j++)k.post(path[j].x,height(path[j].x,path[j].z),path[j].z);
  }
  // Bodenbild: Flächen mit glatten Rändern auf eine Leinwand in Weltkoordinaten (Meter) malen
  function paint(c,col){
   const css=n=>'#'+n.toString(16).padStart(6,'0'),x0=g.x-g.width/2,z0=g.z-g.depth/2;
   const poly=p=>{c.beginPath();p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath()};
   c.fillStyle=css(col.rough);c.fillRect(x0,z0,g.width,g.depth);
   // Pferdeweiden: hellere, etwas gelbliche Wiese
   for(const s of pastures){poly(s.pts);c.fillStyle='#6a9a3e';c.fill()}
   // Vegetation: Boden etwas dunkler (Schatten, Laub)
   for(const s of d.shapes)if(s.type==='wald'){poly(s.pts);c.fillStyle=`rgba(25,45,15,${.15+.3*(s.dichte??DEFAULTS.dichte)})`;c.fill()}
   // Parkplätze: Asphalt mit weißen Stellplatzlinien (über allem anderen gemalt, siehe unten)
   const drawLots=()=>{for(const s of lots){if(!inG((s.bb[0]+s.bb[1])/2,(s.bb[2]+s.bb[3])/2,300))continue;poly(s.pts);c.fillStyle='#55575b';c.fill();c.lineWidth=.5;c.strokeStyle='#8a8a86';c.stroke();
    c.save();poly(s.pts);c.clip();for(let i=0;i<(s.bb[1]-s.bb[0])*(s.bb[3]-s.bb[2])*.3;i++){c.fillStyle=rnd()<.5?'rgba(0,0,0,.12)':'rgba(255,255,255,.06)';c.fillRect(s.bb[0]+rnd()*(s.bb[1]-s.bb[0]),s.bb[2]+rnd()*(s.bb[3]-s.bb[2]),.4,.4)}c.restore();
    c.lineWidth=.14;c.strokeStyle='rgba(245,245,240,.9)';c.beginPath();for(const [x1,z1,x2,z2] of s.lines){c.moveTo(x1,z1);c.lineTo(x2,z2)}c.stroke()}};
   // Rough fleckig, damit die Fläche nicht wie lackiert wirkt
   let r=h.nr*977;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
   for(let i=0;i<g.width*g.depth/90;i++){c.fillStyle=rnd()<.5?'rgba(0,0,0,.05)':'rgba(255,255,200,.04)';c.beginPath();c.arc(x0+rnd()*g.width,z0+rnd()*g.depth,2+rnd()*7,0,7);c.fill()}
   if(meer!=null)paintCoast(c,x0,z0);
   const dir=Math.atan2(pin.z-tee.z,pin.x-tee.x);
   // Schotterwege: hellgrau-beige mit Körnung, über Rough und Fairway
   const drawPaths=()=>{for(const w of paths){c.save();c.lineCap=c.lineJoin='round';c.beginPath();w.pts.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));
    c.lineWidth=w.w;c.strokeStyle='#b9ae95';c.stroke();c.lineWidth=w.w*.75;c.strokeStyle='#c9bfa6';c.stroke();
    c.clip();for(let i=0;i<w.pts.length-1;i++){const a=w.pts[i],b=w.pts[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let k=0;k<L*w.w*2;k++){const t=rnd();c.fillStyle=rnd()<.5?'rgba(90,80,60,.25)':'rgba(255,255,240,.3)';c.fillRect(a[0]+(b[0]-a[0])*t+(rnd()-.5)*w.w,a[1]+(b[1]-a[1])*t+(rnd()-.5)*w.w,.15,.15)}}c.restore()}};
   for(const type of['hochrough','morast','fairway','abschlag','green','bunker','wasser']){if(type==='abschlag')drawPaths();for(const s of shapes){
    if(s.type!==type||!inG((s.bb[0]+s.bb[1])/2,(s.bb[2]+s.bb[3])/2,300))continue;
    poly(s.pts);c.fillStyle=css(col[KIND[type]]);c.fill();
    if(type==='fairway'||type==='green'){
     // Mähstreifen
     c.save();poly(s.pts);c.clip();c.translate((s.bb[0]+s.bb[1])/2,(s.bb[2]+s.bb[3])/2);c.rotate(dir);
     const w=type==='green'?3:9,R=Math.hypot(s.bb[1]-s.bb[0],s.bb[3]-s.bb[2]);c.fillStyle='rgba(255,255,255,.06)';
     for(let a=-R;a<R;a+=2*w)c.fillRect(a,-R,w,2*R);
     c.restore();
    }
    if(type==='green'){c.save();poly(s.pts);c.clip();c.lineWidth=1.6;c.strokeStyle='rgba(30,90,20,.22)';c.stroke();c.restore()} // Vorgrün
    if(type==='bunker'){c.lineWidth=.35;c.strokeStyle='rgba(120,90,40,.45)';c.stroke()}
    if(type==='morast'){c.save();poly(s.pts);c.clip();for(let i=0;i<(s.bb[1]-s.bb[0])*(s.bb[3]-s.bb[2])*.8;i++){c.fillStyle=['rgba(60,45,25,.35)','rgba(30,40,20,.4)','rgba(120,130,70,.25)','rgba(70,90,80,.25)'][i%4];c.beginPath();c.arc(s.bb[0]+rnd()*(s.bb[1]-s.bb[0]),s.bb[2]+rnd()*(s.bb[3]-s.bb[2]),.3+rnd()*1.2,0,7);c.fill()}c.restore()}
    if(type==='hochrough'){c.save();poly(s.pts);c.clip();for(let i=0;i<(s.bb[1]-s.bb[0])*(s.bb[3]-s.bb[2])*1.5;i++){c.fillStyle=rnd()<.5?'rgba(20,40,10,.35)':'rgba(140,150,60,.25)';c.fillRect(s.bb[0]+rnd()*(s.bb[1]-s.bb[0]),s.bb[2]+rnd()*(s.bb[3]-s.bb[2]),.25,.7)}c.restore()}
   }}
   drawLots();
   if(!hasGreen){c.fillStyle=css(col.green);c.beginPath();c.arc(pin.x,pin.z,GREEN_R,0,7);c.fill()}
  }
  // Küste aufs Bodenbild: Meeresgrund nach Tiefe, Sandstrand, Fels an steilen Hängen (2 m je Bildpunkt, weich vergrößert)
  function paintCoast(c,x0,z0){
   const S=2,w=Math.ceil(g.width/S),hh=Math.ceil(g.depth/S),cv=document.createElement('canvas');cv.width=w;cv.height=hh;
   const cx=cv.getContext('2d'),img=cx.createImageData(w,hh),px=img.data;
   for(let j=0;j<hh;j++)for(let i=0;i<w;i++){
    const x=x0+(i+.5)*S,z=z0+(j+.5)*S,t=terrain(x,z),sl=slopeAt(x,z),k=(j*w+i)*4;let col=null,a=255;
    if(t<meer){const dd=meer-t;col=dd<.7?[190,178,135]:dd<1.6?[95,120,100]:[34,70,78]}
    else if(t<meer+1.2&&sl<.35)col=[226,210,160];
    else if(sl>.55){col=[134,126,116];a=Math.round(255*Math.min(1,(sl-.55)/.35))}
    if(col){px[k]=col[0];px[k+1]=col[1];px[k+2]=col[2];px[k+3]=a}
   }
   cx.putImageData(img,0,0);c.save();c.imageSmoothingEnabled=true;c.drawImage(cv,x0,z0,w*S,hh*S);c.restore();
  }
  const teeArea=shapes.some(s=>s.type==='abschlag'&&inside(s.pts,tee.x,tee.z));
  // Steilhang an der Küste (Klippe): dort wird nicht gedroppt
  const steep=meer==null?null:(x,z)=>slopeAt(x,z)>.7;
  return{par:h.par,length:h.length,tee,pin,path,ground:g,height,surface,penalty,isOut,steep,decorate,paint,teeArea,ladyTee:lady};
 });
}
