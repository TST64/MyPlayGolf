// Schlagfläche aus dem Drehratensensor (Slice und Draw, Schritt 1).
//
// Das Handy wird wie ein Griff gehalten; die Längsachse (y) entspricht dem Schaft. Vom Drücken des Knopfs
// (Ansprechposition) bis zur höchsten Drehrate (Treffmoment) wird die Drehung des Handys aufsummiert
// (Quaternion, damit die drei Achsen sich nicht gegenseitig verfälschen). Der Anteil dieser Drehung um die
// Längsachse ist die Verdrehung der Schlagfläche gegenüber der Ansprechposition.
//
// Jeder hält das Handy etwas anders und dreht auch bei einem geraden Schwung ein wenig. Darum wird eingelernt:
// drei gerade Schwünge ergeben den Nullpunkt und die Streuung (Totzone), ein vierter mit bewusst offener
// Schlagfläche legt fest, welche Drehrichtung „offen“ ist. Bis dahin hat der Sensor keinen Einfluss.
// Gespeichert auf dem Handy (bzw. beim Alleinspielen auf dem Gerät).
const KEY='golfFace';
export const face={zero:0,spread:0,sign:0};
try{Object.assign(face,JSON.parse(localStorage[KEY]||'{}'))}catch(e){}
const persist=()=>{try{localStorage[KEY]=JSON.stringify(face)}catch(e){}};
export const learned=()=>!!face.sign;

const wrap=a=>((a+180)%360+360)%360-180;
const qmul=(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],
 a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];

// samples = [[ms, α(z), β(x), γ(y)], …] in °/s. Liefert die Verdrehung um die Längsachse im Treffmoment in Grad.
export function twist(samples){
 if(!samples||samples.length<5)return null;
 let pk=0,best=0;samples.forEach((s,i)=>{const m=Math.hypot(s[1],s[2],s[3]);if(m>best){best=m;pk=i}});
 let q=[1,0,0,0];const r=Math.PI/180;
 for(let i=1;i<=pk;i++){
  const a=samples[i-1],b=samples[i],dt=(b[0]-a[0])/1000;
  const wx=(a[2]+b[2])/2*r,wy=(a[3]+b[3])/2*r,wz=(a[1]+b[1])/2*r,w=Math.hypot(wx,wy,wz),th=w*dt;
  if(th<1e-9)continue;
  const s=Math.sin(th/2)/w;q=qmul(q,[Math.cos(th/2),wx*s,wy*s,wz*s]);
  const n=Math.hypot(...q);q=q.map(c=>c/n);
 }
 return wrap(2*Math.atan2(q[2],q[0])/r);
}

// Ausholweite (Putten): größte Drehung des Handys gegenüber der Ansprechposition vor dem schnellsten Moment,
// in Grad. Beim Putten bestimmt sie die Länge viel verlässlicher als das Tempo allein.
export function backswing(samples){
 if(!samples||samples.length<5)return null;
 let pk=0,best=0;samples.forEach((s,i)=>{const m=Math.hypot(s[1],s[2],s[3]);if(m>best){best=m;pk=i}});
 let q=[1,0,0,0],amp=0;const r=Math.PI/180;
 for(let i=1;i<=pk;i++){
  const a=samples[i-1],b=samples[i],dt=(b[0]-a[0])/1000;
  const wx=(a[2]+b[2])/2*r,wy=(a[3]+b[3])/2*r,wz=(a[1]+b[1])/2*r,w=Math.hypot(wx,wy,wz),th=w*dt;
  if(th<1e-9)continue;
  const s=Math.sin(th/2)/w;q=qmul(q,[Math.cos(th/2),wx*s,wy*s,wz*s]);
  const n=Math.hypot(...q);q=q.map(c=>c/n);amp=Math.max(amp,2*Math.acos(Math.min(1,Math.abs(q[0])))/r);
 }
 return amp;
}

// Schlagfläche in Grad, positiv = offen (Ball startet rechts und dreht nach rechts: Slice),
// negativ = geschlossen (Draw). null, solange nicht eingelernt. dz = Totzone (Streuung gerader Schwünge).
export function faceAngle(tw){
 if(tw==null||!face.sign)return null;
 return{deg:face.sign*wrap(tw-face.zero),dz:face.spread};
}

// ---------- Einlernen ----------
// step 0 = aus, 1..3 = gerade Schwünge, 4 = offener Schwung
let step=0,straight=[];
export const learning=()=>step>0;
export function startLearning(){step=1;straight=[];return'Slice/Draw einlernen: Schwinge 3-mal so gerade wie möglich (Knopf halten, schwingen, loslassen). Schwung 1 von 3.'}
export function stopLearning(){step=0}
// Einen Lernschwung verarbeiten; liefert den Text für die Meldungszeile.
export function learn(tw){
 if(tw==null)return'Kein Schwung erkannt. Versuch es nochmal.';
 if(step<=3){
  straight.push(tw);
  if(step<3){step++;return`Gut. Schwung ${step} von 3, wieder gerade.`}
  // Mittelwert auf dem Kreis, Streuung = größte Abweichung davon
  const m=wrap(straight.reduce((s,x)=>s+wrap(x-straight[0]),0)/straight.length+straight[0]);
  face.zero=m;face.spread=Math.min(15,Math.max(3,...straight.map(x=>Math.abs(wrap(x-m)))));
  step=4;return`Nullpunkt gelernt (Streuung ${Math.round(face.spread)}°). Jetzt einmal mit bewusst weit geöffneter Schlagfläche schwingen.`;
 }
 const d=wrap(tw-face.zero);
 if(Math.abs(d)<Math.max(10,2*face.spread))return`Die Schlagfläche war kaum anders als beim geraden Schwung (${Math.round(d)}°). Öffne sie deutlicher und schwinge nochmal.`;
 face.sign=Math.sign(d);step=0;persist();
 return'Eingelernt. Ab jetzt zählt die Schlagfläche: offen gibt einen Slice, geschlossen einen Draw.';
}
export function forget(){face.zero=0;face.spread=0;face.sign=0;persist()}
