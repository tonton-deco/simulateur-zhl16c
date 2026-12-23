/* Liens profonds depuis le support PDF : #ex ouvre l'exercice, #cmp la comparaison, un encadré replié s'ouvre. */
function goHash() {
  const id = decodeURIComponent(location.hash.slice(1)); if (!id) return;
  if (id === 'ex' && $('ex').hidden) $('exbtn').click();
  if (id === 'cmp' && !st.cmp) { st.cmp = 1; recompute(); save(); }
  const t = $(id); if (!t) return;
  const d = t.tagName === 'DETAILS' ? t : t.closest('details'); if (d) d.open = true;
  setTimeout(() => scrollToEl(t), 150); setTimeout(() => scrollToEl(t), 700);
}
addEventListener('hashchange', goHash);
setTimeout(goHash, 300);

$('coef').tBodies[0].innerHTML = ZH.map(c => `<tr><td>${c.id}</td><td>${f(c.ht, 1)}</td><td>${f(c.a, 4)}</td><td>${f(c.b, 4)}</td><td>${f(c.hh, 2)}</td><td>${f(c.ah, 4)}</td><td>${f(c.bh, 4)}</td></tr>`).join('');

const start = d => { if (d && typeof d === 'object') Object.assign(st, d, { cur: 0, sync: 't' }); syncInputs(); setMode(); recompute(); };
