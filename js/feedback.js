// Auswertung nach jedem Schlag: Schwung gegenüber der Kalibrierung, Länge gegenüber dem Ziel
// (mit der Kraft, die richtig gewesen wäre) und seitliche Abweichung, aufgeteilt in Wind, Zielrichtung,
// Überschwung und Gelände. Ziel ist die Fahne oder bei Doglegs der Knick der Bahn (shot.target).
import {$} from './util.js';
import {S} from './state.js';
import {hole} from './courses/index.js';
import {CLUBS,PUTT_GAIN,PUTT_AMP,PUTT_MAX} from './clubs.js';
import {simulate} from './physics.js';
import {players,tell} from './players.js';

const pct=x=>`${Math.round(x*100)} %`;
const m=x=>x<10?`${x.toFixed(1).replace('.',',')} m`:`${Math.round(x)} m`;
const side=x=>x>0?'rechts':'links';
const deg=a=>`${Math.round(Math.abs(a)*180/Math.PI)}°`;

// Lage eines Punkts relativ zur Linie Abschlagpunkt -> Ziel:
// along > 0 = hinter dem Ziel, < 0 = davor; across > 0 = rechts, < 0 = links.
function relative(start,goal,pt){
 const dx=goal.x-start.x,dz=goal.z-start.z,L=Math.hypot(dx,dz)||1,fx=dx/L,fz=dz/L;
 const px=pt.x-start.x,pz=pt.z-start.z;
 return{along:px*fx+pz*fz-L,across:px*-fz+pz*fx,dist:L};
}

// Kraft, mit der dieser Schlag (gleicher Schläger, Richtung, Wind) am nächsten ans Ziel gekommen wäre.
// Wasser und Aus zählen als schlecht, damit trockene Lösungen gewinnen.
function bestPower(shot){
 const club=(shot.club||CLUBS[shot.clubIndex]),g=shot.target,dir=shot.aim+shot.spray,face=shot.face||0;
 const score=r=>Math.hypot(g.x-r.x,g.z-r.z)+(r.kind==='water'||r.kind==='out'?1000:0);
 const top=club[0]==='Putter'?PUTT_MAX:1;let best={p:1,s:Infinity,r:null};
 const tryP=(p,dt)=>{p=Math.min(top,Math.max(.03,p));const r=simulate(shot.start,dir,p,club,shot.wind,dt,undefined,undefined,face),s=score(r);if(s<best.s)best={p,s,r}};
 for(let p=.05;p<=top+.0001;p+=.05)tryP(p,1/30);
 best.s=Infinity;const c=best.p;for(let p=c-.05;p<=c+.0501;p+=.005)tryP(p,1/60);
 return best;
}

