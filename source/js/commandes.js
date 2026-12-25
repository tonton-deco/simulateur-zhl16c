const later = fn => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fn); };
$('cur').oninput = e => { playMode = false; st.cur = +e.target.value; if (st.sync !== 't') { st.sync = 't'; syncChips(); } later(render); };
$('cur').onchange = save;
let gfwT = 0;
const gfWarn = k => { const w = $('gfwarn'); w.textContent = k === 'lo'
  ? `GF Low ne peut pas dépasser GF High : le GF doit croître du premier palier (GF Low) jusqu'à la surface (GF High). GF High a été relevé à ${st.hi} %.`
  : `GF High ne peut pas être inférieur à GF Low : le GF doit croître du premier palier (GF Low) jusqu'à la surface (GF High). GF Low a été abaissé à ${st.lo} %.`;
  $('gfwarnbox').hidden = false; clearTimeout(gfwT); gfwT = setTimeout(() => { $('gfwarnbox').hidden = true; }, 6000); };
const param = (id, k) => { $(id).oninput = e => { st[k] = +e.target.value; if (st.lo > st.hi) { if (k === 'lo') st.hi = st.lo; else st.lo = st.hi; if (k === 'lo' || k === 'hi') gfWarn(k); } syncInputs(); later(recompute); save(); }; };
param('dep', 'dep'); param('bot', 'bot'); param('vdesc', 'vdesc'); param('gfl', 'lo'); param('gfh', 'hi');
$('gas').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.o2 = b.dataset.o / 100; st.he = b.dataset.h / 100; syncInputs(); recompute(); save(); };
$('deco').onclick = e => { const b = e.target.closest('button'); if (!b) return; const n = b.dataset.n; st.deco = st.deco.includes(n) ? st.deco.filter(x => x !== n) : [...st.deco, n]; syncInputs(); recompute(); save(); };
$('fo2').oninput = e => { st.o2 = e.target.value / 100; if (st.o2 + st.he > 1) st.he = Math.round((1 - st.o2) * 100) / 100; syncInputs(); later(recompute); save(); };
$('fhe').oninput = e => { st.he = e.target.value / 100; if (st.o2 + st.he > 1) st.o2 = Math.round((1 - st.he) * 100) / 100; syncInputs(); later(recompute); save(); };
$('rampgo').onclick = e => { e.preventDefault(); if ($('tip-ramp').hidden) document.querySelector('[data-tip=tip-ramp]').click(); jumpTo('rampline', e.currentTarget); };
$('tapcue').onclick = () => { st.sel = sim.S[idx()].lead; render(); save(); $('selquit').focus({ preventScroll: true }); };
$('selquit').onclick = () => { st.sel = -1; render(); save(); $('tapcue').focus({ preventScroll: true }); };
$('detail').onclick = e => { const a = e.target.closest('a[data-x]'); if (!a) return; e.preventDefault(); jumpTo(a.dataset.x, a); };
document.addEventListener('click', e => { const a = e.target.closest('a[data-open]'); if (!a) return; e.preventDefault(); if (a.dataset.open === 'methrow' && $('tip-meth').hidden) document.querySelector('[data-tip=tip-meth]').click(); jumpTo(a.dataset.open, a); if (a.dataset.open.startsWith('src-')) signaler([$(a.dataset.open)]); });
/* Un nombre tapé ne compte que s'il est dans les bornes de sa case (et entier pour le nombre de plongeurs). En quittant la case, il revient au dernier nombre permis. */
const permis = (e, v) => v >= +e.min && v <= +e.max && (e.id !== 'rbn' || Number.isInteger(v));
$('decoset').oninput = e => { const t = e.target, v = parseFloat(String(t.value).replace(',', '.')); if (!t.dataset.n || !permis(t, v)) return;
  const k = t.dataset.f === 'v' ? 'dv' : 'dp'; st[k] = Object.assign({}, st[k], { [t.dataset.n]: v }); gasPlan(); render(); save(); };
