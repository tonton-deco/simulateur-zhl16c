/* Parcours : 9 plongées types, dans l'ordre des chapitres du support, avec une seule idée nouvelle par étape.
   Chaque étape règle l'appli, pose une question avant « Plouf ! », puis explique. Lien direct : #parcours-1 à #parcours-9.
   Tous les chiffres affichés sont calculés par le moteur, jamais écrits dans les textes. */
const PARC_BASE = { circ: 'oc', bail: 0, vdesc: 20, asc: 'buhlmann', o2: .21, he: 0, deco: [], lo: 85, hi: 85, spl: .7, spsw: 10, sph: 1.3, spd: 1.3, spdd: 6,
  meth: 'rb', sacb: 15, sacd: 15, vb: 15, pb: 200, vd: 12, pd: 200, dv: {}, dp: {}, rbt: 1, rbf: 1.7, rbn: 2, cmp: 0, zoom: 0, sync: 't', mode: 'c', sel: -1 };
const mn = r => minSup(r.ascent) + ' min', stopSum = r => r.plan.stops.reduce((a, s) => a + s.m, 0);
const stopList = r => r.plan.stops.length ? r.plan.stops.map(s => `${s.m} min à ${s.d} m`).join(', ') : 'aucun';
const endOf = r => r.S[r.endBottom];
const endNarc = P => f(Math.max(0, (pAmb(P.dep) * (1 - P.he) - PS) / BAR_M), 0) + ' m';
const maxOf = a => a.reduce((m, v, i) => v > a[m] ? i : m, 0);
const DIVE40 = { dep: 40, bot: 20 }, DIVE60 = { dep: 60, bot: 20, deco: ['EAN50'], lo: 50, hi: 80, vb: 24 };
/* P : réglage A ; B : ce qui change dans le réglage B (comparaison) ; ok : rang de la bonne réponse ;
   exp, tab : explication et tableau à partir des plongées calculées a et b ; voir : où regarder ensuite. */
