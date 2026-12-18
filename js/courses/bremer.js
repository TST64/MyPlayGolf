// Echter Platz: Golfplatz in der Bremer Schweiz, nach Luftbild und Höhendaten (LGLN, dl-de/by-2.0).
// Die Bahnen werden im Platz-Editor gezeichnet (tools/platz-editor.html) und mit tools/platz-bauen.py
// nach js/courses/data/ übertragen. Die Daten werden erst geladen, wenn der Platz gewählt wird (prepare).
//
// Spielkoordinaten: x nach Osten, -z nach Norden, Meter. Höhen kommen aus einem 2-m-Raster (bilinear),
// Wasser und Bunker liegen etwas tiefer. Untergrund nach den gezeichneten Flächen, sonst Rough.
// Bäume stehen dort, wo das Laserscanning (Oberfläche minus Gelände) Baumkronen findet.

const url=f=>new URL('./data/'+f,import.meta.url);
const KIND={wasser:'water',bunker:'sand',green:'green',abschlag:'tee',fairway:'fairway'};
const ORDER=['wasser','bunker','green','abschlag','fairway']; // was zuerst zählt, wenn Flächen sich überlappen
const GREEN_R=11; // Ersatzgrün um die Fahne, wenn kein Grün gezeichnet ist

const course={
 id:'bremer',name:'Bremer Schweiz (Test)',seed:18,
 description:'Echter Platz bei Bremen, nach Luftbild und Laserscan-Höhendaten. Bisher die ersten Bahnen. Geobasisdaten: LGLN, dl-de/by-2.0.',
 holes:[],prepare,
};
export default course;

let ready=null;
function prepare(){return ready??=load().catch(e=>{ready=null;throw e})}

function inside(pts,x,z){let c=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c}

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
 const shapes=d.shapes.map(s=>{const xs=s.pts.map(p=>p[0]),zs=s.pts.map(p=>p[1]);
  return{...s,rank:ORDER.indexOf(s.type),bb:[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)]}});
 const at=(x,z)=>{let best=null;for(const s of shapes)if(x>=s.bb[0]&&x<=s.bb[1]&&z>=s.bb[2]&&z<=s.bb[3]&&(!best||s.rank<best.rank)&&inside(s.pts,x,z))best=s;return best};
 const height=(x,z)=>{
  const h=terrain(x,z),s=at(x,z);
  if(s?.type==='wasser')return Math.min(h,s.level-.6);
  if(s?.type==='bunker')return h-.35;
  return h;
 };
 course.holes=d.holes.map(h=>{
  const path=h.path.map(([x,z])=>({x,z})),tee=path[0],pin=path[path.length-1],g=h.ground;
  const hasGreen=shapes.some(s=>s.type==='green'&&inside(s.pts,pin.x,pin.z));
  const surface=(x,z)=>{const s=at(x,z);if(s)return KIND[s.type];return!hasGreen&&Math.hypot(x-pin.x,z-pin.z)<GREEN_R?'green':'rough'};
  const isOut=(x,z)=>Math.abs(x-g.x)>g.width/2-6||Math.abs(z-g.z)>g.depth/2-6;
  function decorate(k){
   const inG=(x,z)=>Math.abs(x-g.x)<g.width/2&&Math.abs(z-g.z)<g.depth/2;
   // Bäume weg vom Abschlag und von der Fahne, sonst wie gemessen
   k.forest(d.trees.filter(([x,z])=>inG(x,z)&&Math.hypot(x-tee.x,z-tee.z)>6&&Math.hypot(x-pin.x,z-pin.z)>8)
    .map(([x,z,h,r,c])=>({x,y:terrain(x,z),z,h,r,conifer:!!c})));
   for(const s of shapes)if(s.type==='wasser'&&s.bb[1]>g.x-g.width/2&&s.bb[0]<g.x+g.width/2&&s.bb[3]>g.z-g.depth/2&&s.bb[2]<g.z+g.depth/2)k.waterArea(s.pts,s.level);
   // Zielpfosten an den Knicken (gibt es in echt nicht, hilft aber beim Zielen)
   for(let j=1;j<path.length-1;j++)k.post(path[j].x,height(path[j].x,path[j].z),path[j].z);
  }
  return{par:h.par,length:h.length,tee,pin,path,ground:g,height,surface,isOut,decorate};
 });
}
