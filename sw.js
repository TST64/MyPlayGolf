// Service Worker: macht das Spiel installierbar und startfähig bei schlechtem oder fehlendem Netz.
// Eigene Dateien: zuerst aus dem Netz, immer beim Server nachgefragt (so kommt jede neue Version sofort an), bei Funkstille aus dem Speicher.
// Bibliotheken von CDNs (three.js, PeerJS, QR-Code) haben feste Versionen: zuerst aus dem Speicher.
// Für den Verbindungsaufbau zwischen den Geräten braucht es trotzdem kurz Internet.
const CACHE='schwungloch-v2';
const CORE=['./','index.html','css/style.css','js/main.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'];
const CDN=/^https:\/\/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com)\//;

self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).catch(()=>{}));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});

self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET')return;
 const url=r.url,own=url.startsWith(self.registration.scope);
 if(CDN.test(url)){
  e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>{if(res.ok||res.type==='opaque'){const c=res.clone();caches.open(CACHE).then(x=>x.put(r,c))}return res})));
 }else if(own){
  // cache:'no-cache': beim Server nachfragen statt eine bis zu 10 Minuten alte Kopie aus dem Browser-Cache zu nehmen
  e.respondWith(fetch(r,{cache:'no-cache'}).then(res=>{if(res.ok){const c=res.clone();caches.open(CACHE).then(x=>x.put(r,c))}return res})
   .catch(()=>caches.match(r,{ignoreSearch:true}).then(hit=>hit||caches.match('index.html'))));
 }
});
