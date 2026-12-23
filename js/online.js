// Online-Bestenliste und Geister-Runden über Firebase (Projekt „Schwungloch“, Firestore + anonyme Anmeldung).
// Die Firebase-Bibliothek wird erst geladen, wenn sie gebraucht wird (Bestenliste öffnen, Zeit eintragen, Geist holen);
// ohne Internet läuft alles andere wie bisher.
//
// Firestore:
//   buggy_zeiten/{id}   {name, uid, total, lap, laps[3], penalty, at, v}   eine Zeit des Mondbuggy-Rennens (allein, 3 Runden)
//   buggy_geister/{id}  {uid, ghost, hz, v}                                 die gefahrene Spur dazu (gleiche id)
// Die Sicherheitsregeln (firestore.rules im Projektordner) erlauben nur neue Einträge mit plausiblen Werten, kein Ändern
// oder Löschen; jeder Eintrag gehört zur anonymen Kennung des Geräts.
// Der Konfigurationsblock ist nicht geheim (steht in jeder Firebase-Web-App im Quelltext); geschützt wird über die Regeln.
const CFG={apiKey:'AIzaSyA-J3Kdh6dzTN_X5mL5qPqcqSkHIAxILZA',authDomain:'schwungloch.firebaseapp.com',projectId:'schwungloch',
 storageBucket:'schwungloch.firebasestorage.app',messagingSenderId:'824235440234',appId:'1:824235440234:web:68fa7f63206f7ddc11f213'};
const SDK='https://www.gstatic.com/firebasejs/10.12.2/';
let ready=null;
function load(){
 return ready??=(async()=>{
  const [app,fs,au]=await Promise.all(['firebase-app.js','firebase-firestore.js','firebase-auth.js'].map(f=>import(SDK+f)));
  const a=app.initializeApp(CFG),db=fs.getFirestore(a),auth=au.getAuth(a);
  if(!auth.currentUser)await au.signInAnonymously(auth);
  return{fs,db,auth};
 })().catch(e=>{ready=null;throw e});
}

// Spur als Text: je Probe x, z, y (dm) und Richtung (mrad) als Int16, Base64
export function packGhost(samples){const a=new Int16Array(samples.length*4);samples.forEach((s,i)=>{a[i*4]=Math.round(s[0]*10);a[i*4+1]=Math.round(s[1]*10);a[i*4+2]=Math.round(s[2]*10);a[i*4+3]=Math.round(s[3]*1000)});
 let t='';const u=new Uint8Array(a.buffer);for(let i=0;i<u.length;i+=32768)t+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(t)}
export function unpackGhost(b64){const t=atob(b64),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);const a=new Int16Array(u.buffer),out=[];
 for(let i=0;i+3<a.length;i+=4)out.push([a[i]/10,a[i+1]/10,a[i+2]/10,a[i+3]/1000]);return out}

// Beste Zeiten, je Name nur die beste
export async function topTimes(n=10){
 const {fs,db}=await load();
 const s=await fs.getDocs(fs.query(fs.collection(db,'buggy_zeiten'),fs.orderBy('total'),fs.limit(60)));
 const seen=new Set(),out=[];
 s.forEach(d=>{const e=d.data();const k=(e.name||'').toLowerCase();if(seen.has(k))return;seen.add(k);out.push({id:d.id,...e})});
 return out.slice(0,n);
}
// Zeit eintragen (und die Spur dazu); gibt die id zurück
export async function submitTime(e,ghost,hz){
 const {fs,db,auth}=await load(),uid=auth.currentUser.uid;
 const ref=await fs.addDoc(fs.collection(db,'buggy_zeiten'),{name:String(e.name).slice(0,16),uid,total:e.total,lap:e.lap,laps:e.laps,penalty:e.penalty,at:fs.serverTimestamp(),v:1});
 if(ghost)try{await fs.setDoc(fs.doc(db,'buggy_geister',ref.id),{uid,ghost,hz,v:1})}catch(err){console.warn('Geist nicht gespeichert',err)}
 return ref.id;
}
// Spur der schnellsten Zeit (für den Geist): {name,total,samples,hz} oder null
export async function bestGhost(){
 const {fs,db}=await load(),top=await topTimes(5);
 for(const t of top){const g=await fs.getDoc(fs.doc(db,'buggy_geister',t.id));if(g.exists()){const d=g.data();return{name:t.name,total:t.total,hz:d.hz,samples:unpackGhost(d.ghost)}}}
 return null;
}
