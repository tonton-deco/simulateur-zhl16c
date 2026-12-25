function chips() {
  const o2 = Math.round(st.o2 * 100), he = Math.round(st.he * 100);
  $('gas').innerHTML = GASES.map(([n, o, h]) => `<button type="button" data-o="${o}" data-h="${h}" class="${o === o2 && h === he ? 'on' : ''}">${n}</button>`).join('');
  $('deco').innerHTML = DECO.map(([n, o]) => `<button type="button" data-n="${n}" aria-pressed="${st.deco.includes(n)}" class="${st.deco.includes(n) ? 'on' : ''}">${n} · ${switchDepth(o / 100)} m</button>`).join('');
  const bo = Math.round(st.bo2 * 100), bh = Math.round(st.bhe * 100);
  $('bgas').innerHTML = GASES.map(([n, o, h]) => `<button type="button" data-o="${o}" data-h="${h}" class="${o === bo && h === bh ? 'on' : ''}">${n}</button>`).join('');
  document.querySelectorAll('#circ button').forEach(b => b.classList.toggle('on', b.dataset.c === st.circ));
  document.querySelectorAll('#bail button').forEach(b => b.classList.toggle('on', +b.dataset.b === st.bail));
  $('gfp').innerHTML = PRESETS.map(([l, h, t, tip]) => `<button type="button" data-l="${l}" data-h="${h}" title="${tip}" class="${l === st.lo && h === st.hi ? 'on' : ''}">${l}/${h}${t ? ' ' + t : ''}</button>`).join('');
}