// Liefert Textzeilen für die Anzeige.
export function analyse(shot,kind,at){
 const lines=[],goal=shot.target,pin=goal.x===hole.pin.x&&goal.z===hole.pin.z;
 if(shot.swing?.putt){const r=shot.swing.raw;
  const a=shot.swing.amp;
  lines.push(a!=null?`Putt: ausgeholt ${Math.round(a)}°, Tempo ${pct(Math.min(1,r*PUTT_GAIN))} – Kraft ${pct(shot.power)}${shot.power>=PUTT_MAX?' (mehr geht mit dem Putter nicht)':''}.`
   :`Putt: Schwung ${pct(r)} deines Vollschwungs, zählt doppelt – Kraft ${pct(shot.power)}${shot.power>=PUTT_MAX?' (mehr geht mit dem Putter nicht)':''}.`)}
 else if(shot.swing){const r=shot.swing.raw;
  lines.push(r>1.02?`Schwung ${pct(r)} deines Vollschwungs – zu kräftig: wirkt wie ${pct(shot.power)}, und der Ball ist ${deg(shot.spray)} nach ${side(shot.spray)} verzogen.`:`Schwung ${pct(r)} deines Vollschwungs.`);
  const f=shot.face||0;
  if(Math.abs(f)>=1)lines.push(`Schlagfläche ${Math.round(Math.abs(f))}° ${f>0?'offen – Slice nach rechts':'geschlossen – Draw nach links'}.`);
  else if(shot.swing.measured)lines.push('Schlagfläche gerade.')}
 else lines.push(`Kraft ${pct(shot.power)} (Knopf).`);
 if(shot.fluff){lines.push('Driver vom Boden getroffen: Der Schläger ist in den Rasen gefahren. Den Driver nur am Abschlag nehmen.');return lines}
 if(shot.deep)lines.push(shot.stuck?`Aus dem hohen Rough: Der Schläger ist im Gras hängen geblieben${shot.clubIndex<8?' – mit einem Wedge klappt es viel öfter':''}.`:'Aus dem hohen Rough: sauber herausgeschlagen, der Ball fliegt etwas höher und kürzer.');
 if(kind==='holed'){lines.push('Eingelocht!');return lines}

 const a=relative(shot.start,goal,at),tol=Math.max(1,a.dist*.05),flown=Math.hypot(at.x-shot.start.x,at.z-shot.start.z);

 // Länge
 const best=bestPower(shot),b=relative(shot.start,goal,best.r);
 let len;
 if(b.along<-tol&&best.p>.97){
  // Ziel außer Reichweite dieses Schlägers: Weite gegenüber voller Kraft zeigen
  const full=Math.hypot(best.r.x-shot.start.x,best.r.z-shot.start.z);
  len=Math.abs(full-flown)<Math.max(1,full*.04)?`Weite ${m(flown)}, mehr geht mit diesem Schläger nicht.`:`Weite ${m(flown)}, mit voller Kraft wären es etwa ${m(full)} gewesen.`;
  if(shot.clubIndex>0)len+=' Ein längerer Schläger käme weiter.';
 }else if(Math.abs(a.along)<=tol)len='Länge passt.';
 else{
  len=`${m(Math.abs(a.along))} zu ${a.along<0?'kurz':'lang'}`;
  if(b.along>tol)len+=' – mit diesem Schläger ist schon wenig Kraft zu viel. Nimm einen kürzeren.';
  else if(Math.abs(best.p-shot.power)>=.03)len+=shot.swing?.putt&&shot.swing.amp!=null?` – richtig wären etwa ${Math.round(Math.sqrt(best.p)*PUTT_AMP)}° Ausholen gewesen.`
   :` – richtig wären etwa ${pct(shot.swing?.putt?Math.sqrt(best.p)/PUTT_GAIN:best.p)}${shot.swing?' deines Vollschwungs':''} gewesen.`;
  else len+='.';
 }
 lines.push(len);

 // Seite: derselbe Schlag ohne Wind trennt den Wind ab. Was dann bleibt, ist Zielrichtung
 // (Winkel zur direkten Linie mal geflogene Strecke), Überschwung (verzogener Ball) und Gelände.
 if(Math.abs(a.across)<1)lines.push('Richtung passt.');
 else{
  // Schlagfläche: derselbe Schlag ohne Wind mit und ohne Schlagfläche
  const s=shot.start,dir=shot.aim+shot.spray,club=(shot.club||CLUBS[shot.clubIndex]),face=shot.face||0;
  const calmPt=simulate(s,dir,shot.power,club,{x:0,z:0}),calm=relative(s,goal,calmPt);
  const faced=face?relative(s,goal,simulate(s,dir,shot.power,club,{x:0,z:0},1/60,undefined,undefined,face)):calm,byFace=faced.across-calm.across;
  const direct=Math.atan2(goal.x-s.x,-(goal.z-s.z)),ang=a=>Math.atan2(Math.sin(a-direct),Math.cos(a-direct));
  const dist=Math.hypot(calmPt.x-s.x,calmPt.z-s.z),byAim=dist*Math.sin(ang(shot.aim)),bySpray=dist*Math.sin(ang(dir))-byAim;
  const byWind=a.across-faced.across,bySlope=calm.across-byAim-bySpray;
  const parts=[];
  if(Math.abs(byWind)>=.5)parts.push(`Wind ${m(Math.abs(byWind))} ${side(byWind)}`);
  if(Math.abs(byAim)>=.5)parts.push(`Zielrichtung ${m(Math.abs(byAim))} ${side(byAim)}`);
  if(Math.abs(bySpray)>=.5)parts.push(`Überschwung ${m(Math.abs(bySpray))} ${side(bySpray)}`);
  if(Math.abs(byFace)>=.5)parts.push(`Schlagfläche ${m(Math.abs(byFace))} ${side(byFace)}`);
  if(Math.abs(bySlope)>=.5)parts.push(`Gelände ${m(Math.abs(bySlope))} ${side(bySlope)}`);
  lines.push(`${m(Math.abs(a.across))} ${side(a.across)} der Linie ${pin?'zur Fahne':'zum Knick der Bahn'}${parts.length?` (${parts.join(', ')})`:''}.`);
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
