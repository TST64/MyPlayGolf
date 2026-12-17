// Testplatz: ein Loch mit Bunker, Teich und Wassergraben.
// Reine Daten und Funktionen, kein three.js: Gelände, Untergrund und Grenzen.
import {d} from '../util.js';

export const hole={x:8,z:-135},bunker={x:-4,z:-122},pond={x:16,z:-75};

// Höhe der Spielfläche (Bunker, Teich, Graben, sanfte Hügel).
export function G(x,z){
 const r=d(bunker,x,z)/6,w=d(pond,x,z)/13;
 if(r<1)return -1.2+1.65*r*r;
 if(r<1.5)return .9*(1.5-r);
 if(w<1)return -1.3*(1-w*w);
 const c=Math.abs(z+105)/2.5;
 if(c<1&&Math.abs(x)<20)return -.8*(1-c*c);
 const f=(v,a)=>{const t=Math.min(1,Math.max(0,(v-a)/12));return t*t*(3-2*t)};
 const m=Math.min(f(d(hole,x,z),13),f(d(pond,x,z),15),f(d(bunker,x,z),10),f(Math.abs(z+105),4),f(Math.hypot(x,z),5));
 return m*(1.1*Math.sin(x*.11+1)*Math.sin(z*.075)+.5*Math.sin(x*.05-z*.13)+.6);
}

// Zusätzliche Höhe der Hänge links und rechts außerhalb des Spielbereichs.
export const H=(x,z)=>Math.max(0,Math.abs(x)-52)*.22*(1+.6*Math.sin(z*.07+x*.09));

export function surface(x,z){
 if(Math.abs(z+105)<2.5&&Math.abs(x)<20)return'water';
 if(d(pond,x,z)<13)return'water';
 if(d(bunker,x,z)<6)return'sand';
 if(d(hole,x,z)<12)return'green';
 return Math.abs(x-hole.x*Math.min(1,Math.max(0,-z/135)))<15&&z>-145&&z<6?'fairway':'rough';
}

export const colors={water:0x5b6b45,sand:0xe8d28a,green:0x8fe06a,fairway:0x62b84a,rough:0x3f8a3c};

// Außerhalb der weißen Pfähle: Aus.
export const isOut=(x,z)=>Math.abs(x)>50||z<-230||z>30;
