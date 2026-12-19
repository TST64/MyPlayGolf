// Geräusche per Web Audio: Windrauschen, Schlag, Aufprall, Platsch, Jubel.
// Auf dem Schläger-Handy (S.pad) bleibt es still.
import {S} from './state.js';
import {wind} from './wind.js';

let ac=null,windGain,noiseBuf;
function audio(){
 const C=window.AudioContext||window.webkitAudioContext;if(!C||S.pad)return;
 if(ac)return ac.resume();
 ac=new C();noiseBuf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);
 const data=noiseBuf.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
 windGain=ac.createGain();windGain.gain.value=0;windGain.connect(ac.destination);
 const src=ac.createBufferSource(),f=ac.createBiquadFilter();src.buffer=noiseBuf;src.loop=true;f.frequency.value=400;src.connect(f).connect(windGain);src.start();
}
// Browser erlauben Ton erst nach einer Berührung.
addEventListener('pointerdown',audio);

function env(node,vol,len,delay){const g=ac.createGain(),t=ac.currentTime+delay;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);node.connect(g).connect(ac.destination);node.start(t);node.stop(t+len)}
export function tone(from,to,len,vol,delay=0){if(!ac||S.pad)return;const o=ac.createOscillator(),t=ac.currentTime+delay;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+len);env(o,vol,len,delay)}
export function noise(freq,len,vol,delay=0){if(!ac||S.pad)return;const n=ac.createBufferSource(),f=ac.createBiquadFilter();n.buffer=noiseBuf;f.type='bandpass';f.frequency.value=freq;n.connect(f);env({connect:g=>f.connect(g),start:t=>n.start(t),stop:t=>n.stop(t)},vol,len,delay)}
// Pro Bild: Lautstärke des Windrauschens.
export function windSound(sec){if(!ac)return;if(S.pad){if(ac.state==='running')ac.suspend();return}windGain.gain.value=wind.v*.03*(1+.4*Math.sin(sec*.9))}