const PARC = [
  { t: 'Des tissus qui se chargent', idee: 'chaque compartiment se charge à sa propre vitesse.', P: { dep: 18, bot: 40, mode: 't' },
    q: () => 'Après 40 min à 18 m, quels compartiments contiennent le plus d\'azote ?', rep: ['Les rapides', 'Les lents', 'Tous autant'], ok: 0,
    exp: a => { const T = endOf(a).T; return `Le plus rapide (${ZH[0].id}, période de ${f(ZH[0].ht)} min) est à l'équilibre avec l'azote respiré, à ${f(T[0], 2)} bar, alors que le plus lent (${ZH[15].id}, ${f(ZH[15].ht)} min) a à peine bougé : ${f(T[15], 2)} bar. Aucun ne dépasse la limite à respecter en surface : la remontée se fait sans palier obligatoire.`; },
    tab: a => [['Paliers', stopList(a)], ['Remontée', mn(a)]],
    voir: ['Voir les 16 compartiments à la fin du fond', 'b-title', 1], sup: ['2.1', '§ 2.1, p. 19'], vid: ['0auqineAJc4?t=105', 'Haldane : d\'où viennent les paliers, à 1:45'] },
  { t: 'Le plafond et les paliers', idee: 'un seul compartiment, le tissu directeur, impose le palier.', P: { dep: 30, bot: 25 },
    q: () => 'Après 25 min à 30 m, il y a des paliers. Quel compartiment impose le premier ?', rep: ['Celui qui contient le plus d\'azote', 'Celui dont le plafond est le plus profond', 'Le plus lent'], ok: 1,
    exp: a => { const s = endOf(a), c = maxOf(s.T); return `À la fin du fond, ${ZH[c].id} contient le plus d'azote (${f(s.T[c], 2)} bar), mais c'est ${ZH[s.lead].id} qui a le plafond le plus profond, à ${f(s.ceilM, 1)} m : c'est lui, le tissu directeur. Ce plafond s'arrondit au multiple de 3 m plus profond, d'où un premier palier à ${a.plan.first} m.`; },
    tab: a => [['Paliers', stopList(a)], ['Remontée', mn(a)]],
    voir: ['Voir le plafond de chaque compartiment à la fin du fond', 'b-title', 1], sup: ['3.3', '§ 3.3, p. 36'], vid: ['DJcAjEp64lI?t=74', 'Comment un ordinateur calcule vos paliers, à 1:14'] },
  { t: 'Ce que change le GF Low', idee: 'le GF Low fixe la profondeur du premier palier.', P: { ...DIVE40, vb: 24, zoom: 1 }, B: { lo: 30, hi: 85 }, AB: ['GF 85/85', 'GF 30/85'],
    q: () => 'On abaisse le GF Low de 85 à 30, sans toucher au GF High. Que devient la remontée ?', rep: ['Plus courte', 'Plus longue, avec des paliers plus profonds', 'Rien ne change'], ok: 1,
    exp: (a, b) => `Le premier palier passe de ${a.plan.first} à ${b.plan.first} m et la remontée de ${mn(a).replace(' min', '')} à ${mn(b)}. Pendant ces paliers profonds, les compartiments rapides se vident, mais les plus lents continuent de se charger ; à l'air, la FFESSM et la CMAS recommandent des GF égaux.`,
    tab: (a, b) => [['Premier palier', a.plan.first + ' m', b.plan.first + ' m'], ['Paliers', stopSum(a) + ' min', stopSum(b) + ' min'], ['Remontée', mn(a), mn(b)]],
    voir: ['Voir les deux profils superposés', 'prof-t', 0], sup: ['4.3', '§ 4.3, p. 50'], vid: ['_qD_-5n6vLo?t=265', 'Paliers profonds en plongée, à 4:25'] },
  { t: 'Moins d\'azote, plus d\'oxygène', idee: 'le nitrox réduit les paliers, mais ajoute une limite d\'oxygène.', P: { dep: 30, bot: 25 }, B: { o2: .32 }, AB: ['Air', 'Nitrox 32'],
    q: () => 'On refait la plongée de l\'étape 2 au nitrox 32. Qu\'est-ce qui change ?', rep: ['Moins de paliers, sans contrepartie', 'Moins de paliers, mais plus d\'oxygène à surveiller', 'Autant de paliers'], ok: 1,
    exp: (a, b) => `Le nitrox 32 contient moins d'azote que l'air : les paliers passent de ${stopSum(a)} à ${stopSum(b)} min. En échange, la PpO₂ au fond monte de ${f(endOf(a).po2, 2)} à ${f(endOf(b).po2, 2)} bar, et ce gaz ne doit pas dépasser ${Math.floor((1.4 / .32 - PS) / BAR_M)} m (PpO₂ de 1,4 bar).`,
    tab: (a, b) => [['Paliers', stopSum(a) + ' min', stopSum(b) + ' min'], ['PpO₂ au fond', f(endOf(a).po2, 2) + ' bar', f(endOf(b).po2, 2) + ' bar'], ['CNS en fin de plongée', f(a.ox.cns) + ' %', f(b.ox.cns) + ' %']],
    voir: ['Voir la comparaison complète', 'cmp', 0], sup: ['5.3', '§ 5.3, p. 60'], vid: ['hgZUKiln4UE?t=99', 'Toxicité de l\'oxygène en plongée, à 1:39'] },
  { t: 'Quand quitter le fond ?', idee: 'le gaz peut imposer de remonter avant l\'heure prévue.', P: DIVE40, gaz: true,
    note: 'Bloc de 15 L à 200 bar, RMV de 15 L/min. En cas de panne : 1 min au fond pour réagir, stress × 1,7.',
    q: () => 'C\'est la plongée de l\'étape 3, à l\'air, avec un bloc de 15 L. À quelle pression quitter le fond pour pouvoir remonter à deux sur ce bloc ?', rep: ['Environ 90 bar', 'Environ 130 bar', 'Environ 150 bar'], ok: 2,
    exp: (a, b, g) => `Pour remonter à deux, sous stress et avec les paliers, il faut quitter le fond à ${g.rb} bar : c'est le rock bottom. Or il ne reste que ${g.fin} bar à la fin des ${DIVE40.bot} min : ce plan respecte la règle des 50 bar en surface, mais ne couvre pas une panne au fond.`,
    tab: (a, b, g) => [['50 bar en surface', `quitter le fond à ${g.s} bar`], ['Règle des tiers', `quitter le fond à ${g.t} bar`], ['Rock bottom', `quitter le fond à ${g.rb} bar`], ['Reste à la fin du fond', g.fin + ' bar']],
    voir: ['Essayer les trois règles', 'methrow', 0], sup: ['6.2', '§ 6.2, p. 70'], vid: ['uccEMmGAiP8?t=19', 'Rock bottom en plongée, à 0:19'] },
  { t: 'Un gaz pour la remontée', idee: 'un gaz de déco accélère l\'élimination de l\'azote.', P: { dep: 45, bot: 25, vb: 24, zoom: 1 }, B: { deco: ['EAN50'] }, AB: ['Air seul', 'Avec EAN50'],
    q: a => `À l'air seul, la remontée dure ${mn(a)}. Et si l'on respire de l'EAN50 à partir de 21 m ?`, rep: ['Environ 45 min', 'Environ 30 min', 'Environ 10 min'], ok: 1,
    exp: (a, b) => `L'EAN50 contient moins d'azote que l'air, donc vos tissus se vident plus vite : la remontée passe de ${mn(a).replace(' min', '')} à ${mn(b)}. Mais ce bloc peut manquer : le gaz de fond doit donc suffire pour la remontée la plus longue.`,
    tab: (a, b) => [['Paliers', stopSum(a) + ' min', stopSum(b) + ' min'], ['Remontée', mn(a), mn(b)], ['PpO₂ la plus haute', f(a.ox.po2Max, 2) + ' bar', f(b.ox.po2Max, 2) + ' bar']],
    voir: ['Voir les deux profils superposés', 'prof-t', 0], sup: ['7.1', '§ 7.1, p. 76'], vid: ['m8Ll7ZfNsds?t=239', 'TTS, Δ+5 et gaz, à 3:59'] },
  { t: '9 m ou 6 m ?', idee: 'le plafond change pendant la remontée.', P: { dep: 60, bot: 7, deco: ['EAN50'] },
    q: a => `À la fin du fond, votre plafond est à ${f(endOf(a).ceilM, 1)} m. Vous remontez tout de suite. Où sera votre premier palier ?`, rep: ['À 9 m', 'À 6 m', 'À 3 m'], ok: 1,
    exp: a => { const s = endOf(a), n = stopNow(s); return `Au fond, ${f(s.ceilM, 1)} m s'arrondit à ${n} m, mais vos tissus rapides se vident pendant la remontée : en arrivant à ${a.plan.first} m, le plafond n'est plus qu'à ${f(a.plan.arr.c, 1)} m. L'appli affiche donc deux cases : « Palier d'après vos tissus maintenant » (${n} m) et « Si vous remontez maintenant, premier palier » (${a.plan.first} m).`; },
    tab: a => [['Paliers', stopList(a)], ['Remontée', mn(a)]],
    voir: ['Voir les deux cases à la fin du fond', 'detail', 1], fiche: true, sup: ['7.1', '§ 7.1, p. 76'], vid: ['8lMOdBQup6U?t=307', 'Plongée à 40 m : la décompression minute par minute, à 5:07'] },
  { t: 'Ce que change l\'hélium', idee: 'l\'hélium agit surtout sur la narcose et la densité du gaz.', P: { ...DIVE60, zoom: 1 }, B: { o2: .18, he: .45 }, AB: ['Air', 'Trimix 18/45'],
    q: () => 'À 60 m, on remplace l\'air par un trimix 18/45 (18 % d\'oxygène, 45 % d\'hélium). La remontée est-elle plus courte ?', rep: ['Oui, nettement', 'Non, presque la même', 'Non, beaucoup plus longue'], ok: 1,
    exp: (a, b, g, A, B) => `Ici, la remontée dure ${mn(a)} à l'air et ${mn(b)} au trimix, avec le même gaz de déco et les mêmes GF. L'hélium rend surtout le gaz moins narcotique et moins dense : l'END passe de ${endNarc(A).replace(' m', '')} à ${endNarc(B)} et la densité de ${f(a.ox.rhoMax, 1)} à ${f(b.ox.rhoMax, 1)} g/L.`,
    tab: (a, b, g, A, B) => [['Remontée', mn(a), mn(b)], ['END', endNarc(A), endNarc(B)], ['Densité max.', f(a.ox.rhoMax, 1) + ' g/L', f(b.ox.rhoMax, 1) + ' g/L'], ['PpO₂ au fond', f(endOf(a).po2, 2) + ' bar', f(endOf(b).po2, 2) + ' bar']],
    voir: ['Voir la comparaison complète', 'cmp', 0], sup: ['7.2', '§ 7.2, p. 77'], vid: ['B02O988WpH4?t=256', 'Narcose, densité, CO₂, à 4:16'] },
  { t: 'La même en recycleur', idee: 'le recycleur garde une PpO₂ constante.', P: { ...DIVE60, o2: .18, he: .45, zoom: 1 }, B: { circ: 'ccr', deco: [] }, AB: ['Circuit ouvert', 'Recycleur'],
    note: 'Mode recycleur encore en chantier dans l\'appli.',
    q: () => 'On refait la plongée au trimix de l\'étape 8 en recycleur, avec une PpO₂ de 1,3 bar et ce trimix comme diluant. Comment sera la remontée ?', rep: ['Plus courte', 'Aussi longue', 'Plus longue'], ok: 0,
    exp: (a, b) => `Avec une PpO₂ gardée à 1,3 bar, on respire très peu de gaz inerte près de la surface : la remontée passe de ${mn(a).replace(' min', '')} à ${mn(b)}. En échange, l'exposition à l'oxygène augmente (CNS de ${f(a.ox.cns)} à ${f(b.ox.cns)} %), et il faut emporter de quoi remonter en circuit ouvert si le recycleur tombe en panne.`,
    tab: (a, b) => [['Paliers', stopSum(a) + ' min', stopSum(b) + ' min'], ['Remontée', mn(a), mn(b)], ['CNS en fin de plongée', f(a.ox.cns) + ' %', f(b.ox.cns) + ' %']],
    voir: ['Voir la comparaison complète', 'cmp', 0], sup: ['7.3', '§ 7.3, p. 79'] }];

