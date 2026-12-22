import * as THREE from 'three';
import {$} from './util.js';
import {Q,onChange} from './quality.js';

// Farben und Licht wie im früheren three.js r128: keine sRGB-Umrechnung,
// Lichtstärken mit PI multipliziert (r128 hat das intern getan).
THREE.ColorManagement.enabled=false;

export const scene=new THREE.Scene();scene.background=new THREE.Color(0x9fd8ee);scene.fog=new THREE.Fog(0x9fd8ee,120,320);
export const cam=new THREE.PerspectiveCamera(60,1,.1,600);
export const ren=new THREE.WebGLRenderer({antialias:Q().aa});ren.outputColorSpace=THREE.LinearSRGBColorSpace;ren.setPixelRatio(Math.min(devicePixelRatio,Q().pr));$('view').prepend(ren.domElement);
export const hemi=new THREE.HemisphereLight(0xffffff,0x4a6b3a,.75*Math.PI);scene.add(hemi);

// Sonne mit weichen, hellen Schatten. Die Schattenkamera wandert mit dem Ball (followSun),
// damit ein kleiner Ausschnitt scharf bleibt; das Himmelslicht hellt die Schatten auf.
export const sun=new THREE.DirectionalLight(0xfff0d0,.6*Math.PI);sun.position.set(40,80,20);scene.add(sun,sun.target);
ren.shadowMap.enabled=true;ren.shadowMap.type=THREE.PCFSoftShadowMap;
sun.castShadow=true;sun.shadow.bias=-.0006;sun.shadow.normalBias=.04;
// Grafikqualität (quality.js): Auflösung und Schatten; ohne Schatten auch keine Schattenrechnung
function quality(q){ren.setPixelRatio(Math.min(devicePixelRatio,q.pr));ren.shadowMap.enabled=q.shadow>0;sun.castShadow=q.shadow>0;
 if(q.shadow&&sun.shadow.mapSize.x!==q.shadow){sun.shadow.mapSize.set(q.shadow,q.shadow);sun.shadow.map?.dispose();sun.shadow.map=null}
 ren.shadowMap.type=q.shadow>=2048?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;ren.shadowMap.needsUpdate=true;size?.()}
quality(Q());onChange.add(quality);
{const c=sun.shadow.camera;c.left=c.bottom=-55;c.right=c.top=55;c.near=1;c.far=260}
const SUN_DIR=new THREE.Vector3(40,80,20).normalize();
export function followSun(p){sun.target.position.set(p.x,p.y,p.z);sun.position.set(p.x,p.y,p.z).addScaledVector(SUN_DIR,120)}

// Alles wirft Schatten, außer es wird ausdrücklich abgeschaltet (Wasser, Wolken, Boden).
export function mesh(g,c,x,y,z){const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:c}));m.position.set(x,y,z);m.castShadow=true;scene.add(m);return m}

// Himmel, Nebel, Sichtweite und Licht für einen Platz (Erde oder Mond).
export function applyTheme(t){
 scene.background=new THREE.Color(t.sky);
 scene.fog=t.fog?new THREE.Fog(t.sky,t.fog[0],t.fog[1]):null;
 cam.far=t.far;cam.updateProjectionMatrix();
 hemi.color.setHex(t.hemi[0]);hemi.groundColor.setHex(t.hemi[1]);hemi.intensity=t.hemi[2]*Math.PI;
 sun.color.setHex(t.sun[0]);sun.intensity=t.sun[1]*Math.PI;
}

var size;size=function(){const w=$('view').clientWidth,h=$('view').clientHeight;ren.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()}
new ResizeObserver(size).observe($('view'));
