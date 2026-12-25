/* Quand la plongée ne respecte pas la règle de consommation choisie : quels réglages suffiraient ?
   Chaque proposition est recalculée avec le moteur (tissus, paliers, gaz) et n'est gardée que si elle suffit.
   Jamais proposé : baisser la consommation, le stress ou le nombre de plongeurs, qui décrivent le plongeur et non la plongée. */

/* Rock bottom en bars, arrondi aux 10 bar supérieurs. Tolérance : 70,00000000000001 donne 70, pas 80. */
const arrondi10 = x => Math.ceil((x - 1e-9) / 10) * 10;
/* La règle m est-elle tenue ? La même réponse sert au « Bilan des blocs » et aux propositions. */
function regleTenue(m, { V, P0, atEnd, total, rbBar }) {
  const pEnd = P0 - atEnd / V, pSurf = P0 - total / V;
  return m === 'rb' ? pEnd >= rbBar - 1e-9 && pSurf >= -1e-9 : m === 's' ? pSurf >= S50 - 1e-9 : pEnd >= P0 * 2 / 3 - 1e-9 && pSurf >= P0 / 3 - 1e-9;
}
const volDeco = (P, n) => (P.dv || {})[n] || P.vd || 7, barDeco = (P, n) => (P.dp || {})[n] || P.pd || 200;
/* Remontée « plan », partie de D avec les tissus T : trajets et paliers dans l'ordre, chacun sur son gaz. [gaz, de, à, minutes] */
function etapes(plan, T, D, G, b, hi) {
  const r = [], monter = (a, c, g, entre) => { for (const [x, y, t] of trajets(G.va, a, c, entre)) r.push([g || G.at(a), x, y, t]); };
  const seul = !plan.first && okAt(monteeSeg(T, D, 0, b, G.va), 0, hi);
  let cur = D;
  if (!seul) for (const s of G.list.map(x => x.sw).filter(s => s > plan.first && s < D)) { monter(cur, s); cur = s; }
  monter(cur, plan.first, seul ? b : null);
  for (let d = plan.first; d >= 3; d -= 3) { const s = plan.stops.find(x => x.d === d); if (s) r.push([G.at(d), d, d, s.m]); monter(d, d - 3, null, true); }
  return r;
}
/* Pression × durée respirée sur chaque gaz : à multiplier par le débit en surface pour avoir des litres. */
const barMinutes = l => l.reduce((m, [g, a, c, t]) => m.set(g, (m.get(g) || 0) + t * (pAmb(a) + pAmb(c)) / 2), new Map());
/* Consommation d'une plongée (circuit ouvert, ou recycleur en bailout), sans les courbes ni les échantillons de « simulate » : cent fois plus rapide, mêmes litres.
   gaz : un bloc par gaz de déco, avec les litres à emporter (en circuit ouvert, réserve d'un tiers comprise). petits : les blocs qui ne suffisent pas, « fond » compris. */
