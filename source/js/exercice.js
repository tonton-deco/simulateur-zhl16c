/* Mode exercice : une plongée tirée au hasard, l'utilisateur prédit, puis vérifie. */
const EX = { lvl: 'r', P: null, r: null, done: false };
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
function exNew() {
  let P;
  if (EX.lvl === 't') {
    const dep = pick([45, 50, 55, 60, 65, 70, 75]);
    const [o2, he] = dep <= 55 ? [0.21, 0.35] : dep <= 65 ? [0.18, 0.45] : [0.15, 0.55];
    const [lo, hi] = pick([[30, 70], [50, 80]]);
    P = { dep, bot: pick([15, 20, 25, 30]), o2, he, deco: ['EAN50', 'O2'], lo, hi };
  } else {
    const dep = pick([20, 25, 30, 35, 40]);
    const o2 = dep <= 33 && Math.random() < 0.4 ? 0.32 : 0.21;
    const [lo, hi] = pick([[90, 90], [85, 85], [80, 80]]);
    const bmax = dep <= 25 ? [30, 40, 50, 60] : dep <= 30 ? [20, 25, 30, 40] : [10, 15, 20, 25, 30];
    P = { dep, bot: pick(bmax), o2, he: 0, deco: [], lo, hi };
  }
  EX.P = Object.assign({}, st, P, { circ: 'oc', bail: 0 });
  EX.r = build(EX.P); EX.done = false; exDraw();
}
function exDraw() {
  const P = EX.P, r = EX.r, gas = gName(Math.round(P.o2 * 100), Math.round(P.he * 100));
  const firsts = [0]; for (let d = 3; d <= P.dep - 3; d += 3) firsts.push(d);
  const opt = (v, t) => `<option value="${v}">${t}</option>`;
  $('exbody').innerHTML = `<p class="prob">${P.dep} m · ${P.bot} min au fond · ${gas}${P.deco.length ? ' + ' + P.deco.join(' et ') + ' en déco' : ''} · GF ${P.lo}/${P.hi}</p>
  <div class="exq"><label for="exq1">1. Y aura-t-il des paliers obligatoires ?</label><select id="exq1">${opt('', '— votre réponse —')}${opt('1', 'Oui')}${opt('0', 'Non')}</select><div class="res" id="exr1"></div></div>
  <div class="exq"><label for="exq2">2. À quelle profondeur sera le premier palier ?</label><select id="exq2">${opt('', '— votre réponse —')}${firsts.map(d => opt(d, d ? d + ' m' : 'aucun palier')).join('')}</select><div class="res" id="exr2"></div></div>
  <div class="exq"><label for="exq3">3. Quel sera le tissu directeur en fin de fond ?</label><select id="exq3">${opt('', '— votre réponse —')}${ZH.map((c, i) => opt(i, c.id + ' (T½ N₂ ' + f(c.ht, 1) + ' min)')).join('')}</select><div class="res" id="exr3"></div></div>
  <div class="exq"><label for="exq4">4. Combien de minutes de paliers au total ?</label><input type="number" id="exq4" min="0" max="300" step="1" inputmode="numeric" placeholder="minutes"><div class="res" id="exr4"></div></div>
  <div class="parc-act"><button type="button" class="go" id="exchk">Vérifier</button><button type="button" class="act" id="exnew">Nouvel exercice</button><button type="button" class="act" id="exapp" hidden>Voir cette plongée dans le simulateur</button></div>
  <div class="score" id="exscore"></div>`;
  $('exchk').onclick = exCheck; $('exnew').onclick = exNew; $('exapp').onclick = exApply;
}
function exCheck() {
  const P = EX.P, r = EX.r, p = r.plan, e = r.S[r.endBottom], L = ZH[e.lead];
  const stopT = p.stops.reduce((a, x) => a + x.m, 0), has = p.stops.length > 0;
  const tol = Math.max(2, Math.round(stopT * 0.2));
  const q = id => $(id).value, out = [];
  const res = (n, ok, txt, why) => { const el = $('exr' + n); el.className = 'res ' + (ok ? 'ok' : 'ko'); el.innerHTML = (ok ? '✓ ' : '✗ ') + txt + `<span class="why">${why}</span>`; out.push(ok); };
  const a1 = q('exq1'), a2 = q('exq2'), a3 = q('exq3'), a4 = q('exq4');
  res(1, a1 !== '' && (a1 === '1') === has, has ? 'Oui, paliers obligatoires.' : 'Non, pas de palier obligatoire.',
    `En fin de fond, le SurfGF vaut ${Math.round(e.surfMax)} %. Le moteur simule une remontée directe${ascPhrase(P)} : si le SurfGF à l'arrivée en surface dépasse le GF High (${P.hi} %), des paliers sont obligatoires. ${has ? '' : 'Le palier de sécurité reste recommandé.'} <a class="xr" href="#x-gf" data-open="x-gf">GF99 et SurfGF</a>`);
  res(2, a2 !== '' && +a2 === (p.first || 0), p.first ? `Premier palier à ${p.first} m.` : 'Aucun palier.',
    p.first ? `En fin de fond, le plafond au GF Low (${P.lo} %) est à ${f(e.ceilM, 1)} m (tissu ${ZH[e.lead].id}). Le moteur remonte jusqu'au premier multiple de 3 m qu'il ne peut pas dépasser sans franchir ce plafond, qui continue d'évoluer pendant la remontée.` : 'Aucun plafond ne bloque la remontée.');
  const top = e.tols.map((v, i) => [v, i]).sort((x, y) => y[0] - x[0]).slice(1, 3).map(([v, i]) => `${ZH[i].id} ${v > PS ? f((v - PS) / BAR_M, 1) + ' m' : 'sans plafond'}`).join(', ');
  res(3, a3 !== '' && +a3 === e.lead, `${L.id} (T½ N₂ ${f(L.ht, 1)} min).`,
    (e.ceilM > 0 ? `Le directeur est le compartiment dont le plafond est le plus profond : ${L.id}, plafond ${f(e.ceilM, 1)} m au GF Low, tension ${f(e.T[e.lead], 2)} bar. Suivants : ${top}.`
      : `Aucun plafond en fin de fond : le directeur est alors le compartiment le plus proche de sa limite en surface, ${L.id} avec un SurfGF de ${Math.round(e.surf[e.lead])} %.`) + ` <a class="xr" href="#x-who" data-open="x-who">Qui est qui ?</a>`);
  const v = parseFloat(String(a4).replace(',', '.'));
  res(4, a4 !== '' && Math.abs(v - stopT) <= tol, `${stopT} min de paliers.`,
    (has ? 'Paliers : ' + p.stops.map(x => `${x.d} m ${x.m}′ (${x.gas})`).join(' · ') + '. ' : '') + `Réponse comptée juste à ± ${tol} min près. Remontée totale ${Math.round(r.ascent)} min.`);
  const n = out.filter(Boolean).length;
  const say = n === 4 ? 'Parfait ! Vous pourriez l’expliquer à votre palanquée.' : n >= 2 ? 'Pas mal ! Relisez les explications des réponses fausses, puis tentez un nouvel exercice.' : 'Hmm… Pas tout à fait. Relisez les explications, puis regardez la plongée dans le simulateur.';
  $('exscore').innerHTML = `<div class="tt"><span class="tt-av ${n >= 3 ? 'ok' : 'doubt'}"></span><div class="tt-say"><b>Score : ${n} / 4.</b> ${say}</div></div>`;
  $('exapp').hidden = false; EX.done = true;
}
function exApply() {
  const P = EX.P; if (timer) stop();
  if (!st.exo) st.exo = { avant: reglages() }; // rendus par « Quitter le mode exercice »
  ['dep', 'bot', 'o2', 'he', 'lo', 'hi', 'circ', 'bail'].forEach(k => { st[k] = P[k]; });
  st.deco = P.deco.slice(); st.cmp = 0;
  syncInputs(); recompute();
  st.cur = Math.round(EX.r.endBottom / (sim.S.length - 1) * 1000); $('cur').value = st.cur;
  render(); save();
  scrollToEl($('read'));
}
$('exbtn').onclick = () => {
  if (PC) parcQuit();
  $('ex').hidden = false; $('exbtn').setAttribute('aria-expanded', 'true'); if (!EX.P) exNew(); scrollToEl($('ex'));
};
/* Seul « Voir cette plongée dans le simulateur » change les réglages : sans lui, il n'y a rien à rendre. */
function exQuit() {
  if (timer) stop();
  $('ex').hidden = true; $('exbtn').setAttribute('aria-expanded', 'false');
  if (st.exo) rendre(st.exo.avant);
  backBtn.hidden = true; scrollToEl($('exbtn'));
}
$('exquit').onclick = exQuit;
$('exlvl').onclick = e => { const b = e.target.closest('button'); if (!b) return; EX.lvl = b.dataset.l; exLvl(); exNew(); };
const exLvl = () => document.querySelectorAll('#exlvl button').forEach(b => b.classList.toggle('on', b.dataset.l === EX.lvl));
exLvl();


