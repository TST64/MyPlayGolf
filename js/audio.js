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
 layers={rumble:loop(brownBuf,'lowpass',260,.5),whistle:loop(noiseBuf,'bandpass',700,2.2),leaves:loop(noiseBuf,'highpass',3500,.7)};
}
// Browser erlauben Ton erst nach einer Berührung.
addEventListener('pointerdown',audio);

function env(node,vol,len,delay){const g=ac.createGain(),t=ac.currentTime+delay;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);node.connect(g).connect(ac.destination);node.start(t);node.stop(t+len)}
export function tone(from,to,len,vol,delay=0){if(!ac||S.pad)return;const o=ac.createOscillator(),t=ac.currentTime+delay;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+len);env(o,vol,len,delay)}
export function noise(freq,len,vol,delay=0){if(!ac||S.pad)return;const n=ac.createBufferSource(),f=ac.createBiquadFilter();n.buffer=noiseBuf;f.type='bandpass';f.frequency.value=freq;n.connect(f);env({connect:g=>f.connect(g),start:t=>n.start(t),stop:t=>n.stop(t)},vol,len,delay)}
// Pro Bild: Wind nach Stärke und Böe; Werte gleiten (setTargetAtTime), damit nichts knackt.
export function windSound(sec){
 if(!ac)return;if(S.pad){if(ac.state==='running')ac.suspend();return}
 const g=gust(sec),v=Math.min(1,wind.v/7),t=ac.currentTime,set=(p,x)=>p.setTargetAtTime(x,t,.25);
 set(layers.rumble.g.gain,v*(.25+.35*g));
 set(layers.whistle.g.gain,v*v*.05*g);set(layers.whistle.f.frequency,450+900*g*v);
 set(layers.leaves.g.gain,theme.space?0:v*.035*Math.max(0,g-.35));
 // Vogelzwitschern ist vorerst aus (klang unnatürlich); chirp() bleibt für einen späteren Versuch
}
function chirp(){
 const f=2200+Math.random()*1600,n=2+Math.floor(Math.random()*3);
 for(let i=0;i<n;i++){const d=i*.16+Math.random()*.04;tone(f*(1+Math.random()*.15),f*(.75+Math.random()*.2),.09,.035,d)}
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
 const n=Math.round(70*k),len=2.2+k;
 for(let i=0;i<n;i++){const t=Math.pow(Math.random(),1.6)*len;noise(1100+Math.random()*1800,.05+Math.random()*.04,(.12+Math.random()*.12)*Math.min(1,k)*(1-t/len*.7),t+.25)}
 noise(600,len,.04*k,.2);
}
