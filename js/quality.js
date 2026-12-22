// Grafikqualität: drei Stufen, damit das Spiel auch auf Tablets und älteren Laptops flüssig läuft.
// Beim ersten Start schätzt das Spiel die passende Stufe (Touchgerät: Mittel, sonst Hoch) und misst beim ersten Loch
// drei Sekunden lang die Bildrate; ist sie zu niedrig, schlägt es eine niedrigere Stufe vor. Einstellbar auf dem
// Startbildschirm und im Menü (Einstellungen: Anzeige). Kantenglättung wirkt erst nach dem Neuladen.
const KEY='golfQuality',MEASURE='golfQualityMessung';

// pr Auflösung (höchstens so viele Pixel je CSS-Pixel), aa Kantenglättung, shadow Schattenkarte (0 = keine Schatten),
// grass Anteil der Grasbüschel im hohen Rough, treeDetail Rundung der Baumkronen, veg Bäume und Büsche bis so viele
// Meter außerhalb der Spielfläche normal (dahinter einfache Waldkulisse), quads Feinheit des Bodennetzes,
// ppm Pixel je Meter des Bodenbilds, sway Bäume und Gras bewegen sich im Wind
export const LEVELS={
 niedrig:{label:'Niedrig',pr:1,aa:false,shadow:0,grass:0,treeDetail:0,veg:10,quads:25000,ppm:3,sway:false},
 mittel:{label:'Mittel',pr:1.25,aa:false,shadow:1024,grass:.3,treeDetail:1,veg:30,quads:50000,ppm:5,sway:true},
 hoch:{label:'Hoch',pr:1.5,aa:true,shadow:2048,grass:1,treeDetail:1,veg:Infinity,quads:100000,ppm:8,sway:true},
};
export const ORDER=['niedrig','mittel','hoch'];

const read=(k,d)=>{try{return localStorage[k]??d}catch(e){return d}};
const write=(k,v)=>{try{localStorage[k]=v}catch(e){}};

// Empfehlung: aus einer früheren Messung, sonst nach Gerät
export function recommend(){
 let m=null;try{m=JSON.parse(read(MEASURE,'null'))}catch(e){}
 if(m&&LEVELS[m.level]){const i=ORDER.indexOf(m.level);return m.fps<28&&i>0?ORDER[i-1]:m.fps>55&&i<2&&m.level!=='niedrig'?ORDER[i+1]:m.level}
 const touch=(navigator.maxTouchPoints||0)>0&&Math.min(screen.width,screen.height)<1200;
 return touch?'mittel':'hoch';
}
export let level=LEVELS[read(KEY)]?read(KEY):recommend();
export const Q=()=>LEVELS[level];
export const chosen=()=>!!LEVELS[read(KEY)];
export const onChange=new Set();
export function setLevel(l){if(!LEVELS[l])return;level=l;write(KEY,l);for(const f of onChange)f(Q())}

// Messung: drei Sekunden mit voller Bildrate zeichnen (main.js fragt probe.on ab und meldet jedes Bild)
export const probe={on:false,done:false,t0:0,frames:0,fps:0};
export function startProbe(){if(probe.done||probe.on)return;probe.on=true;probe.t0=0;probe.frames=0}
export function probeFrame(now,onResult){
 if(!probe.on)return;
 if(!probe.t0){probe.t0=now;return}
 probe.frames++;
 if(now-probe.t0<3000)return;
 probe.on=false;probe.done=true;probe.fps=probe.frames*1000/(now-probe.t0);
 write(MEASURE,JSON.stringify({level,fps:Math.round(probe.fps)}));
 onResult?.(probe.fps);
}
export const lower=()=>ORDER[Math.max(0,ORDER.indexOf(level)-1)];
