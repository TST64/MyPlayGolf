// Schwung-Labor: zeichnet die Rohwerte des Drehratensensors während jedes Schwungs auf,
// berechnet Kennzahlen, zeigt ein Diagramm und vergleicht mit dem Kalibrierschwung.
// Noch ohne Einfluss aufs Spiel: Die Daten sollen zeigen, ob sich eine schiefe Schlagfläche erkennen lässt.
//
// Achsen (Gerätekoordinaten, Handy hochkant, Display zu dir):
//   α = Drehung um z (Achse durch das Display)   β = Drehung um x (Querachse)   γ = Drehung um y (Längsachse)
// Werte in °/s. Wird das Handy wie ein Griff gehalten, ist γ das Verdrehen des Handgelenks (Schlagfläche).
import {$} from './util.js';
import {S} from './state.js';

const NAMES=['α (z, Displayachse)','β (x, Querachse)','γ (y, Längsachse)'],SHORT=['α','β','γ'];
// Farben: geprüfte Reihenfolge Blau, Orange, Türkis; hell und dunkel getrennt
const COLORS={light:['#257de0','#f47230','#00b894'],dark:['#338ced','#e76624','#00a888']};
const KEEP=8; // so viele Schwünge bleiben im Verlauf

let rec=null;
const store=(()=>{try{return JSON.parse(localStorage.golfLab||'{}')}catch(e){return{}}})();
store.swings=store.swings||[];
const persist=()=>{try{localStorage.golfLab=JSON.stringify(store)}catch(e){}};

// ---------- Aufzeichnung ----------
export function begin(){rec=[]}
// Moment des Loslassens (ms seit Beginn); danach läuft die Messung noch kurz nach.
export function mark(){if(rec)rec.up=rec.length?rec[rec.length-1][0]:0}
export function sample(e){
 if(!rec||!(S.holding||S.tail)||!S.motion)return;
 const r=e.rotationRate;if(!r||r.alpha==null)return;
 const t=e.timeStamp||performance.now();
 if(!rec.length)rec.t0=t;
 rec.push([Math.round(t-rec.t0),+r.alpha.toFixed(1),+r.beta.toFixed(1),+r.gamma.toFixed(1)]);
}
// info = {cal:true} für den Kalibrierschwung oder {raw} (Anteil am Vollschwung)
export function finish(info){
 const s=rec;rec=null;
 if(!s||s.length<5)return null;
 const swing={at:Date.now(),...info,up:s.up??null,samples:s};
 if(info.cal)store.ref=swing;
 store.swings.unshift(swing);store.swings.length=Math.min(store.swings.length,KEEP);
 persist();shown=0;render();
 return swing;
}

// ---------- Kennzahlen ----------
// Hauptachse = Achse mit dem größten Anteil an der Bewegung (Summe ω²).
// Abschwung = von der letzten Richtungsumkehr der Hauptachse bis zur Spitze.
// Drehung = über den Abschwung aufsummierter Winkel je Achse in Grad.
export function analyse(sm){
 const mag=sm.map(s=>Math.hypot(s[1],s[2],s[3]));
 let pk=0;mag.forEach((m,i)=>{if(m>mag[pk])pk=i});
 const E=[0,0,0];for(const s of sm)for(let k=0;k<3;k++)E[k]+=s[k+1]**2;
 const total=E[0]+E[1]+E[2]||1,d=E.indexOf(Math.max(...E));
 const sg=Math.sign(sm[pk][d+1]);let st=pk;while(st>0&&Math.sign(sm[st-1][d+1])===sg)st--;
 const net=[0,0,0];
 for(let i=st+1;i<=pk;i++){const dt=(sm[i][0]-sm[i-1][0])/1000;for(let k=0;k<3;k++)net[k]+=(sm[i][k+1]+sm[i-1][k+1])/2*dt}
 return{d,share:E[d]/total,pk,st,peak:mag[pk],tPeak:sm[pk][0],down:sm[pk][0]-sm[st][0],net,dur:sm[sm.length-1][0]};
}

const deg=x=>`${x>=0?'+':'−'}${Math.abs(Math.round(x))}°`;
const pct=x=>`${Math.round(x*100)} %`;
const nets=n=>n.map((v,k)=>`${SHORT[k]} ${deg(v)}`).join(', ');

