// Golfer-Figur mit Schlägerkopf, Bag und allen Animationen (Schwung, Schlägerwechsel, Leerlauf).
import * as THREE from 'three';
import {scene,mesh} from './scene.js';
import {S,R} from './state.js';

// Die Figur ist in eigenen Einheiten gebaut (gut 3,4 m hoch) und wird auf echte Größe gebracht (etwa 1,80 m).
export const GOLFER_SCALE=.52;
export const golfer=new THREE.Group();const arms=new THREE.Group();scene.add(golfer);golfer.scale.setScalar(GOLFER_SCALE);
function part(g,c,x,y,z,parent=golfer){const m=mesh(g,c,x,y,z);parent.add(m);return m}
const box=(x,y,z)=>new THREE.BoxGeometry(x,y,z);
const V=(x,y,z)=>new THREE.Vector3(x,y,z),SKIN=0xe8b48c,SHIRT=0x4aa3d8,PANTS=0x34405a;
function ball3(c,x,y,z,r,par=golfer){return part(new THREE.SphereGeometry(r,20,14),c,x,y,z,par)}
function limb(a,b,r1,r2,c,par=golfer){
 const dir=b.clone().sub(a),m=part(new THREE.CylinderGeometry(r2,r1,dir.length(),18),c,0,0,0,par);
 m.position.copy(a).addScaledVector(dir,.5);m.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());
 ball3(c,a.x,a.y,a.z,r1,par);ball3(c,b.x,b.y,b.z,r2,par);return m}

// Beine
const legs=[],knees=[];
for(const z of[-.32,.32]){
 const leg=new THREE.Group(),knee=new THREE.Group();leg.position.set(-1.4,1.45,z*.8);knee.position.set(.08,-.65,z*.15);
 golfer.add(leg);leg.add(knee);legs.push(leg);knees.push(knee);
 limb(V(0,0,0),V(.08,-.65,z*.15),.23,.18,PANTS,leg);limb(V(0,0,0),V(-.08,-.63,z*.1),.18,.13,PANTS,knee);
 ball3(0xf4f4f4,.08,-.69,z*.1,.17,knee).scale.set(1.8,.75,1.1);
}
// Rumpf, Gürtel, Hals, Kopf mit Kappe
limb(V(-1.4,1.45,0),V(-1.3,2.45,0),.34,.47,SHIRT);
part(new THREE.CylinderGeometry(.36,.36,.14,24),0x222222,-1.39,1.52,0);
limb(V(-1.3,2.6,0),V(-1.26,2.85,0),.16,.15,SKIN);
const noggin=new THREE.Group();noggin.position.set(-1.25,3.12,0);golfer.add(noggin);
ball3(SKIN,0,0,0,.34,noggin);ball3(0x3a2a20,-.08,.06,0,.34,noggin);
ball3(SKIN,.34,-.02,0,.075,noggin);
for(const z of[-.13,.13]){ball3(0x222222,.31,.08,z,.04,noggin);ball3(SKIN,0,0,z*2.6,.08,noggin)}
limb(V(.31,-.11,-.14),V(.31,-.11,.14),.04,.04,0x3a2a20,noggin);
const cap=ball3(0xffffff,-.02,.2,0,.33,noggin);cap.scale.set(1.05,.6,1.05);
const brim=part(new THREE.CylinderGeometry(.22,.22,.04,20),0xffffff,.3,.23,0,noggin);
// Arme
arms.position.set(-1.15,2.4,0);golfer.add(arms);
const shoulders=[],elbows=[];
for(const z of[-1,1]){
 const sh=new THREE.Group(),el=new THREE.Group();sh.position.set(0,0,z*.46);el.position.set(.26,-.42,-z*.12);
 arms.add(sh);sh.add(el);shoulders.push(sh);elbows.push(el);
 limb(V(0,0,0),el.position.clone(),.17,.12,SHIRT,sh);
 const ha=V(.34,-.4,-z*.34);limb(V(0,0,0),ha,.11,.08,SKIN,el);ball3(z<0?0xffffff:SKIN,ha.x,ha.y,ha.z,.11,el);
}
// Schläger: Schaft und drei Köpfe (Eisen, Holz, Putter)
limb(V(.29,-.3,-.34),V(.92,-1.76,-.34),.045,.028,0xcccccc,elbows[1]);
const head=new THREE.Group();head.position.set(.92,-1.76,-.34);elbows[1].add(head);
const sh2=new THREE.Shape();sh2.moveTo(0,-.02);sh2.lineTo(.34,-.05);sh2.quadraticCurveTo(.46,.06,.36,.2);sh2.lineTo(0,.09);
const iron=part(new THREE.ExtrudeGeometry(sh2,{depth:.06,bevelThickness:.015,bevelSize:.015,bevelSegments:2}),0xc9ced6,0,0,0,head);
const wood=new THREE.Group();head.add(wood);
part(new THREE.SphereGeometry(1,24,16),0x8b1e1e,.18,.04,.06,wood).scale.set(.24,.14,.2);
part(box(.34,.17,.03),0xd9dde2,.18,.03,-.12,wood);
const putterHead=new THREE.Group();head.add(putterHead);
part(box(.46,.11,.15),0xaab0b8,.14,0,0,putterHead);part(box(.03,.02,.16),0x222222,.14,.065,0,putterHead);
// Bag
const bag=new THREE.Group();bag.position.set(-1.95,2,0);bag.rotation.x=.35;golfer.add(bag);
part(new THREE.CylinderGeometry(.3,.24,1.7,12),0x1f5fa8,0,0,0,bag);
part(new THREE.CylinderGeometry(.33,.33,.15,12),0xffffff,0,.85,0,bag);
for(let i=0;i<5;i++){const x=(i%2-.5)*.2,z=(i-2)*.1;part(box(.05,.8,.05),0xcccccc,x,1.2,z,bag);part(box(.14,.16,.22),i<2?0x8b1e1e:0x555555,x,1.65,z,bag)}
// Alles außer den Beinen hängt am Oberkörper, damit er sich drehen kann.
const torso=new THREE.Group();torso.position.set(-1.4,1.45,0);golfer.add(torso);golfer.updateMatrixWorld(true);
for(const o of golfer.children.filter(o=>o!==torso&&!legs.includes(o)))torso.attach(o);
torso.position.x=-1.65;legs.forEach(l=>l.position.x-=.15);

