// Geräusche per Web Audio: Windrauschen, Schlag, Aufprall, Platsch, Jubel.
// Auf dem Schläger-Handy (S.pad) bleibt es still.
import {S} from './state.js';
import {wind,gust} from './wind.js';
import {theme} from './courses/index.js';

// Wind aus drei Schichten, alle aus Rauschen: tiefes Brausen (braunes Rauschen), ein Säuseln, dessen Tonhöhe mit
// der Böe wandert, und Blätterrascheln (hell, nur bei kräftigen Böen). Dazu ab und zu ein Vogel. Auf dem Mond still.
let ac=null,noiseBuf,brownBuf,layers=null,nextBird=0;
function audio(){
 const C=window.AudioContext||window.webkitAudioContext;if(!C||S.pad)return;
 if(ac)return ac.resume();
 ac=new C();const n=ac.sampleRate*4;
 noiseBuf=ac.createBuffer(1,n,ac.sampleRate);brownBuf=ac.createBuffer(1,n,ac.sampleRate);
 const w=noiseBuf.getChannelData(0),b=brownBuf.getChannelData(0);let last=0;
 for(let i=0;i<n;i++){w[i]=Math.random()*2-1;last=(last+.02*w[i])/1.02;b[i]=last*3.5}
 const loop=(buf,type,freq,q)=>{const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
  s.buffer=buf;s.loop=true;s.loopStart=Math.random();f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.value=0;
  s.connect(f).connect(g).connect(ac.destination);s.start();return{f,g}};
 layers={rumble:loop(brownBuf,'lowpass',260,.5),whistle:loop(noiseBuf,'bandpass',700,2.2),leaves:loop(noiseBuf,'highpass',3500,.7),
  rocket:loop(brownBuf,'lowpass',420,.7),roar:loop(noiseBuf,'bandpass',900,.9),hiss:loop(noiseBuf,'highpass',2800,.8)};
 loadSounds();
}

// Aufgenommene Geräusche aus sounds/ (siehe sounds/LIESMICH.md). Fehlt eine Datei, bleibt das erzeugte Geräusch.
// Varianten name-1.mp3, name-2.mp3 … werden zufällig gewählt.
const FILES={enten:1,'treffer-driver':1,'treffer-eisen':1,'treffer-wedge':1,'treffer-putter':1,loch:1,'applaus-klein':1,pferd:1,natur:1};
const buf={};let ambience=null;
async function loadSounds(){
 for(const [name,n] of Object.entries(FILES))for(let i=0;i<n;i++){
  const file=n>1?`${name}-${i+1}`:name;
  fetch(new URL(`../sounds/${file}.mp3`,import.meta.url)).then(r=>r.ok?r.arrayBuffer():null).then(a=>a&&ac.decodeAudioData(a))
   .then(b=>{if(!b)return;(buf[name]??=[]).push(b);if(name==='natur')startAmbience()}).catch(()=>{});
 }
}
export const hasSound=name=>!!buf[name]?.length;
// Aufnahme abspielen: vol 0 … 1, delay in s, rate = Tonhöhe/Tempo (1 = original). Liefert false, wenn es sie nicht gibt.
export function sound(name,vol=1,delay=0,rate=1){
 if(!ac||S.pad||!buf[name]?.length)return false;
 const s=ac.createBufferSource(),g=ac.createGain();s.buffer=buf[name][Math.floor(Math.random()*buf[name].length)];s.playbackRate.value=rate;
 g.gain.value=vol;s.connect(g).connect(ac.destination);s.start(ac.currentTime+delay);return true;
}
// Naturgeräusche als leise Schleife im Hintergrund (auf der Erde)
function startAmbience(){
 if(ambience||!buf.natur)return;
 const s=ac.createBufferSource(),g=ac.createGain();s.buffer=buf.natur[0];s.loop=true;s.loopStart=.05;s.loopEnd=Math.min(50,s.buffer.duration);
 g.gain.value=0;s.connect(g).connect(ac.destination);s.start();ambience=g;
}
// Browser erlauben Ton erst nach einer Berührung.
addEventListener('pointerdown',audio);