function summary(sw){
 const a=analyse(sw.samples),lines=[];
 lines.push(sw.cal?'Kalibrierschwung (Vollschwung = 100 %)':sw.raw!=null?`Stärke ${pct(sw.raw)} des Vollschwungs`:'Schwung');
 lines.push(`Hauptachse ${NAMES[a.d]}: ${pct(a.share)} der Bewegung`);
 lines.push(`Spitze ${Math.round(a.peak)} °/s nach ${a.tPeak} ms, Abschwung ${a.down} ms`);
 if(sw.up!=null){const d=a.tPeak-sw.up;lines.push(`Losgelassen nach ${sw.up} ms, ${d>0?`Spitze ${d} ms danach (im Nachlauf gemessen)`:d<0?`Spitze ${-d} ms davor`:'genau an der Spitze'}`)}
 lines.push(`Drehung im Abschwung: ${nets(a.net)}`);
 if(store.ref&&!sw.cal&&store.ref!==sw){
  const r=analyse(store.ref.samples),diff=a.net.map((v,k)=>v-r.net[k]);
  lines.push(`Kalibrierung: ${nets(r.net)}`);
  // Größter Unterschied außerhalb der Hauptachse = Kandidat für eine schiefe Schlagfläche
  const off=[0,1,2].filter(k=>k!==r.d).sort((x,y)=>Math.abs(diff[y])-Math.abs(diff[x]))[0];
  lines.push(`Unterschied: ${nets(diff)}. Größte Abweichung neben der Hauptachse: ${SHORT[off]} ${deg(diff[off])}`);
 }
 return{a,lines};
}

// ---------- Anzeige ----------
let shown=0; // Index des angezeigten Schwungs im Verlauf
const dark=()=>{const c=getComputedStyle(document.documentElement).getPropertyValue('--panel').trim();const n=parseInt(c.slice(1),16);return((n>>16)*299+((n>>8)&255)*587+(n&255)*114)/1000<128};

export function render(){
 const has=store.swings.length;$('labEmpty').hidden=!!has;$('labData').hidden=!has;
 if(!has)return;
 const sw=store.swings[shown],{a,lines}=summary(sw);
 $('labTitle').textContent=`Schwung ${shown+1} von ${store.swings.length}${shown===0?' (neuester)':''}`;
 $('labSum').replaceChildren(...lines.map(t=>{const d=document.createElement('div');d.textContent=t;return d}));
 draw(sw.samples,a,-1,sw.up);
 $('labPrev').disabled=shown>=store.swings.length-1;$('labNext').disabled=shown===0;
}

