// Baukasten für Löcher: Aus Mittellinie, Fairway, Grün, Bunkern, Wasser und Kratern entstehen
// height, surface, isOut und decorate eines Lochs. Reine Daten und Funktionen, kein three.js.
//
// makeHole({
//  par,                        Par
//  legs:[[länge,knick],…],     Mittellinie ab Abschlag (0,0): Stücke in Metern, Knick in Grad am Anfang
//                              des Stücks (− links, + rechts). [[320,0]] = gerade, [[210,0],[130,-45]] = Dogleg links
//  fairway:30, from:25,        Fairwaybreite, Fairway beginnt so viele Meter nach dem Abschlag
//  green:12,                   Grün-Radius
//  out:50,                     Aus-Grenze: so weit links und rechts der Mittellinie
//  bunkers:[{s,side,r}],       Sand; s = Meter entlang der Linie, side = Meter rechts (+) bzw. links (−)
//  ponds:[{s,side,r}],         Teiche
//  creek:{s,width,span},       Wassergraben quer über die Bahn
//  profile:[[s,h],…],          Höhenverlauf entlang der Linie (linear dazwischen), z. B. erhöhter Abschlag
//  hills:1,                    Stärke der Bodenwellen
//  craters:0,                  Anzahl zufälliger Krater (Mond)
//  trees:1, corner:0,          Baumdichte, zusätzliche Bäume in der Innenkurve des Knicks
//  style:'earth'|'moon',       Kulisse: Wald und Wasser oder Felsen und Krater
//  seed:1                      für Krater
// })
import {d,seeded} from '../util.js';

// Nächster Punkt auf einer Linie [{x,z},…]: s = Strecke ab Anfang, dist = Abstand, side = + rechts / − links.
export function project(path,x,z){
 let best={dist:Infinity,s:0,side:0},acc=0;
 for(let i=0;i<path.length-1;i++){
  const a=path[i],b=path[i+1],dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)||1;
  const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(L*L)));
  const dd=Math.hypot(x-a.x-dx*t,z-a.z-dz*t);
  if(dd<best.dist)best={dist:dd,s:acc+t*L,side:((x-a.x)*-dz+(z-a.z)*dx)/L};
  acc+=L;
 }
 return best;
}
// Punkt auf der Linie nach s Metern, side Meter daneben (+ rechts).
export function along(path,s,side=0){
 let acc=0;
 for(let i=0;i<path.length-1;i++){
  const a=path[i],b=path[i+1],dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)||1;
  if(s<=acc+L||i===path.length-2){const t=(s-acc)/L,fx=dx/L,fz=dz/L;return{x:a.x+dx*t-fz*side,z:a.z+dz*t+fx*side}}
  acc+=L;
 }
}
export const pathLength=path=>path.slice(1).reduce((s,p,i)=>s+Math.hypot(p.x-path[i].x,p.z-path[i].z),0);

const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};

