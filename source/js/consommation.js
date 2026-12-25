/* Consommation : litres par gaz, cumulés à chaque échantillon. */
/* Nombre sans décimale inutile : 2 → « 2 », 1,5 → « 1,5 ». */
const num = x => String(+x.toFixed(1)).replace('.', ',');
/* Débit d'un plongeur sous stress, avec son calcul. */
const stressRate = (rmv, name) => `${num(rmv * st.rbf)} L/min (${name}${st.rbf > 1 ? ` de ${num(rmv)} L/min × facteur de stress de ${num(st.rbf)}` : ', sans majoration pour le stress'})`;
const NUMS = ['sacb', 'sacd', 'vb', 'pb', 'rbt', 'rbf', 'rbn'];
/* Un bloc (volume, pression) par gaz de déco. */
const dV = n => (st.dv || {})[n] || st.vd || 7, dP = n => (st.dp || {})[n] || st.pd || 200;
function decoInputs() {
  const names = st.circ === 'ccr' && !st.bail ? [] : (sim.G.list || []).map(g => g.name);
  const el = $('decoset'), key = names.join();
  el.hidden = !names.length;
  if (el.dataset.k === key) return;
  el.dataset.k = key;
  el.innerHTML = names.map(n => `<label>Bloc ${n} (L)<input type="number" inputmode="decimal" data-n="${n}" data-f="v" min="2" max="20" step="0.5" value="${dV(n)}"></label><label>Pression ${n} (bar)<input type="number" inputmode="numeric" data-n="${n}" data-f="p" min="50" max="300" step="10" value="${dP(n)}"></label>`).join('');
}
let GP = null;
/* Un bruit de calcul (0,0000000001 bar) n'est ni un manque ni un reste. */
const net = x => Math.abs(x) < 1e-9 ? 0 : x;
/* « Voir le calcul » : chaque chiffre affiché se retrouve à la main à partir des précédents.
   numP : jusqu'à p décimales, sans zéro inutile. calcRow : titre, détail dessous (pleine largeur), litres, bars. */
const numP = (x, p) => String(+x.toFixed(p)).replace('.', ','), lit = x => f(x, 1) + ' L', brs = x => f(x, 2) + ' bar';
const insec = t => t.replace(/(\d) (?=(?:min|s|m|bar|L)(?![a-z]))/g, '$1 ').replace(/ ([×÷=]) /g, ' $1 ');
const calcRow = (t, d, l, b, c = '') => `<tr class="${d ? 'av ' : ''}${c}"><th scope="row">${t}</th><td>${l}</td><td>${b}</td></tr>${d ? `<tr class="det ${c}"><td colspan="3">${insec(d)}</td></tr>` : ''}`;
const steps = l => `<ul>${l.map(([t, x]) => `<li>${t} : ${x}</li>`).join('')}</ul>`;
/* Pression absolue à une profondeur, avec d'où elle vient. */
const pTxt = d => `${numP(d, 3)} m ÷ 10 = ${numP(d / 10, 4)} bar d'eau, + ${numP(PS, 3)} bar d'air à la surface = ${f(pAmb(d), 3)} bar`;
const pwTxt = (L, V) => ['Bars', `${lit(L)} ÷ bloc de ${num(V)} L = ${brs(L / V)}`];
/* Remontée : une étape = un trajet à vitesse constante ou un palier. */
function ascTxt(asc, rate, V) {
  const moy = e => (e.a + e.b) / 2, vol = e => rate * pAmb(moy(e)) * e.t, nom = e => e.a === e.b ? `Palier à ${num(e.a)} m` : `De ${num(e.a)} m à ${e.b < .05 ? 'la surface' : num(e.b) + ' m'}`, mn = e => numP(e.t, 2);
  const un = e => [['Profondeur moyenne', e.a === e.b ? `${num(e.a)} m` : `(${num(e.a)} + ${num(e.b)}) ÷ 2 = ${numP(moy(e), 2)} m`], ['Pression à cette profondeur', pTxt(moy(e))], ['Litres', `${num(rate)} L/min × ${f(pAmb(moy(e)), 3)} × ${mn(e)} min = ${lit(vol(e))}`]];
  const L = asc.legs, tot = L.reduce((s, e) => s + vol(e), 0);
  if (L.length === 1) return `${nom(L[0])} en ${mn(L[0])} min.${steps([...un(L[0]), pwTxt(tot, V)])}`;
  return `La remontée est découpée en ${L.length} étapes, calculées toutes de la même façon. Exemple avec la première, ${nom(L[0])[0].toLowerCase() + nom(L[0]).slice(1)}, en ${mn(L[0])} min :${steps(un(L[0]))}
    <table class="legs"><tr><th>Étape</th><th>Prof. moyenne</th><th>Pression</th><th>Durée</th><th>Litres</th></tr>${L.map(e => `<tr><td>${nom(e)}</td><td>${numP(moy(e), 2)} m</td><td>${f(pAmb(moy(e)), 3)} bar</td><td>${mn(e)} min</td><td>${lit(vol(e))}</td></tr>`).join('')}</table>
    ${steps([['Total', lit(tot)], pwTxt(tot, V)])}`;
}
const PRES = '<p class="mut">La pression multiplie la consommation : à 5 bar, chaque minute vide le bloc 5 fois plus vite qu\'en surface. Résultats arrondis à l\'affichage : le calcul garde toutes les décimales.</p>';
/* Total en bars : jamais affiché rond si l'arrondi supérieur qui suit donne le palier d'après. */
const totBar = (x, pas) => brs(+x.toFixed(2) <= Math.floor(x / pas) * pas && x > Math.floor(x / pas) * pas + 1e-9 ? Math.ceil(x * 100) / 100 : x);
/* Règle des 50 bar : pression à laquelle quitter le fond pour arriver en surface avec 50 bar, seul et au calme. */
const S50 = 50;
function calc50(name, asc, V, rbBar, after) {
  const L = asc.pm * st.sacd, R = S50 * V, B = S50 + L / V;
  return `<table>${calcRow(`Remontée (${name})`, `1 plongeur au calme : RMV déco de ${num(st.sacd)} L/min. ` + ascTxt(asc, st.sacd, V), lit(L), brs(L / V))}${calcRow('Réserve en surface', `50 bar × bloc de ${num(V)} L = ${lit(R)}`, lit(R), '50,00 bar')}${calcRow('Quitter le fond à', `${brs(L / V)} + 50,00 bar`, lit(R + L), totBar(B, 1), 'tot')}</table><p>Arrondi au bar supérieur : <b class="yel">${Math.ceil(B - 1e-9)} bar</b>. Rock bottom avec vos réglages : <b>${rbBar} bar</b>.</p>${after ? `<p>Au-dessus de ${num(after.d)} m, la remontée continue sur ${after.g.name} : le bloc de fond ne baisse plus.</p>` : ''}${PRES}`;
}
/* Règle des tiers : un tiers pour l'aller, un pour le retour, un en réserve. Seule la pression de départ compte. */
function calcTiers(P, V) {
  const T = P / 3, l = x => lit(x * V);
  return `<table>${calcRow('Un tiers du bloc', `${num(P)} bar ÷ 3 = ${brs(T)}<br>${brs(T)} × bloc de ${num(V)} L = ${l(T)}`, l(T), brs(T))}${calcRow('Demi-tour à', `${num(P)} bar − ${brs(T)} = ${brs(P - T)}`, l(P - T), brs(P - T), 'tot')}</table><p>Arrondi au bar le plus proche : <b class="yel">${Math.round(P - T)} bar</b>. Il reste alors deux tiers : un pour le retour, un en réserve (${Math.round(T)} bar).</p><p class="mut">Ni la profondeur ni votre consommation n'entrent dans ce calcul : elles changent seulement le moment où vous atteignez cette pression.</p>`;
}
/* Jusqu'à quelle profondeur (en mètres entiers) la règle des 50 bar donne au moins le rock bottom,
   pour une remontée directe sans palier obligatoire, avec ou sans 3 min de palier de sécurité à 5 m. 0 : dès 1 m, elle ne suffit pas. */
