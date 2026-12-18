// Echter Platz: Golfplatz in der Bremer Schweiz, nach Luftbild und Höhendaten (LGLN, dl-de/by-2.0).
// Die Bahnen werden im Platz-Editor gezeichnet (tools/platz-editor.html) und mit tools/platz-bauen.py
// nach js/courses/data/ übertragen. Die Daten werden erst geladen, wenn der Platz gewählt wird (prepare).
//
// Spielkoordinaten: x nach Osten, -z nach Norden, Meter. Höhen kommen aus einem 2-m-Raster (bilinear),
// Bodenwellen, Grünwellen, Bunkertiefe, Kuppen und Mulden sowie glatte Flächenränder: siehe real.js.
// Bäume stehen dort, wo das Laserscanning (Oberfläche minus Gelände) Baumkronen findet, und wo sie im Editor gesetzt sind.

import {buildHoles} from './real.js';

const url=f=>new URL('./data/'+f,import.meta.url);

const course={
 id:'bremer',name:'Bremer Schweiz (Test)',seed:18,
 description:'Echter Platz bei Bremen, nach Luftbild und Laserscan-Höhendaten. Bisher die ersten Bahnen. Geobasisdaten: LGLN, dl-de/by-2.0.',
 holes:[],prepare,
};
export default course;

let ready=null;
function prepare(){return ready??=load().catch(e=>{ready=null;throw e})}

async function load(){
 const d=await (await fetch(url('bremer-schweiz.json'))).json();
 const hg=new Uint16Array(await (await fetch(url(d.hoehen.datei))).arrayBuffer());
 const {x0,z0,step,nx,nz}=d.hoehen;
 // Gelände bilinear aus dem Raster
 const terrain=(x,z)=>{
  const fx=Math.max(0,Math.min(nx-1.001,(x-x0)/step)),fz=Math.max(0,Math.min(nz-1.001,(z-z0)/step));
  const i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j,k=j*nx+i;
  return((hg[k]*(1-u)+hg[k+1]*u)*(1-v)+(hg[k+nx]*(1-u)+hg[k+nx+1]*u)*v)/100;
 };
 course.holes=buildHoles(d,terrain);
}