function syncInputs() {
  NUMS.forEach(k => { if (document.activeElement !== $(k)) $(k).value = st[k]; });
  $('dep').value = st.dep; $('bot').value = st.bot; $('gfl').value = st.lo; $('gfh').value = st.hi; $('cur').value = st.cur;
  $('vdesc').value = st.vdesc; $('vdesc-o').textContent = st.vdesc + ' m/min'; $('dep-o').textContent = st.dep + ' m'; $('bot-o').textContent = st.bot + ' min';
  $('gfl-o').textContent = st.lo + ' %'; $('gfh-o').textContent = st.hi + ' %';
  ascSync();
  if (st.o2 + st.he > 1) st.he = Math.round((1 - st.o2) * 100) / 100;
  $('fo2').value = Math.round(st.o2 * 100); $('fhe').value = Math.round(st.he * 100);
  $('fo2-o').textContent = Math.round(st.o2 * 100) + ' %'; $('fhe-o').textContent = Math.round(st.he * 100) + ' %';
  const ccr = st.circ === 'ccr', pa = pAmb(st.dep), dn = gName(Math.round(st.o2 * 100), Math.round(st.he * 100));
  const w = [], dead = [];
  $('ccrset').hidden = $('spset').hidden = !ccr; $('sph-l').classList.toggle('court', !!st.bail); $('gas-l').textContent = ccr ? 'Diluant' : 'Gaz de fond';
  $('deco-w').hidden = ccr && !st.bail; $('bgas-w').hidden = !(ccr && st.bail);
  $('bo').classList.toggle('bail', ccr && !!st.bail);
  $('bailnote').innerHTML = st.bail
    ? 'Le recycleur ne sert plus : vous remontez en circuit ouvert, sur des blocs de secours. Choisissez leurs gaz juste en dessous, puis la taille des blocs plus bas, dans <a class="xr" href="#cons-t" data-open="cons-t">le cadre « Bailout »</a>.'
    : 'Le recycleur fonctionne : vous remontez en respirant dessus.';
  // En bailout, ces deux réglages ne servent plus : ils restent à leur place, éteints, pour que rien ne bouge au-dessus du bouton.
  ['spd', 'spdd'].forEach(k => { $(k).disabled = !!st.bail; $(k + '-w').classList.toggle('eteint', !!st.bail); });
  // L'appli ne change de gaz que pendant la remontée : un gaz de déco qui se respire dès le fond n'entre pas dans le plan (ocDeco), à dire plutôt qu'à taire.
  const muets = DECO.filter(([n, o]) => st.deco.includes(n) && switchDepth(o / 100) >= st.dep);
  $('deco-n').hidden = !muets.length;
  $('deco-n').textContent = muets.map(([n, o]) => `${n} : sans effet ici. L'appli change de gaz pendant la remontée, en arrivant à ${switchDepth(o / 100)} m, et votre fond est à ${st.dep} m.`.replace(' :', '\u00a0:').replace(/(\d) m\b/g, '$1\u00a0m')).join(' ');
  $('deco-l').textContent = ccr ? 'Gaz de déco du bailout (passage à PpO₂ ≤ 1,6 bar)' : 'Gaz de déco (passage à PpO₂ ≤ 1,6 bar)';
  if (st.spl > st.sph) st.spl = st.sph;
  const bar = v => spf(v) + '\u00a0bar';
  [['spl', st.spl, bar], ['sph', st.sph, bar], ['spd', st.spd, bar], ['spsw', st.spsw, v => v + ' m'], ['spdd', st.spdd, v => v + ' m']].forEach(([k, v, fm]) => { $(k).value = v; $(k + '-o').textContent = $(k).disabled ? 'sans effet' : fm(v); });
  if (ccr) {
    const g = { ccr: true, sp: st.sph, o2: st.o2, he: st.he }, pp = ppO2(g, pa), dpp = st.o2 * pa, fi = 1 - st.o2;
    const pHe = fi > 0 ? Math.max(0, Math.min(pa - st.sph, fi * pa)) * st.he / fi : 0, end = Math.max(0, (pa - pHe - PS) / 0.1);
    $('gasinfo').textContent = `Diluant ${dn} · PpO₂ du diluant au fond ${f(dpp, 2)} bar · PpO₂ boucle ${f(pp, 2)} bar · END ${f(end, 0)} m`;
    if (dpp > PO2_HI) dead.push(`<strong>DANGER DE MORT</strong> : le diluant donne déjà ${f(dpp, 2)} bar de PpO₂ au fond, ${beyond(dpp)}. La boucle ne peut pas descendre sous cette valeur, et un flush au diluant l'imposerait aussi.`);
    else if (dpp > st.sph + 1e-9) w.push(`Le diluant seul donne déjà ${f(dpp, 2)} bar de PpO₂ au fond, plus que la PpO₂ visée (setpoint) : la boucle ne peut pas descendre à ${spf(st.sph)}, elle reste à la PpO₂ du diluant (prise en compte dans le calcul). Un flush au diluant au fond donnerait ${f(dpp, 2)} bar.`);
    if (st.o2 * PS < 0.16) dead.push(`<strong>DANGER DE MORT</strong> : le diluant ne donne que ${f(st.o2 * PS, 2)} bar de PpO₂ en surface, sous 0,16 bar. Un flush au diluant près de la surface rendrait la boucle hypoxique.`);
    else if (st.o2 * PS < 0.18) w.push(`Diluant hypoxique en surface (${f(st.o2 * PS, 2)} bar) : un flush au diluant près de la surface rendrait la boucle hypoxique.`);
    if (end > 40) w.push(`END ${f(end, 0)} m : narcose au-delà de la limite usuelle de 30 à 40 m.`);
    if (st.bail) {
      const bn = gName(Math.round(st.bo2 * 100), Math.round(st.bhe * 100)), bpp = st.bo2 * pa;
      $('bgasinfo').textContent = `${bn} · PpO₂ au fond ${f(bpp, 2)} bar · END ${f(Math.max(0, (pa * (1 - st.bhe) - PS) / 0.1), 0)} m`;
      if (bpp > PO2_HI) dead.push(`<strong>DANGER DE MORT</strong> : bailout ${bn} à ${f(bpp, 2)} bar de PpO₂ au fond, ${beyond(bpp)}. Profondeur maximale de ce gaz ≈ ${Math.floor((1.4 / st.bo2 - PS) / 0.1)} m (PpO₂ 1,4 bar).`);
    }
  } else {
    const mod = Math.floor((1.4 / st.o2 - PS) / 0.1), pp = st.o2 * pa;
    const end = Math.max(0, (pa * (1 - st.he) - PS) / 0.1);
    const minD = Math.ceil((0.18 / st.o2 - PS) / 0.1);
    $('gasinfo').textContent = `${dn} · PpO₂ au fond ${f(pp, 2)} bar · END ${f(end, 0)} m`;
    if (pp > PO2_HI) dead.push(`<strong>DANGER DE MORT</strong> : PpO₂ de ${f(pp, 2)} bar au fond, ${beyond(pp)}. Profondeur maximale de ce gaz ≈ ${mod} m (PpO₂ 1,4 bar).`);
    else if (pp > 1.4 + 1e-9) w.push(`PpO₂ au fond au-delà de 1,4 bar : profondeur maximale de ce gaz ≈ ${mod} m.`);
    if (st.o2 * PS < 0.16) dead.push(`<strong>DANGER DE MORT</strong> : ce gaz ne donne que ${f(st.o2 * PS, 2)} bar de PpO₂ en surface, sous 0,16 bar. Ne pas le respirer en surface : il faut un gaz de voyage jusqu'à ${minD} m au moins (PpO₂ ≥ 0,18 bar). Le simulateur fait quand même la descente sur le gaz de fond.`);
    else if (st.o2 * PS < 0.18) w.push(`Gaz hypoxique : PpO₂ ${f(st.o2 * PS, 2)} bar en surface. Il faut un gaz de transit jusqu'à ${minD} m au moins (PpO₂ ≥ 0,18). Le simulateur fait la descente sur le gaz de fond.`);
    if (end > 40) w.push(`END ${f(end, 0)} m : narcose au-delà de la limite usuelle de 30 à 40 m.`);
  }
  $('mod').innerHTML = w.map(x => `<p>${x}</p>`).join(''); $('modbox').hidden = !w.length;
  $('moddead-t').innerHTML = dead.map(x => `<p>${x}</p>`).join('') + (dead.some(x => x.includes('au-delà de 1,6')) ? `<p>${HYPER}</p>` : '') + (dead.some(x => x.includes('sous 0,16')) ? `<p>${HYPO}</p>` : ''); $('moddead').hidden = !dead.length;
  chips();
}