function depth50(V, safe) {
  const rb = d => { const pm = trajets(vitesse(st), d, 0).reduce((s, [a, b, t]) => s + t * (pAmb(a) + pAmb(b)) / 2, 0) + (safe ? 3 * pAmb(5) : 0); return [arrondi10((st.rbt * pAmb(d) + pm) * st.sacb * st.rbf * st.rbn / V), Math.ceil(S50 + pm * st.sacd / V - 1e-9)]; };
  let d = 0;
  while (d < 100) { const [need, has] = rb(d + 1); if (has < need) break; d++; }
  return d;
}
/* Cas de panne servant à vérifier la règle, expliqué avec les réglages en cours. */
const scenAsk = () => st.rbn > 1 ? 'Et si votre binôme tombe en panne d\'air ?' : 'Et en cas de problème au fond ?';
const scenTxt = () => `<p>La règle des 50 bar suppose que tout se passe bien. Pour savoir si elle suffit aussi en cas de problème, l'appli imagine le pire moment : à la fin du fond, ${st.rbn > 1 ? 'votre binôme n\'a plus d\'air et respire sur votre bloc' : 'un problème survient et vous restez seul sur votre bloc'}. Réglez ici ce scénario :</p>
  <ul><li><b>Résolution au fond</b> : ${st.rbt > 0 ? `${num(st.rbt)} min passée${st.rbt >= 2 ? 's' : ''} au fond à régler le problème avant de remonter.` : '0 = vous remontez aussitôt.'}</li>
  <li><b>Facteur de stress</b> : ${num(st.rbf)} = ${st.rbf > 1 ? `on respire ${st.rbf === 2 ? 'deux' : num(st.rbf)} fois plus vite que d'habitude.` : 'on respire comme d\'habitude.'}</li>
  <li><b>Plongeurs sur le bloc</b> : ${st.rbn > 1 ? '2 = vous et votre binôme.' : '1 = vous seul.'}</li></ul>`;
function tip50({ t50, rbBar, V, after, sec }) {
  const who = `${st.rbn > 1 ? st.rbn + ' plongeurs' : '1 plongeur'} sur le bloc, RMV de ${num(st.sacb)} L/min, stress × ${num(st.rbf)}, ${num(st.rbt)} min de résolution au fond`;
  const cell = d => d >= 100 ? '100 m et plus' : d ? d + ' m' : 'jamais', vols = [...new Set([10, 12, 15, 18, V])].sort((a, b) => a - b);
  const stops = sim.plan.stops.length > 0, d0 = depth50(V, false), d1 = depth50(V, true), team = st.rbn > 1 ? `à ${st.rbn} sur le même bloc` : 'seul, sous stress';
  return `<p><b>Ce qu'elle suppose</b> : une remontée normale, seul sur son bloc et au calme. Les 50 bar sont la marge pour l'imprévu.</p>
    <p><b>Le cadre où elle suffit, d'après ce calcul :</b></p>
    <ul><li>pleine eau, avec un accès direct à la surface ;</li><li>aucun palier obligatoire${st.rbt > 0 ? `, même en restant ${num(st.rbt)} min de plus au fond pour régler la panne` : ''} ;</li><li>une profondeur qui ne dépasse pas celle du tableau, pour votre bloc.</li></ul>
    <p>Dans ce cadre, le gaz restant couvre aussi une panne en fin de fond : ${who}.</p>
    <table class="mini s50"><tr><th>Bloc</th><th>Profondeur max., remontée directe</th><th>Profondeur max., avec 3 min à 5 m</th></tr>${vols.map(v => `<tr${v === V ? ' class="me"' : ''}><td>${num(v)} L</td><td>${cell(depth50(v, false))}</td><td>${(d => d < 5 ? 'ne suffit pas' : cell(d))(depth50(v, true))}</td></tr>`).join('')}</table>
    <p><b>Sur votre plongée</b> (${st.dep} m, bloc de ${num(V)} L) : ${!stops && after
      ? `vous passez sur ${after.g.name} à ${num(after.d)} m. Le tableau, fait pour remonter jusqu'en surface sur le bloc de fond, ne s'applique donc pas. Jusqu'à ce changement, la règle fait quitter le fond à ${t50} bar, le rock bottom à ${rbBar} bar : ${t50 >= rbBar ? 'elle couvre aussi la panne' : 'elle ne couvre pas la panne'}.`
      : stops
      ? `il y a des paliers obligatoires, vous êtes hors de ce cadre. La règle fait quitter le fond à ${t50} bar, le rock bottom à ${rbBar} bar.`
      : sec.plan.stops.length ? `le plan n'a pas de palier, mais ${num(st.rbt)} min de plus au fond pour régler la panne en ajouteraient (${paliersTxt(sec.plan)}) : vous êtes hors de ce cadre. La règle fait quitter le fond à ${t50} bar, le rock bottom à ${rbBar} bar.`
      : st.dep <= d1 ? `vous êtes dans ce cadre, même avec 3 min à 5 m.`
      : st.dep <= d0 ? `vous êtes dans ce cadre pour une remontée directe, mais pas si vous ajoutez 3 min à 5 m.`
      : `vous êtes trop profond pour ce bloc. La règle fait quitter le fond à ${t50} bar, le rock bottom à ${rbBar} bar.`}</p>
    <p><b>En dehors de ce cadre</b>, elle peut suffire si tout se passe bien, mais plus pour remonter ${team} après une panne. Le rock bottom prend ce cas en compte.</p>
    <p><b>Comment le tableau est calculé</b> : à chaque profondeur, on compare la pression où la règle fait quitter le fond (50 bar + la remontée normale) au rock bottom, arrondi comme partout aux 10 bar supérieurs. Pour changer le cas de panne, ouvrez « ${scenAsk()} », plus bas.</p>
    <p class="refs">📖 Support : <a href="https://tonton-deco.github.io/simulateur-zhl16c/comprendre-la-decompression.pdf#nameddest=section.6.2" target="_blank" rel="noopener">§ 6.2, p. 70</a> <span class="rsep">·</span> ▶ Vidéo : <a href="https://youtu.be/uccEMmGAiP8" target="_blank" rel="noopener">Rock bottom en plongée</a></p>`;
}
/* Détail d'un besoin sous stress : débit, résolution au fond, remontée sur ce gaz. */
function calcHtml({ rmv, name, asc, res, L, V, rb, pal = '', next }) {
  const rate = rmv * st.rbf * st.rbn, rL = res ? st.rbt * pAmb(st.dep) * rate : 0, rows = [], row = (...a) => rows.push(calcRow(...a));
  row('Débit', `${st.rbn} plongeur${st.rbn > 1 ? 's' : ''} × ${num(rmv)} L/min × stress ${num(st.rbf)} = ${num(rate)} L/min`, num(rate) + ' L/min', '');
  if (rL) row('Résolution au fond', `${num(st.rbt)} min à ${st.dep} m.${steps([['Pression à cette profondeur', pTxt(st.dep)], ['Litres', `${num(rate)} L/min × ${f(pAmb(st.dep), 3)} × ${num(st.rbt)} min = ${lit(rL)}`], pwTxt(rL, V)])}`, lit(rL), brs(rL / V));
  if (asc.min) row(`Remontée (${name})`, ascTxt(asc, rate, V), lit(L - rL), brs((L - rL) / V));
  row(rb ? 'Rock bottom' : 'Besoin', rL && asc.min ? `${lit(rL)} + ${lit(L - rL)} = ${lit(L)}<br>${lit(L)} ÷ bloc de ${num(V)} L = ${rb ? totBar(L / V, 10) : brs(L / V)}` : '', lit(L), rb ? totBar(L / V, 10) : brs(L / V), 'tot');
  return `<table>${rows.join('')}</table>${rb ? `<p>Arrondi aux 10 bar supérieurs : <b class="yel">${rb} bar</b>.</p>` : ''}${pal}<p>${next}</p>${PRES}`;
}
/* Ajoute le pas i de la remontée au cumul a (durée, pression × durée) et à ses étapes : même vitesse à la suite = même étape. */
const addStep = (a, S, i) => addLeg(a, S[i - 1].d, S[i].d, S[i].t - S[i - 1].t);
function addLeg(a, d0, d1, dt) {
  if (dt < 1e-9) return;
  a.min += dt; a.pm += dt * (pAmb(d0) + pAmb(d1)) / 2;
  const v = (d0 - d1) / dt, e = a.legs[a.legs.length - 1];
  if (e && Math.abs(e.v - v) < 1e-6) { e.b = d1; e.t += dt; } else a.legs.push({ a: d0, b: d1, t: dt, v });
}
const ascNew = () => ({ min: 0, pm: 0, legs: [] });
function gasPlan() {
  const ccr = st.circ === 'ccr';
  decoInputs();
  $('methrow').hidden = $('meth').hidden = ccr; $('rbvid').hidden = ccr || st.meth !== 'rb'; if (ccr) { $('tip-meth').hidden = true; document.querySelector('[data-tip=tip-meth]').setAttribute('aria-expanded', 'false'); } $('sacline').hidden = $('numset').hidden = $('rbset').hidden = ccr && !st.bail; $('tip-sac').hidden = $('sacline').hidden || !openTips.has('tip-sac');
  const s50 = !ccr && st.meth === 's'; $('s50line').hidden = $('scenline').hidden = !s50; $('rbset').classList.toggle('scen', s50); if (s50) { $('scenq').textContent = $('scenb').title = scenAsk(); $('scenb').setAttribute('aria-label', 'Tonton explique : ' + scenAsk()); $('scenb').setAttribute('aria-expanded', openTips.has('rbset')); $('scen-i').innerHTML = scenTxt(); } $('tip-s50').hidden = !(s50 && openTips.has('tip-s50'));
  $('ccrcons').hidden = !ccr; $('cons-t').textContent = ccr ? 'Bailout' : 'Règles de consommation';
  if (ccr) return bailPlan();
  const S = sim.S, eb = sim.endBottom, bottom = S[0].gas, used = new Map(), cum = [new Map()];
  for (let i = 1; i < S.length; i++) {
    const dt = S[i].t - S[i - 1].t, g = S[i].sg, sac = i <= eb ? st.sacb : st.sacd;
    const l = sac * dt * (pAmb(S[i - 1].d) + pAmb(S[i].d)) / 2;
    used.set(g, (used.get(g) || 0) + l);
    cum.push(new Map(used));
  }
  const atEnd = cum[eb].get(bottom) || 0, total = used.get(bottom) || 0;
  // Remontée prévue, sans panne, sur le gaz de fond
  const asc = ascNew(); let after = null;
  for (let i = eb + 1; i < S.length; i++) if (S[i].sg === bottom) addStep(asc, S, i); else after = after || { g: S[i].sg, d: S[i - 1].d };
  // Rock bottom : résolution au fond + partie de la remontée de secours sur le gaz de fond, à n plongeurs sous stress
  const sec = secours(); let rbL = st.rbt * pAmb(st.dep) + sec.asc.get(bottom).pm;
  rbL *= st.sacb * st.rbf * st.rbn;
  const rbBar = arrondi10(rbL / st.vb);
  const cyl = [];
  {
    const pEnd = net(st.pb - atEnd / st.vb), pSurf = net(st.pb - total / st.vb);
    const t50raw = S50 + (total - atEnd) / st.vb, t50 = Math.ceil(t50raw - 1e-9), short50 = st.meth === 's' && t50 < rbBar && t50 <= st.pb;
    const turn = st.meth === 'rb' ? rbBar : st.meth === 's' ? t50raw : st.pb * 2 / 3;
    if (st.meth === 's') $('tip-s50-t').innerHTML = tip50({ t50, rbBar, V: st.vb, after, sec });
    const ok = regleTenue(st.meth, { V: st.vb, P0: st.pb, atEnd, total, rbBar });
    // La règle est tenue avec un peu moins que la pression affichée, arrondie au bar supérieur : la fin du fond s'arrondit alors comme elle.
    const pFin = st.meth === 's' && ok ? Math.max(pEnd, t50) : pEnd;
    let tRB = sim.tEnd;
    for (let i = 1; i <= eb; i++) if (st.pb - (cum[i].get(bottom) || 0) / st.vb < rbBar - 1e-9) { tRB = S[i].t; break; }
    let tTurn = sim.tEnd;
    for (let i = 1; i <= eb; i++) if (st.pb - (cum[i].get(bottom) || 0) / st.vb < turn - 1e-9) { tTurn = S[i].t; break; }
    // Un écart qui s'arrondirait à 0 se dit « moins de 1 bar » : la couleur et la phrase ne se contredisent jamais.
    const ecart = x => { const n = Math.abs(Math.round(x)), m = x >= -1e-9; return n ? (m ? 'marge +' : 'dépassement ') + n + ' bar' : Math.abs(x) < 1e-9 ? 'juste ce qu\'il faut' : (m ? 'marge' : 'dépassement') + ' de moins de 1 bar'; };
    const tenuRB = pEnd >= rbBar - 1e-9, descente = st.dep / st.vdesc;
    const figs = st.meth === 's'
      ? [['Quitter le fond à', t50 + ' bar', 'pour garder 50 bar en surface', 'yel'],
         ['Fin du fond prévue', barTxt(pFin), ecart(ok ? pFin - t50 : pEnd - turn), ok ? 'grn' : 'cor'],
         ['Arrivée en surface', barTxt(pSurf), pSurf < 0 ? manque(pSurf, st.vb) : 'objectif : au moins 50 bar', ok ? '' : 'cor']]
      : st.meth === 'rb'
      ? [['Rock bottom', rbBar + ' bar', 'remontée obligatoire dès ' + rbBar + ' bar', 'yel'],
         tenuRB
           ? ['Limite atteinte en premier', 'Temps de fond', `${Math.round(pEnd)} bar restants à la fin des ${st.bot} min, RB jamais atteint`, 'grn']
           : rbBar >= st.pb
           ? ['Limite atteinte en premier', 'RB dès le départ', `le bloc plein n'a que ${st.pb} bar`, 'cor']
           : ['Limite atteinte en premier', 'RB à ' + mmss(tRB), 'plan à raccourcir : RB atteint ' + (tRB < descente - 1e-9 ? 'pendant la descente' : `après ${Math.floor(tRB - descente + 1e-9)} min de fond sur ${st.bot} prévues`), 'cor'],
         ['Arrivée en surface', barTxt(pSurf), pSurf >= 0 ? 'consommation normale' : manque(pSurf, st.vb), pSurf >= 0 ? '' : 'cor']]
      : [['Demi-tour', Math.round(turn) + ' bar', 'un tiers consommé : on remonte', 'yel'],
         ['Fin du fond prévue', barTxt(pEnd), ecart(pEnd - turn), pEnd >= turn - 1e-9 ? 'grn' : 'cor'],
         ['Arrivée en surface', barTxt(pSurf), pSurf < 0 ? manque(pSurf, st.vb) : 'réserve visée ≥ ' + Math.round(st.pb / 3) + ' bar', pSurf >= st.pb / 3 - 1e-9 ? '' : 'cor']];
    const fond = t => Math.max(0, Math.floor(t - descente + 1e-9)), qui = st.rbn > 1 ? st.rbn + ' plongeurs' : 'le plongeur';
    /* Bulle « Qu'est-ce qui fait remonter en premier ? », pareille pour les trois règles :
       la plongée réglée et qui décide, une remarque, puis la comparaison avec les deux autres règles. Le fonctionnement des règles est dans « Quelle règle choisir ? ». */
    const apres = t => t < descente - 1e-9 ? 'pendant la descente, avant même d\'arriver au fond' : t - descente < 1 ? `dès la première minute de fond, sur ${st.bot} prévues` : `après ${fond(t)} min de fond, sur ${st.bot} prévues`;
    const bar = x => Math.round(x) + ' bar', enPlus = x => Math.round(x) > 0 ? `soit ${bar(x)} de plus` : 'juste ce qu\'il faut', finPlan = quoi => `<b>C'est le plan qui décide :</b> la fin des ${st.bot} min arrive avant ${quoi}. Il reste alors ${bar(pFin)}`;
    const R = st.meth === 's' ? {
      nom: 'La règle des 50 bar', seuil: `quitter le fond à ${t50} bar`,
      cas: ok
        ? `${finPlan(`les ${t50} bar`)}, ${enPlus(pFin - t50)}, et ${bar(pSurf)} en surface.`
        : t50 > st.pb
        ? `<b>Votre bloc ne suffit pas :</b> pour arriver en surface avec 50 bar, il faudrait quitter le fond à ${t50} bar. Votre bloc plein n'en a que ${st.pb}.`
        : `<b>C'est la règle des 50 bar qui décide :</b> elle arrive avant la fin du plan. Votre bloc descend à ${t50} bar ${apres(tTurn)}. Il faut remonter à ce moment-là : en restant jusqu'au bout, ${pSurf < 0 ? 'le bloc serait vide avant la surface' : Math.round(pSurf) >= S50 ? 'il resterait un peu moins que les 50 bar voulus en surface' : `il ne resterait que ${bar(pSurf)} en surface`}.`,
      fin: ''
    } : st.meth === 'rb' ? {
      nom: 'Le rock bottom', seuil: `quitter le fond à ${rbBar} bar`,
      cas: rbBar === st.pb
        ? `<b>Votre bloc ne suffit pas :</b> pour ramener ${qui} en cas de panne à la fin du fond, il faudrait ${rbBar} bar. C'est tout le bloc plein : il ne resterait rien pour la plongée elle-même.`
        : rbBar > st.pb
        ? `<b>Votre bloc ne suffit pas :</b> pour ramener ${qui} en cas de panne à la fin du fond, il faudrait ${rbBar} bar. Votre bloc plein n'en a que ${st.pb}.`
        : tenuRB && pSurf < 0
        ? `<b>Votre bloc ne suffit pas :</b> le rock bottom n'est pas atteint au fond, mais vos paliers consomment trop. Le bloc serait vide avant la surface.`
        : tenuRB
        ? `${finPlan('le rock bottom')}, ${enPlus(pEnd - rbBar)}. On remonte à l'heure prévue.`
        : `<b>C'est le rock bottom qui décide :</b> il arrive avant la fin du plan. Votre bloc descend à ${rbBar} bar ${apres(tRB)}. Il faut remonter à ce moment-là : en restant plus longtemps, il n'y aurait plus assez de gaz pour ramener ${qui} en cas de panne.`,
      fin: pSurf >= 0 ? `<b>${tenuRB ? 'À retenir' : 'Attention au piège'} :</b> l'arrivée en surface (${bar(pSurf)}) suppose que tout se passe bien, en suivant le plan saisi. Le rock bottom couvre l'autre cas : une panne au pire moment, en fin de fond, ${st.rbn > 1 ? `à ${st.rbn} sur un seul bloc et ` : ''}sous stress, soit ${Math.round(rbL)} L (${rbBar} bar).` : ''
    } : {
      nom: 'La règle des tiers', seuil: `demi-tour à ${bar(turn)} (${st.pb} − ${st.pb} ÷ 3)`,
      cas: ok
        ? `${finPlan('le demi-tour')}, ${enPlus(pEnd - turn)}.`
        : pEnd >= turn - 1e-9
        ? `<b>La réserve est entamée :</b> le demi-tour n'est pas atteint au fond, mais la remontée et ses paliers consomment plus d'un tiers du bloc. ${pSurf < 0 ? 'Il serait vide avant la surface.' : Math.round(pSurf) >= Math.round(st.pb / 3) ? `Il resterait un peu moins que les ${bar(st.pb / 3)} voulus en surface.` : `Il ne resterait que ${bar(pSurf)} en surface, au lieu de ${bar(st.pb / 3)}.`}`
        : `<b>C'est la règle des tiers qui décide :</b> elle arrive avant la fin du plan. Le premier tiers est consommé ${apres(tTurn)}. Il faut remonter à ce moment-là : en restant plus longtemps, vous prenez sur le gaz du retour et de la réserve.`,
      fin: ok && `<b>À retenir :</b> le dernier tiers est la réserve. Il devrait rester au moins ${Math.round(st.pb / 3)} bar en surface (ici ${pSurf < 0 ? 'le bloc serait vide avant' : bar(pSurf)}).`
    };
    /* Les trois règles sur la même plongée, de celle qui fait partir le plus tôt à celle qui laisse le plus de temps. */
    function comparer() {
      const L = [{ m: 'rb', nom: 'Rock bottom', p: rbBar }, { m: 't', nom: 'Tiers', p: Math.round(st.pb * 2 / 3), brut: st.pb * 2 / 3 }, { m: 's', nom: '50 bar en surface', p: t50, brut: t50raw }].sort((a, b) => b.p - a.p);
      for (const x of L) {
        x.quand = x.p > st.pb ? 'plus que le bloc plein' : 'pas atteint';
        if (x.p <= st.pb) for (let i = 1; i <= eb; i++) if (st.pb - (cum[i].get(bottom) || 0) / st.vb < (x.brut ?? x.p) - 1e-9) { x.quand = S[i].t < descente - 1e-9 ? 'atteint pendant la descente' : `atteint après ${fond(S[i].t)} min`; break; }
        if (x.m === 't' && x.quand === 'pas atteint' && pSurf < st.pb / 3 - 1e-9) x.quand = 'pas atteint au fond, mais la remontée entame la réserve';
      }
      const moi = L.find(x => x.m === st.meth), panne = `ramener ${qui} en cas de panne`, moins = L.filter(x => x.p < rbBar), plus = L.filter(x => x.p > rbBar), noms = l => l.map(x => x.m === 's' ? 'les 50 bar' : 'les tiers').join(' et '), maj = t => t[0].toUpperCase() + t.slice(1);
      const mot = L.every(x => x.quand === 'pas atteint')
        ? [`Avec ce plan, aucune des trois n'est atteinte : vous remontez à la fin des ${st.bot} min dans tous les cas. La différence apparaîtrait en restant plus longtemps.`]
        : st.meth === 'rb'
        ? [moins.length ? `${maj(noms(moins))} laissent partir plus tard que le rock bottom : plus de temps au fond, mais pas assez de gaz pour ${panne}.` : '',
           plus.length ? `${maj(noms(plus))} font partir plus tôt que le rock bottom : moins de temps au fond, mais plus de réserve.` : '',
           t50 > rbBar ? `En partant à ${rbBar} bar, même sans panne, ${(p => p < 0 ? 'le bloc serait vide avant la surface' : Math.round(p) >= S50 ? 'vous arriveriez en surface avec un peu moins de 50 bar' : `vous arriveriez en surface avec ${bar(p)}, donc moins de 50`)(rbBar - (total - atEnd) / st.vb)}.` : '']
        : moi.p < rbBar ? [`Votre règle laisse partir plus tard que le rock bottom : plus de temps au fond, mais pas assez de gaz pour ${panne}.`]
        : moi.p > rbBar ? [`Votre règle fait partir plus tôt que le rock bottom : moins de temps au fond, mais plus de réserve. Elle couvre donc aussi la panne qu'il prévoit.`]
        : [`Votre règle et le rock bottom font partir à la même pression.`];
      if (st.meth === 't') mot.push(`Sous plafond, gardez les tiers : les deux autres ne comptent pas le trajet du retour.`);
      return `<h4>Et avec les autres règles ?</h4><p>De la plus prudente à celle qui laisse le plus de temps :</p><ul>${L.map(x => `<li>${x === moi ? '<b>' : ''}${x.nom} : ${x.p} bar${x === moi ? '</b> (votre règle)' : ''}, ${x.quand}</li>`).join('')}</ul><p>${mot.filter(Boolean).join(' ')}</p>`;
    }
    const tip = `<h4>Avec vos réglages</h4><ul><li>Le plan : ${st.bot} min de fond à ${st.dep} m</li><li>${R.nom} : ${R.seuil}</li></ul><p>${R.cas}</p>${R.fin ? `<p class="tipfin">${R.fin}</p>` : ''}${ok ? '' : '<div class="prop" id="prop"></div>'}${comparer()}`;
    cyl.push({ g: bottom, name: bottom.name + ' (fond)', V: st.vb, P0: st.pb, need: total, pEnd, pSurf, turn, ok, risque: pSurf < 0 || !tenuRB, figs, tip,
      calc: st.meth === 'rb' ? calcHtml({ rmv: st.sacb, name: bottom.name, asc: sec.asc.get(bottom), res: true, L: rbL, V: st.vb, rb: rbBar, pal: secoursTxt(sec), next: sec.after
        ? `<b>Jusqu'où va ce calcul ?</b> Jusqu'à ${num(sec.after.d)} m, au passage sur ${sec.after.g.name}. Ensuite, chaque plongeur est supposé respirer son propre bloc de déco. La perte d'un bloc de déco n'est donc pas couverte par ce rock bottom.`
        : `<b>Jusqu'où va ce calcul ?</b> Jusqu'à la surface : toute la remontée se fait sur le bloc de fond.` }) : st.meth === 's' ? calc50(bottom.name, asc, st.vb, rbBar, after) : calcTiers(st.pb, st.vb),
      note: (st.meth === 'rb' && rbBar >= st.pb ? `Plan infaisable avec ce bloc : le rock bottom (${rbBar} bar) ${rbBar > st.pb ? 'dépasse le' : 'prend tout le'} bloc plein (${st.pb} bar). La question juste en dessous propose quoi changer. ` : '') + (st.meth === 's' && t50 > st.pb ? `Plan infaisable avec ce bloc : il faudrait quitter le fond à ${t50} bar, et le bloc plein n'en a que ${st.pb}. La question juste en dessous propose quoi changer. ` : '') + (short50 ? `Quitter le fond à ${t50} bar suffit si tout se passe bien, pas pour remonter ${st.rbn > 1 ? `à ${st.rbn} sur ce bloc` : 'sous stress'} après une panne : avec vos réglages, il faudrait quitter le fond à ${rbBar} bar (rock bottom). ` : '') + (pSurf < 0 ? 'Bloc vide avant la surface. ' : '') });
  }
  for (const [g, l] of used) {
    if (g === bottom) continue;
    const V = dV(g.name), P0 = dP(g.name), pSurf = net(P0 - l / V), need15 = l * 1.5;
    cyl.push({ g, name: g.name + ' (déco)', V, P0, need: l, pSurf, turn: l / 2 / V, ok: need15 <= V * P0 + 1e-9, risque: need15 > V * P0 + 1e-9,
      note: `Besoin ${litHaut(l)} L, ${barPris(P0, pSurf)} bar ; avec la réserve d'un tiers ${litHaut(need15)} L, ${litHaut(need15 / V)} bar. ${pSurf < 0 ? `Bloc ${manque(pSurf, V)}` : `Reste ${Math.round(pSurf)} bar en surface`}.` });
  }
  GP = { cum, cyl, rbBar };
  renderGas();
}
/* Bars pris dans un bloc : ce qui est pris et ce qui reste, une fois arrondis, font toujours le bloc plein. */
const barPris = (P0, reste) => reste < 0 ? litHaut(P0 - reste) : num(P0 - Math.round(reste));
/* CCR : la boucle consomme l'O2 métabolique (≈ 1 L/min) quelle que soit la profondeur : non simulée.
   Bailout : gaz pour remonter en circuit ouvert depuis la fin du fond (point le plus défavorable d'un profil carré). */
