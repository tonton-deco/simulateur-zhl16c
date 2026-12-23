// Plongeur du curseur : narcosé si END > 40 m, tête de mort si PpO₂ hors de 0,16-1,6 bar (instant affiché), cercueil si la lecture continue après une hyperoxie.
function isNarc(s) {
  const g = s.gas, pa = pAmb(s.d), fi = 1 - g.o2, pHe = fi > 0 ? Math.max(0, pa - ppO2(g, pa)) * (g.he || 0) / fi : 0;
  return (pa - pHe - PS) / 0.1 > 40 + 1e-9;
}
function diverState(s, fx) {
  const k = fx.coffin ? 'coffin' : fx.danger ? 'dead' : isNarc(s) ? 'narc' : fx.relief ? 'ouf' : '';
  const c = document.getElementById('cur');
  if (c.dataset.k === k) return; c.dataset.k = k;
  ['narc', 'dead', 'coffin'].forEach(x => c.classList.toggle(x, k === x));
  const txt = { dead: 'PpO₂ dangereuse à cet instant', coffin: 'PpO₂ dangereuse atteinte pendant cette plongée : ce gaz peut tuer', narc: 'narcose : END au-delà de 40 m à cet instant', ouf: 'la narcose diminue en remontant' }[k];
  if (txt) c.setAttribute('aria-valuetext', txt); else c.removeAttribute('aria-valuetext');
}
function placeFx() {
  const c = document.getElementById('cur'), fx = document.getElementById('curfx');
  const ouf = c.dataset.k === 'ouf';
  fx.hidden = c.dataset.k !== 'narc' && !ouf; if (fx.hidden) return;
  fx.classList.toggle('ouf', ouf);
  const w = c.clientWidth, x = Math.min(w - 40, Math.max(40, 31 + (w - 62) * (+c.value) / (+c.max)));
  fx.style.left = x + 'px';
  if (ouf) {
    const b = fx.querySelector('.ouft'), cx = c.getBoundingClientRect().left + x, h = b.offsetWidth / 2, W = document.documentElement.clientWidth;
    const dx = Math.min(W - 8 - h, Math.max(8 + h, cx)) - cx; b.style.marginLeft = dx + 'px'; b.style.setProperty('--dx', dx + 'px'); return;
  }
  const hic = fx.querySelector('.hic'); hic.style.marginLeft = '0px';
  const r = hic.getBoundingClientRect(), vw = document.documentElement.clientWidth;
  if (r.right > vw - 6) hic.style.marginLeft = (vw - 6 - r.right) + 'px'; else if (r.left < 6) hic.style.marginLeft = (6 - r.left) + 'px';
}
addEventListener('resize', placeFx);
