// Bildraten-Anzeige unten in der Mitte des 3D-Bilds zum Prüfen, wie flüssig ein Gerät das Spiel zeichnet (Menü → Einstellungen: Anzeige,
// oder ?fps=1 in der Adresse). Zeigt Bilder pro Sekunde, Zeit je Bild, Dreiecke und Zeichenaufrufe des letzten Bilds.
// Solange sie an ist, wird immer mit voller Bildrate gezeichnet (das Stromsparen bei ruhendem Ball ist aus),
// sonst sähe man im Stillstand nur die gedrosselten 30 Bilder.
import {$} from './util.js';

const KEY='golfFps';
export const fps={on:(()=>{try{return localStorage[KEY]==='1'||new URLSearchParams(location.search).has('fps')}catch(e){return false}})()};
let frames=0,since=0,worst=0,last=0;

export function setFps(on){fps.on=on;try{localStorage[KEY]=on?'1':'0'}catch(e){}show()}
function show(){const el=$('fps');if(el){el.hidden=!fps.on;if(!fps.on)el.textContent=''}}

// nach jedem gezeichneten Bild aufrufen
export function frameDone(ren,now){
 if(!fps.on)return;
 if(last)worst=Math.max(worst,now-last);last=now;frames++;
 if(now-since<1000)return;
 const r=ren.info.render,f=frames*1000/(now-since);
 $('fps').textContent=`${Math.round(f)} B/s · ${(1000/f).toFixed(0)} ms (max ${worst.toFixed(0)})\n${Math.round(r.triangles/1000)}k Dreiecke · ${r.calls} Aufrufe`;
 $('fps').style.color=f>=50?'#9f9':f>=28?'#ffd866':'#ff8a7a';
 frames=0;since=now;worst=0;
}
show();
