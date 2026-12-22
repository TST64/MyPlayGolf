// Platzüberflug: der ganze Platz auf einmal, vereinfacht (gröberes Gelände, gemaltes Bodenbild aller Bahnen,
// einfache Bäume und Büsche, Gebäude, Fahnen mit Bahnnummer), damit es auch auf dem Handy flüssig läuft.
// Zwei Arten: Rundflug (die Kamera fliegt Bahn 1 bis 18 ab) und frei fliegen
//   Finger: ein Finger zieht die Karte, zwei Finger zoomen (auseinander/zusammen) und drehen
//   Maus:   linke Taste zieht, rechte Taste dreht und neigt, Rad zoomt; Tasten W A S D, Q E, R F
// Start: Platzwahl („Überfliegen“ bei echten Plätzen) oder im Spiel Menü → „Platz überfliegen“.
import * as THREE from 'three';
import {$} from './util.js';
import {scene,cam,ren,applyTheme} from './scene.js';
import {theme,THEME} from './courses/index.js';
import {building} from './world/buildings.js';

export const ov={on:false};
const STEP=6,SPEED=42;
let group=null,hidden=[],course=null,tour=null,tourT=0,mode='tour',paused=false,back=null,labels=[];
const view={x:0,z:0,dist:400,yaw:0,pitch:.9};

// Höhe für den Überblick: die Bahn, deren Linie am nächsten liegt und deren Bodenfläche den Punkt enthält
function heightAt(holes,x,z){
 let best=null,bd=Infinity;
 for(const h of holes){const g=h.ground;if(Math.abs(x-g.x)>g.width/2||Math.abs(z-g.z)>g.depth/2)continue;
  let m=Infinity;for(let i=1;i<h.path.length;i++){const a=h.path[i-1],b=h.path[i],dx=b.x-a.x,dz=b.z-a.z,L=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/L));m=Math.min(m,Math.hypot(a.x+t*dx-x,a.z+t*dz-z))}
  if(m<bd){bd=m;best=h}}
 return best?best.height(x,z):null;
}