function env(node,vol,len,delay){const g=ac.createGain(),t=ac.currentTime+delay;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);node.connect(g).connect(ac.destination);node.start(t);node.stop(t+len)}
export function tone(from,to,len,vol,delay=0){if(!ac||S.pad)return;const o=ac.createOscillator(),t=ac.currentTime+delay;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+len);env(o,vol,len,delay)}
export function noise(freq,len,vol,delay=0){if(!ac||S.pad)return;const n=ac.createBufferSource(),f=ac.createBiquadFilter();n.buffer=noiseBuf;f.type='bandpass';f.frequency.value=freq;n.connect(f);env({connect:g=>f.connect(g),start:t=>n.start(t),stop:t=>n.stop(t)},vol,len,delay)}
// Pro Bild: Wind nach Stärke und Böe; Werte gleiten (setTargetAtTime), damit nichts knackt.
// Mondlandung: kein Wind, keine Natur (im All ist es still), nur die Rakete beim Zünden (tiefes Dröhnen und Fauchen)
// und das Zischen der Steuerdüsen; man hört es durch den Anzug. off: nach dem Spielmodus alles aus.
export function spaceSound(thrust,rcs,off=false){
 if(!ac||!layers)return;const t=ac.currentTime,set=(p,x,k=.06)=>p.setTargetAtTime(x,t,k);
 for(const l of['rumble','whistle','leaves'])set(layers[l].g.gain,0,.15);if(ambience)set(ambience.gain,0,.15);
 const fl=off?0:thrust*(.85+.15*Math.random());
 set(layers.rocket.g.gain,fl*.55);set(layers.roar.g.gain,fl*.09);set(layers.roar.f.frequency,700+300*fl);set(layers.hiss.g.gain,off?0:rcs*.08,.03);
}
// Mondbuggy: Elektromotor (Summen, steigt mit dem Tempo) und Rumpeln der Räder, nur am Boden; kein Wind.
export function buggySound(v,gas,off=false,air=false){
 if(!ac||!layers)return;const t=ac.currentTime,set=(p,x,k=.08)=>p.setTargetAtTime(x,t,k);
 for(const l of['rumble','whistle','leaves'])set(layers[l].g.gain,0,.15);if(ambience)set(ambience.gain,0,.15);
 set(layers.roar.g.gain,off?0:.015+.035*gas+Math.min(.03,v*.0015));set(layers.roar.f.frequency,220+v*32);
 set(layers.rocket.g.gain,off||air?0:Math.min(.22,v*.012));set(layers.hiss.g.gain,0);
}
export function windSound(sec){
 if(!ac)return;if(S.pad){if(ac.state==='running')ac.suspend();return}
 const g=gust(sec),v=Math.min(1,wind.v/7),t=ac.currentTime,set=(p,x)=>p.setTargetAtTime(x,t,.25);
 // Mit Naturgeräuschen im Hintergrund ist der erzeugte Wind leiser (er klang zu künstlich)
 const wk=(ambience?.45:1)*.6; // insgesamt 40 % leiser als ursprünglich
 if(ambience)set(ambience.gain,theme.space?0:.32);
 set(layers.rumble.g.gain,wk*v*(.25+.35*g));
 for(const l of['rocket','roar','hiss'])set(layers[l].g.gain,0);
 set(layers.whistle.g.gain,wk*v*v*.05*g);set(layers.whistle.f.frequency,450+900*g*v);
 set(layers.leaves.g.gain,theme.space?0:v*.035*Math.max(0,g-.35));
 // Vogelzwitschern ist vorerst aus (klang unnatürlich); chirp() bleibt für einen späteren Versuch
}
function chirp(){
 const f=2200+Math.random()*1600,n=2+Math.floor(Math.random()*3);
 for(let i=0;i<n;i++){const d=i*.16+Math.random()*.04;tone(f*(1+Math.random()*.15),f*(.75+Math.random()*.2),.09,.035,d)}
}

// Enten schnattern: Aufnahme sounds/enten.mp3, sonst erzeugt (näselnde „Quak“-Laute, durcheinander)
export function quack(n=6){
 if(!ac||S.pad)return;
 if(sound('enten',.7))return;
 const cnt=Math.min(14,4+n);
 for(let i=0;i<cnt;i++){const t=ac.currentTime+i*.12+Math.random()*.08,o=ac.createOscillator(),f=ac.createBiquadFilter(),g=ac.createGain(),p=420+Math.random()*160;
  o.type='sawtooth';o.frequency.setValueAtTime(p,t);o.frequency.exponentialRampToValueAtTime(p*.7,t+.13);f.type='bandpass';f.frequency.value=1100;f.Q.value=3;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.12,t+.015);g.gain.exponentialRampToValueAtTime(.001,t+.15);o.connect(f).connect(g).connect(ac.destination);o.start(t);o.stop(t+.16)}
}
// „Damenhafte“ Melodie für den nicht erreichten Damenabschlag: ein kleines Spieluhr-Walzerchen
export function ladyTune(){
 if(!ac||S.pad)return;
 const N={C5:523,E5:659,G5:784,A5:880,C6:1047,B5:988,D6:1175,F5:698};
 const seq=[['C5',.0],['E5',.18],['G5',.36],['C6',.6],['B5',.84],['A5',1.02],['G5',1.26],['E5',1.5],['F5',1.68],['D6',1.86],['C6',2.2]];
 for(const [n,t] of seq)tone(N[n],N[n]*.995,.32,.16,t);
}

// Applaus: viele kurze Klatscher (gefiltertes Rauschen), erst dicht, dann abebbend. k = Stärke (1 = Par)
export function applause(k=1){
 if(!ac||S.pad)return;
 // Aufnahme: Par normal, Birdie und besser lauter und zweimal leicht versetzt (mehr Leute)
 if(sound('applaus-klein',Math.min(1,.6+.25*k),.25)){if(k>1.1)sound('applaus-klein',.5*(k-1),.9,1.05);return}
 const n=Math.round(70*k),len=2.2+k;
 for(let i=0;i<n;i++){const t=Math.pow(Math.random(),1.6)*len;noise(1100+Math.random()*1800,.05+Math.random()*.04,(.12+Math.random()*.12)*Math.min(1,k)*(1-t/len*.7),t+.25)}
 noise(600,len,.04*k,.2);
}
