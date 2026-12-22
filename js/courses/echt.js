// Echte Plätze nach Luftbild und Höhendaten, zum Beispiel der Golfplatz in der Bremer Schweiz (LGLN, dl-de/by-2.0).
// Die Bahnen werden im Platz-Editor gezeichnet (Platz-Editor.cmd, tools/platz-editor.html); „Im Spiel veröffentlichen“
// schreibt js/courses/data/<datei>.json und <datei>-hoehen.bin und trägt den Platz in data/plaetze.js ein.
// Die Daten werden erst geladen, wenn der Platz gewählt wird (prepare).
//
// Spielkoordinaten: x nach Osten, -z nach Norden, Meter. Höhen kommen aus einem 2-m-Raster (bilinear),
// Bodenwellen, Grünwellen, Bunkertiefe, Kuppen und Mulden sowie glatte Flächenränder: siehe real.js.
// Bäume stehen dort, wo das Laserscanning (Oberfläche minus Gelände) Baumkronen findet, und wo sie im Editor gesetzt sind.

import {buildHoles} from './real.js';

const url=f=>new URL('./data/'+f,import.meta.url);

// Gelände bilinear aus dem Höhenraster ({x0,z0,step,nx,nz}, Uint16 in cm)
export function gridTerrain(hg,{x0,z0,step,nx,nz}){
 return(x,z)=>{
  const fx=Math.max(0,Math.min(nx-1.001,(x-x0)/step)),fz=Math.max(0,Math.min(nz-1.001,(z-z0)/step));
  const i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j,k=j*nx+i;
  return((hg[k]*(1-u)+hg[k+1]*u)*(1-v)+(hg[k+nx]*(1-u)+hg[k+nx+1]*u)*v)/100;
 };
}

// Platz aus einem Eintrag der Platzliste: {id, datei, name, seed, description}
export function echterPlatz({id,datei,name,seed=18,description=''}){
 let ready=null;
 const course={id,name,seed,description,holes:[],overview:true,prepare:()=>ready??=load().catch(e=>{ready=null;throw e})};
 async function load(){
  const d=await (await fetch(url(datei+'.json'))).json();
  const hg=new Uint16Array(await (await fetch(url(d.hoehen.datei))).arrayBuffer());
  // data und terrain braucht der Platzüberflug (overview.js)
  course.data=d;course.terrain=gridTerrain(hg,d.hoehen);course.holes=buildHoles(d,course.terrain);
  // Küstenplatz (frei gestaltet, mit Meer): weitere Sicht übers Wasser
  if(d.meer!=null)course.theme={fog:[170,720],far:1500};
 }
 return course;
}