function build(c){
 const holes=c.holes,css=n=>'#'+n.toString(16).padStart(6,'0');
 let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
 for(const h of holes){const g=h.ground;x0=Math.min(x0,g.x-g.width/2);x1=Math.max(x1,g.x+g.width/2);z0=Math.min(z0,g.z-g.depth/2);z1=Math.max(z1,g.z+g.depth/2)}
 const W=x1-x0,D=z1-z0;group=new THREE.Group();
 // Gelände: ein Netz im 6-m-Raster, Höhen der jeweils nächsten Bahn
 const geo=new THREE.PlaneGeometry(W,D,Math.round(W/STEP),Math.round(D/STEP));geo.rotateX(-Math.PI/2);geo.translate(x0+W/2,0,z0+D/2);
 const q=geo.attributes.position;let last=0;
 for(let i=0;i<q.count;i++){const v=heightAt(holes,q.getX(i),q.getZ(i));last=v??c.terrain?.(q.getX(i),q.getZ(i))??last;q.setY(i,v??last)}
 geo.computeVertexNormals();
 // Bodenbild: alle Bahnen nacheinander gemalt (jede malt auch die Flächen ihrer Nachbarn)
 const ppm=Math.min(1.2,2048/Math.max(W,D)),cv=document.createElement('canvas');cv.width=Math.round(W*ppm);cv.height=Math.round(D*ppm);
 const g2=cv.getContext('2d');g2.fillStyle=css(THEME.colors.rough);g2.fillRect(0,0,cv.width,cv.height);g2.setTransform(ppm,0,0,ppm,-x0*ppm,-z0*ppm);
 for(const h of holes)if(h.paint){g2.save();g2.beginPath();g2.rect(h.ground.x-h.ground.width/2,h.ground.z-h.ground.depth/2,h.ground.width,h.ground.depth);g2.clip();h.paint(g2,THEME.colors);g2.restore()}
 const tex=new THREE.CanvasTexture(cv);tex.anisotropy=Math.min(8,ren.capabilities.getMaxAnisotropy());
 group.add(new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map:tex})));
 // Umland: eine weite Wiese knapp unter dem tiefsten Punkt, damit der Platz nicht in der Luft hängt
 let lo=Infinity;for(let i=0;i<q.count;i++)lo=Math.min(lo,q.getY(i));
 // Küstenplatz: statt der Wiese das Meer auf Meereshöhe
 const sea=c.data?.meer!=null,land=new THREE.Mesh(new THREE.PlaneGeometry(9000,9000).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({color:sea?0x2a6d93:THEME.colors.rough}));
 land.position.set(x0+W/2,sea?c.data.meer:lo-.8,z0+D/2);group.add(land);
 const H=(x,z)=>heightAt(holes,x,z)??c.terrain?.(x,z)??0;
 // Bäume und Büsche: einfache Formen, eine Instanz-Gruppe je Form
 const d=c.data||{},o=new THREE.Object3D(),col=new THREE.Color();
 const inst=(g,color,n)=>{const m=new THREE.InstancedMesh(g,new THREE.MeshLambertMaterial({color}),Math.max(1,n));m.count=0;group.add(m);return m};
 const trees=d.trees||[],dec=trees.filter(t=>!t[4]),con=trees.filter(t=>t[4]),bush=d.bushes||[];
 const trunk=inst(new THREE.CylinderGeometry(.25,.35,1,5).translate(0,.5,0),0x6b4a2e,trees.length);
 const crown=inst(new THREE.IcosahedronGeometry(1,0),0xffffff,dec.length),cone=inst(new THREE.ConeGeometry(1,1,6).translate(0,.5,0),0xffffff,con.length);
 const bm=inst(new THREE.IcosahedronGeometry(1,0),0xffffff,bush.length);
 const put=(m,x,y,z,sx,sy,sz,c)=>{o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.updateMatrix();m.setMatrixAt(m.count,o.matrix);if(c!=null)m.setColorAt(m.count,col.setHex(c).multiplyScalar(.85+((x*7.1+z*3.3)%1+1)%1*.3));m.count++};
 for(const [x,z,h,r,conifer] of trees){const y=H(x,z);put(trunk,x,y,z,1+h*.02,h*(conifer?.3:.55),1+h*.02);
  if(conifer)put(cone,x,y+h*.2,z,r,h*.85,r,0x2e6b3a);else put(crown,x,y+h*.62,z,r,h*.42,r,[0x4d8f3f,0x5f9a3a,0x3f7f38][(x*13|0)%3&3]??0x4d8f3f)}
 for(const [x,z,h,dd] of bush)put(bm,x,H(x,z)+h*.45,z,dd/2,h/2,dd/2,0x2f6f33);
 for(const m of[trunk,crown,cone,bm]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.computeBoundingSphere()}
 // Gebäude (wie im Spiel); building() hängt sie an die Szene, darum hier einsammeln
 const before=new Set(scene.children);
 for(const s of d.shapes||[])if(s.type==='gebaeude')building([],s.pts,s.geschosse??1,H,s.art,s.hoehe);
 for(const ch of[...scene.children])if(!before.has(ch)){scene.remove(ch);group.add(ch)}
 // Fahnen mit Bahnnummer
 labels=[];
 holes.forEach((h,i)=>{const p=h.pin,y=H(p.x,p.z);
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,14,6).translate(0,7,0),new THREE.MeshBasicMaterial({color:0xffffff}));pole.position.set(p.x,y,p.z);group.add(pole);
  const flag=new THREE.Mesh(new THREE.PlaneGeometry(5,3.2).translate(2.5,12.2,0),new THREE.MeshBasicMaterial({color:0xe8503a,side:THREE.DoubleSide}));flag.position.copy(pole.position);group.add(flag);
  const cvs=document.createElement('canvas');cvs.width=cvs.height=64;const x=cvs.getContext('2d');x.fillStyle='rgba(20,40,25,.85)';x.beginPath();x.arc(32,32,30,0,7);x.fill();
  x.fillStyle='#fff';x.font='bold 34px system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(String(i+1),32,34);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cvs),depthTest:false}));sp.position.set(p.x,y+24,p.z);sp.scale.setScalar(14);sp.renderOrder=5;group.add(sp);labels.push(sp);
 });
 scene.add(group);
 // Rundflug: je Bahn hinter dem Abschlag beginnen, in 55 m Höhe die Linie entlang, am Grün vorbei zur nächsten Bahn
 const P=[],L=[],hole=[];
 holes.forEach((h,i)=>{const pts=h.path,a=pts[0],b=pts[1],dx=b.x-a.x,dz=b.z-a.z,n=Math.hypot(dx,dz)||1;
  const add=(x,z,up,lx,lz)=>{P.push(new THREE.Vector3(x,H(x,z)+up,z));L.push(new THREE.Vector3(lx,H(lx,lz),lz));hole.push(i)};
  add(a.x-dx/n*70,a.z-dz/n*70,70,a.x+dx/n*60,a.z+dz/n*60);
  let s=0;const tot=pts.slice(1).reduce((t,p,k)=>t+Math.hypot(p.x-pts[k].x,p.z-pts[k].z),0);
  for(let k=1;k<pts.length;k++){const p0=pts[k-1],p1=pts[k],seg=Math.hypot(p1.x-p0.x,p1.z-p0.z);
   for(let u=k===1?40:0;u<seg;u+=60){const x=p0.x+(p1.x-p0.x)*u/seg,z=p0.z+(p1.z-p0.z)*u/seg,f=(s+u)/tot,ahead=Math.min(tot,s+u+110);
    let px=pts[pts.length-1].x,pz=pts[pts.length-1].z,acc=0;for(let j=1;j<pts.length;j++){const g=Math.hypot(pts[j].x-pts[j-1].x,pts[j].z-pts[j-1].z);if(acc+g>=ahead){const t=(ahead-acc)/g;px=pts[j-1].x+(pts[j].x-pts[j-1].x)*t;pz=pts[j-1].z+(pts[j].z-pts[j-1].z)*t;break}acc+=g}
    add(x,z,58-18*f,px,pz)}
   s+=seg}
  const g=h.pin;add(g.x+dx/n*25,g.z+dz/n*25,40,g.x,g.z);
 });
 const curve=new THREE.CatmullRomCurve3(P,false,'centripetal'),look=new THREE.CatmullRomCurve3(L,false,'centripetal');
 tour={curve,look,hole,dur:curve.getLength()/SPEED};
 const g0=holes[0].pin;Object.assign(view,{x:(x0+x1)/2,z:(z0+z1)/2,dist:Math.max(W,D)*.7,yaw:0,pitch:.95});
}

