// Platzliste, aktiver Platz und aktives Loch.
//
// Ein Platz ist ein Objekt mit dieser Form:
//   id, name, seed            Kennung, Anzeigename, Startwert für die Zufallskulisse
//   description               ein Satz für die Platzwahl
//   theme                     optional: Aussehen und Physik (siehe THEME unten), z. B. Mond
//   holes [ ... ]             die Löcher, jedes mit:
//     tee, pin                Abschlag und Fahne als {x,z}
//     par                     Par des Lochs
//     path                    optional: Mittellinie [{x,z},…] vom Abschlag zur Fahne (Knicke bei Doglegs)
//     ground {x,z,width,depth} Größe des Bodennetzes in Metern um die Mitte (x,z)
//     height(x,z)             Bodenhöhe in Metern
//     surface(x,z)            'tee' | 'fairway' | 'rough' | 'green' | 'sand' | 'water'
//     isOut(x,z)              true außerhalb der Aus-Grenze
//     penalty(x,z)            optional: Pfahlfarbe am Wasser, 'red' (Standard) oder 'yellow'
//     steep(x,z)              optional: true an Steilhängen (Klippen), dort wird nach einem Wasserball nicht gedroppt
//     decorate(kit)           stellt Bäume, Wasser, Pfähle usw. auf (kit: siehe world/scenery.js)
//     paint(ctx,colors)       optional: malt das Bodenbild in Weltkoordinaten (Meter), statt Dreiecke einzufärben
//   prepare()                 optional: lädt Daten nach (async), bevor der Platz gebaut wird (siehe echt.js)
// Was in allen Löchern gleich ist (z. B. height bei einem Ein-Loch-Platz), darf auch direkt am Platz
// stehen; loadCourse() ergänzt die Löcher damit. Löcher mit dem Baukasten: siehe builder.js.
// Spielrichtung ist -z, Abschlag üblicherweise bei (0,0).
import testplatz from './testplatz.js';
import neunloch from './neunloch.js';
import mond from './mond.js';
import {echterPlatz} from './echt.js';
import PLAETZE from './data/plaetze.js';
import {project,pathLength} from './builder.js';

export const COURSES=[testplatz,neunloch,...PLAETZE.map(echterPlatz),mond];

// Erde: Schwerkraft, Himmel, Nebel, Sichtweite, Wind, Farben des Bodens, Golfer im Hemd.
export const THEME={
 gravity:9.81,timeScale:1,wind:true,space:false,suit:false,
 sky:0x9fd8ee,fog:[120,320],far:600,
 hemi:[0xffffff,0x4a6b3a,.75],sun:[0xfff0d0,.6],
 colors:{water:0x5b6b45,sand:0xe8d28a,green:0x8fe06a,fairway:0x62b84a,rough:0x3f8a3c,deep:0x36682c,marsh:0x4f5a2c,tee:0x86d066,path:0xc9bfa6},
};

// Live-Bindings: Importierende Module sehen immer den aktuellen Platz und das aktuelle Loch.
export let course=null,hole=null,holeIndex=0,theme=THEME;

export const TEE_HALF={w:3.5,l:4}; // Abschlagfläche: 7 m breit, 8 m lang

export function loadCourse(id,i=0){
 course=COURSES.find(c=>c.id===id)||COURSES[0];
 theme={...THEME,...course.theme,colors:{...THEME.colors,...course.theme?.colors}};
 holeIndex=Math.max(0,Math.min(course.holes.length-1,i));
 const h=course.holes[holeIndex],pick=k=>h[k]??course[k];
 const base={tee:h.tee,pin:h.pin,par:h.par??3,length:h.length,path:h.path??[h.tee,h.pin],ground:pick('ground'),height:pick('height'),
  surface:pick('surface'),isOut:pick('isOut'),penalty:pick('penalty')??(()=>'red'),steep:pick('steep'),ladyTee:h.ladyTee??null,decorate:pick('decorate'),paint:pick('paint'),obstacles:[]};
 // Abschlag: rechteckige Fläche in Richtung des ersten Wegstücks, farblich abgesetzt.
 const a=base.path[1],dx=a.x-h.tee.x,dz=a.z-h.tee.z,L=Math.hypot(dx,dz)||1,fx=dx/L,fz=dz/L;
 base.teeDir=Math.atan2(fx,-fz);
 const onTee=(x,z)=>{const px=x-h.tee.x,pz=z-h.tee.z,along=px*fx+pz*fz,across=px*-fz+pz*fx;return Math.abs(across)<TEE_HALF.w&&along>-TEE_HALF.l&&along<TEE_HALF.l};
 // Echte Plätze mit gezeichneter Abschlagfläche am Abschlag (teeArea) brauchen das Rechteck nicht.
 if(!h.teeArea){const surf=base.surface;base.surface=(x,z)=>{const s=surf.call(base,x,z);return s!=='water'&&onTee(x,z)?'tee':s};base.onTee=onTee}
 hole=base;
 return course;
}
export const holeCount=()=>course.holes.length;
export const coursePar=()=>course.holes.reduce((s,h)=>s+(h.par??3),0);

// Wohin zielt man von (x,z) aus? Liegt die Fahne in Reichweite (range = Weite des längsten erlaubten Schlägers),
// direkt auf die Fahne. Sonst auf den nächsten Knick der Mittellinie, der noch mindestens 20 m vor dem Ball liegt,
// und dahinter auf die Fahne. Bei geraden Löchern ist das immer die Fahne.
export function target(x,z,range=0){
 if(range&&Math.hypot(hole.pin.x-x,hole.pin.z-z)<=range)return hole.pin;
 const path=hole.path,s=project(path,x,z).s;
 for(let j=1;j<path.length-1;j++)if(pathLength(path.slice(0,j+1))>s+20)return path[j];
 return hole.pin;
}
