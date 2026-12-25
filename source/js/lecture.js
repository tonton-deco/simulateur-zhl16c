function stop() { clearInterval(timer); timer = null; $('play').textContent = '▶ Plouf !'; $('play').setAttribute('aria-label', 'Lancer la plongée'); save(); }
$('play').onclick = () => {
  if (timer) return stop();
  const held = document.querySelector('.autopause') && document.querySelector('#detail .stopbox').getBoundingClientRect().top;
  if (st.sync !== 't') { st.sync = 't'; syncChips(); }
  if (st.cur >= 1000) st.cur = 0;
  if (st.cur === 0 && !ackResume) { playAck.clear(); hyperGo = false; pauses = 0; }
  if (!ackResume) twoBefore = twoBoxes(sim.S[idx()]);
  ackResume = false; playMode = true;
  $('play').textContent = '❚❚ Pause'; $('play').setAttribute('aria-label', 'Mettre en pause');
  runTimer();
  if (held !== null) { render(); keepBoxes(held); }
  dangerStop();
};
/* Deux cases de palier affichées, donc deux valeurs différentes, à l'instant s. */
const twoBoxes = s => (s.stop ? s.stop.d : 0) !== stopNow(s);
/* Pause de « Plouf ! » quand la seconde case apparaît, à chaque fois (choix d'usage), et seulement si la fiche est ouverte et visible à l'écran.
   Une alerte de danger passe avant : la pause attend alors la reprise. */
function twoStop() {
  if (!timer) return;
  const two = twoBoxes(sim.S[idx()]), fresh = two && !twoBefore; twoBefore = two;
  if (!fresh || st.sel < 0) return;
  const b = document.querySelector('#detail .stopbox'), q = b && b.getBoundingClientRect();
  if (!q || !q.height || q.bottom < 40 + $('lect').offsetHeight || q.top > innerHeight - 40) return;
  pausedAt = st.cur; pauses++; stop(); render(); keepBoxes(q.top);
  const a = document.querySelector('.autopause'), m = a.getBoundingClientRect(); a.classList.add('halo'); const libre = 8 + $('lect').offsetHeight; if (m.top < libre) scrollBy({ top: m.top - libre, behavior: 'instant' });
}
/* Le message de pause s'insère au-dessus des cases : on compense le défilement pour qu'elles restent au même endroit à l'écran. */
function keepBoxes(top) {
  const b = document.querySelector('#detail .stopbox'); if (b) scrollBy({ top: b.getBoundingClientRect().top - top, behavior: 'instant' });
}
document.addEventListener('click', e => { if (!e.target.closest('#resume')) return; $('play').focus({ preventScroll: true }); $('play').click(); });
/* Vitesse de lecture : 4 pas de curseur toutes les 50 ms au maximum (12,5 s pour la plongée), divisés par st.vit. */
function runTimer() {
  clearInterval(timer);
  const inc = Math.max(1, 4 / st.vit);
  timer = setInterval(() => { st.cur = Math.min(1000, st.cur + inc); $('cur').value = st.cur; render(); if (st.cur >= 1000) { stop(); return parcFin(); } dangerStop(); twoStop(); }, 50 * inc * st.vit / 4);
}
function vitBtns() { document.querySelectorAll('#vit button').forEach(b => { const on = +b.dataset.v === st.vit; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }
if (![1, 2, 4, 8].includes(st.vit)) st.vit = 1;
$('vit').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.vit = +b.dataset.v; vitBtns(); if (timer) runTimer(); save(); };
vitBtns();