function conso(P) {
  const ccr = P.circ === 'ccr', boucle = sp => ({ name: 'CCR', ccr: true, sp, o2: P.o2, he: P.he });
  const b = ccr ? { name: 'fond', o2: P.bo2, he: P.bhe } : { name: 'fond', o2: P.o2, he: P.he }, G = makeGas(b, ocDeco(P), vitesse(P)), lo = P.lo / 100, hi = P.hi / 100, D = P.dep;
  const auFond = ccr ? boucle(P.sph) : b, ds = ccr && P.spl < P.sph ? Math.min(P.spsw, D) : 0;
  let T = { n: ZH.map(() => 0.79 * (PS - PH2O)), h: ZH.map(() => 0) };
  if (ds > 0) T = seg(T, 0, ds, ds / P.vdesc, boucle(P.spl));
  if (D > ds) T = seg(T, ds, D, (D - ds) / P.vdesc, auFond);
  T = seg(T, D, D, P.bot, auFond);
  const plan = planAscent(T, D, lo, hi, G, b), bar = barMinutes(etapes(plan, T, D, G, b, hi));
  // Après une panne, les minutes de résolution au fond chargent encore les tissus : la remontée de secours a ses propres paliers.
  const U = P.rbt > 0 ? seg(T, D, D, P.rbt, b) : T, sec = P.rbt > 0 ? barMinutes(etapes(planAscent(U, D, lo, hi, G, b), U, D, G, b, hi)) : bar, deco = ccr ? sec : bar;
  const pm = bar.get(b) || 0, k = P.rbf * P.rbn, rbL = (P.rbt * pAmb(D) + (sec.get(b) || 0)) * P.sacb * k, rbBar = arrondi10(rbL / P.vb);
  const gaz = G.list.filter(g => deco.get(g)).map(g => ({ n: g.name, l: deco.get(g) * P.sacd * (ccr ? k : 1.5), V: volDeco(P, g.name), P0: barDeco(P, g.name) }));
  const atEnd = P.sacb * (D / P.vdesc * (PS + pAmb(D)) / 2 + P.bot * pAmb(D)), c = { V: P.vb, P0: P.pb, atEnd, total: atEnd + P.sacd * pm, rbL, rbBar, gaz };
  const fond = ccr ? rbL <= P.vb * P.pb + 1e-9 : regleTenue(P.meth, c);
  c.petits = [...(fond ? [] : ['fond']), ...gaz.filter(g => g.l > g.V * g.P0 + 1e-9).map(g => g.n)];
  return c;
}
/* Plus grand entier de [min ; max] qui convient, ou 0. On descend de 4 en 4 depuis le plus grand, puis on affine : une simple dichotomie raterait des réponses,
   car une plongée plus courte peut demander plus de gaz de fond, quand elle se passe de palier et remonte donc sans toucher au gaz de déco. */
