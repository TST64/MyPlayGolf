import * as THREE from 'three';
import {$} from './util.js';

// Farben und Licht wie im früheren three.js r128: keine sRGB-Umrechnung,
// Lichtstärken mit PI multipliziert (r128 hat das intern getan).
THREE.ColorManagement.enabled=false;

export const scene=new THREE.Scene();scene.background=new THREE.Color(0x9fd8ee);scene.fog=new THREE.Fog(0x9fd8ee,120,320);
export const cam=new THREE.PerspectiveCamera(60,1,.1,600);
export const ren=new THREE.WebGLRenderer({antialias:true});ren.outputColorSpace=THREE.LinearSRGBColorSpace;ren.setPixelRatio(Math.min(devicePixelRatio,2));$('view').prepend(ren.domElement);
scene.add(new THREE.HemisphereLight(0xffffff,0x4a6b3a,.75*Math.PI));
const sun=new THREE.DirectionalLight(0xfff0d0,.6*Math.PI);sun.position.set(40,80,20);scene.add(sun);

export function mesh(g,c,x,y,z){const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:c}));m.position.set(x,y,z);scene.add(m);return m}

function size(){const w=$('view').clientWidth,h=$('view').clientHeight;ren.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()}
new ResizeObserver(size).observe($('view'));
