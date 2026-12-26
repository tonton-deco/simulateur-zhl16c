/* Décor hors ligne : une fois la page chargée, redemander ses images par sw.js, qui les garde.
   Grand écran : toutes, même celles plus bas dans la page. Téléphone : seulement celles qu'il affiche (ciel, mer, bateau). */
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.ready.then(()=>setTimeout(()=>{
  if(navigator.connection&&navigator.connection.saveData)return;
  const vues=performance.getEntriesByType('resource').map(r=>r.name).filter(u=>u.includes('/fond/'));
  const marges=matchMedia('(min-width:1100px)').matches?[...document.querySelectorAll('.decor img')].map(i=>i.src):[];
  for(const u of new Set([...vues,...marges]))fetch(u).catch(()=>{});
},3000)));
