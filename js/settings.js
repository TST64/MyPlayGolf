// Einstellungen, die auf diesem Gerät gespeichert bleiben (localStorage): Weite des Drivers und des Putters
// bei voller Kraft auf der Erde. Gilt dort, wo gerechnet wird, also am Bildschirm bzw. beim Alleinspielen.
// Die übrigen Schläger folgen dem Driver mit festen Abständen (bei 192 m: Eisen 4 161 m, Eisen 7 129 m … Sand Wedge 77 m).
import {CLUBS,PUTTER} from './clubs.js';
import {calibrate} from './physics.js';

const KEY='golfSettings';
export const DEFAULTS={driver:192,putter:30};
// Wirkung der Schlagfläche (Slice/Draw): 0 aus, .5 leicht, 1 normal, 1.5 stark
export const FACE_LEVELS=[0,.5,1,1.5];
export const LIMITS={driver:[100,350],putter:[3,60]};
export const settings={...DEFAULTS};
// v2: Putter-Standard von 20 auf 30 m; wer den alten Standard gespeichert hatte, bekommt den neuen
// v3: Driver-Standard von 220 auf 192 m (alle Schläger gut 13 % kürzer, näher an der Wirklichkeit)
try{const s=JSON.parse(localStorage[KEY]||'{}');if(!s.v&&s.putter===20)s.putter=30;if((s.v??0)<3&&s.driver===220)s.driver=192;Object.assign(settings,s,{v:3})}catch(e){}
if(!FACE_LEVELS.includes(settings.face))settings.face=1;
// Max-Score: höchstens so viele Schläge über Par je Bahn (0 = aus, 99 = Doppel-Par). Wer ihn erreicht, nimmt auf.
export const MAX_SCORES=[0,2,3,4,99];
if(!MAX_SCORES.includes(settings.maxScore))settings.maxScore=3;
export const maxScoreFor=par=>!settings.maxScore?0:settings.maxScore===99?2*par:par+settings.maxScore;

const clamp=(k,v)=>Math.min(LIMITS[k][1],Math.max(LIMITS[k][0],+v||DEFAULTS[k]));
export const RATIO={'Driver':1,'Eisen 4':.84,'Holz 5':.81,'Eisen 5':.77,'Eisen 6':.72,'Eisen 7':.67,'Eisen 8':.62,'Eisen 9':.57,'Pitching Wedge':.51,'Sand Wedge':.4};
export function apply(){calibrate(CLUBS.map(c=>[c,c===CLUBS[PUTTER]?settings.putter:settings.driver*(RATIO[c[0]]??1)]))}
export function save(next){
 for(const k in DEFAULTS)if(k in next)settings[k]=clamp(k,next[k]);
 if('face' in next&&FACE_LEVELS.includes(+next.face))settings.face=+next.face;
 if('maxScore' in next&&MAX_SCORES.includes(+next.maxScore))settings.maxScore=+next.maxScore;
 try{localStorage[KEY]=JSON.stringify(settings)}catch(e){}
 apply();
}
apply();