// Materialien nach Farbe sammeln: Hemd (Spielerfarbe), Hose, Haut (für den Raumanzug umfärben)
const mats=c=>{const a=[];golfer.traverse(o=>{if(o.isMesh&&o.material.color.getHex()===c)a.push(o.material)});return a};
const shirt=mats(SHIRT),pants=mats(PANTS),skin=mats(SKIN);

// Raumanzug für den Mond: Helm mit goldenem Visier, Lebenserhaltung auf dem Rücken, weißer Anzug.
// Die Spielerfarbe steckt dann im Brustring und im Streifen auf dem Rucksack.
const suit=new THREE.Group();suit.visible=false;torso.add(suit);
const helmet=new THREE.Group();helmet.visible=false;noggin.add(helmet);
helmet.add(mesh(new THREE.SphereGeometry(.52,22,16),0xeef0f3,0,.02,0));
helmet.add(mesh(new THREE.SphereGeometry(.535,22,16,Math.PI-.95,1.9,.8,1.05),0xd4a017,0,.02,0));
helmet.children[1].material.emissive.setHex(0x3a2a00);
helmet.add(mesh(new THREE.TorusGeometry(.4,.06,8,24),0xb8bcc4,0,-.4,0));helmet.children[2].rotation.x=Math.PI/2;
suit.add(mesh(box(.34,.9,.72),0xdfe2e6,-.62,.55,0));
const stripe=mesh(box(.36,.14,.74),SHIRT,-.62,.8,0),band=mesh(new THREE.CylinderGeometry(.5,.5,.13,22),SHIRT,.03,.72,0);
band.rotation.z=-.1;suit.add(stripe,band);
let color=SHIRT,suited=false;
export function setShirt(c){color=c;for(const m of shirt)m.color.setHex(suited?0xeef0f3:c);stripe.material.color.setHex(c);band.material.color.setHex(c)}
export function setSuit(on){
 suited=!!on;suit.visible=helmet.visible=suited;cap.visible=brim.visible=!suited;
 for(const m of pants)m.color.setHex(suited?0xd3d6db:PANTS);
 for(const m of skin)m.color.setHex(suited?0xf2f3f5:SKIN);
 setShirt(color);
}

