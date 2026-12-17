// Auswertung nach jedem Schlag: Schwung gegenüber der Kalibrierung, Länge gegenüber der Fahne
// (mit der Kraft, die richtig gewesen wäre) und seitliche Abweichung, aufgeteilt in Wind und Zielrichtung.
import {$} from './util.js';
import {S} from './state.js';
import {hole} from './courses/index.js';
import {CLUBS} from './clubs.js';
import {simulate} from './physics.js';
import {players,tell} from './players.js';

const pct=x=>`${Math.round(x*100)} %`;
const m=x=>x<10?`${x.toFixed(1).replace('.',',')} m`:`${Math.round(x)} m`;
const side=x=>x>0?'rechts':'links';

// Lage eines Punkts relativ zur Linie Abschlagpunkt -> Fahne:
// along > 0 = hinter der Fahne, < 0 = davor; across > 0 = rechts, < 0 = links.
function relative(start,pt){
 const dx=hole.pin.x-start.x,dz=hole.pin.z-start.z,L=Math.hypot(dx,dz)||1,fx=dx/L,fz=dz/L;
 const px=pt.x-start.x,pz=pt.z-start.z;
 return{along:px*fx+pz*fz-L,across:px*-fz+pz*fx,dist:L};
}

// Kraft, mit der dieser Schlag (gleicher Schläger, Richtung, Wind) am nächsten an die Fahne gekommen wäre.
// Wasser und Aus zählen als schlecht, damit trockene Lösungen gewinnen.
function bestPower(shot){
 const club=CLUBS[shot.clubIndex];
 const score=r=>Math.hypot(hole.pin.x-r.x,hole.pin.z-r.z)+(r.kind==='water'||r.kind==='out'?1000:0);
 let best={p:1,s:Infinity,r:null};
 const tryP=p=>{p=Math.min(1,Math.max(.05,p));const r=simulate(shot.start,shot.aim,p,club,shot.wind),s=score(r);if(s<best.s)best={p,s,r}};
 for(let p=.05;p<=1.0001;p+=.025)tryP(p);
 const c=best.p;for(let p=c-.025;p<=c+.025;p+=.0025)tryP(p);
 return best;
}

// Liefert Textzeilen für die Anzeige.
export function analyse(shot,kind,at){
 const lines=[];
 if(shot.swing){const r=shot.swing.raw;lines.push(r>1.02?`Schwung ${pct(r)} deines Vollschwungs – zu kräftig, zählt nur als 100 %.`:`Schwung ${pct(r)} deines Vollschwungs.`)}
 else lines.push(`Kraft ${pct(shot.power)} (Knopf).`);
 if(kind==='holed'){lines.push('Eingelocht!');return lines}

 const a=relative(shot.start,at),tol=Math.max(1,a.dist*.05);

 // Länge
 const best=bestPower(shot),b=relative(shot.start,best.r);
 let len=Math.abs(a.along)<=tol?'Länge passt.':`${m(Math.abs(a.along))} zu ${a.along<0?'kurz':'lang'}`;
 if(Math.abs(a.along)>tol){
  // Kommt selbst die beste Kraft nicht hin, liegt es am Schläger, nicht am Schwung.
  if(b.along<-tol)len+=' – mit diesem Schläger kommst du nicht bis zur Fahne. Nimm einen längeren.';
  else if(b.along>tol)len+=' – mit diesem Schläger ist schon wenig Kraft zu viel. Nimm einen kürzeren.';
  else if(Math.abs(best.p-shot.power)>=.03)len+=` – richtig wären etwa ${pct(best.p)}${shot.swing?' deines Vollschwungs':''} gewesen.`;
  else len+='.';
 }
 lines.push(len);

 // Seite: derselbe Schlag ohne Wind trennt den Wind ab. Was dann bleibt, ist Zielrichtung
 // (Winkel zur direkten Linie mal geflogene Strecke) und Gelände (Hänge lenken den rollenden Ball ab).
 if(Math.abs(a.across)<1)lines.push('Richtung passt.');
 else{
  const s=shot.start,calmPt=simulate(s,shot.aim,shot.power,CLUBS[shot.clubIndex],{x:0,z:0}),calm=relative(s,calmPt);
  const direct=Math.atan2(hole.pin.x-s.x,-(hole.pin.z-s.z)),off=Math.atan2(Math.sin(shot.aim-direct),Math.cos(shot.aim-direct));
  const byWind=a.across-calm.across,byAim=Math.hypot(calmPt.x-s.x,calmPt.z-s.z)*Math.sin(off),bySlope=calm.across-byAim;
  const parts=[];
  if(Math.abs(byWind)>=.5)parts.push(`Wind ${m(Math.abs(byWind))} ${side(byWind)}`);
  if(Math.abs(byAim)>=.5)parts.push(`Zielrichtung ${m(Math.abs(byAim))} ${side(byAim)}`);
  if(Math.abs(bySlope)>=.5)parts.push(`Gelände ${m(Math.abs(bySlope))} ${side(bySlope)}`);
  lines.push(`${m(Math.abs(a.across))} ${side(a.across)} der Linie zur Fahne${parts.length?` (${parts.join(', ')})`:''}.`);
 }
 return lines;
}

// Anzeigen: am Bildschirm als Karte, am Handy des Spielers im Bedienfeld.
export function renderShot(el,lines,title){
 el.replaceChildren();
 if(title){const h=document.createElement('b');h.textContent=title;el.append(h)}
 for(const t of lines){const d=document.createElement('div');d.textContent=t;el.append(d)}
 el.hidden=!lines.length;
}
export function showShot(p,lines){
 if(!S.pad)renderShot($('shot'),lines,players.length>1?`Schlag von ${p.name}`:'Dein Schlag');
 tell(p,{t:'shot',lines});
}
export function hideShot(){$('shot').hidden=true}
