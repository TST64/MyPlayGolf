// Baut die Welt für ein Loch eines Platzes auf und räumt beim Wechsel die alte weg.
import {seeded} from '../util.js';
import {scene,applyTheme} from '../scene.js';
import {course,hole,theme,loadCourse} from '../courses/index.js';
import {setSuit} from '../golfer.js';
import {buildTerrain} from './terrain.js';
import {buildScenery} from './scenery.js';
import {buildContours} from './contours.js';

let built=[],builtKey=null;
export let worldGen=0; // zählt jeden Neubau der Welt (Minimap macht dann ein neues Foto)

export function buildWorld(id,i=0,force=false){
 if(!force&&id+'#'+i===builtKey)return;
 for(const o of built){scene.remove(o);o.traverse(m=>{if(m.geometry)m.geometry.dispose();if(m.material)m.material.dispose()})}
 loadCourse(id,i);
 applyTheme(theme);setSuit(theme.suit);
 const before=new Set(scene.children),rng=seeded(course.seed+i*101);
 buildTerrain(hole,theme,rng);buildScenery(hole,theme,rng);buildContours(hole);
 built=scene.children.filter(o=>!before.has(o));builtKey=id+'#'+i;worldGen++;
}