// Schlägerkopf passend zum Schläger (Index in CLUBS) zeigen; loft in Grad.
export function dress(i,loft){iron.visible=i>1&&i<10;wood.visible=i<2;putterHead.visible=i==10;wood.scale.setScalar(i==0?1.25:1);iron.rotation.x=loft*Math.PI/260}

let baseY=0,swing=0,lastNow=0;
// Pro Bild aufrufen: stellt den Golfer an den Ball b und animiert ihn.
export function updateGolfer(now,sec,b){
 if(!S.flying&&!S.roundOver){golfer.position.set(b.x,b.y-R,b.z);baseY=b.y-R;golfer.rotation.y=-S.aim}
 const t=now-S.swingAt,p=S.swingPow;let aimS=0,k=.08;
 if(S.holding){aimS=-S.charge;k=.14}
 else if(t<180){aimS=-p+p*(t/180)**2;k=1}
 else if(t<600){aimS=p*Math.sin((t-180)/420*Math.PI/2);k=1}
 else if(t<1800){aimS=p;k=1}
 const f=Math.min(3,Math.max(.1,(now-lastNow)/16.7||1));lastNow=now;
 swing+=(aimS-swing)*(1-Math.pow(1-k,f));
 arms.rotation.x=swing*2.1;
 noggin.rotation.set(0,0,0);
 for(const g of[...shoulders,...elbows,...legs,...knees])g.rotation.z=0;
 arms.rotation.z=.22;torso.rotation.set(0,swing*.95+Math.sin(sec*.7)*.03,-.22+Math.sin(sec*1.7)*.012);torso.position.z=-swing*.18;
 noggin.rotation.y=-torso.rotation.y*(swing>0?.2:.85);knees[1].rotation.z=-Math.max(0,swing)*.6;
 let drop=0;const [,shR]=shoulders,[elL,elR]=elbows,ch=(now-S.changeAt)/1600;
 elL.rotation.z=elR.rotation.z=Math.min(1.1,Math.max(0,Math.abs(arms.rotation.x)-1.1));
 // Schlägerwechsel: zum Bag greifen
 if(ch<1&&!S.holding){const k=Math.min(1,Math.sin(Math.PI*ch)*1.5);shR.rotation.z=2.3*k;elR.rotation.z=1.6*k;noggin.rotation.y=-.9*k;torso.rotation.y=-.35*k}
 // Leerlauf: alle 6 s eine andere kleine Geste
 else if(!S.holding&&!S.flying&&now-S.swingAt>1600){
  const phase=Math.floor(sec/6)%6,e=Math.min(1,Math.sin(Math.PI*(sec%6)/6)*2);
  if(phase===1){noggin.rotation.y=1.4*e;elL.rotation.z=.5*e}
  if(phase===2){arms.rotation.x=Math.sin(sec*5)*.16*e;elL.rotation.z=elR.rotation.z=.15*e}
  if(phase===3){shR.rotation.z=.7*e;elR.rotation.z=2.1*e;noggin.rotation.z=.15*e}
  if(phase===4){knees[1].rotation.z=-Math.max(0,Math.sin(sec*8))*.3*e;noggin.rotation.y=-.5*e}
  if(phase===5){const q=1.15*e;legs.forEach(g=>g.rotation.z=q);knees.forEach(g=>g.rotation.z=-2*q);drop=1.28*(1-Math.cos(q));shR.rotation.z=.9*e;elR.rotation.z=.7*e;elL.rotation.z=.8*e}
 }
 golfer.position.y=baseY-drop*GOLFER_SCALE;
}
