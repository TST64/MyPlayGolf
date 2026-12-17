// Kleine Helfer ohne Abhängigkeiten.
export const $=id=>document.getElementById(id);
// Horizontaler Abstand eines Punkts {x,z} zu (x,z).
export const d=(a,x,z)=>Math.hypot(a.x-x,a.z-z);
// Zufallszahlen mit festem Startwert (mulberry32): gleicher Seed, gleiche Kulisse auf jedem Gerät.
export function seeded(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
