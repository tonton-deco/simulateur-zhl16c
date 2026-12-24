/* Quand la plongée ne respecte pas la règle de consommation choisie : quels réglages suffiraient ?
   Chaque proposition est recalculée avec le moteur (tissus, paliers, gaz) et n'est gardée que si elle suffit.
   Jamais proposé : baisser la consommation, le stress ou le nombre de plongeurs, qui décrivent le plongeur et non la plongée. */

/* La règle m est-elle tenue ? La même réponse sert au « Bilan des blocs » et aux propositions. */
function regleTenue(m, { V, P0, atEnd, total, rbBar }) {
  const pEnd = P0 - atEnd / V, pSurf = P0 - total / V;
  return m === 'rb' ? pEnd >= rbBar - 1e-9 && pSurf >= 0 : m === 's' ? pSurf >= S50 - 1e-9 : pEnd >= P0 * 2 / 3 - 1e-9 && pSurf >= P0 / 3 - 1e-9;
}
/* Consommation d'une plongée en circuit ouvert, sans les courbes ni les échantillons de « simulate » : cent fois plus rapide, mêmes litres. */
function conso(P) {
  const b = { name: 'fond', o2: P.o2, he: P.he }, G = makeGas(b, ocDeco(P)), lo = P.lo / 100, hi = P.hi / 100, z = ZH.map(() => 0), D = P.dep;
  let T = seg({ n: ZH.map(() => 0.79 * (PS - PH2O)), h: z }, 0, D, D / P.vdesc, b);
  T = seg(T, D, D, P.bot, b);
  const plan = planAscent(T, D, lo, hi, G, b), bar = new Map(), add = (g, a, c, t) => bar.set(g, (bar.get(g) || 0) + t * (pAmb(a) + pAmb(c)) / 2);
  const monter = (a, c, g) => { if (a > c) add(g || G.at(a), a, c, (a - c) / ASC); };
  const seul = !plan.first && okAt(seg(T, D, 0, D / ASC, b), 0, hi);
  let cur = D;
  if (!seul) for (const s of G.list.map(x => x.sw).filter(s => s > plan.first && s < D)) { monter(cur, s); cur = s; }
  monter(cur, plan.first, seul ? b : null);
  for (let d = plan.first; d >= 3; d -= 3) { const s = plan.stops.find(x => x.d === d); if (s) add(G.at(d), d, d, s.m); monter(d, d - 3); }
  const pm = bar.get(b) || 0, atEnd = P.sacb * (D / P.vdesc * (PS + pAmb(D)) / 2 + P.bot * pAmb(D)), total = atEnd + P.sacd * pm;
  const rbL = (P.rbt * pAmb(D) + pm) * P.sacb * P.rbf * P.rbn, petits = G.list.filter(g => (bar.get(g) || 0) * P.sacd * 1.5 > dV(g.name) * dP(g.name) + 1e-9).map(g => g.name);
  return { V: P.vb, P0: P.pb, atEnd, total, rbBar: Math.ceil(rbL / P.vb / 10) * 10, petits };
}
/* Plus grand entier de [min ; max] qui convient, ou 0. */
function plusGrand(min, max, ok) {
  if (max < min || !ok(min)) return 0;
  while (min < max) { const m = Math.ceil((min + max) / 2); if (ok(m)) min = m; else max = m - 1; }
  return min;
}
const BLOCS = [[10, 'un bloc de 10 L'], [12, 'un bloc de 12 L'], [15, 'un bloc de 15 L'], [18, 'un bloc de 18 L'], [20, 'un bi-bloc de 2 × 10 L'], [24, 'un bi-bloc de 2 × 12 L'], [30, 'un bi-bloc de 2 × 15 L']];
function propositions(P) {
  const avant = conso(P).petits;
  // Une proposition ne doit pas régler le bloc de fond en rendant un bloc de déco trop petit.
  const ok = d => { const c = conso({ ...P, ...d }); return regleTenue(P.meth, c) && c.petits.every(n => avant.includes(n)); };
  const temps = d => plusGrand(5, P.bot - 1, bot => ok({ ...d, bot })), blocs = BLOCS.filter(([V]) => V > P.vb);
  const gaz = DECO.filter(([n, o]) => !P.deco.includes(n) && switchDepth(o / 100) < P.dep).map(([n, o]) => ({ n, sw: switchDepth(o / 100), deco: [...P.deco, n] }));
  const dit = {
    bot: v => `${v} min de fond au lieu de ${P.bot}`, dep: v => `${v} m au lieu de ${P.dep} m`, bloc: b => `${b[1]} au lieu de ${num(P.vb)} L`,
    gaz: g => `${g.n} dès ${g.sw} m, dans un bloc de ${num(dV(g.n))} L à ${num(dP(g.n))} bar`, pb: v => `bloc gonflé à ${v} bar au lieu de ${num(P.pb)}`
  };
  const seuls = [], combi = [], mettre = (l, titre, texte, d) => l.push({ titre, texte, d });
  const bot = temps({}), dep0 = plusGrand(10, P.dep - 1, dep => ok({ dep })), bloc = blocs.find(([vb]) => ok({ vb })), g1 = gaz.find(g => ok({ deco: g.deco }));
  // Deux fois moins profond, c'est une autre plongée : seulement s'il n'y a rien d'autre.
  const dep = dep0 >= P.dep / 2 || !(bot || bloc || g1) ? dep0 : 0;
  if (bot) mettre(seuls, 'Rester moins longtemps', dit.bot(bot), { bot });
  if (dep) mettre(seuls, 'Plonger moins profond', dit.dep(dep), { dep });
  if (P.pb < 200 && ok({ pb: 200 })) mettre(seuls, 'Partir avec un bloc plein', dit.pb(200), { pb: 200 });
  if (bloc) mettre(seuls, 'Prendre un bloc plus gros', dit.bloc(bloc), { vb: bloc[0] });
  if (g1) mettre(seuls, 'Ajouter un gaz de déco', dit.gaz(g1), { deco: g1.deco });
  if (!bloc && !g1) {
    // Rien ne permet de garder la durée et la profondeur en ne changeant qu'une chose : on combine.
    let gb = null;
    for (const b of blocs) if (!gb) { const g = gaz.find(g => ok({ vb: b[0], deco: g.deco })); if (g) gb = { b, g }; }
    if (gb) mettre(combi, 'Un bloc plus gros et un gaz de déco', `${dit.bloc(gb.b)}, et ${dit.gaz(gb.g)}`, { vb: gb.b[0], deco: gb.g.deco });
    const b = blocs.find(([V]) => V >= 24), tb = b ? temps({ vb: b[0] }) : 0;
    if (tb > bot) mettre(combi, 'Un bloc plus gros et moins de temps', `${dit.bloc(b)}, et ${dit.bot(tb)}`, { vb: b[0], bot: tb });
    const g = gaz.map(g => ({ g, t: temps({ deco: g.deco }) })).sort((x, y) => y.t - x.t)[0];
    if (g && g.t > bot) mettre(combi, 'Un gaz de déco et moins de temps', `${dit.gaz(g.g)}, et ${dit.bot(g.t)}`, { deco: g.g.deco, bot: g.t });
  }
  return { seuls, combi };
}
/* Texte des propositions, avec le résultat obtenu pour chacune. */
function propTxt() {
  const { seuls, combi } = propositions(st), tous = [...seuls, ...combi], panne = `remonter ${st.rbn > 1 ? `à ${st.rbn} sur votre bloc` : 'sous stress'} après une panne`;
  if (!tous.length) return `<h4>Que changer ?</h4><p>Même en changeant la durée, la profondeur, le bloc ou les gaz de déco, l'appli ne trouve pas de réglage qui suffise. Vérifiez d'abord le volume et la pression du bloc de fond.</p>`;
  const ici = conso(st), monte = c => c.total - c.atEnd;
  let sans = 0;
  for (const x of tous) {
    const c = conso({ ...st, ...x.d }), bar = v => Math.round(v) + ' bar', pEnd = c.P0 - c.atEnd / c.V, pSurf = c.P0 - c.total / c.V;
    x.res = st.meth === 's' ? `arrivée en surface avec ${bar(pSurf)}` : st.meth === 'rb' ? `fin du fond à ${bar(pEnd)}, rock bottom à ${c.rbBar} bar` : `fin du fond à ${bar(pEnd)}, demi-tour à ${bar(c.P0 * 2 / 3)}, arrivée avec ${bar(pSurf)}`;
    // Sans cette précision, la durée proposée contredit la minute où le seuil est atteint dans le plan actuel.
    if (x.d.bot && !x.d.vb && !x.d.deco && st.meth !== 't' && monte(c) < monte(ici) - 1) x.res += st.meth === 'rb' && c.rbBar < ici.rbBar ? `. Moins de paliers à faire, donc un rock bottom plus bas` : `. Moins de paliers à faire, donc une remontée qui consomme moins`;
    x.sans = !regleTenue('rb', c); if (x.sans) sans++;
  }
  const part = sans && sans < tous.length, li = l => `<ul>${l.map(x => `<li><b>${x.titre} :</b> ${x.texte}.<br><span class="pres">Résultat : ${x.res}${part && x.sans ? ' ; ne couvre pas une panne' : ''}.</span></li>`).join('')}</ul>`;
  return `<h4>Que changer ?</h4>${seuls.length ? `<p>${seuls.length > 1 ? 'Un seul de ces changements suffit' : 'Ce changement suffit'}, sans toucher au reste :</p>${li(seuls)}` : ''}${combi.length ? `<p>${seuls.length ? 'Ou en changeant deux choses' : 'Il faut changer deux choses'} :</p>${li(combi)}` : ''}<p>${sans && !part ? `Ces réglages respectent votre règle, mais ne suffiraient pas pour ${panne} (rock bottom). ` : ''}Ces calculs ne portent que sur la quantité de gaz : narcose, PpO₂ et densité restent à vérifier${tous.some(x => x.d.deco) ? ', et un gaz de déco demande une formation' : ''}.</p>`;
}
/* Calculé seulement quand la bulle est ouverte. */
const propVoir = () => { const e = $('prop'); if (e && !e.innerHTML) e.innerHTML = insec(propTxt()); };
