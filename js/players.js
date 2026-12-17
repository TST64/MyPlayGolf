// Spieler: jeder hat eigenen Ball, Schläge, Schläger, Farbe und ggf. eine Handy-Verbindung.
// Nur der Bildschirm (Host) führt diese Liste; die Handys kennen nur sich selbst.
import * as THREE from 'three';
import {d} from './util.js';
import {R} from './state.js';
import {scene,mesh} from './scene.js';
import {hole} from './courses/index.js';

// Farben für Hemd, Ball und Punkt in der Liste
const COLORS=[0x4aa3d8,0xe8503a,0xf2c21b,0x9b4ae8,0x2bb673,0xff8fc8];
export const css=c=>'#'+c.toString(16).padStart(6,'0');

export const players=[];
// Live-Binding: der Spieler, der gerade dran ist (bleibt nach Rundenende auf dem letzten stehen)
export let current=null;
export function setCurrent(p){current=p}

// p = {id, name, color, ball, strokes, scores, club, last, done, conn, local}
// strokes = Schläge am aktuellen Loch, scores[i] = Ergebnis an Loch i (fehlt, solange nicht eingelocht)
export function addPlayer({id,name,conn=null,local=false}){
 const color=COLORS.find(c=>!players.some(p=>p.color===c))??COLORS[players.length%COLORS.length];
 const p={id,name:name||`Spieler ${players.length+1}`,color,conn,local,strokes:0,scores:[],club:4,done:false,last:null,
  ball:mesh(new THREE.IcosahedronGeometry(R,1),color,0,R,0)};
 toTee(p);players.push(p);return p;
}
export function removePlayer(p){
 const i=players.indexOf(p);if(i<0)return;
 players.splice(i,1);scene.remove(p.ball);if(current===p)current=null;
}
export const online=p=>p.local||!!(p.conn&&p.conn.open);

export function toTee(p){const {x,z}=hole.tee;p.ball.position.set(x,hole.height(x,z)+R,z);p.last={x,y:p.ball.position.y,z}}
export const distance=p=>d(hole.pin,p.ball.position.x,p.ball.position.z);

// Wer ist als Nächstes dran? Wie beim echten Golf: wer am weitesten von der Fahne weg liegt.
// Getrennte Spieler werden übersprungen, solange noch jemand verbunden ist. null = alle eingelocht.
export function whoIsNext(){
 const open=players.filter(p=>!p.done),on=open.filter(online),pool=on.length?on:open;
 let best=null;for(const p of pool)if(!best||distance(p)>distance(best)+.01)best=p;
 return best;
}

// Nachricht an ein Handy bzw. an alle Handys
export function tell(p,m){if(p&&p.conn&&p.conn.open)p.conn.send(m)}
export function broadcast(m){for(const p of players)tell(p,m)}

// Punkt, auf den Kamera und Golfer schauen: der Ball des aktuellen Spielers, sonst der Abschlag.
const teeSpot=new THREE.Vector3();
export function focus(){
 if(current)return current.ball.position;
 const {x,z}=hole.tee;return teeSpot.set(x,hole.height(x,z)+R,z);
}