export async function startOverview(c,{onEnd}={}){
 if(ov.on||!c)return;
 if(c.prepare)await c.prepare();
 course=c;$('ovInfo').textContent='Platz wird aufgebaut …';$('ov').hidden=false;document.documentElement.classList.add('overview');
 back={screens:$('screens').hidden,onEnd,shadow:ren.shadowMap.enabled};
 $('screens').hidden=true;
 await new Promise(r=>setTimeout(r,30));
 hidden=scene.children.filter(o=>o.visible&&!o.isLight&&o.type!=='Object3D');hidden.forEach(o=>o.visible=false);
 const tb=performance.now();build(c);console.log('Platzüberflug aufgebaut in',Math.round(performance.now()-tb),'ms');
 ren.shadowMap.enabled=false;scene.fog=new THREE.Fog(theme.sky,900,2600);cam.far=4000;cam.updateProjectionMatrix();
 ov.on=true;mode='tour';paused=false;tourT=0;setMode('tour');
}
export function stopOverview(){
 if(!ov.on)return;ov.on=false;
 scene.remove(group);group.traverse(o=>{o.geometry?.dispose();if(o.material){o.material.map?.dispose();o.material.dispose()}});group=null;
 hidden.forEach(o=>o.visible=true);hidden=[];
 ren.shadowMap.enabled=back.shadow;applyTheme(theme);
 $('ov').hidden=true;document.documentElement.classList.remove('overview');
 $('screens').hidden=back.screens;back.onEnd?.();
}
function setMode(m){
 mode=m;$('ovTour').textContent=m==='tour'&&!paused?'⏸ Anhalten':'▶ Rundflug';$('ovFree').classList.toggle('on',m==='free');
 if(m==='free'){const t=tour.look.getPointAt(Math.min(1,tourT/tour.dur)),p=cam.position;
  Object.assign(view,{x:t.x,z:t.z,dist:Math.max(60,Math.hypot(p.x-t.x,p.y-t.y,p.z-t.z)),yaw:Math.atan2(p.x-t.x,p.z-t.z),pitch:Math.max(.15,Math.asin(Math.min(1,(p.y-t.y)/Math.max(1,Math.hypot(p.x-t.x,p.y-t.y,p.z-t.z)))))})}
}