$('decoset').addEventListener('change', e => { const t = e.target; if (t.dataset.n) t.value = t.dataset.f === 'v' ? dV(t.dataset.n) : dP(t.dataset.n); });
/* Le bouton touché reste sous le doigt, même si la page change de hauteur autour de lui. */
const surPlace = (b, changer) => { const y = b.getBoundingClientRect().top; changer(); syncInputs(); recompute(); save(); scrollBy({ top: b.getBoundingClientRect().top - y, behavior: 'instant' }); };
/* Un contour clair, deux secondes, autour de ce qui vient d'apparaître. */
const signaler = els => els.forEach(e => { e.classList.remove('neuf'); void e.offsetWidth; e.classList.add('neuf'); e.addEventListener('animationend', () => e.classList.remove('neuf'), { once: true }); });
$('circ').onclick = e => { const b = e.target.closest('button'); if (!b || e.target.closest('.sig')) return; surPlace(b, () => { st.circ = b.dataset.c; }); };
$('bail').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (+b.dataset.b === st.bail) return; surPlace(b, () => { st.bail = +b.dataset.b; }); if (st.bail) signaler([$('bo'), $('cons-t').closest('.box')]); };
$('bgas').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.bo2 = b.dataset.o / 100; st.bhe = b.dataset.h / 100; syncInputs(); recompute(); save(); };
['spl', 'spsw', 'sph', 'spd', 'spdd'].forEach(k => { $(k).oninput = e => { st[k] = +e.target.value; if (k === 'sph' && st.spl > st.sph) st.spl = st.sph; if (k === 'spl' && st.spl > st.sph) st.sph = st.spl; syncInputs(); later(recompute); save(); }; });
$('gfp').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.lo = +b.dataset.l; st.hi = +b.dataset.h; syncInputs(); recompute(); save(); };
$('cmpsync-b').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.sync = b.dataset.k; if (st.sync !== 't') { playMode = false; const i = stepIdx(sim, st.sync); st.cur = Math.round(i / (sim.S.length - 1) * 1000); $('cur').value = st.cur; } syncChips(); render(); save(); };
$('zoom').onclick = () => { st.zoom = st.zoom ? 0 : 1; $('zoom').classList.toggle('on', !!st.zoom); $('zoom').setAttribute('aria-pressed', st.zoom ? 'true' : 'false'); render(); save(); };
$('cmpbtn').onclick = () => { st.cmp = st.cmp ? 0 : 1; recompute(); save(); };
$('bcirc').onclick = e => { const b = e.target.closest('button'); if (!b || e.target.closest('.sig')) return; st.B.circ = b.dataset.c; recompute(); save(); };
$('bgasB').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.B.o2 = b.dataset.o / 100; st.B.he = b.dataset.h / 100; recompute(); save(); };
$('bdeco').onclick = e => { const b = e.target.closest('button'); if (!b) return; const n = b.dataset.n; st.B.deco = st.B.deco.includes(n) ? st.B.deco.filter(x => x !== n) : st.B.deco.concat(n); recompute(); save(); };
$('bgfp').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.B.lo = +b.dataset.l; st.B.hi = +b.dataset.h; recompute(); save(); };
['bgfl', 'bgfh'].forEach(id => { $(id).oninput = e => { const k = id === 'bgfl' ? 'lo' : 'hi'; st.B[k] = +e.target.value; if (st.B.lo > st.B.hi) { if (k === 'lo') st.B.hi = st.B.lo; else st.B.lo = st.B.hi; } $('bgfl-o').textContent = st.B.lo + ' %'; $('bgfh-o').textContent = st.B.hi + ' %'; later(recompute); save(); }; });
document.addEventListener('click', e => { const b = e.target.closest('.calcq'); if (!b) return; const id = b.dataset.calc, open = !openTips.has(id); if (open) openTips.add(id); else openTips.delete(id); $(id).hidden = !open; b.setAttribute('aria-expanded', open); if (id === 'calc-fiche') { const y = b.getBoundingClientRect().top; chifre = ''; render(); garder('#detail .calcq', y); } });
/* La fiche vient d'être redessinée : l'élément touché reprend sa place à l'écran, et le clavier y reste. */
function garder(q, y) { const n = document.querySelector(q); n.focus({ preventScroll: true }); scrollBy({ top: n.getBoundingClientRect().top - y, behavior: 'instant' }); }
/* Un chiffre du tableau de la fiche ouvre son calcul sous sa rangée ; le toucher à nouveau le ferme. La page ne bouge que s'il manque de la place en bas, et juste de quoi lire le calcul. */
$('detail').addEventListener('click', e => {
  const b = e.target.closest('.chif'); if (!b) return;
  const id = b.dataset.chif, y = b.getBoundingClientRect().top; chifre = chifre === id ? '' : id; openTips.delete('calc-fiche'); render(); garder(`#detail .chif[data-chif="${id}"]`, y);
  const c = document.querySelector('#detail .cf.un'); if (c) scrollBy({ top: Math.max(0, c.getBoundingClientRect().bottom + 8 - innerHeight), behavior: 'instant' });
});
/* Une question s'ouvre par la tête de Tonton (.ttq) ou par son texte (.ttx), juste à côté. */
document.addEventListener('click', e => { const x = e.target.closest('.ttq, .ttx'), b = x && (x.matches('.ttq') ? x : x.parentElement.querySelector('.ttq')); if (!b) return; const t = $(b.dataset.tip), open = t.hidden; t.hidden = !open; b.setAttribute('aria-expanded', open ? 'true' : 'false'); if (open) openTips.add(b.dataset.tip); else openTips.delete(b.dataset.tip); if (open) { propVoir(); viteCalc(); } });
$('meth').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.meth = b.dataset.m; gasPlan(); render(); save(); };
NUMS.forEach(k => { $(k).oninput = e => { const v = parseFloat(String(e.target.value).replace(',', '.')); if (!permis(e.target, v)) return; st[k] = v; gasPlan(); render(); save(); }; $(k).onchange = e => { e.target.value = st[k]; }; });
$('mode').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.mode = b.dataset.m; setMode(); render(); save(); };
$('bars').onclick = e => { const r = e.target.closest('[data-i]'); if (!r) return; const i = +r.dataset.i; st.sel = st.sel === i ? -1 : i; render(); save(); };
const scrub = e => {
  const svg = $('prof'), g = svg._x; if (!g) return;
  const rc = svg.getBoundingClientRect(), xx = (e.clientX - rc.left) * (svg.viewBox.baseVal.width / rc.width);
  const t = Math.min(sim.total, g.t0 + Math.max(0, Math.min(1, (xx - g.L) / g.w)) * (g.t1 - g.t0)); if (st.sync !== 't') { st.sync = 't'; syncChips(); }
  let lo = 0, hi = sim.S.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (sim.S[m].t < t) lo = m; else hi = m; }
  playMode = false; st.cur = Math.round(hi / (sim.S.length - 1) * 1000); $('cur').value = st.cur; later(render);
};
let drag = false;
$('prof').addEventListener('pointerdown', e => { drag = true; if (timer) stop(); $('prof').setPointerCapture(e.pointerId); scrub(e); });
$('prof').addEventListener('pointermove', e => { if (drag) scrub(e); });
$('prof').addEventListener('pointerup', () => { drag = false; save(); });
$('prof').addEventListener('pointercancel', () => { drag = false; });