function bailPlan() {
  const S = sim.S, eb = sim.endBottom, used = new Map(), cum = [new Map()];
  if (!st.bail) {
    $('ccrcons').textContent = 'Sur la boucle, la consommation ne dépend pas de la profondeur : le plongeur consomme son O₂ métabolique (environ 1 L/min) et un peu de diluant à chaque descente. Elle n\'est pas simulée. Choisissez « En bailout » dans les réglages pour calculer le gaz de secours.';
    GP = { cum: S.map(() => new Map()), cyl: [], rbBar: 0 };
    $('methnote').textContent = '';
    $('cyls').innerHTML = '<p class="sm mut">Aucun bloc à dimensionner en remontée sur la boucle.</p>';
    return;
  }
  const k = st.rbf * st.rbn, b0 = sim.bottom;
  // Le bloc se vide au rythme de la remontée affichée, mais jusqu'au besoin complet : résolution au fond et paliers allongés compris.
  const sec = secours(), res = st.rbt * pAmb(st.dep), debit = g => (g === b0 ? st.sacb : st.sacd) * k, prevu = new Map(), fait = new Map();
  for (let i = eb + 1; i < S.length; i++) prevu.set(S[i].sg, (prevu.get(S[i].sg) || 0) + (S[i].t - S[i - 1].t) * (pAmb(S[i - 1].d) + pAmb(S[i].d)) / 2);
  used.set(b0, res * debit(b0));
  for (let i = 1; i < S.length; i++) {
    if (i > eb) {
      const g = S[i].sg, a = sec.asc.get(g); fait.set(g, (fait.get(g) || 0) + (S[i].t - S[i - 1].t) * (pAmb(S[i - 1].d) + pAmb(S[i].d)) / 2);
      used.set(g, ((g === b0 ? res : 0) + fait.get(g) * (a ? a.pm / prevu.get(g) : 1)) * debit(g));
    }
    cum.push(new Map(i > eb ? used : []));
  }
  for (const [g, a] of sec.asc) used.set(g, ((g === b0 ? res : 0) + a.pm) * debit(g));
  const cyl = [];
  for (const [g, l] of used) {
    const isB = g === b0, V = isB ? st.vb : dV(g.name), P0 = isB ? st.pb : dP(g.name), reste = net(P0 - l / V), ok = reste >= 0;
    cyl.push({ g, name: g.name.replace(' bailout', '') + (isB ? ' (bailout fond)' : ' (bailout déco)'), V, P0, need: l, pSurf: reste, ok, risque: !ok,
      calc: calcHtml({ rmv: isB ? st.sacb : st.sacd, name: g.name.replace(' bailout', ''), asc: sec.asc.get(g) || ascNew(), res: isB, L: l, V, rb: 0, pal: isB ? secoursTxt(sec) : '', next: used.size > 1
        ? 'Chaque gaz est compté sur sa partie de la remontée. La perte d\'un bloc de bailout n\'est pas couverte.'
        : 'Ce gaz est compté jusqu\'à la surface.' }),
      note: `Besoin ${litHaut(l)} L, soit ${barPris(P0, reste)} bar${isB && st.rbt ? `, dont ${f(st.rbt, 1)} min de résolution au fond` : ''}. ${ok ? `Reste ${Math.round(reste)} bar à l'arrivée.` : `Bloc trop petit : il manque ${litHaut(-reste * V)} L.`}` });
  }
  $('ccrcons').textContent = `Gaz de secours pour quitter le fond en circuit ouvert au pire moment, la fin du fond : ${st.rbt > 0 ? `${num(st.rbt)} min de résolution à ${st.dep} m, puis ` : ''}toute la remontée en bailout, paliers compris${st.rbt > 0 ? ' (ceux d\'un fond prolongé d\'autant)' : ''}. Il est prévu pour ${st.rbn > 1 ? st.rbn + ' plongeurs qui respirent chacun' : '1 plongeur qui respire'} ${stressRate(st.sacb, 'RMV fond')} sur le bailout fond${used.size > 1 ? ` et ${stressRate(st.sacd, 'RMV déco')} sur les gaz de déco` : ''}.`;
  GP = { cum, cyl, rbBar: 0 };
  renderGas();
}
/* Remontée de secours : la panne arrive à la fin du fond, et les minutes de résolution, respirées sur le gaz de fond (ou le bailout), chargent encore les tissus.
   Les paliers sont donc ceux d'un fond prolongé d'autant. asc : durée, pression × durée et étapes pour chaque gaz ; after : premier gaz de déco. */
const finFond = () => { const e = sim.S[sim.endBottom]; return { n: e.Tn, h: e.Th }; };
const resolution = T => st.rbt > 0 ? seg(T, st.dep, st.dep, st.rbt, sim.bottom) : T;
function secours() {
  const T = resolution(finFond()), plan = st.rbt > 0 ? planAscent(T, st.dep, st.lo / 100, st.hi / 100, sim.G, sim.bottom) : sim.plan, asc = new Map([[sim.bottom, ascNew()]]); let after = null;
  for (const [g, a, b, t] of etapes(plan, T, st.dep, sim.G, sim.bottom, st.hi / 100)) {
    if (!asc.has(g)) asc.set(g, ascNew());
    addLeg(asc.get(g), a, b, t); if (g !== sim.bottom) after = after || { g, d: a };
  }
  return { plan, asc, after };
}
/* Phrase de « Voir le calcul » : d'où viennent les paliers comptés. */
const secoursTxt = x => st.rbt > 0 ? `<p><b>Quels paliers sont comptés ?</b> Pendant la résolution au fond, les tissus continuent de se charger. Les paliers sont donc ceux d'un fond de ${num(st.bot + st.rbt)} min (${st.bot} prévues + ${num(st.rbt)} de résolution) : ${paliersTxt(x.plan)}${paliersTxt(x.plan) === paliersTxt(sim.plan) ? ', comme dans le plan' : `. Le plan, sans panne : ${paliersTxt(sim.plan)}`}.</p>` : '';
/* Remontée depuis l'état T à la profondeur d si aucun gaz de déco n'est utilisable : tout se fait sur le gaz de fond (ou le bailout de fond). */
const planSansDeco = (T, d) => planAscent(T, d, st.lo / 100, st.hi / 100, makeGas(sim.bottom, [], sim.G.va), sim.bottom);
const paliersTxt = p => { const n = p.stops.reduce((s, x) => s + x.m, 0), l = p.stops; return !l.length ? 'aucun palier' : l.length === 1 ? `${n} min de palier à ${l[0].d} m` : `${n} min de paliers, de ${l[0].d} à ${l[l.length - 1].d} m`; };
/* Litres demandés au bloc de fond si les gaz de déco sont perdus à la fin du fond, et litres dont il dispose à ce moment-là. */
function perteDeco() {
  const ccr = st.circ === 'ccr', T = ccr ? resolution(finFond()) : finFond(), c = GP.cyl[0], G = makeGas(sim.bottom, [], sim.G.va);
  const p = planSansDeco(T, st.dep), pm = barMinutes(etapes(p, T, st.dep, G, sim.bottom, st.hi / 100)).get(sim.bottom);
  return { p, prevu: ccr ? secours().plan : sim.plan, besoin: ccr ? (st.rbt * pAmb(st.dep) + pm) * st.sacb * st.rbf * st.rbn : pm * st.sacd, reste: ccr ? c.V * c.P0 : c.pEnd * c.V };
}
function perteTip() {
  const l = blocsDeco(); if (!l.length || !GP.cyl.length) return '';
  const ccr = st.circ === 'ccr', un = l.length === 1, noms = liste(l.map(g => g.name)), bloc = ccr ? 'bailout de fond' : 'bloc de fond', x = perteDeco(), b = sim.bottom, ok = x.besoin <= x.reste + 1e-9, dispo = Math.max(0, litBas(x.reste)), faut = litBesoin(x.besoin, x.reste), ask = un ? 'Et si je perds mon gaz de déco ?' : 'Et si je perds mes gaz de déco ?', open = openTips.has('tip-perte');
  const t = `<p>Une fuite, un détendeur en panne, un bloc perdu : c'est un accident possible. Toute la remontée se fait alors sur le ${bloc}, avec un gaz qui désature moins vite.</p>
    <h4>Si cela arrive à la fin de vos ${st.bot} min à ${st.dep} m</h4>
    <ul><li><b>Prévu, avec ${noms} :</b> ${paliersTxt(x.prevu)}, remontée en ${Math.ceil(x.prevu.tts - 1e-9)} min.</li><li><b>Sans ${noms} :</b> ${paliersTxt(x.p)}, remontée en ${Math.ceil(x.p.tts - 1e-9)} min.</li><li><b>Gaz du ${bloc} :</b> il faut ${faut} L pour cette remontée. ${x.reste < -1e-9 ? `Il serait déjà vide avant la fin du fond : <b>il manque ${faut + litHaut(-x.reste)} L</b> en tout.` : `${ccr ? 'Il en contient' : 'Il en reste'} ${dispo} L : ${ok ? 'c\'est suffisant.' : `<b>il manque ${faut - dispo} L</b>, ${x.p.stops.length ? 'les paliers ne pourraient pas être faits en entier' : 'le bloc serait vide avant la surface'}.`}`}</li></ul>
    ${b.o2 * PS < .16 ? '<p><b>Attention :</b> ce gaz est trop pauvre en oxygène pour être respiré près de la surface (hypoxie).</p>' : ''}
    <p>${ccr ? `Calcul avec votre scénario de panne : ${num(st.rbt)} min au fond, stress × ${num(st.rbf)}, ${st.rbn} plongeur${st.rbn > 1 ? 's' : ''}.${st.rbt > 0 ? ' Les paliers tiennent compte de ces minutes en plus au fond.' : ''}` : `Calcul pour vous seul, au calme (RMV déco de ${num(st.sacd)} L/min), sans la panne d'air d'un binôme.`} Le plan et le temps sans palier (NDL) affichés, eux, comptent sur ${noms}.</p>`;
  return `<div class="ttline"><button type="button" class="tt-av ttq" data-tip="tip-perte" aria-expanded="${open}" aria-controls="tip-perte" title="${ask}" aria-label="Tonton explique : ${ask}"></button><span class="ttx">${ask}<i></i></span></div>
    <div class="ttpop" id="tip-perte"${open ? '' : ' hidden'}><div class="tt-say">${insec(t).replace(/ ([:?!])/g, '\u00a0$1')}</div></div>`;
}
function renderGas() {
  const calc = (c, i) => c.calc ? `<button type="button" class="act calcq" data-calc="calc-${i}" aria-expanded="${openTips.has('calc-' + i)}" aria-controls="calc-${i}">Voir le calcul</button><div class="calc" id="calc-${i}"${openTips.has('calc-' + i) ? '' : ' hidden'}>${c.calc}</div>` : '';
  /* Gaz trop juste alors qu'il y a des paliers : lien vers la vidéo sur l'accident de décompression, une seule fois, dans la première alerte. */
  const iAdd = sim.plan.stops.length ? GP.cyl.findIndex(c => c.risque) : -1;
  const alerte = (note, i) => { const t = [note, ...(i === iAdd ? ["Si le gaz manque, des paliers peuvent être écourtés, avec un risque d'accident de décompression.", `<a class="vid addvid" href="https://youtu.be/Ls9wAnbQb9c" target="_blank" rel="noopener">${document.querySelector('#rbvid svg').outerHTML}L'accident de décompression en vidéo</a>`] : [])].filter(Boolean); return t.length ? `<div class="tt ttwarn" role="alert"><span class="tt-av"></span><div class="tt-say">${t.map(x => `<p>${x}</p>`).join('')}</div></div>` : ''; };
  $('cyls').innerHTML = GP.cyl.map((c, i) => {
    const pct = v => Math.max(0, Math.min(100, v / c.P0 * 100));
    if (c.figs) return `<div class="cyl"><div class="hd"><b>${c.name}</b><span>${f(c.V, 1)} L × ${c.P0} bar = ${litBas(c.V * c.P0)} L · <span class="${c.ok ? 'ok' : 'ko'}">${st.meth === 's' ? (c.ok ? 'règle respectée' : 'règle non respectée') : c.ok ? 'suffisant' : 'insuffisant'}</span></span></div>
      <div class="figs">${c.figs.map(x => `<div><div class="k">${x[0]}</div><div class="v ${x[3]}">${x[1]}</div><div class="n">${x[2]}</div></div>`).join('')}</div>${calc(c, i)}
      <div class="tank${c.ok ? '' : ' ko'}"><div class="left" style="width:${pct(c.pEnd)}%"></div><div class="rb" style="left:calc(${pct(c.turn)}% - 1px)"></div></div>
      ${alerte(c.note, i)}<div class="n">Barre : pression en fin de fond ; repère jaune : ${st.meth === 'rb' ? 'rock bottom' : st.meth === 's' ? 'pression à laquelle quitter le fond' : 'demi-tour'}.</div>
      <div class="ttline"><button type="button" class="tt-av ttq" data-tip="tip-gas" aria-expanded="${openTips.has('tip-gas')}" aria-controls="tip-gas" title="Qu'est-ce qui fait remonter en premier ?" aria-label="Tonton explique ce qui fait remonter en premier"></button><span class="ttx">Qu'est-ce qui fait remonter en premier ?<i></i></span></div>
      <div class="ttpop" id="tip-gas"${openTips.has('tip-gas') ? '' : ' hidden'}><div class="tt-say">${c.tip}</div></div></div>`;
    return `<div class="cyl"><div class="hd"><b>${c.name}</b><span>${f(c.V, 1)} L × ${c.P0} bar = ${litBas(c.V * c.P0)} L · <span class="${c.ok ? 'ok' : 'ko'}">${c.ok ? 'suffisant' : 'insuffisant'}</span></span></div>
      <div class="tank${c.ok ? '' : ' ko'}"><div class="left" style="width:${pct(c.pSurf)}%"></div><div class="use" style="width:${100 - pct(c.pSurf)}%"></div>${c.turn === undefined ? '' : `<div class="rb" style="left:calc(${pct(c.turn)}% - 1px)"></div>`}</div>
      <div class="n">${c.note}</div>${alerte('', i)}${calc(c, i)}</div>`;
  }).join('') + (GP.cyl.length > 1 && st.circ !== 'ccr' ? `<p class="sm mut">Blocs de déco : barre = gaz restant en surface, repère jaune = réserve d'un tiers.</p>` : '') + blocTip() + perteTip();
  propVoir(); tropVideo();
  if (st.circ === 'ccr') { $('methnote').textContent = 'Barre : gaz restant à l\'arrivée ; vide : gaz utilisé par le bailout.'; return; }
  $('rbset').hidden = st.meth === 't' || (st.meth === 's' && !openTips.has('rbset'));
  $('methnote').textContent = st.meth === 's' ? 'Règle des 50 bar : quitter le fond à temps pour arriver en surface avec 50 bar.' : st.meth === 'rb'
    ? 'Détail du calcul : « Voir le calcul », dans « Bilan des blocs ».'
    : 'Règle des tiers : le fond ne doit pas consommer plus d\'un tiers du bloc, la plongée entière pas plus de deux tiers.';
  document.querySelectorAll('#meth button').forEach(b => b.classList.toggle('on', b.dataset.m === st.meth));
}
function gasNow(i) {
  const s = sim.S[i], gq = s.gas.ccr ? ['x-o2', 'Comment est calculée la PpO₂ de la boucle ?'] : [st.circ === 'ccr' ? 'cons-t' : 'methrow', st.circ === 'ccr' ? 'Pression du bloc de bailout : que veut dire cette case ?' : 'Pression du bloc et rock bottom : que veut dire cette case ?'];
  if (!releve && $('gasq').dataset.open !== gq[0]) { $('gasq').dataset.open = gq[0]; $('gasq').href = '#' + gq[0]; $('gasq').title = gq[1]; $('gasq').setAttribute('aria-label', gq[1]); }
  if (s.gas.ccr) {
    const pa = pAmb(s.d), pp = ppO2(s.gas, pa), cent = x => Math.round(x * 100 + 1e-7); // comparés comme ils s'affichent, au centième
    ecrire('r-gas-k', 'PpO₂ de la boucle');
    ecrire('r-gas', f(pp, 2) + ' bar'); teinte('r-gas', 'aq');
    ecrire('r-gas-n', cent(pp) < cent(s.gas.sp) ? (pa <= s.gas.sp + 1e-9 ? `setpoint ${spf(s.gas.sp)} impossible : O₂ pur à ${f(pa, 2)} bar ambiants` : `setpoint ${spf(s.gas.sp)}`) : cent(pp) > cent(s.gas.sp) ? `au-dessus du setpoint ${spf(s.gas.sp)} : diluant pur` : `setpoint ${spf(s.gas.sp)} · diluant ${s.gas.dil}`);
    return;
  }
  if (st.circ === 'ccr' && !GP.cyl.length) return;
  const c = GP.cyl.find(x => x.g === s.gas) || GP.cyl[0], l = GP.cum[i].get(c.g) || 0, fond = c === GP.cyl[0] && st.circ !== 'ccr' && s.t <= sim.tEnd + 1e-9;
  // Pendant le fond, la pression et le seuil se comparent comme ils s'affichent : la case n'est jamais corail avec « 133 bar » pour un seuil de 133 bar.
  const seuil = fond ? (st.meth === 's' ? Math.ceil(c.turn - 1e-9) : Math.round(c.turn)) : 0, brut = net(c.P0 - l / c.V), p = fond && st.meth === 's' && brut >= c.turn - 1e-9 ? Math.max(brut, seuil) : brut;
  ecrire('r-gas-k', 'Bloc en cours · ' + c.g.name);
  ecrire('r-gas', barTxt(p));
  teinte('r-gas', p < 0 || fond && Math.round(p) < seuil ? 'cor' : 'aq');
  const b = GP.cyl[0], pb = net(b.P0 - (GP.cum[i].get(b.g) || 0) / b.V);
  ecrire('r-gas-n', p < 0 ? manque(p, c.V) : c !== b ? (pb < 0 ? 'bloc de fond vide' : `fond ${Math.round(pb)} bar`) : fond ? (st.meth === 'rb' ? `rock bottom ${seuil} bar` : st.meth === 's' ? `50 bar en surface : remontée à ${seuil} bar` : `tiers : remontée à ${seuil} bar`) : `${Math.round((GP.cum[i].get(c.g) || 0))} L consommés`);
}

