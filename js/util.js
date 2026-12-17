// Kleine Helfer ohne Abhängigkeiten.
export const $=id=>document.getElementById(id);
// Horizontaler Abstand eines Punkts {x,z} zu (x,z).
export const d=(a,x,z)=>Math.hypot(a.x-x,a.z-z);
