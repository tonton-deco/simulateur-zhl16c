
/* La ligne « Plouf ! » reste en haut de l'écran tant que les graphiques et la fiche sont affichés : le plongeur et les compartiments se voient ensemble.
   Seul son fond change quand elle est collée : ni sa hauteur ni la place de ses éléments. */
function lecteurColle() { const l = document.getElementById('lect'); l.classList.toggle('colle', l.getBoundingClientRect().top <= 0 && l.parentNode.getBoundingClientRect().top < 0); }
addEventListener('scroll', lecteurColle, { passive: true }); addEventListener('resize', lecteurColle); lecteurColle();
/* Hauteur cachée par cette ligne au-dessus de l'élément e, une fois e amené en haut de l'écran. */
function cachePar(e) { const l = document.getElementById('lect'); return l.parentNode.contains(e) && !l.contains(e) ? l.offsetHeight : 0; }
