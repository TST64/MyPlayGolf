// Astronaut für die Mondlandung (lander.js) und als Fahrer im Mondbuggy (buggy.js).
import * as THREE from 'three';
import {mesh} from '../scene.js';

// Liefert die Figur und ihre Gelenke; astro ist noch nicht in der Szene.
export function makeAstronaut(){
 // ---------- Astronaut mit Golfbag-Rakete ----------
 // Rundlicher Astronaut im gepolsterten Anzug, großer Helm mit Goldvisier (dahinter Gesicht mit Schnurrbart),
 // Gelenke an Schultern, Ellbogen, Hüften und Knien für die Bewegungen (siehe animate). Blick nach -x, Rücken +x,
 // rechte Körperseite -z. Das Golfbag auf dem Rücken ist die Rakete, die Hände halten die Griffe daran.
 const astro=new THREE.Group();
 const body=new THREE.Group();astro.add(body);                       // federt und geht in die Knie
 const P=(geo,c,x,y,z,par=body,o)=>{const m=mesh(geo,c,x,y,z);if(o)Object.assign(m.material,o);par.add(m);return m};
 const SUIT=0xf1f2f4,PAD=0xc9cdd4,GLOVE=0x8d97a6,BOOT=0x5c6068,BALL=new THREE.SphereGeometry(1,14,10);
 const blob3=(c,x,y,z,sx,sy,sz,par=body)=>{const m=P(BALL,c,x,y,z,par);m.scale.set(sx,sy,sz);return m};
 blob3(SUIT,-.04,1.12,0,.44,.46,.43);                                // Bauch
 blob3(SUIT,0,1.43,0,.38,.33,.41);                                   // Brust
 {const r=P(new THREE.TorusGeometry(.41,.05,6,20),PAD,0,1.0,0);r.rotation.x=Math.PI/2;r.scale.set(1.04,1,1)} // Gürtel-Polster
 {const r=P(new THREE.TorusGeometry(.3,.045,6,18),PAD,0,1.68,0);r.rotation.x=Math.PI/2}                        // Halsring
 P(new THREE.BoxGeometry(.1,.2,.32),0x3b5b8a,-.37,1.36,0);                                                      // Bedienteil auf der Brust
 for(const [z,c] of[[-.08,0xe8503a],[0,0xffd24a],[.08,0x7dffb0]])P(new THREE.BoxGeometry(.03,.05,.05),c,-.425,1.4,z);
 {const d=P(new THREE.CylinderGeometry(.09,.09,.02,16),0x2a5fb0,.02,1.52,.4);d.rotation.x=Math.PI/2}            // Aufnäher links
 {const d=P(new THREE.CylinderGeometry(.07,.07,.02,4),0xe8503a,.02,1.52,-.4);d.rotation.x=Math.PI/2}            // Aufnäher rechts
 // Helm: Schale mit Fensteröffnung vorn, Goldvisier halb durchsichtig, darunter das Gesicht
 const head=new THREE.Group();head.position.set(0,1.95,0);body.add(head);
 const R=.34;
 P(new THREE.SphereGeometry(R,20,14,.85,Math.PI*2-1.7),SUIT,0,0,0,head);
 P(new THREE.SphereGeometry(R,10,4,-.85,1.7,0,.55),SUIT,0,0,0,head);P(new THREE.SphereGeometry(R,10,4,-.85,1.7,2.05,Math.PI-2.05),SUIT,0,0,0,head);
 const visor=P(new THREE.SphereGeometry(R*1.01,16,10,-.85,1.7,.55,1.5),0xe8c060,0,0,0,head,{transparent:true,opacity:.3,depthWrite:false});
 visor.material.emissive.setHex(0x3a2800);visor.castShadow=false;
 blob3(0xf1c39e,-.06,-.03,0,.21,.22,.21,head);                                          // Gesicht
 for(const z of[-.075,.075]){P(new THREE.SphereGeometry(.028,8,6),0x1b1b1b,-.25,.04,z,head);P(new THREE.BoxGeometry(.02,.015,.07),0x5a3a22,-.25,.085,z,head)} // Augen, Brauen
 P(new THREE.SphereGeometry(.045,8,6),0xe5a07f,-.275,-.01,0,head);                     // Nase
 for(const s of[-1,1]){const m=blob3(0x6b4426,-.25,-.075,s*.065,.035,.03,.075,head);m.rotation.x=s*.45} // Schnurrbart, nach außen hängend
 for(const z of[-.135,.135])blob3(0xf3a7a0,-.19,0,z,.035,.03,.035,head);                  // rote Backen
 P(new THREE.BoxGeometry(.06,.05,.1),0x777b82,-.02,-.36,0,head);                          // Kinnstück
 P(new THREE.CylinderGeometry(.012,.012,.42,5),0x9aa0a8,.12,.42,-.16,head);P(new THREE.SphereGeometry(.035,8,6),0xe8503a,.12,.64,-.16,head); // Antenne
 for(const z of[-.24,.24])P(new THREE.BoxGeometry(.08,.06,.06),0x3a3d44,-.1,.2,z,head);  // Helmlampen
 // Arme: Schulter- und Ellbogengelenk, dicke Handschuhe
 const limb=(r,l,c,y,par)=>{const m=P(new THREE.CapsuleGeometry(r,l,4,8),c,0,y,0,par);return m};
 const arms=[1,-1].map(side=>{
  const sh=new THREE.Group();sh.position.set(.02,1.52,side*.44);body.add(sh);
  limb(.11,.2,SUIT,-.16,sh);blob3(PAD,0,-.33,0,.12,.07,.12,sh);
  const el=new THREE.Group();el.position.y=-.34;sh.add(el);limb(.095,.18,SUIT,-.15,el);
  blob3(GLOVE,0,-.32,0,.12,.11,.11,el);blob3(PAD,0,-.22,0,.11,.05,.11,el);
  return{sh,el,side};
 });
 // Beine: Hüfte und Knie, dicke Stiefel
 const legs=[1,-1].map(side=>{
  const hip=new THREE.Group();hip.position.set(0,.95,side*.18);body.add(hip);
  limb(.15,.26,SUIT,-.2,hip);
  const kn=new THREE.Group();kn.position.y=-.4;hip.add(kn);blob3(PAD,0,0,0,.15,.08,.15,kn);
  limb(.13,.22,SUIT,-.19,kn);
  P(new THREE.BoxGeometry(.38,.17,.26),BOOT,-.06,-.42,0,kn);P(new THREE.BoxGeometry(.4,.05,.28),0xe9eaee,-.06,-.5,0,kn);
  return{hip,kn,side};
 });
 // Golfbag als Rakete, senkrecht auf dem Rücken, mit Schlägern oben und Düse unten
 const pack=new THREE.Group();pack.position.set(.62,1.12,0);body.add(pack);
 P(new THREE.CylinderGeometry(.2,.17,1.1,12),0x1f5fa8,0,0,0,pack);
 P(new THREE.CylinderGeometry(.22,.22,.1,12),0xffffff,0,.55,0,pack);
 for(let i=0;i<4;i++){P(new THREE.BoxGeometry(.04,.4,.04),0xcccccc,(i%2-.5)*.14,.75,(i-1.5)*.08,pack);P(new THREE.BoxGeometry(.1,.1,.14),i<2?0x8b1e1e:0x555555,(i%2-.5)*.14,.97,(i-1.5)*.08,pack)}
 P(new THREE.CylinderGeometry(.12,.2,.22,12),0x55575c,0,-.66,0,pack);
 // Grundhaltung, dann die Griffe genau dorthin, wo die Hände sind
 function pose0(){for(const a of arms){a.sh.rotation.set(-a.side*.32,0,-.42);a.el.rotation.set(0,0,-1.05)}for(const l of legs){l.hip.rotation.set(0,0,0);l.kn.rotation.set(0,0,0)}}
 pose0();astro.updateMatrixWorld(true);
 for(const a of arms){const g=new THREE.Vector3(0,-.32,0);a.el.localToWorld(g);body.worldToLocal(g);const from=new THREE.Vector3(.45,g.y,g.z*.75),L=from.distanceTo(g);
  const rod=P(new THREE.CylinderGeometry(.035,.035,L,6),0x2a2c30,(from.x+g.x)/2,(from.y+g.y)/2,(from.z+g.z)/2);rod.lookAt(body.localToWorld(g.clone()));rod.rotateX(Math.PI/2)}
 const flameMat=new THREE.MeshBasicMaterial({color:0xffb347,transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending});
 const flame=new THREE.Mesh(new THREE.ConeGeometry(.17,1,10,1,true),flameMat);flame.rotation.x=Math.PI;flame.position.y=-1.25;pack.add(flame);
 const core=new THREE.Mesh(new THREE.ConeGeometry(.08,.6,8,1,true),new THREE.MeshBasicMaterial({color:0xfff6d0,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
 core.rotation.x=Math.PI;core.position.y=-1.05;pack.add(core);
 // Steuerdüsen zum Drehen: je Seite des Golfbags ein Block mit einer Düse nach vorn und einer nach hinten. Im luftleeren
 // Raum dreht nur Rückstoß: Zum Anfahren und Abbremsen der Drehung zünden zwei gegenüberliegende Düsen (links hinten und
 // rechts vorn oder umgekehrt) und blasen einen kurzen Gasstoß aus.
 const puffMat=new THREE.MeshBasicMaterial({color:0xdcecff,transparent:true,opacity:.75,depthWrite:false,blending:THREE.AdditiveBlending});
 const rcs=[];
 for(const side of[1,-1]){P(new THREE.BoxGeometry(.16,.1,.1),0x8d939c,0,.3,side*.24,pack);
  for(const dir of[1,-1]){const n=P(new THREE.CylinderGeometry(.025,.035,.06,8),0x3a3d42,dir*.1,.3,side*.24,pack);n.rotation.z=Math.PI/2;
   const m=new THREE.Mesh(new THREE.ConeGeometry(.07,.45,8,1,true),puffMat);m.rotation.z=dir*Math.PI/2;m.position.set(dir*.355,.3,side*.24);m.visible=false;pack.add(m);
   rcs.push({m,side,dir})}}
 return{astro,body,head,arms,legs,pack,flame,core,rcs,pose0};
}
