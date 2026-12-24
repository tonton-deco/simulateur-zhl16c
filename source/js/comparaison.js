/* Mode comparaison : réglage B superposé au réglage A (même profondeur, même durée). */
function gasUse(r) {
  const S = r.S, eb = r.endBottom, used = new Map();
  for (let i = 1; i < S.length; i++) {
    const g = S[i - 1].gas; if (g.ccr) continue;
    const sac = i <= eb ? st.sacb : st.sacd, dt = S[i].t - S[i - 1].t;
    used.set(g.name, (used.get(g.name) || 0) + sac * dt * (pAmb(S[i - 1].d) + pAmb(S[i].d)) / 2);
  }
  return used;
}
function cmpLabel(P) { return (P.circ === 'ccr' ? 'CCR ' + spf(P.sph) + ', diluant ' : '') + gName(Math.round(P.o2 * 100), Math.round(P.he * 100)) + (P.circ !== 'ccr' && P.deco.length ? ' + ' + P.deco.join(', ') : '') + ' · GF ' + P.lo + '/' + P.hi; }
function renderCmp() {
  $('cmp').hidden = !st.cmp; $('key-b').hidden = !st.cmp; syncChips();
  $('cmpbtn').textContent = st.cmp ? 'Quitter la comparaison' : '⇄ Comparer deux réglages';
  $('cmpbtn').setAttribute('aria-expanded', st.cmp ? 'true' : 'false');
  if (!st.cmp) return;
  const B = st.B, o2 = Math.round(B.o2 * 100), he = Math.round(B.he * 100);
  document.querySelectorAll('#bcirc button').forEach(b => b.classList.toggle('on', b.dataset.c === B.circ));
  $('bgasB').innerHTML = GASES.map(([n, o, h]) => `<button type="button" data-o="${o}" data-h="${h}" class="${o === o2 && h === he ? 'on' : ''}">${n}</button>`).join('');
  $('bgasB-l').textContent = B.circ === 'ccr' ? 'Diluant B' : 'Gaz de fond B';
  $('bdeco-w').hidden = B.circ === 'ccr';
  $('bdeco').innerHTML = DECO.map(([n, o]) => `<button type="button" data-n="${n}" aria-pressed="${B.deco.includes(n)}" class="${B.deco.includes(n) ? 'on' : ''}">${n}</button>`).join('');
  $('bgfp').innerHTML = PRESETS.map(([l, h, t, tip]) => `<button type="button" data-l="${l}" data-h="${h}" title="${tip}" class="${l === B.lo && h === B.hi ? 'on' : ''}">${l}/${h}${t ? ' ' + t : ''}</button>`).join('');
  $('bgfl').value = B.lo; $('bgfh').value = B.hi; $('bgfl-o').textContent = B.lo + ' %'; $('bgfh-o').textContent = B.hi + ' %';
  $('bccr-n').hidden = B.circ !== 'ccr';
  const PA = st, PB = stB(), rows = [];
  { const da = planDanger(sim.S), db = planDanger(simB.S), nd = k => k === 'hyper' ? '<span class="nodive">⛔ à ne pas plonger</span>' : k === 'hypo' ? '<span class="nodive">⛔ sans gaz de voyage</span>' : 'pas d\'alerte gaz'; if (da || db) rows.push(['Plan', nd(da), nd(db), '']); }
  const stopsTxt = r => r.plan.stops.length ? r.plan.stops.map(x => `${x.d} m ${x.m}′`).join(' · ') : 'aucun';
  const stopT = r => r.plan.stops.reduce((a, x) => a + x.m, 0);
  const dlt = (a, b, u) => { const d = Math.round(b) - Math.round(a); return d ? `<span class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : '−'}${Math.abs(d)} ${u}</span>` : '='; };
  rows.push(['Réglage', cmpLabel(PA), cmpLabel(PB), '']);
  rows.push(['Premier palier', sim.plan.first ? sim.plan.first + ' m' : 'aucun', simB.plan.first ? simB.plan.first + ' m' : 'aucun', dlt(sim.plan.first, simB.plan.first, 'm')]);
  rows.push(['Paliers', stopsTxt(sim), stopsTxt(simB), '']);
  rows.push(['Temps de paliers', stopT(sim) + ' min', stopT(simB) + ' min', dlt(stopT(sim), stopT(simB), 'min')]);
  rows.push(['Remontée totale (TTS en fin de fond)', Math.round(sim.ascent) + ' min', Math.round(simB.ascent) + ' min', dlt(sim.ascent, simB.ascent, 'min')]);
  rows.push(['Durée totale', Math.round(sim.total) + ' min', Math.round(simB.total) + ' min', dlt(sim.total, simB.total, 'min')]);
  rows.push(['CNS en fin de plongée', sim.ox.cnsOver ? 'hors table' : f(sim.ox.cns, 0) + ' %', simB.ox.cnsOver ? 'hors table' : f(simB.ox.cns, 0) + ' %', sim.ox.cnsOver || simB.ox.cnsOver ? '' : dlt(sim.ox.cns, simB.ox.cns, '%')]);
  rows.push(['OTU', Math.round(sim.ox.otu), Math.round(simB.ox.otu), dlt(sim.ox.otu, simB.ox.otu, '')]);
  rows.push(['Densité max du gaz', f(sim.ox.rhoMax, 1) + ' g/L', f(simB.ox.rhoMax, 1) + ' g/L', '']);
  const ga = gasUse(sim), gb = gasUse(simB);
  const gt = (m, P) => m.size ? [...m].map(([n, l]) => `${n} ${Math.round(l)} L`).join(' · ') : (P.circ === 'ccr' ? 'boucle CCR' : '—');
  const tot = m => [...m.values()].reduce((a, v) => a + v, 0);
  rows.push(['Gaz consommé (RMV fond ' + st.sacb + ', déco ' + st.sacd + ' L/min)', gt(ga, PA), gt(gb, PB), ga.size && gb.size ? dlt(tot(ga), tot(gb), 'L') : '']);
  $('cmptab').innerHTML = `<thead><tr><th></th><th><i class="sw a"></i>A (section Plongée)</th><th><i class="sw b"></i>B</th><th>B − A</th></tr></thead><tbody>${rows.map(r => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('')}</tbody>`;
  $('cmpnote').textContent = PB.lo < PB.hi && !(PB.he > 0) ? 'B utilise des GF asymétriques sans hélium : à l\'air et au nitrox, la FFESSM et la CMAS recommandent des GF égaux. Ce réglage sert ici à montrer l\'effet des paliers profonds.' : '';
}

