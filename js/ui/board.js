// Online-Bestenliste als Kasten (Mondlandung, Golfrunden): lädt die Liste, zeigt sie und lässt die eigene Zeile
// mit Namen eintragen. Ohne Internet bleibt es bei einem kurzen Hinweis.
//   el      Container (wird gefüllt)
//   title   Überschrift
//   load()  → [{id, name, …}] (bereits sortiert)
//   line(e) → Text einer Listenzeile
//   entries [{label, name?, submit(name) → id}]  eintragbare Ergebnisse (ein Knopf je Eintrag)
export async function showBoard(el,{title,load,line,entries=[]}){
 el.hidden=false;el.classList.add('board');
 const h=Object.assign(document.createElement('h3'),{textContent:title}),note=Object.assign(document.createElement('p'),{textContent:'Lade …'}),list=document.createElement('ol');
 el.replaceChildren(h,note);
 const show=(top,mine)=>list.replaceChildren(...top.map(t=>{const li=document.createElement('li');li.textContent=line(t);if(mine.includes(t.id))li.className='me';return li}));
 const mine=[];
 try{show(await load(),mine);note.remove();el.append(list)}catch(e){console.warn(e);note.textContent='Die Online-Bestenliste ist gerade nicht erreichbar.';return}
 if(!list.children.length)el.insertBefore(Object.assign(document.createElement('p'),{textContent:'Noch leer – sei der Erste!'}),list);
 for(const e of entries){
  const row=document.createElement('div'),name=document.createElement('input'),go=document.createElement('button');row.className='row';
  name.maxLength=16;name.placeholder='Dein Name';name.value=e.name??(()=>{try{return localStorage.golfName||''}catch(x){return''}})();
  go.textContent=e.label||'Eintragen';row.append(name,go);el.append(row);
  go.onclick=async()=>{const n=name.value.trim();if(!n)return name.focus();
   try{localStorage.golfName=n}catch(x){}
   go.disabled=true;go.textContent='Trage ein …';
   try{const id=await e.submit(n);mine.push(id);const top=await load();show(top,mine);const at=top.findIndex(t=>t.id===id);go.textContent=at>=0?`Eingetragen: Platz ${at+1}`:'Eingetragen';name.disabled=true}
   catch(x){console.warn(x);go.disabled=false;go.textContent='Nochmal versuchen'}};
 }
}
