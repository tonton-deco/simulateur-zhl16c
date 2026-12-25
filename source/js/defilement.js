// Saut vers une rubrique : défilement instantané (fiable dans un cadre intégré), puis « Revenir où j'étais » si utile.
const backBtn = (() => { const b = document.createElement('button'); b.type = 'button'; b.id = 'backbtn'; b.hidden = true; b.textContent = '↑ Revenir où j’étais'; document.body.appendChild(b); return b; })();
let backY = null, backArmed = false, backEl = null, backOff = 0;
function scrollToEl(t) {
  const libre = cachePar(t), y = Math.max(0, t.getBoundingClientRect().top + scrollY - 8 - libre);
  scrollTo(0, y); const se = document.scrollingElement || document.documentElement; if (Math.abs(se.scrollTop - y) > 2) se.scrollTop = y;
  if (Math.abs(t.getBoundingClientRect().top - libre) > 40) t.scrollIntoView({ block: 'start' });
}
function jumpTo(id, from) {
  const t = document.getElementById(id); if (!t) return;
  const d = t.tagName === 'DETAILS' ? t : t.closest('details'); if (d) d.open = true;
  const y0 = scrollY; backBtn.hidden = true; backY = null;
  const fo = from && from.isConnected ? from.getBoundingClientRect().top : 0;
  scrollToEl(t);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const r = from && from.isConnected ? from.getBoundingClientRect() : null;
    const off = !r || r.bottom < 0 || r.top > innerHeight;
    if (Math.abs(scrollY - y0) > 200 && off) { backY = y0; backEl = from; backOff = fo; backArmed = false; backBtn.hidden = false; setTimeout(() => { backArmed = true; }, 800); }
  }));
}
backBtn.onclick = () => { backBtn.hidden = true; if (backY === null) return; scrollTo(0, backEl && backEl.isConnected && backEl.offsetParent ? backEl.getBoundingClientRect().top + scrollY - backOff : backY); backY = null; };
addEventListener('scroll', () => { if (backArmed && backY !== null && Math.abs(scrollY - backY) < 150) { backBtn.hidden = true; backY = null; } }, { passive: true });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !backBtn.hidden && !document.querySelector('#sigpop:not([hidden])')) backBtn.hidden = true; });