function plusGrand(min, max, ok) {
  for (let x = max; ; x = Math.max(min, x - 4)) {
    if (x < min) return 0;
    if (ok(x)) { while (x < max && ok(x + 1)) x++; return x; }
    if (x === min) return 0;
  }
}
/* Litres à l'affichage : le besoin s'arrondit au-dessus, le contenu du bloc en dessous. Un bloc qui suffit n'affiche jamais un besoin plus grand que lui. */
const litHaut = x => Math.ceil(x - 1e-9), litBas = x => Math.floor(x + 1e-9);
const litBesoin = (l, cap) => l <= cap + 1e-9 ? Math.min(litHaut(l), litBas(cap)) : litHaut(l);
/* PpO₂ au fond du gaz respiré en circuit ouvert (gaz de fond, ou bailout), et sa profondeur maximale à 1,4 bar. */
const PO2_FOND = 1.4, o2Fond = P => P.circ === 'ccr' ? P.bo2 : P.o2, ppFond = P => o2Fond(P) * pAmb(P.dep), profMax = P => Math.floor((PO2_FOND / o2Fond(P) - PS) / BAR_M + 1e-9);
const BLOCS = [[10, 'un bloc de 10 L'], [12, 'un bloc de 12 L'], [15, 'un bloc de 15 L'], [18, 'un bloc de 18 L'], [20, 'un bi-bloc de 2 × 10 L'], [24, 'un bi-bloc de 2 × 12 L'], [30, 'un bi-bloc de 2 × 15 L']];
const BLOCS_DECO = [7, 10, 12, 15, 18, 20];
/* vise : les blocs à régler (« fond », ou des gaz de déco). Aucune proposition n'en rend un autre trop petit. */
function propositions(P, vise = ['fond']) {
  const avant = conso(P).petits, ccr = P.circ === 'ccr', fond = vise.includes('fond'), deco = vise.filter(n => n !== 'fond');
  const ok = d => conso({ ...P, ...d }).petits.every(n => !vise.includes(n) && avant.includes(n));
  const temps = d => plusGrand(5, P.bot - 1, bot => ok({ ...d, bot }));
  // Plus petits blocs du commerce qui suffisent, le reste du plan étant d.
  const gros = (d = {}) => {
    const c = conso({ ...P, ...d }), dv = { ...P.dv };
    for (const g of c.gaz) if (deco.includes(g.n) && c.petits.includes(g.n)) { const v = BLOCS_DECO.find(v => v > g.V && v * g.P0 >= g.l - 1e-9); if (!v) return null; dv[g.n] = v; }
    const r = deco.length ? { ...d, dv } : { ...d };
    if (!fond || !c.petits.includes('fond')) return ok(r) ? r : null;
    const b = BLOCS.find(([V]) => V > P.vb && ok({ ...r, vb: V }));
    return b ? { ...r, vb: b[0] } : null;
  };
  const gaz = DECO.filter(([n, o]) => !P.deco.includes(n) && switchDepth(o / 100) < P.dep).map(([n, o]) => ({ n, sw: switchDepth(o / 100), deco: [...P.deco, n] }));
  const ditBlocs = d => [...(d.vb ? [`${fond && deco.length || ccr ? 'bailout de fond dans ' : ''}${BLOCS.find(b => b[0] === d.vb)[1]} au lieu de ${num(P.vb)} L`] : []),
    ...Object.keys(d.dv || {}).filter(n => d.dv[n] !== volDeco(P, n)).map(n => `${n} dans un bloc de ${num(d.dv[n])} L au lieu de ${num(volDeco(P, n))} L`)].join(', et ');
  const dit = { bot: v => `${v} min de fond au lieu de ${P.bot}`, gaz: g => `${g.n} dès ${g.sw} m, dans un bloc de ${num(volDeco(P, g.n))} L à ${num(barDeco(P, g.n))} bar` };
  const seuls = [], combi = [], mettre = (l, titre, texte, d) => l.push({ titre, texte, d });
  // Moins profond : sous la profondeur maximale du gaz, et sans perdre un gaz de déco à régler.
  const depMin = Math.max(10, ...DECO.filter(([n]) => deco.includes(n)).map(([, o]) => switchDepth(o / 100) + 1));
  const bot = temps({}), dep0 = plusGrand(depMin, Math.min(P.dep - 1, profMax(P)), dep => ok({ dep })), bloc = gros(), g1 = gaz.find(g => ok({ deco: g.deco }));
  const vides = deco.filter(n => barDeco(P, n) < 200), plein = { ...(fond && P.pb < 200 ? { pb: 200 } : {}), ...(vides.length ? { dp: { ...P.dp, ...Object.fromEntries(vides.map(n => [n, 200])) } } : {}) }, gonfler = Object.keys(plein).length > 0 && ok(plein);
  // Deux fois moins profond, c'est une autre plongée : seulement s'il n'y a rien d'autre.
  const dep = dep0 >= P.dep / 2 || !(bot || bloc || g1 || gonfler) ? dep0 : 0;
  if (bot) mettre(seuls, 'Rester moins longtemps', dit.bot(bot), { bot });
  if (dep) mettre(seuls, 'Plonger moins profond', `${dep} m au lieu de ${P.dep} m`, { dep });
  if (gonfler) mettre(seuls, 'Partir avec un bloc plein', [...(plein.pb ? [`${ccr ? 'bailout de fond' : 'bloc'} gonflé à 200 bar au lieu de ${num(P.pb)}`] : []), ...vides.map(n => `${n} à 200 bar au lieu de ${num(barDeco(P, n))}`)].join(', et '), plein);
  if (bloc) mettre(seuls, 'Prendre un bloc plus gros', ditBlocs(bloc), bloc);
  if (g1) mettre(seuls, 'Ajouter un gaz de déco', dit.gaz(g1), { deco: g1.deco });
  if (!bloc && !g1 && !gonfler) {
    // Rien ne permet de garder la durée et la profondeur en ne changeant qu'une chose : on combine.
    const gb = gaz.map(g => ({ g, d: gros({ deco: g.deco }) })).filter(x => x.d).sort((x, y) => (x.d.vb || 0) - (y.d.vb || 0))[0];
    if (gb) mettre(combi, 'Un bloc plus gros et un gaz de déco', `${ditBlocs(gb.d)}, et ${dit.gaz(gb.g)}`, gb.d);
    const b = fond && BLOCS.find(([V]) => V > P.vb && V >= 24), petits = deco.filter(n => volDeco(P, n) < 15);
    const max = { ...(b ? { vb: b[0] } : {}), ...(petits.length ? { dv: { ...P.dv, ...Object.fromEntries(petits.map(n => [n, 15])) } } : {}) }, tb = Object.keys(max).length ? temps(max) : 0;
    if (tb > bot) mettre(combi, 'Un bloc plus gros et moins de temps', `${ditBlocs(max)}, et ${dit.bot(tb)}`, { ...max, bot: tb });
    const g = gaz.map(g => ({ g, t: temps({ deco: g.deco }) })).sort((x, y) => y.t - x.t)[0];
    if (g && g.t > bot) mettre(combi, 'Un gaz de déco et moins de temps', `${dit.gaz(g.g)}, et ${dit.bot(g.t)}`, { deco: g.g.deco, bot: g.t });
  }
  return { seuls, combi };
}
/* Texte des propositions, avec le résultat obtenu pour chacune, et une alerte si la PpO₂ au fond reste trop haute. */
function propTxt(vise) {
  const { seuls, combi } = propositions(st, vise), tous = [...seuls, ...combi], ccr = st.circ === 'ccr', regle = !ccr && vise[0] === 'fond', panne = `remonter ${st.rbn > 1 ? `à ${st.rbn} sur votre bloc` : st.rbf > 1 ? 'sous stress' : 'seul'} après une panne`;
  const pp = ppFond(st), haut = pp > PO2_FOND + 1e-9, gazFond = ccr ? 'le bailout de fond' : 'ce gaz de fond';
  const alerte = suite => haut ? `<p class="po2"><b>⚠ PpO₂ trop haute à ${st.dep} m :</b> ${f(pp, [1.4, 1.6].includes(+pp.toFixed(2)) ? 3 : 2)} bar, pour une limite de 1,4 bar au fond${pp > PO2_HI ? '. Au-delà de 1,6 bar, <b>danger de mort</b> : convulsion, puis noyade' : ''}. Avec ${gazFond}, ne dépassez pas ${profMax(st)} m.${suite}</p>` : '';
  if (!tous.length) return `<h4>Que changer ?</h4>${alerte('')}<p>Même en changeant la durée, la profondeur, le bloc ou les gaz de déco, l'appli ne trouve pas de réglage qui suffise. Vérifiez d'abord le volume et la pression des blocs.</p>`;
  const ici = conso(st), monte = c => c.total - c.atEnd, bar = v => Math.round(v) + ' bar';
  let sans = 0, rouges = 0;
  for (const x of tous) {
    const Q = { ...st, ...x.d }, c = conso(Q), pEnd = c.P0 - c.atEnd / c.V, pSurf = c.P0 - c.total / c.V;
    if (regle) {
      x.res = st.meth === 's' ? `arrivée en surface avec ${bar(pSurf)}` : st.meth === 'rb' ? `fin du fond à ${bar(pEnd)}, rock bottom à ${c.rbBar} bar` : `fin du fond à ${bar(pEnd)}, demi-tour à ${bar(c.P0 * 2 / 3)}, arrivée avec ${bar(pSurf)}`;
      // Sans cette précision, la durée proposée contredit la minute où le seuil est atteint dans le plan actuel.
      if (x.d.bot && !x.d.vb && !x.d.deco && st.meth !== 't' && monte(c) < monte(ici) - 1) x.res += st.meth === 'rb' && c.rbBar < ici.rbBar ? `. Moins de paliers à faire, donc un rock bottom plus bas` : `. Moins de paliers à faire, donc une remontée qui consomme moins`;
      x.sans = !regleTenue('rb', c); if (x.sans) sans++;
    } else x.res = [...(ccr && vise.includes('fond') ? [{ n: 'bailout de fond', l: c.rbL, V: c.V, P0: c.P0 }] : []), ...c.gaz.filter(g => vise.includes(g.n) || !st.deco.includes(g.n))].map(g => `${g.n}, besoin de ${litBesoin(g.l, g.V * g.P0)} L sur ${litBas(g.V * g.P0)}`).join(' ; ') || 'la remontée se fait sans palier, sur le gaz de fond';
    x.rouge = ppFond(Q) > PO2_FOND + 1e-9; if (x.rouge) rouges++;
  }
  const part = sans && sans < tous.length, li = l => `<ul>${l.map(x => `<li><b>${x.titre} :</b> ${x.texte}.<br><span class="pres">Résultat : ${x.res}${part && x.sans ? ' ; ne couvre pas une panne' : ''}.</span>${x.rouge ? '<br><b class="po2m">⚠ PpO₂ toujours trop haute</b>' : ''}</li>`).join('')}</ul>`;
  return `<h4>Que changer ?</h4>${alerte(!rouges ? (tous.length > 1 ? ' Les réglages ci-dessous règlent aussi ce problème.' : ' Le réglage ci-dessous règle aussi ce problème.') : rouges === tous.length ? ' Les réglages ci-dessous ne règlent pas ce problème.' : ' Les réglages marqués ⚠ ne règlent pas ce problème.')}${seuls.length ? `<p>${seuls.length > 1 ? 'Un seul de ces changements suffit' : 'Ce changement suffit'}${haut ? ' pour la quantité de gaz' : ''}, sans toucher au reste :</p>${li(seuls)}` : ''}${combi.length ? `<p>${seuls.length ? 'Ou en changeant deux choses' : 'Il faut changer deux choses'} :</p>${li(combi)}` : ''}<p>${sans && !part ? `${tous.length > 1 ? 'Ces réglages respectent votre règle, mais ne suffiraient' : 'Ce réglage respecte votre règle, mais ne suffirait'} pas pour ${panne} (rock bottom). ` : ''}La narcose et la densité du gaz restent à vérifier${tous.some(x => x.d.deco) ? ', et un gaz de déco demande une formation' : ''}.</p>`;
}
/* Blocs de déco ou de bailout trop petits : une seule question pour tous, sous la liste des blocs. */
const blocsVises = () => { const p = conso(st).petits; return st.circ === 'ccr' ? p : p.filter(n => n !== 'fond'); };
function blocTip() {
  const ccr = st.circ === 'ccr', v = blocsVises(), c = conso(st), nom = ccr ? 'Le bailout ne suffit pas' : v.length > 1 ? 'Des blocs de déco sont trop petits' : 'Le bloc de déco est trop petit', ask = nom + ' : que changer ?';
  if (!v.length) return '';
  const L = [...(ccr ? [{ n: 'fond', l: c.rbL, V: c.V, P0: c.P0 }] : []), ...c.gaz].filter(g => v.includes(g.n)), open = openTips.has('tip-bloc');
  const why = `<h4>Pourquoi ?</h4><ul>${L.map(g => `<li>${g.n === 'fond' ? 'Bailout de fond' : g.n} : il faut ${litHaut(g.l)} L${ccr ? '' : ', réserve d\'un tiers comprise'}. Le bloc de ${num(g.V)} L à ${num(g.P0)} bar en contient ${litBas(g.V * g.P0)}.</li>`).join('')}</ul>${ccr ? `<p>Ce calcul suppose une panne du recycleur à la fin du fond, ${st.rbt > 0 ? `${num(st.rbt)} min au fond pour la régler, paliers allongés compris, puis` : 'et'} toute la remontée en circuit ouvert, ${st.rbn > 1 ? `à ${st.rbn}, ` : ''}avec un facteur de stress de ${num(st.rbf)}.</p>` : c.petits.includes('fond') ? `<p>Le bloc de fond pose aussi problème : voyez la question « Qu'est-ce qui fait remonter en premier ? » au-dessus.</p>` : ''}`;
  return `<div class="ttline"><button type="button" class="tt-av ttq" data-tip="tip-bloc" aria-expanded="${open}" aria-controls="tip-bloc" title="${ask}" aria-label="Tonton explique : ${ask}"></button><span class="ttx">${ask}<i></i></span></div>
    <div class="ttpop" id="tip-bloc"${open ? '' : ' hidden'}><div class="tt-say">${insec(why)}<div class="prop" id="prop-bloc"></div></div></div>`;
}
/* Calculé seulement quand la bulle est ouverte. */
const propVoir = () => { for (const [tip, id, vise] of [['tip-gas', 'prop', () => ['fond']], ['tip-bloc', 'prop-bloc', blocsVises]]) { const e = $(id); if (e && openTips.has(tip) && !e.innerHTML) e.innerHTML = insec(propTxt(vise())); } };
