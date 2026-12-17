// Wind: Richtung (x,z) in m/s und Stärke v.
export const wind={x:0,z:0,v:0};
// on=false: Windstille (z. B. Mond, keine Luft)
export function newWind(on=true){if(!on){wind.x=wind.z=wind.v=0;return}const a=Math.random()*6.283;wind.v=1+Math.random()*6;wind.x=Math.sin(a)*wind.v;wind.z=-Math.cos(a)*wind.v}
newWind();