/* Étape en cours : plongées calculées, réponse choisie, explication affichée ou non. Rien de tout cela n'est enregistré, sauf st.parc et st.vus. */
let PC = null;
const PARC_KEYS = ['dep', 'bot', 'vdesc', 'asc', 'circ', 'bail', 'o2', 'he', 'deco', 'lo', 'hi', 'spl', 'spsw', 'sph', 'spd', 'spdd', 'cmp', 'B'];
const parcOn = () => !!(st.parc && PARC[st.parc.n - 1]);
function parcState(n) {
  const E = PARC[n - 1], P = Object.assign({}, PARC_BASE, E.P);
  const B = Object.fromEntries(['circ', 'o2', 'he', 'deco', 'lo', 'hi'].map(k => [k, P[k]]));
  if (E.B) { P.cmp = 1; Object.assign(B, E.B); }
  return JSON.parse(JSON.stringify(Object.assign(P, { B })));
}
/* Pressions de départ du fond selon les trois règles, lues dans le calcul de consommation de l'appli. */
function parcGaz(P, r) {
  const st0 = st, sim0 = sim;
  try {
    st = Object.assign({}, P); sim = r;
    const [s, t, rb] = ['s', 't', 'rb'].map(m => { st.meth = m; gasPlan(); return GP.cyl[0]; });
    return { s: Math.ceil(s.turn - 1e-9), t: Math.round(t.turn), rb: Math.round(rb.turn), fin: Math.round(rb.pEnd) };
  } finally { st = st0; sim = sim0; gasPlan(); }
}
function parcLoad() {
  const n = st.parc.n, E = PARC[n - 1], P = parcState(n), A = Object.assign({}, st, P), B = Object.assign({}, A, P.B, { bail: 0 });
  PC = { n, E, P, A, B, a: build(A), b: E.B ? build(B) : null, choix: -1, fait: false };
  if (E.gaz) PC.g = parcGaz(A, PC.a);
}
/* Recharge tous les panneaux après un changement complet de réglages. */
function parcRefresh() {
  st.cur = 0; $('decoset').dataset.k = '';
  $('zoom').classList.toggle('on', !!st.zoom); $('zoom').setAttribute('aria-pressed', st.zoom ? 'true' : 'false');
  syncInputs(); setMode(); recompute(); save();
}
function parcSet() { if (timer) stop(); Object.assign(st, parcState(st.parc.n)); parcRefresh(); }
function parcGo(n) {
  if (timer) stop();
  if (!$('ex').hidden) exQuit();
  if (!st.parc) st.parc = { avant: reglages() };
  st.parc.n = n; parcSet(); parcLoad(); parcDraw(); backBtn.hidden = true; scrollToEl($('parcours'));
}
/* Parcours et mode exercice se quittent de la même façon : les réglages d'avant reviennent. Un seul des deux est ouvert à la fois. */
function reglages() { const r = JSON.parse(JSON.stringify(st)); ['vus', 'parc', 'exo'].forEach(k => delete r[k]); return r; }
function rendre(avant) {
  const vus = st.vus; Object.keys(st).forEach(k => delete st[k]); Object.assign(st, avant, vus ? { vus } : {}); parcRefresh();
}
function parcQuit() {
  if (timer) stop();
  PC = null; rendre(st.parc.avant); parcDraw(); backBtn.hidden = true; scrollToEl($('parcbtn'));
}
/* Mode manuel : quitte l'autre mode, s'il y en a un d'ouvert, puis descend aux réglages. */
$('manbtn').onclick = () => { if (PC) parcQuit(); if (!$('ex').hidden) exQuit(); jumpTo('reglages', $('manbtn')); };
const parcNb = h => h.replace(/ ([:;?!%»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) (?=(?:min|m|bar|L|g\/L)(?![a-zà-ÿ]))/g, '$1\u00a0');
function parcDraw() {
  const on = !!PC; $('parcours').hidden = !on; $('parcpill').hidden = true;
  $('parcbtn').setAttribute('aria-expanded', on); if (!on) { $('parc').innerHTML = ''; return; }
  const { n, E, A, B, a, b, g, choix, fait } = PC, vus = st.vus || [], P = PC.P;
  const gaz = x => (x.circ === 'ccr' ? 'recycleur, diluant ' : '') + gName(Math.round(x.o2 * 100), Math.round(x.he * 100)) + (x.deco.length ? ' + ' + x.deco.join(' et ') : '');
  const dive = `${P.dep} m · ${P.bot} min au fond · ` + (E.B ? '' : `${gaz(A)} · GF ${P.lo}/${P.hi}`);
  const ab = E.B ? `<p class="parc-prob"><i class="sw" style="background:var(--aqua)"></i>A : ${gaz(A)} · GF ${A.lo}/${A.hi}<br><i class="sw" style="background:var(--cmpb)"></i>B : ${gaz(B)} · GF ${B.lo}/${B.hi}</p>` : '';
  const ok = choix === E.ok, juste = E.rep[E.ok], D = 'https://tonton-deco.github.io/simulateur-zhl16c/comprendre-la-decompression.pdf#nameddest=section.';
  const tab = () => `<table class="parc-tab">${E.B ? `<tr><th></th>${E.AB.map((x, i) => `<th scope="col">${'AB'[i]} : ${x}</th>`).join('')}</tr>` : ''}${E.tab(a, b, g, A, B).map(([k, ...v]) => `<tr><th scope="row">${k}</th>${v.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
  const refs = `📖 Support : <a href="${D}${E.sup[0]}" target="_blank" rel="noopener">${E.sup[1]}</a>${E.vid ? ` <span class="rsep">·</span> ▶ Vidéo : <a href="https://youtu.be/${E.vid[0]}" target="_blank" rel="noopener">${E.vid[1]}</a>` : ''}`;
  $('parc').innerHTML = parcNb(`<div class="parc-hd"><span>Étape ${n} sur ${PARC.length}</span><button type="button" class="act" data-p="quit">Quitter le mode parcours</button></div>
    <div class="parc-nav" role="group" aria-label="Étapes du parcours">${PARC.map((x, i) => `<button type="button" data-n="${i + 1}"${i + 1 === n ? ' aria-current="step"' : ''} class="${vus.includes(i + 1) ? 'vu' : ''}" title="${x.t}" aria-label="Étape ${i + 1} : ${x.t}${vus.includes(i + 1) ? ' (vue)' : ''}">${i + 1}</button>`).join('')}</div>
    <h2>${E.t}</h2>
    <p class="mut">Idée nouvelle : ${E.idee}</p>
    <p class="refs parc-lire">À lire${E.vid ? ' ou à voir' : ''} avant de répondre<br>${refs}</p>
    <p class="parc-prob">${dive.replace(/ · $/, '')}</p>${ab}
    ${E.note ? `<p class="sm mut">${E.note}</p>` : ''}
    <p class="parc-ex">Exemple à comprendre, pas une plongée à faire.</p>
    <div class="tt"><span class="tt-av"></span><div class="tt-say" id="parc-q">${E.q(a, b)}</div></div>
    <div class="parc-rep" role="group" aria-labelledby="parc-q">${E.rep.map((r, i) => `<button type="button" data-r="${i}" aria-pressed="${i === choix}"${fait ? ' disabled' : ''} class="${fait ? (i === E.ok ? 'juste' : i === choix ? 'faux' : '') : i === choix ? 'on' : ''}">${fait && i === E.ok ? '✓ ' : fait && i === choix ? '✗ ' : ''}${r}</button>`).join('')}</div>
    <p id="parc-mod" class="sm" hidden>Vous avez changé les réglages : la question et l'explication portent sur la plongée de l'étape. <button type="button" class="act" data-p="set">Remettre les réglages de l'étape</button></p>
    <div class="parc-act"><button type="button" class="${fait ? 'act' : 'go'}" data-p="play">▶ ${fait ? 'Rejouer la plongée' : 'Plouf !'}</button>${fait ? '' : '<button type="button" class="act" data-p="fin">Voir l\'explication sans lancer la plongée</button>'}</div>
    ${fait ? `<div id="parc-rep" role="status"><p class="parc-verdict">${choix < 0 ? 'Réponse' : ok ? '✓ Bonne réponse' : '✗ Ce n\'est pas ça. Réponse'} : ${juste[0].toLowerCase() + juste.slice(1)}.</p>
      <div class="tt"><span class="tt-av"></span><div class="tt-say" id="parc-exp">${E.exp(a, b, g, A, B)}</div></div>${tab()}
      <p class="refs">${refs}</p>
      <div class="parc-act"><button type="button" class="act" data-p="voir">${E.voir[0]}</button>${n < PARC.length ? `<button type="button" class="go" data-n="${n + 1}">Étape ${n + 1} : ${PARC[n].t}</button>` : '<button type="button" class="go" data-p="ex">Parcours terminé : essayer le mode exercice</button>'}</div></div>` : ''}`);
  parcCheck();
}
/* Appelé à chaque recalcul : signale que l'appli ne montre plus la plongée de l'étape. */
function parcCheck() {
  const m = $('parc-mod'); if (!PC || !m) return;
  const cle = x => JSON.stringify(PARC_KEYS.map(k => k === 'B' ? (PC.E.B ? ['circ', 'o2', 'he', 'deco', 'lo', 'hi'].map(j => x.B[j]) : 0) : x[k]));
  m.hidden = cle(st) === cle(PC.P);
}
/* Fin de « Plouf ! » (ou demande directe) : l'explication s'affiche, avec un bouton pour y aller si elle est hors de l'écran. */
function parcFin() {
  if (!PC || !$('parc-mod').hidden) return;
  PC.fait = true; st.vus = [...new Set([...(st.vus || []), PC.n])]; save();
  const y = $('read').getBoundingClientRect().top; parcDraw();
  scrollBy({ top: $('read').getBoundingClientRect().top - y, behavior: 'instant' }); // la carte grandit au-dessus : l'écran ne doit pas sauter
  $('parcpill').hidden = parcSeen();
}
const parcSeen = () => { const e = $('parc-rep'); if (!e) return true; const r = e.getBoundingClientRect(); return r.top < innerHeight - 120 && r.bottom > 80; };
function parcVoir() {
  const [, id, fond] = PC.E.voir;
  if (!$('parc-mod').hidden) parcSet();
  if (fond) st.cur = Math.round(sim.endBottom / (sim.S.length - 1) * 1000);
  if (PC.E.fiche) st.sel = sim.S[idx()].lead;
  $('cur').value = st.cur; render(); save(); jumpTo(id, document.querySelector('[data-p=voir]'));
}
$('parcours').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.n) return parcGo(+b.dataset.n);
  if (b.dataset.r) { PC.choix = +b.dataset.r; parcDraw(); $('parc').querySelector(`[data-r="${PC.choix}"]`).focus({ preventScroll: true }); return; }
  const p = b.dataset.p;
  if (p === 'quit') parcQuit();
  if (p === 'set') { parcSet(); parcCheck(); }
  if (p === 'fin') { if (!$('parc-mod').hidden) parcSet(); parcFin(); $('parcpill').hidden = true; scrollToEl($('parc-rep')); }
  if (p === 'voir') parcVoir();
  if (p === 'ex') $('exbtn').click();
  if (p === 'play') { parcSet(); $('parcpill').hidden = true; scrollToEl($('read')); $('play').click(); }
};
$('parcpill').onclick = () => { $('parcpill').hidden = true; scrollToEl($('parc-rep')); };
addEventListener('scroll', () => { if (!$('parcpill').hidden && parcSeen()) $('parcpill').hidden = true; }, { passive: true });
/* Première étape pas encore vue, ou étape en cours. */
$('parcbtn').onclick = () => { if (PC) return scrollToEl($('parcours')); const i = PARC.findIndex((x, k) => !(st.vus || []).includes(k + 1)); parcGo(i < 0 ? 1 : i + 1); };
/* À l'ouverture : l'étape en cours reste affichée, avec les réglages laissés par l'utilisateur. */
function parcStart() {
  if (st.exo) rendre(st.exo.avant); // page fermée pendant le mode exercice
  if (parcOn()) { parcLoad(); parcDraw(); } else delete st.parc;
}

