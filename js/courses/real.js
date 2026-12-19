// Löcher eines echten Platzes aus gezeichneten Flächen und gemessenem Gelände bauen.
// Genutzt vom Spiel (bremer.js, Daten aus tools/platz-bauen.py) und von der 3D-Vorschau im Platz-Editor
// (tools/platz-vorschau.html, Daten direkt aus dem Editor). Beide sehen dadurch genau dasselbe.
//
// d = {holes:[{nr,par,length,path:[[x,z],…],ground:{x,z,width,depth},wellen}],
//      shapes:[{type,pts:[[x,z],…],level?,tiefe?,wellen?,dh?,plateau?,rand?}], trees:[[x,z,h,r,nadel,stamm?],…], formen:[[x,z,r,dh],…],
//      bushes:[[x,z,h,d],…],   (Büsche und die zu Büschen aufgeteilten Hecken)
//      bridges:[{pts:[[x,z],…],w,bogen}]}   Steinbrücken (Breite, Bogenhöhe in m)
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

const KIND={wasser:'water',bunker:'sand',green:'green',abschlag:'tee',fairway:'fairway'};
const ORDER=['wasser','bunker','green','abschlag','fairway']; // was zuerst zählt, wenn Flächen sich überlappen
const RELIEF=['huegel','tal','plateau'];
const OBJ=['gebaeude','terrasse','aus'];                             // Bauwerke: nur Schmuck (und Aus im Gebäude)                                // Geländeformen: ändern nur die Höhe, nicht den Untergrund
const GREEN_R=11;                                              // Ersatzgrün um die Fahne, wenn kein Grün gezeichnet ist
export const DEFAULTS={wellen:.15,gruen:.04,tiefe:.7};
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
 const shapes=prepareShapes(d.shapes.filter(s=>!RELIEF.includes(s.type)&&!OBJ.includes(s.type))),formen=d.formen||[];
 const houses=d.shapes.filter(s=>s.type==='gebaeude'),decks=d.shapes.filter(s=>s.type==='terrasse');
 // Aus-Flächen (Editor: N): alles darin ist im Aus, an ihrem Rand stehen weiße Pfähle
 const outs=d.shapes.filter(s=>s.type==='aus').map(s=>{const xs=s.pts.map(p=>p[0]),zs=s.pts.map(p=>p[1]);return{pts:s.pts,bb:[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)]}});
 const inOut=(x,z)=>outs.some(o=>x>=o.bb[0]&&x<=o.bb[1]&&z>=o.bb[2]&&z<=o.bb[3]&&inside(o.pts,x,z));
 const reliefs=prepareReliefs(d.shapes.filter(s=>RELIEF.includes(s.type)),terrain);
 // Plateaus zuerst (ebnen das gemessene Gelände ein), Hügel und Täler kommen obendrauf
 const lift=(x,z,t)=>{let v=t;
  for(const flat of[true,false])for(const r of reliefs)if(!!r.flat===flat&&x>=r.bb[0]&&x<=r.bb[1]&&z>=r.bb[2]&&z<=r.bb[3]&&inside(r.pts,x,z)){
   const m=ease(edgeDist(r.pts,x,z)/r.ramp);v=flat?v+(r.level-v)*m:v+r.dh*m}
  return v};
 if(reliefs.length){const t0=terrain;terrain=(x,z)=>lift(x,z,t0(x,z))}
 const at=(x,z)=>{let best=null;for(const s of shapes)if(x>=s.bb[0]&&x<=s.bb[1]&&z>=s.bb[2]&&z<=s.bb[3]&&(!best||s.rank<best.rank)&&inside(s.pts,x,z))best=s;return best};
 const bumps=(x,z)=>{let v=0;for(const [fx,fz,r,dh] of formen){const q=Math.hypot(x-fx,z-fz);if(q<r)v+=dh*.5*(1+Math.cos(Math.PI*q/r))}return v};

 return d.holes.map(h=>{
  const path=h.path.map(([x,z])=>({x,z})),tee=path[0],pin=path[path.length-1],g=h.ground;
  const hasGreen=shapes.some(s=>s.type==='green'&&inside(s.pts,pin.x,pin.z));
  const amp=h.wellen??DEFAULTS.wellen,fw=waves(h.nr*1.7+.3,25);
  const height=(x,z)=>{
   const t=terrain(x,z),s=at(x,z),u=amp*fw(x,z),b=bumps(x,z);
   if(!s)return t+u+b;
   switch(s.type){
    case'wasser':return Math.min(t+b,s.level-.6);
    case'bunker':return t+u+b-(s.tiefe??DEFAULTS.tiefe)*ease(edgeDist(s.pts,x,z)/1.4);
    case'green':{const m=ease(edgeDist(s.pts,x,z)/3);return t+b+u*(1-m)+(s.wellen??DEFAULTS.gruen)*s.wave(x,z)*m}
    case'abschlag':return t+b+u*(1-ease(edgeDist(s.pts,x,z)/2));
    default:return t+u+b;
   }
  };
  const surface=(x,z)=>{const s=at(x,z);if(s)return KIND[s.type];return!hasGreen&&Math.hypot(x-pin.x,z-pin.z)<GREEN_R?'green':'rough'};
  // Pfahlfarbe am Wasser: rot, außer eine Wasserfläche hat im Editor pfahl:'gelb'
  const penalty=(x,z)=>{const s=at(x,z);return s&&s.pfahl==='gelb'?'yellow':'red'};
  const isOut=(x,z)=>Math.abs(x-g.x)>g.width/2-6||Math.abs(z-g.z)>g.depth/2-6||houses.some(s=>inside(s.pts,x,z))||inOut(x,z);
  const inG=(x,z,m=0)=>Math.abs(x-g.x)<g.width/2+m&&Math.abs(z-g.z)<g.depth/2+m;
  function decorate(k){
   // Bäume weg vom Abschlag und von der Fahne, sonst wie gemessen bzw. gesetzt
   k.forest(d.trees.filter(([x,z])=>inG(x,z)&&Math.hypot(x-tee.x,z-tee.z)>6&&Math.hypot(x-pin.x,z-pin.z)>8)
    .map(([x,z,h,r,c,trunk])=>({x,y:height(x,z),z,h,r,conifer:!!c,trunk})));
   k.bushes((d.bushes||[]).filter(([x,z])=>inG(x,z)).map(([x,z,h,dd])=>({x,y:height(x,z),z,h,d:dd})));
   const near=p=>p.some(([x,z])=>inG(x,z,40));
   for(const s of houses)if(near(s.pts))k.building(s.pts,s.geschosse??1,height);
   for(const s of decks)if(near(s.pts))k.terrace(s.pts,height);
   for(const b of d.bridges||[])if(near(b.pts))k.bridge(b.pts,b.w??3,b.bogen??1.5,height);
   for(const s of shapes)if(s.type==='wasser'&&inG((s.bb[0]+s.bb[1])/2,(s.bb[2]+s.bb[3])/2,200)){k.waterArea(s.pts,s.level);fence(s.pts,s.pfahl==='gelb'?'yellow':'red',12,1)}
   // Weiße Pfähle an der Ausgrenze, rote bzw. gelbe am Wasser (etwa alle 10 bzw. 12 m)
   for(const o of outs)fence(o.pts,'white',10,0);
   function fence(pts,color,step,outward){
    for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
     for(let t=0;t<L;t+=step){const x=a[0]+(b[0]-a[0])*t/L,z=a[1]+(b[1]-a[1])*t/L;
      if(!inG(x,z,-2))continue;
      // Wasser: Pfahl knapp außerhalb aufs Ufer, sonst stünde er im Teich
      let px=x,pz=z;if(outward){const nx=(b[1]-a[1])/L,nz=-(b[0]-a[0])/L;for(const sg of[1,-1]){const qx=x+nx*sg*.8,qz=z+nz*sg*.8;if(!inside(pts,qx,qz)){px=qx;pz=qz;break}}}
      k.stake(color,px,height(px,pz),pz)}}
   }
   // Zielpfosten an den Knicken (gibt es in echt nicht, hilft aber beim Zielen)
   for(let j=1;j<path.length-1;j++)k.post(path[j].x,height(path[j].x,path[j].z),path[j].z);
  }
  // Bodenbild: Flächen mit glatten Rändern auf eine Leinwand in Weltkoordinaten (Meter) malen
  function paint(c,col){
   const css=n=>'#'+n.toString(16).padStart(6,'0'),x0=g.x-g.width/2,z0=g.z-g.depth/2;
   const poly=p=>{c.beginPath();p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath()};
   c.fillStyle=css(col.rough);c.fillRect(x0,z0,g.width,g.depth);
   // Rough fleckig, damit die Fläche nicht wie lackiert wirkt
   let r=h.nr*977;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
   for(let i=0;i<g.width*g.depth/90;i++){c.fillStyle=rnd()<.5?'rgba(0,0,0,.05)':'rgba(255,255,200,.04)';c.beginPath();c.arc(x0+rnd()*g.width,z0+rnd()*g.depth,2+rnd()*7,0,7);c.fill()}
   const dir=Math.atan2(pin.z-tee.z,pin.x-tee.x);
   for(const type of['fairway','abschlag','green','bunker','wasser'])for(const s of shapes){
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
   }
   if(!hasGreen){c.fillStyle=css(col.green);c.beginPath();c.arc(pin.x,pin.z,GREEN_R,0,7);c.fill()}
  }
  const teeArea=shapes.some(s=>s.type==='abschlag'&&inside(s.pts,tee.x,tee.z));
  return{par:h.par,length:h.length,tee,pin,path,ground:g,height,surface,penalty,isOut,decorate,paint,teeArea};
 });
}
