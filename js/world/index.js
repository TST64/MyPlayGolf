// Baut die Welt für einen Platz auf und räumt beim Platzwechsel die alte weg.
import {seeded} from '../util.js';
import {scene} from '../scene.js';
import {course,hole,loadCourse} from '../courses/index.js';
import {buildTerrain} from './terrain.js';
import {buildScenery} from './scenery.js';

let built=[],builtId=null;

export function buildWorld(id){
 if(id===builtId)return;
 for(const o of built){scene.remove(o);o.traverse(m=>{if(m.geometry)m.geometry.dispose();if(m.material)m.material.dispose()})}
 loadCourse(id);
 const before=new Set(scene.children),rng=seeded(course.seed);
 buildTerrain(course,rng);buildScenery(course,hole,rng);
 built=scene.children.filter(o=>!before.has(o));builtId=course.id;
}
