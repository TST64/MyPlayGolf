// Verbindungswege für WebRTC (ICE). Die Geräte versuchen zuerst eine direkte Verbindung (im selben WLAN
// oder über das Internet, STUN hilft beim Finden der eigenen Adresse). Klappt das nicht, etwa weil ein
// Hotel-WLAN die Geräte voneinander abschirmt, läuft alles über einen Umleitungsserver (TURN).
//
// Standard sind die kostenlosen Server von PeerJS. Ein eigener TURN-Server (zum Beispiel ein kostenloses
// Konto bei Metered oder Cloudflare) ist zuverlässiger: Adresse, Name und Passwort lassen sich auf dem
// Startbildschirm unter „Verbindung“ eintragen und bleiben auf dem Gerät gespeichert.
const DEFAULT=[
 {urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']},
 {urls:['turn:eu-0.turn.peerjs.com:3478','turn:us-0.turn.peerjs.com:3478'],username:'peerjs',credential:'peerjsp'},
];

export function loadTurn(){try{return JSON.parse(localStorage.getItem('golfTurn')||'null')}catch(e){return null}}
export function saveTurn(t){try{t?localStorage.setItem('golfTurn',JSON.stringify(t)):localStorage.removeItem('golfTurn')}catch(e){}}

// Optionen für new Peer(...)
export function peerOptions(){
 const t=loadTurn(),servers=[...DEFAULT];
 if(t&&t.urls){
  const urls=String(t.urls).split(/[\s,]+/).filter(Boolean);
  if(urls.length)servers.unshift({urls,username:t.username||undefined,credential:t.credential||undefined});
 }
 return {config:{iceServers:servers}};
}

// Welcher Weg wird gerade benutzt? 'lan' = direkt im selben Netz, 'net' = direkt über das Internet,
// 'relay' = umgeleitet über einen TURN-Server, '' = (noch) unbekannt.
export async function route(conn){
 const pc=conn&&conn.peerConnection;if(!pc||!pc.getStats)return'';
 try{
  const st=await pc.getStats();let pair=null;
  st.forEach(r=>{if(r.type==='transport'&&r.selectedCandidatePairId)pair=st.get(r.selectedCandidatePairId)});
  if(!pair)st.forEach(r=>{if(r.type==='candidate-pair'&&r.state==='succeeded'&&(r.nominated||r.selected)&&!pair)pair=r});
  if(!pair)return'';
  const a=st.get(pair.localCandidateId),b=st.get(pair.remoteCandidateId),t=[a?.candidateType,b?.candidateType];
  if(t.includes('relay'))return'relay';
  return t.every(x=>x==='host')?'lan':'net';
 }catch(e){return''}
}
export const ROUTE_TEXT={lan:'direkt im selben Netz',net:'direkt über das Internet',relay:'umgeleitet über einen Server',['']:''};
export const HOTSPOT='Hotel- und Firmen-WLANs blockieren oft Verbindungen zwischen Geräten. Probiert es über einen Handy-Hotspot oder mobile Daten.';