function draw(sm,a,hover,up=null){
 const cv=$('labChart'),dpr=Math.min(devicePixelRatio||1,2),W=cv.clientWidth,H=cv.clientHeight;
 cv.width=W*dpr;cv.height=H*dpr;const g=cv.getContext('2d');g.scale(dpr,dpr);
 const css=getComputedStyle(document.documentElement),ink=css.getPropertyValue('--ink').trim();
 const col=COLORS[dark()?'dark':'light'],padL=8,padR=24,padT=16,padB=16;
 const T=Math.max(1,sm[sm.length-1][0]);let M=1;for(const s of sm)for(let k=1;k<4;k++)M=Math.max(M,Math.abs(s[k]));
 const X=t=>padL+(W-padL-padR)*t/T,Y=v=>padT+(H-padT-padB)*(1-(v+M)/(2*M));
 g.clearRect(0,0,W,H);
 // Abschwung-Bereich
 g.fillStyle=ink;g.globalAlpha=.08;g.fillRect(X(sm[a.st][0]),padT,X(sm[a.pk][0])-X(sm[a.st][0]),H-padT-padB);g.globalAlpha=1;
 g.font='11px "Trebuchet MS",sans-serif';g.fillStyle=ink;g.globalAlpha=.7;
 g.fillText('Abschwung',Math.max(padL,Math.min(X(sm[a.st][0])+2,W-padR-g.measureText('Abschwung').width)),padT-4);
 // Nulllinie
 g.strokeStyle=ink;g.globalAlpha=.25;g.lineWidth=1;g.beginPath();g.moveTo(padL,Y(0));g.lineTo(W-padR,Y(0));g.stroke();g.globalAlpha=1;
 // Spitze
 g.setLineDash([3,3]);g.strokeStyle=ink;g.globalAlpha=.5;g.beginPath();g.moveTo(X(a.tPeak),padT);g.lineTo(X(a.tPeak),H-padB);g.stroke();g.setLineDash([]);g.globalAlpha=.7;
 g.textAlign='right';g.fillText('Spitze',X(a.tPeak)-3,H-4);g.textAlign='left';g.globalAlpha=1;
 // Loslassen
 if(up!=null){g.setLineDash([1,3]);g.strokeStyle=ink;g.globalAlpha=.6;g.beginPath();g.moveTo(X(up),padT);g.lineTo(X(up),H-padB);g.stroke();g.setLineDash([]);
  g.globalAlpha=.7;g.textAlign=up<a.tPeak?'right':'left';g.fillText('los',X(up)+(up<a.tPeak?-3:3),padT+10);g.textAlign='left';g.globalAlpha=1}
 // drei Achsen, 2 px, mit Namen am rechten Ende
 const ends=[];
 for(let k=0;k<3;k++){
  g.strokeStyle=col[k];g.lineWidth=2;g.lineJoin='round';g.beginPath();
  sm.forEach((s,i)=>{const x=X(s[0]),y=Y(s[k+1]);i?g.lineTo(x,y):g.moveTo(x,y)});g.stroke();
  ends.push({k,y:Y(sm[sm.length-1][k+1])});
 }
 // Endbeschriftungen auseinanderziehen, damit sie sich nicht überdecken
 ends.sort((p,q)=>p.y-q.y);for(let i=1;i<3;i++)if(ends[i].y-ends[i-1].y<12)ends[i].y=ends[i-1].y+12;
 g.font='bold 12px "Trebuchet MS",sans-serif';
 for(const e of ends){g.fillStyle=col[e.k];g.fillRect(W-padR+3,e.y-4,6,6);g.fillStyle=ink;g.fillText(SHORT[e.k],W-padR+11,e.y+4)}
 // Hover: senkrechte Linie und Punkte
 if(hover>=0){
  const s=sm[hover],x=X(s[0]);g.strokeStyle=ink;g.globalAlpha=.6;g.lineWidth=1;g.beginPath();g.moveTo(x,padT);g.lineTo(x,H-padB);g.stroke();g.globalAlpha=1;
  for(let k=0;k<3;k++){g.fillStyle=col[k];g.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--panel').trim();g.lineWidth=2;g.beginPath();g.arc(x,Y(s[k+1]),4,0,7);g.fill();g.stroke()}
  $('labHover').textContent=`${s[0]} ms: `+[0,1,2].map(k=>`${SHORT[k]} ${Math.round(s[k+1])}`).join(' · ')+' °/s';
 }else $('labHover').textContent='Tippe ins Diagramm für Einzelwerte.';
}

// Antippen oder Überfahren zeigt die Werte zu diesem Zeitpunkt
function pick(e){
 const sw=store.swings[shown];if(!sw)return;
 const cv=$('labChart'),r=cv.getBoundingClientRect(),T=sw.samples[sw.samples.length-1][0];
 const t=(e.clientX-r.left-8)/(r.width-32)*T;let best=0;
 sw.samples.forEach((s,i)=>{if(Math.abs(s[0]-t)<Math.abs(sw.samples[best][0]-t))best=i});
 draw(sw.samples,analyse(sw.samples),best,sw.up);
}
$('labChart').onpointermove=$('labChart').onpointerdown=pick;
$('labChart').onpointerleave=()=>render();

$('labBtn').onclick=()=>{const open=$('lab').hidden;$('lab').hidden=!open;$('labBtn').textContent=open?'Sensor-Rohwerte ausblenden':'Sensor-Rohwerte';if(open)render()};
$('labPrev').onclick=()=>{shown++;render()};
$('labNext').onclick=()=>{shown--;render()};
$('labClear').onclick=()=>{store.swings=[];shown=0;persist();render()};

// Export als Text, z. B. zum Einfügen in einen Chat
$('labCopy').onclick=async()=>{
 const text=JSON.stringify({format:'schwungloch-sensor-2',units:'°/s, t in ms; up = Loslassen, Spitze ungeglättet',axes:['alpha(z)','beta(x)','gamma(y)'],
  calibrationPeak:Math.round(S.ref),reference:store.ref||null,swings:store.swings});
 try{await navigator.clipboard.writeText(text);$('labNote').textContent=`Kopiert (${store.swings.length} Schwünge). Du kannst die Daten jetzt einfügen.`}
 catch(e){const ta=$('labText');ta.hidden=false;ta.value=text;ta.select();$('labNote').textContent='Kopieren nicht erlaubt: Text ist markiert, bitte manuell kopieren.'}
};
