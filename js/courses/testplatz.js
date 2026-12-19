// Übungsloch: ein Loch mit Bunker, Teich und Wassergraben, von Hand gebaut.
// Reine Daten und Funktionen, kein three.js. Form des Objekts: siehe courses/index.js.
import {d} from '../util.js';

const pin={x:8,z:-135},bunker={x:-4,z:-122},pond={x:16,z:-75};

// Höhe der Spielfläche (Bunker, Teich, Graben, sanfte Hügel).
function G(x,z){
 const r=d(bunker,x,z)/6,w=d(pond,x,z)/13;
 if(r<1)return -1.2+1.65*r*r;
 if(r<1.5)return .9*(1.5-r);
 if(w<1)return -1.3*(1-w*w);
 const c=Math.abs(z+105)/2.5;
 if(c<1&&Math.abs(x)<20)return -.8*(1-c*c);
 const f=(v,a)=>{const t=Math.min(1,Math.max(0,(v-a)/12));return t*t*(3-2*t)};
 const m=Math.min(f(d(pin,x,z),13),f(d(pond,x,z),15),f(d(bunker,x,z),10),f(Math.abs(z+105),4),f(Math.hypot(x,z),5));
 return m*(1.1*Math.sin(x*.11+1)*Math.sin(z*.075)+.5*Math.sin(x*.05-z*.13)+.6);
}
// Hänge links und rechts außerhalb des Spielbereichs.
const H=(x,z)=>Math.max(0,Math.abs(x)-52)*.22*(1+.6*Math.sin(z*.07+x*.09));

export default {
 id:'testplatz',
 name:'Übungsloch',
 description:'Ein Loch, Par 3, 135 m. Teich, Bunker und ein Wassergraben vor dem Grün.',
 seed:1,
 ground:{x:0,z:-90,width:200,depth:300},
 holes:[{tee:{x:0,z:0},pin,par:3}],

 height:(x,z)=>H(x,z)+G(x,z),

 surface(x,z){
  if(Math.abs(z+105)<2.5&&Math.abs(x)<20)return'water';
  if(d(pond,x,z)<13)return'water';
  if(d(bunker,x,z)<6)return'sand';
  if(d(pin,x,z)<12)return'green';
  return Math.abs(x-pin.x*Math.min(1,Math.max(0,-z/135)))<15&&z>-145&&z<6?'fairway':'rough';
 },

 // Pfahlfarbe am Wasser: Graben gelb, Teich rot
 penalty:(x,z)=>Math.abs(z+105)<3.5&&Math.abs(x)<20?'yellow':'red',

 // Außerhalb der weißen Pfähle
 isOut:(x,z)=>Math.abs(x)>50||z<-230||z>30,

 decorate(k){
  const {rng}=k,h=this.height;
  // Wald links und rechts, im Wechsel fünf Baumarten
  for(let i=0;i<170;i++){
   const side=i%2?1:-1,x=side*(24+rng()*55),z=20-rng()*220;
   k.tree(i%5,x,h(x,z),z,.6+rng()*.8);
  }
  // Büsche im Rough
  for(let i=0;i<150;i++){
   const x=(i%2?1:-1)*(18+rng()*30),z=15-rng()*200,r=.4+rng()*.6;
   if(this.surface(x,z)==='rough')k.bush(x,h(x,z),z,r,i%3);
  }
  // Teich mit Schilf und Seerosen, Wassergraben
  k.pond(11.8,pond.x,pond.z);k.channel(40,4,0,-105);
  for(let i=0;i<90;i++){const a=rng()*6.283,r=9.5+rng()*2.3;k.reed(pond.x+Math.cos(a)*r,pond.z+Math.sin(a)*r,1+rng())}
  for(let i=0;i<14;i++){const a=rng()*6.283,r=rng()*8;k.lily(pond.x+Math.cos(a)*r,pond.z+Math.sin(a)*r)}
  // Pfähle: weiß = Aus, rot = seitliches Wasser, gelb = Wasser quer
  for(let z=30;z>=-230;z-=10){k.stake('white',-50,h(-50,z),z);k.stake('white',50,h(50,z),z)}
  for(let a=0;a<6.28;a+=.52){const x=pond.x+Math.cos(a)*13.5,z=pond.z+Math.sin(a)*13.5;k.stake('red',x,h(x,z),z)}
  for(let x=-20;x<=20;x+=8){k.stake('yellow',x,h(x,-101.8),-101.8);k.stake('yellow',x,h(x,-108.2),-108.2)}
  // Berge am Horizont
  for(let i=0;i<9;i++)k.mountain(-160+i*40,-260,30+rng()*25,25+rng()*30);
 },
};