export function makeHole(o){
 const fw=o.fairway??30,from=o.from??25,gr=o.green??12,out=o.out??50,hills=o.hills??1,moon=o.style==='moon';
 // Mittellinie aus den Stücken
 const path=[{x:0,z:0}];let head=0;
 for(const[len,turn]of o.legs){head+=turn*Math.PI/180;const p=path[path.length-1];path.push({x:p.x+Math.sin(head)*len,z:p.z-Math.cos(head)*len})}
 const L=pathLength(path),pin=path[path.length-1],tee=path[0];
 const place=a=>({...a,...along(path,a.s,a.side??0)});
 const bunkers=(o.bunkers||[]).map(place),ponds=(o.ponds||[]).map(place),creek=o.creek;
 // Zufällige Krater, nicht auf Abschlag und Grün
 const craters=[];
 if(o.craters){const r=seeded(o.seed??7);
  for(let n=0;craters.length<o.craters&&n<o.craters*20;n++){
   const s=r()*(L+60)-30,side=(r()*2-1)*(out+20),c={...along(path,s,side),r:4+r()*r()*22};
   if(d(pin,c.x,c.z)>gr+c.r*1.5+4&&d(tee,c.x,c.z)>c.r*1.5+8)craters.push(c);
  }}
 const prof=o.profile||[[0,0]];
 const E=s=>{if(s<=prof[0][0])return prof[0][1];for(let i=1;i<prof.length;i++)if(s<=prof[i][0]){const[a,ha]=prof[i-1],[b,hb]=prof[i];return ha+(hb-ha)*smooth((s-a)/(b-a))}return prof[prof.length-1][1]};

 function height(x,z){
  const p=project(path,x,z);
  let h=E(p.s)+Math.max(0,p.dist-out-2)*.22*(1+.6*Math.sin(z*.07+x*.09));
  for(const c of craters){const r=d(c,x,z)/c.r;if(r<1)h+=c.r*.12*(r*r-1);else if(r<1.4)h+=c.r*.05*(1-(r-1)/.4)**2}
  for(const b of bunkers){const r=d(b,x,z)/b.r;if(r<1)return h-1.2+1.65*r*r;if(r<1.5)return h+.9*(1.5-r)}
  for(const w of ponds){const r=d(w,x,z)/w.r;if(r<1)return h-1.3*(1-r*r)}
  if(creek&&p.dist<(creek.span??out)){const c=Math.abs(p.s-creek.s)/(creek.width/2);if(c<1)return h-.8*(1-c*c)}
  // Bodenwellen, flach auf Abschlag, Grün und an Hindernissen
  let m=Math.min(smooth((d(pin,x,z)-gr-1)/12),smooth((d(tee,x,z)-6)/12));
  for(const b of bunkers)m=Math.min(m,smooth((d(b,x,z)-b.r-4)/12));
  for(const w of ponds)m=Math.min(m,smooth((d(w,x,z)-w.r-2)/12));
  if(creek)m=Math.min(m,smooth((Math.abs(p.s-creek.s)-creek.width/2-2)/12));
  return h+m*hills*(1.1*Math.sin(x*.11+1)*Math.sin(z*.075)+.5*Math.sin(x*.05-z*.13)+.6);
 }

 function surface(x,z){
  const p=project(path,x,z);
  if(creek&&p.dist<(creek.span??out)&&Math.abs(p.s-creek.s)<creek.width/2)return'water';
  for(const w of ponds)if(d(w,x,z)<w.r)return'water';
  for(const b of bunkers)if(d(b,x,z)<b.r)return'sand';
  if(d(pin,x,z)<gr)return'green';
  return p.dist<fw/2&&p.s>from?'fairway':'rough';
 }

 // Bodennetz: Rechteck um die Linie mit Rand für Wald und Hänge
 const xs=path.map(p=>p.x),zs=path.map(p=>p.z),m=out+75;
 const x0=Math.min(...xs)-m,x1=Math.max(...xs)+m,z0=Math.min(...zs)-m,z1=Math.max(...zs)+m;

 function decorate(k){
  const {rng}=k,h=height;
  const free=(x,z,gap=4)=>surface(x,z)==='rough'&&d(pin,x,z)>gr+gap+4&&d(tee,x,z)>gap+8&&project(path,x,z).dist>fw/2+gap;
  if(moon){
   // Felsbrocken im Gelände
   for(let i=0;i<L*.12;i++){const s=rng()*(L+40)-20,side=(rng()<.5?-1:1)*(fw/2+6+rng()*(out+30)),q=along(path,s,side);
    if(free(q.x,q.z,3))k.rock(q.x,h(q.x,q.z),q.z,.6+rng()*rng()*3.2,rng())}
   // Weltraumschrott: alte Raumkapseln und zerbrochene Satelliten nah am Fairway (Hindernisse)
   for(let i=0;i<2+Math.floor(L/500);i++){const s=80+rng()*(L-120),side=(rng()<.5?-1:1)*(fw/2+4+rng()*22),q=along(path,s,side),v=rng();
    if(!free(q.x,q.z,2))continue;
    if(i%2)k.satellite(q.x,h(q.x,q.z),q.z,1+v*.6,v);else k.capsule(q.x,h(q.x,q.z),q.z,1+v*.5,v)}
  }else{
   const n=Math.round(L*.45*(o.trees??1));
   for(let i=0;i<n;i++){const s=rng()*(L+50)-25,side=(rng()<.5?-1:1)*(fw/2+8+Math.sqrt(rng())*(out+28-fw/2-8)),q=along(path,s,side);
    if(free(q.x,q.z))k.tree(i%5,q.x,h(q.x,q.z),q.z,.6+rng()*.8)}
   // Innenkurve des Knicks bewalden: Abkürzen kostet
   for(let j=1;j<path.length-1&&o.corner;j++){const turn=o.legs[j][1],sAt=pathLength(path.slice(0,j+1));
    for(let i=0;i<o.corner;i++){const s=sAt-rng()*90+20,q=along(path,s,Math.sign(turn)*(fw/2+5+rng()*(out-fw/2)));
     if(free(q.x,q.z,2))k.tree(i%5,q.x,h(q.x,q.z),q.z,.7+rng()*.7)}}
   for(let i=0;i<L*.2;i++){const s=rng()*L,q=along(path,s,(rng()<.5?-1:1)*(fw/2+3+rng()*14)),r=.4+rng()*.6;
    if(free(q.x,q.z,1))k.bush(q.x,h(q.x,q.z),q.z,r,i%3)}
  }
  // Wasser: Teiche mit Schilf und roten Pfählen, Graben mit gelben Pfählen
  const level=(x,z)=>E(project(path,x,z).s);
  for(const w of ponds){
   const y=level(w.x,w.z);k.pond(w.r-.2,w.x,w.z,y);
   for(let i=0;i<w.r*6;i++){const a=rng()*6.283,r=w.r*(.75+rng()*.18);k.reed(w.x+Math.cos(a)*r,w.z+Math.sin(a)*r,1+rng(),y)}
   for(let i=0;i<w.r;i++){const a=rng()*6.283,r=rng()*w.r*.6;k.lily(w.x+Math.cos(a)*r,w.z+Math.sin(a)*r,y)}
   for(let a=0;a<6.28;a+=.52){const x=w.x+Math.cos(a)*(w.r+1.5),z=w.z+Math.sin(a)*(w.r+1.5);k.stake('red',x,h(x,z),z)}
  }
  if(creek){const span=creek.span??out,c=along(path,creek.s),c2=along(path,creek.s+1),rot=Math.atan2(c2.x-c.x,-(c2.z-c.z));
   k.channel(span*2,creek.width,c.x,c.z,rot,level(c.x,c.z));
   for(let t=-span;t<=span;t+=8)for(const ds of[-creek.width/2-.8,creek.width/2+.8]){const q=along(path,creek.s+ds,t);k.stake('yellow',q.x,h(q.x,q.z),q.z)}}
  // Weiße Pfähle an der Aus-Grenze (nur wo sie wirklich Grenze ist), Zielpfosten an den Knicken
  for(let s=-20;s<=L+30;s+=12)for(const side of[-out,out]){const q=along(path,s,side);if(project(path,q.x,q.z).dist>out-1)k.stake('white',q.x,h(q.x,q.z),q.z)}
  for(let j=1;j<path.length-1;j++){const q=path[j];k.post(q.x,h(q.x,q.z),q.z)}
  // Hintergrund: Berge bzw. Mondhügel hinter dem Grün
  const back=along(path,L+out+90);
  for(let i=0;i<9;i++)k.mountain(back.x-160+i*40+rng()*10,back.z-rng()*30,30+rng()*25,25+rng()*30);
 }

 // Pfahlfarbe am Wasser: Graben gelb, Teiche rot (Regel 17, siehe game.js)
 const penalty=(x,z)=>{const p=project(path,x,z);return creek&&p.dist<(creek.span??out)&&Math.abs(p.s-creek.s)<creek.width/2+1?'yellow':'red'};
 return{par:o.par,tee,pin,path,ground:{x:(x0+x1)/2,z:(z0+z1)/2,width:x1-x0,depth:z1-z0},height,surface,penalty,isOut:(x,z)=>project(path,x,z).dist>out,decorate,length:L};
}