// Pro Bild aus main.js
const keys=new Set();
export function overviewTick(now,dt){
 if(!ov.on)return;
 if(mode==='tour'){
  if(!paused)tourT+=dt;if(tourT>=tour.dur){tourT=0}
  const u=Math.min(1,tourT/tour.dur),p=tour.curve.getPointAt(u),l=tour.look.getPointAt(u);
  cam.position.lerp(p,1-Math.pow(.9,dt*60));cam.lookAt(l);
  const i=tour.hole[Math.min(tour.hole.length-1,Math.round(u*(tour.hole.length-1)))],h=course.holes[i];
  $('ovInfo').textContent=`${course.name} · Bahn ${i+1} · Par ${h.par} · ${Math.round(h.length??0)} m`;
 }else{
  // frei fliegen: Tasten wie in der 3D-Vorschau
  const v=(20+view.dist*.8)*dt,s=Math.sin(view.yaw),c=Math.cos(view.yaw),f=(keys.has('w')?1:0)-(keys.has('s')?1:0),r=(keys.has('d')?1:0)-(keys.has('a')?1:0);
  view.x+=(-s*f+c*r)*v;view.z+=(-c*f-s*r)*v;
  if(keys.has('q'))view.yaw+=dt*1.2;if(keys.has('e'))view.yaw-=dt*1.2;
  if(keys.has('r'))view.dist=Math.max(15,view.dist*(1-dt));if(keys.has('f'))view.dist=Math.min(1800,view.dist*(1+dt));
  const y=(course.holes.length?heightAt(course.holes,view.x,view.z):0)??0,cp=Math.cos(view.pitch);
  cam.position.set(view.x+view.dist*cp*Math.sin(view.yaw),y+view.dist*Math.sin(view.pitch),view.z+view.dist*cp*Math.cos(view.yaw));cam.lookAt(view.x,y,view.z);
  $('ovInfo').textContent=`${course.name} · frei fliegen: ziehen verschiebt, zwei Finger zoomen und drehen`;
 }
 // Nebel mit der Flughöhe weiter weg schieben, sonst wird es von oben milchig
 const hgt=mode==='free'?view.dist:120;scene.fog.near=600+hgt*1.2;scene.fog.far=scene.fog.near+2600;
 // Bahnnummern aus der Nähe kleiner
 for(const sp of labels){const dd=cam.position.distanceTo(sp.position);sp.scale.setScalar(Math.max(6,Math.min(30,dd*.05)))}
}

// Bedienung
function init(){
 if(!$('ov'))return;
 $('ovEnd').onclick=stopOverview;
 $('ovTour').onclick=()=>{if(mode!=='tour'){setMode('tour');return}paused=!paused;setMode('tour')};
 $('ovFree').onclick=()=>setMode('free');
 const el=ren.domElement,pts=new Map();let last=null;
 el.addEventListener('contextmenu',e=>{if(ov.on)e.preventDefault()});
 el.addEventListener('pointerdown',e=>{if(!ov.on)return;if(mode==='tour')setMode('free');el.setPointerCapture(e.pointerId);pts.set(e.pointerId,{x:e.clientX,y:e.clientY,b:e.button});last=null});
 el.addEventListener('pointerup',e=>{pts.delete(e.pointerId);last=null});el.addEventListener('pointercancel',e=>{pts.delete(e.pointerId);last=null});
 el.addEventListener('pointermove',e=>{
  if(!ov.on||!pts.has(e.pointerId))return;const p=pts.get(e.pointerId),dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(pts.size===1){
   if(p.b===2||e.ctrlKey){view.yaw-=dx*.005;view.pitch=Math.max(.12,Math.min(1.5,view.pitch+dy*.004))}
   else{const k=view.dist/600,s=Math.sin(view.yaw),c=Math.cos(view.yaw);view.x+=(-dx*c-dy*s)*k;view.z+=(dx*s-dy*c)*k}
  }else if(pts.size===2){
   const [a,b]=[...pts.values()],d=Math.hypot(a.x-b.x,a.y-b.y),ang=Math.atan2(b.y-a.y,b.x-a.x);
   if(last){view.dist=Math.max(15,Math.min(1800,view.dist*last.d/d));view.yaw+=ang-last.a}
   last={d,a:ang};
  }
 });
 el.addEventListener('wheel',e=>{if(!ov.on)return;e.preventDefault();if(mode==='tour')setMode('free');view.dist=Math.max(15,Math.min(1800,view.dist*Math.pow(1.001,e.deltaY)))},{passive:false});
 addEventListener('keydown',e=>{if(!ov.on)return;const k=e.key.toLowerCase();if(k==='escape')return stopOverview();if('wasdqerf'.includes(k)&&k.length===1){keys.add(k);if(mode==='tour')setMode('free')}});
 addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
}
init();
