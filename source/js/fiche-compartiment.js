const xr = (id, t) => `<a class="xr" href="#${id}" data-x="${id}">${t}</a>`;
const xc = t => `<a class="xr" href="#coef" data-open="coef">${t}</a>`;
const barsTip = t => { $('tip-bars-t').innerHTML = t; $('detail').hidden = true; return ''; };
const NOWK = 'palier d\'après vos tissus maintenant';
const PLANK = { est: 'si vous remontez maintenant, premier palier', now: 'palier prévu dans le plan de plongée', next: 'prochain palier prévu dans le plan de plongée' };
/* Palier à l'instant affiché : plafond du moment arrondi vers le fond au multiple de 3 m, sans rien prévoir de la suite.
   0 tant que la remontée directe reste permise au GF High. */
const stopNow = s => s.ndl !== null && !s.deco ? 0 : Math.ceil(s.ceilM / 3 - 1e-9) * 3;
/* Le temps sans palier compte sur les gaz de déco : ce que deviendrait la remontée, à cet instant, si on les perdait. */
function perteIci(s) {
  const l = blocsDeco(); if (!l.length) return '';
  const p = planSansDeco({ n: s.Tn, h: s.Th }, s.d);
  return ` Ce temps compte sur ${liste(l.map(g => g.name))}.` + (p.stops.length ? ` Si vous ne pouviez plus ${l.length > 1 ? 'les ' : "l'"}utiliser, il faudrait déjà ${paliersTxt(p)}, sur votre ${st.circ === 'ccr' ? 'bailout de fond' : 'bloc de fond'}.` : '');
}
const ceilTxt = c => c >= 0.05 ? f(c, 1) + ' m' : c > 0 ? '&lt; 0,1 m' : 'aucun';
/* Plafond à peine plus profond qu'un palier (6,02 m) : l'arrondi afficherait « 6,0 m » alors que 6 m est encore interdit. Donne ce palier, sinon 0. */
const aPeine = c => { const m = Math.floor(c / 3 + 1e-9) * 3; return m > 0 && c > m + 1e-9 && +c.toFixed(1) <= m ? m : 0; };
/* Plafond en toutes lettres : « un peu plus de 6 m » dans ce cas. */
const say = c => c > 0 && c < .05 ? 'moins de 0,1 m' : aPeine(c) ? `un peu plus de ${aPeine(c)} m` : ceilTxt(c);
/* Repères des deux cases de palier : A (palier du moment, jaune) et B (palier du plan, bleu). Partout où un texte parle de « case A », « en B » ou « A ou B », la lettre reprend la couleur de sa case.
   On écrit « case A », jamais « A » seul : la comparaison a aussi un réglage A et un réglage B. */
const rep = x => `<b class="rep rep-${x.toLowerCase()}">${x}</b>`;
const reperes = t => t.replace(/(case|Case|en|ou|,) ([AB])(?![\wà-ÿ])/g, (_, m, x) => `${m}\u00a0${rep(x)}`);
/* Explication de l'encadré pour un débutant : [phrase courte, question du bouton, étapes]. Les chiffres viennent du moteur à l'instant affiché. */
function stopWhy(s, sn, same, bottom, min) {
  const p = s.stop, a = p && p.arr, here = num(s.d) + ' m', C = say(s.ceilM), to = d => d > 0 ? `à ${d} m` : 'en surface';
  const cA = same ? '' : ' (case A)', cB = same ? '' : ' (case B)';
  const first = p && (p.k === 'est' || (p.k === 'next' && s.d > sim.plan.first + 1e-6));
  const gaz = s.Th.some(v => v > 0.001) ? 'du gaz inerte' : 'de l\'azote';
  const now = s.ceilM > 0
    ? `<b>Maintenant</b>, à ${here}, votre plafond est à ${C} : vous ne pouvez pas remonter au-dessus.${sn ? ` Les paliers se font tous les 3 m, donc on arrondit vers le fond : palier à ${sn} m${cA}.` : ''}`
    : `<b>Maintenant</b>, à ${here}, vous n'avez aucun plafond : rien n'impose de palier${cA}.`;
  const wait = () => a.c > p.d - 3 + 1e-9
    ? `<b>En arrivant à ${p.d} m</b>, le plafond est à ${say(a.c)} : vous ne pouvez pas encore monter ${to(p.d - 3)}. Vous attendez ${min(p.m)}${cB}.`
    : `<b>À ${p.d} m</b>, vous attendez ${min(p.m)}${cB}, le temps de pouvoir monter ${to(p.d - 3)}.`;
  if (same) {
    if (!sn) {
      const ask = 'Pourquoi aucun palier ?';
      if (!bottom) return s.d > 0
        ? ['La remontée peut continuer jusqu\'à la surface.', ask, ['Le plan ne prévoit plus de palier : vous pouvez remonter jusqu\'à la surface, sans dépasser la vitesse de remontée.']]
        : ['La plongée est terminée.', ask, ['Vous êtes en surface.']];
      if (s.d <= 0) return ['La plongée n\'a pas encore commencé.', ask, ['Vous êtes en surface, la plongée n\'a pas commencé.']];
      return [`${s.ceilM > 0 ? `Il y a un plafond (${C}), mais la` : 'La'} remontée directe reste permise : à l'arrivée en surface, la limite du GF High (${st.hi} %) est respectée.`, ask, [
        s.ceilM > 0 ? `<b>Maintenant</b>, à ${here}, il y a un plafond à ${C}. Il est calculé avec le GF Low (${st.lo} %).${st.lo < st.hi ? ` Dès que vous remontez sans palier, l'appli passe au GF High (${st.hi} %) : ce plafond change donc d'un coup.` : ''}` : now,
        `<b>Si vous remontez maintenant</b>, vos tissus respectent la limite en arrivant en surface (GF High, ${st.hi} %) : la remontée directe est permise.`,
        (s.ndl > 0 ? `<b>Si vous restez</b>, vos tissus continuent à se charger. Il reste ${s.ndl >= 99 ? 'plus de 99' : s.ndl} min à cette profondeur avant qu'un palier devienne obligatoire.` : '<b>Si vous restez</b> une minute de plus à cette profondeur, un palier deviendra obligatoire.') + perteIci(s)]];
    }
    const ask = `Pourquoi ${sn} m ?`;
    if (p.k === 'now') return ['C\'est aussi le palier prévu dans le plan.', ask, [now, `<b>Il reste ${min(p.m)}</b> à attendre, le temps de pouvoir monter ${to(p.d - 3)}.`]];
    if (s.d <= p.d + 1e-6) return ['C\'est aussi le palier prévu dans le plan.', ask, [now, `<b>Vous attendez ${min(p.m)}</b>, le temps de pouvoir monter ${to(p.d - 3)}.`]];
    return [p.k === 'est' ? 'Même palier si vous remontez maintenant.' : 'C\'est aussi le palier prévu dans le plan.', ask, [now, '<b>Pendant la remontée</b>, le plafond bouge, mais pas assez pour changer de palier.', wait()]];
  }
  const both = first ? (p.k === 'est' ? 'le palier que vous feriez vraiment' : 'le palier que vous ferez vraiment') : 'ce que prévoit le plan';
  const nb = d => d ? d + ' m' : 'aucun palier', ask = `Pourquoi ${nb(sn)} en A et ${nb(p ? p.d : 0)} en B ?`, line = b => ['Case A : sans rien prévoir de la suite.', `Case B : ${b}.`];
  if (!p) return [line('le plan, où le plafond aura disparu avant la surface'), ask,
    [now, '<b>Pendant la remontée</b>, le plafond remonte avec vous.', '<b>En arrivant en surface</b>, la limite est respectée : aucun palier n\'est nécessaire (case B).']];
  if (sn > p.d) {
    const mot = line(both + (!first && st.lo < st.hi ? ', car le GF augmente en remontant' : ', car le plafond remonte avec vous'));
    if (!first || sn >= s.d - 1e-6) return [mot, ask, [now, st.lo < st.hi && !first
      ? `<b>Plus près de la surface</b>, le GF augmente : la limite devient un peu moins stricte à l'approche du palier suivant. Vous pouvez donc continuer jusqu'à ${p.d} m.`
      : `<b>En continuant à remonter</b>, vos tissus rapides éliminent ${gaz} et le plafond remonte avec vous.`, wait()]];
    const c = evalState(sim.G.asc({ n: s.Tn, h: s.Th }, s.d, sn), sn, s.gf).ceilM;
    return [mot, ask, [now, `<b>Pendant la remontée</b>, vos tissus rapides éliminent ${gaz} : le plafond remonte avec vous.`,
      `<b>En arrivant à ${sn} m</b>, ${c > 0 ? `il est à ${say(c)}` : 'il a disparu'} : pas besoin de s'arrêter, vous continuez${c > p.d + 1e-9 ? '. Et ainsi de suite,' : ''} jusqu'à ${p.d} m.`, wait()]];
  }
  if (first) return [line(`${both}, car vos tissus se chargent encore au début de la remontée`), ask,
    [now, `<b>Au début de la remontée</b>, vous êtes encore profond : certains tissus continuent à se charger et ${s.ceilM > 0 ? 'le plafond descend' : 'un plafond apparaît'}.`, wait()]];
  return [line('le plan, qui compte en minutes entières'), ask,
    [s.ceilM > 0 ? `<b>Maintenant</b>, à ${here}, votre plafond est à ${C} : il ${sn ? `permet déjà le palier de ${sn} m` : 'n\'impose plus de palier'}${cA}.` : now, `<b>Le plan compte en minutes entières</b>, avec au moins 1 min par palier. ${p.k === 'now' ? `Il reste donc ${min(p.m)} à ${p.d} m${cB}.` : `Il prévoit donc ${min(p.m)} à ${p.d} m${cB}.`}`]];
}
/* Affiché sous les étapes dès qu'un palier est en jeu. */
const PAS3M = '<p><b>Pourquoi tous les 3\u00a0m\u00a0?</b> C\'est une convention, pas une loi du corps. En 1908, l\'équipe de Haldane guidait le plongeur depuis la surface, par un signal tous les 10\u00a0pieds (environ 3\u00a0m). Ce pas est resté, car une profondeur fixe est plus facile à tenir.</p><p class="refs">📖 Support\u00a0: <a href="https://tonton-deco.github.io/simulateur-zhl16c/comprendre-la-decompression.pdf#nameddest=page.25" target="_blank" rel="noopener">§\u00a02.3, p.\u00a025</a></p>';
/* « Et sur un ordinateur de plongée ? » : les cases affichées sont appelées par leur titre. Tant qu'il n'y en a qu'une,
   on prévient qu'une deuxième peut apparaître, dans quels cas, et si cela arrivera dans la suite de cette plongée. */
function pcTip(s, same, sn, p, cap) {
  const now = `<p><b>Case A, « ${cap(NOWK)} »</b> : le plafond du moment, arrondi vers le fond, car les paliers se font tous les 3 m (un plafond à 7 m donne un palier à 9 m). Rien n'est prévu de la suite.</p>`;
  const guess = 'supposer que vous remontez tout de suite, à une vitesse donnée, avec les gaz réglés. C\'est ainsi qu\'il estime le TTS.';
  if (same) {
    const i = sim.S.indexOf(s), later = sim.S.some((x, j) => j > i && twoBoxes(x)), before = sim.S.some((x, j) => j < i && twoBoxes(x));
    const head = later ? 'Une deuxième case apparaîtra plus tard dans cette plongée.' : `Une deuxième case peut apparaître, mais ${before ? 'plus dans la suite de' : 'pas dans'} cette plongée.`;
    return `${now}
      <p><b>${head}</b> Elle s'affiche seulement quand son palier est différent de celui de la première case :</p>
      <ul><li><b>au fond</b>, elle donne le premier palier que vous feriez en remontant tout de suite ;</li><li><b>pendant la remontée</b>, elle donne le palier prévu dans le plan.</li></ul>
      <p><b>Un ordinateur peut aussi prévoir la remontée.</b> Il lui suffit de ${guess}</p>
      <p><b>Selon le modèle</b>, l'ordinateur peut afficher l'un ou l'autre de ces calculs. À cet instant, les deux donnent le même résultat dans l'appli : ${sn ? `palier à ${sn} m` : 'aucun palier'}.</p>`;
  }
  const other = p && p.k === 'est'
    ? `le premier palier que vous feriez en remontant tout de suite. Un ordinateur peut faire ce même calcul : il lui suffit de ${guess}`
    : `l'appli connaît toute votre plongée d'avance. Un ordinateur, lui, ne connaît que ce qui est déjà fait. Il peut quand même prévoir la suite : il lui suffit de ${guess}`;
  return `${now}
      <p><b>Case B, « ${cap(p ? PLANK[p.k] : PLANK.next)} »</b> : ${other}</p>
      <p><b>Selon le modèle</b>, l'ordinateur peut donc afficher la valeur de la case A ou celle de la case B. Sa notice précise en principe ce qu'il affiche.</p>`;
}
/* Encadré du détail : palier à l'instant affiché, et palier prévu dans une seconde case seulement s'il est différent.
   La phrase du dessous est toujours remplie, à hauteur réservée, pour que la page ne saute pas pendant la lecture. */
function stopBox(s) {
  const p = s.stop, a = p && p.arr, sn = stopNow(s), id = i => ZH[i].id, cap = x => x[0].toUpperCase() + x.slice(1), min = m => m >= 1 - 1e-6 ? Math.ceil(m - 1e-6) + ' min' : 'moins de 1 min';
  const same = (p ? p.d : 0) === sn, bottom = s.ndl !== null;
  const ceil = s.ceilM > 0 ? `plafond : ${say(s.ceilM)} (${id(s.lead)})${sn ? ', arrondi vers le fond' : ''}` : 'aucun plafond';
  const dur = !p ? '' : p.k === 'now' ? `reste ${min(p.m)}` : `pendant ${min(p.m)}`;
  const ndl = s.ndl > 0 ? `${s.ndl >= 99 ? 'plus de 99' : 'encore ' + s.ndl} min possibles à cette profondeur sans palier (NDL)` : 'temps sans palier (NDL) épuisé à cette profondeur';
  const sub = !same ? ceil : sn ? `${dur} · ${ceil}` : bottom && s.d > 0 ? ndl : ceil;
  const [why, ask, steps] = stopWhy(s, sn, same, bottom, min), pc = `Et sur un ordinateur de plongée${same ? '' : ', A ou B'} ?`;
  const plan = same ? `<p class="sb-vide">Place de la case B, affichée quand le palier du plan de plongée est différent.</p>` : `<div><span class="sb-t">${rep('B')}<span class="sb-k">${cap(p ? PLANK[p.k] : PLANK.next)}</span></span><span class="sb-v2">${p ? p.d + ' m' : 'aucun'}</span><span class="sb-n">${dur}${a ? ` · plafond à l'arrivée : ${say(a.c)}${a.c > 0 && (a.lead !== s.lead || !(s.ceilM > 0)) ? ` (${id(a.lead)})` : ''}` : ''}</span></div>`;
  const open = openTips.has('tip-inst');
  return `${!timer && pausedAt === st.cur ? `<div class="autopause" role="status"><span><b>Pause automatique</b> : ${reperes(pauses > 1 ? 'la seconde case, B, vient de réapparaître, car les deux paliers sont de nouveau différents' : 'une seconde case, B, vient d\'apparaître, car les deux paliers sont maintenant différents')}.</span><button type="button" class="go" id="resume">▶ Reprendre</button></div>` : ''}<div class="stopbox"><div class="sb-main"><span class="sb-t">${rep('A')}<span class="sb-k">${cap(NOWK)}</span></span><span class="sb-v">${sn ? sn + ' m' : 'aucun'}</span><span class="sb-n">${sub}</span></div>
    ${reperes(plan)}<p class="sb-up">${[].concat(why).map(x => `<span>${reperes(x.replace(/ ([:?%])/g, '\u00a0$1'))}</span>`).join(' ')}</p></div>
    <div class="ttline"><button type="button" class="tt-av ttq" data-tip="stopwhy" aria-expanded="${openTips.has('stopwhy')}" aria-controls="stopwhy" title="${ask}" aria-label="Tonton explique : ${ask}"></button><span class="ttx">${reperes(ask)}<i></i></span></div>
    <div class="ttpop" id="stopwhy"${openTips.has('stopwhy') ? '' : ' hidden'}><div class="tt-say"><ol class="sb-why">${steps.map(x => `<li>${reperes(x).replace(/(\d) (?=(?:min|m|bar)(?![a-zà-ÿ]))/g, '$1\u00a0').replace(/ ([:?%])/g, '\u00a0$1')}</li>`).join('')}</ol>${sn || p ? PAS3M : ''}</div></div>
    <div class="ttline"><button type="button" class="tt-av ttq" data-tip="tip-inst" aria-expanded="${open}" aria-controls="tip-inst" title="${pc}" aria-label="Tonton explique ce qu'affiche un ordinateur de plongée"></button><span class="ttx">${reperes(pc)}<i></i></span></div>
    <div class="ttpop" id="tip-inst"${open ? '' : ' hidden'}><div class="tt-say">
      ${reperes(pcTip(s, same, sn, p, cap))}
      <p class="refs">📖 Support : <a href="https://tonton-deco.github.io/simulateur-zhl16c/comprendre-la-decompression.pdf#nameddest=section.6.1" target="_blank" rel="noopener">§ 6.1, p. 68</a> <span class="rsep">·</span> ▶ Vidéo : <a href="https://youtu.be/m8Ll7ZfNsds?t=25" target="_blank" rel="noopener">TTS, Δ+5 et gaz, à 0:25</a></p></div></div>`;
}
function detail(s, pa) {
  const el = $('detail');
  $('cuewrap').classList.toggle('sel', st.sel >= 0); el.hidden = false;
  $('tip-bars').hidden = st.sel >= 0 || !openTips.has('tip-bars'); $('cueav').setAttribute('aria-expanded', $('tip-bars').hidden ? 'false' : 'true');
  $('tapcue').hidden = st.sel >= 0; $('selrow').hidden = st.sel < 0;
  if (st.sel >= 0) $('selrow-t').textContent = `${ZH[st.sel].id} sélectionné. Touchez une autre barre pour comparer.`;
  if (st.sel < 0 && st.mode === 'c') { el.innerHTML = ''+barsTip('Chaque barre monte du fond jusqu\'au plafond du compartiment : la profondeur la plus faible qu\'il tolère avec le GF en cours (voir <a class="xr" href="#x-m" data-open="x-m">Valeur M</a>). Elle représente l\'espace où ce compartiment autorise le plongeur. Le plafond global est celui de la barre la plus courte : c\'est le tissu directeur (<a class="xr" href="#x-who" data-open="x-who">qui est qui ?</a>). Une barre qui touche la surface n\'impose aucun plafond.')+''; return; }
  if (st.sel < 0) { el.innerHTML = ''+barsTip('Barre : tension actuelle (<a class="xr" href="#x-sat" data-open="x-sat">se charge, désature, sursaturé ?</a>). Trait blanc : tension maximale admise au GF en cours. Trait corail : <a class="xr" href="#x-m" data-open="x-m">valeur M</a> brute de Bühlmann.')+''; return; }
  if (timer) reserver();
  el.innerHTML = fiche(s, pa);
}
/* Rien ne doit bouger pendant « Plouf ! » : chaque partie de la fiche garde la hauteur de sa version la plus haute de la plongée.
   Tous les chiffres y sont remplacés par des 0, les plus larges de la police (un 1 l'est d'un tiers de moins) : sans cela, un mot peut passer à la ligne en cours de lecture.
   Mesuré au lancement, puis seulement si le plan, le compartiment, la largeur ou les bulles ouvertes changent. */
const PARTIES = { tete: '.ftete', cases: '.stopbox>:not(.sb-up)', mot: '.sb-up', question: '.stopbox+.ttline', question2: '#stopwhy+.ttline', etapes: '#stopwhy', ordi: '#tip-inst', expl: '.expl', valeurs: 'dl', hist: '.un .hist' };
['pa', 'pi', 't', 'grad', 'ab', 'm', 'gf', 'lim', 'tol', 'plaf', 'sur', 'g99', 'surf'].forEach(k => { PARTIES['cl-' + k] = '#cl-' + k; });
let place = '';
function liberer() { place = ''; Object.keys(PARTIES).forEach(k => $('detail').style.removeProperty('--f-' + k)); }
function reserver() {
  const el = $('detail'), cle = [st.sel, el.clientWidth, chifre, ...openTips].join('|'); if (cle === place) return;
  liberer();
  const vus = new Map(), max = {}, pas = Math.max(1, Math.floor(sim.S.length / 250));
  sim.S.forEach((s, i) => { if (i % pas && i < sim.S.length - 1 && !aPeine(s.ceilM) && !(s.stop && s.stop.arr && aPeine(s.stop.arr.c))) return; const h = fiche(s, pAmb(s.d)); const large = h.replace(/>[^<]+/g, t => t.replace(/\d/g, '0')); vus.set(large.replace(/\d/g, '0'), large); });
  for (const h of vus.values()) {
    el.innerHTML = h;
    for (const [k, q] of Object.entries(PARTIES)) el.querySelectorAll(q).forEach(e => { max[k] = Math.max(max[k] || 0, e.getBoundingClientRect().height); });
  }
  for (const k in max) if (max[k]) el.style.setProperty('--f-' + k, Math.ceil(max[k]) + 'px');
  place = cle;
}
/* Azote et hélium à la fois : chaque gaz suit son propre écart, à sa propre vitesse. */
function deuxGaz(gn, gh, c, sens) {
  const dir = g => Math.abs(g) < 0.005 ? 'est à l\'équilibre' : g > 0 ? 'entre' : 'sort', ec = g => Math.abs(g) < 0.005 ? '' : ` (écart de ${g > 0 ? '+' : '−'}${f(Math.abs(g), 2)} bar)`;
  const inverse = gn * gh < 0 && Math.abs(gn) >= 0.005 && Math.abs(gh) >= 0.005, gagne = (gn > 0) === (sens > 0) ? ['l\'azote', 'son écart est nettement plus grand'] : ['l\'hélium', 'il s\'échange environ 2,6 fois plus vite'];
  return `Le tissu ${c.id} ${sens ? (sens > 0 ? 'se charge : sa tension totale augmente.' : 'désature : sa tension totale diminue.') : 'est stable : sa tension totale ne change presque pas.'} L'azote ${dir(gn)}${ec(gn)}, avec une période de ${f(c.ht, 1)} min. L'hélium ${dir(gh)}${ec(gh)}, avec une période de ${f(c.hh, 2)} min.`
    + (inverse ? ` Les deux gaz vont en sens inverse : c'est la contre-diffusion, surtout marquée après un changement de gaz. ${sens ? `Ici, ${gagne[0]} l'emporte, car ${gagne[1]}.` : 'Ici, ils se compensent.'}` : '');
}
/* Nombre avec son signe, « + » compris. */
const signe = (x, n) => (x >= 0 ? '+' : '−') + f(Math.abs(x), n);
/* Calcul d'un chiffre du tableau de la fiche. La limite au GF rappelle d'abord d'où vient le GF ; la valeur M garde son histoire. Le calcul avec les valeurs du moment, la formule, puis son auteur.
   Pas d'auteur pour une simple différence ou une conversion. GF99 : le « Percent M-value Gradient » de Baker (1998) ; SurfGF : le même, à la pression de surface.
   Les valeurs de départ ont une décimale de plus que les résultats : refait à la main, un calcul retombe juste, au dernier chiffre près. */
const src = (id, t) => `<a class="xr" href="#src-${id}" data-open="src-${id}">${t}</a>`;
const AUTEURS = {
  pa: `D'après ${src('pascal', 'Pascal, 1663')}`,
  pi: `D'après ${src('dalton', 'Dalton, 1801')}`,
  t: `D'après ${src('haldane', 'Haldane, Boycott et Damant, 1908')}`,
  ab: `D'après ${src('buhlmann', 'Bühlmann')}, ZH-L16, 1986`,
  m: `D'après ${src('workman', 'Workman, 1965')}, réécrit avec a et b par ${src('buhlmann', 'Bühlmann')}`,
  gf: `D'après ${src('baker-gf', 'Baker')}, fin des années 1990`,
  lim: `D'après ${src('baker-gf', 'Baker')}, fin des années 1990`,
  tol: `D'après ${src('buhlmann', 'Bühlmann')}, GF ajouté par ${src('baker-gf', 'Baker')}`,
  g99: `D'après ${src('baker-m', 'Baker, 1998')}`,
  surf: `D'après ${src('baker-m', 'Baker, 1998')}`
};
/* Chiffre touché dans le tableau : son calcul est ouvert juste sous sa rangée. */
let chifre = '';
const court = (x, n) => { const s = f(x, n); return (n ? s.replace(/,?0+$/, '') : s).replace('-', '−'); };
function calculs(s, v, chiffre) {
  const S = sim.S, i = S.indexOf(s), c = ZH[st.sel], g = s.gas, q = x => f(x, 4).replace('-', '−'), PA = 'P<sub>amb</sub>', deci = x => court(x, 4).replace(/^(\d+)$/, '$1,00').replace(/,(\d)$/, ',$10'), gf = deci(s.gf), w = `(${q(v.pa)} − 0,0627)`;
  const ligne = (k, nom, calc, formule, auteur = AUTEURS[k]) => `<li id="cl-${k}" style="min-height:var(--f-cl-${k},0)"><b>${nom}</b> ${k === 'ab' && v.tx ? ':<br>' : '= '}${[].concat(calc).join('<br>')}<span class="cf-f">${formule}${auteur ? `<span class="cf-q">${auteur}</span>` : ''}</span></li>`;
  const res = (x, u = 'bar') => `<b class="yel">${x.replace('-', '−')}${u && ' ' + u}</b>`;
  // Gaz inerte inspiré
  const fn = 1 - g.o2 - g.he, fi = 1 - g.o2, part = v.tx ? ` ; dont N₂ ${q(v.ip.n)} et He ${q(v.ip.h)}` : '', sec = v.pa - PH2O;
  let insp1, insp2;
  if (!g.ccr) { insp1 = v.tx ? `(${court(fn, 2)} + ${court(g.he, 2)}) × ${w} = ${res(f(v.pi, 3))}${part}` : `${court(fn, 2)} × ${w} = ${res(f(v.pi, 3))}`; insp2 = `(part de ${v.tx ? 'N₂ et de He' : 'N₂'} dans ${g.name === 'Air' ? 'l\'air' : g.name}) × (${PA} − vapeur d'eau des poumons)`; }
  else if (sec <= g.sp) { insp1 = res(f(0, 3)) + part; insp2 = `Setpoint de ${spf(g.sp)} bar impossible à atteindre si près de la surface : boucle en O₂ pur, donc sans gaz inerte`; }
  else if (fi * sec < sec - g.sp) { insp1 = `${court(fi, 2)} × ${w} = ${res(f(v.pi, 3))}${part}`; insp2 = `Le diluant seul dépasse déjà le setpoint : (part de gaz inerte du diluant) × (${PA} − vapeur d'eau)`; }
  else { insp1 = `${w} − ${court(g.sp, 2)} = ${res(f(v.pi, 3))}${part}`; insp2 = `(${PA} − vapeur d'eau) − setpoint${v.tx ? ', réparti comme dans le diluant' : ''}`; }
  // Tension : depuis le début du séjour à cette profondeur sur ce gaz, sinon depuis le pas de calcul précédent
  let t1, t2, t3 = AUTEURS.t;
  if (!i) { t1 = `0,79 × (1,013 − 0,0627) = ${res(f(v.p, 3))}`; t2 = 'Au départ, le tissu est à l\'équilibre avec l\'air respiré en surface'; t3 = `Idée des tissus : ${src('haldane', 'Haldane, Boycott et Damant, 1908')}`; }
  else {
    let j = i; while (j > 0 && S[j - 1].d === s.d && S[j].sg === s.sg) j--;
    const pas = j === i, r = S[pas ? i - 1 : j], dt = s.t - r.t, a = insp(s.sg, pAmb(r.d)), b = insp(s.sg, v.pa), un = (T0, x, demi, dec, fin, nom) => `${nom}${q(T0)} + (${q(x)} − ${q(T0)}) × (1 − 2<sup>−${court(dt, 4)} ÷ ${f(demi, dec)}</sup>) = ${fin}`;
    if (pas) t3 += `. Pour une profondeur qui change, l'appli applique l'équation de ${src('schreiner', 'Schreiner, 1971')}`;
    const N2 = un(r.Tn[st.sel], (a.n + b.n) / 2, c.ht, 1, v.tx ? q(v.pn) : res(f(v.p, 3)), v.tx ? 'N₂ : ' : '');
    t1 = v.tx ? [`${q(v.pn)} + ${q(v.ph)} = ${res(f(v.p, 3))}`, N2, un(r.Th[st.sel], (a.h + b.h) / 2, c.hh, 2, q(v.ph), 'He : ')] : N2;
    t2 = 'T₀ + (P inspirée − T₀) × (1 − 2<sup>−t ÷ T½</sup>), t en minutes. ' + (pas
      ? `T₀ : tension ${Math.round(dt * 60)} s plus tôt, au pas de calcul précédent. P inspirée : moyenne sur ce pas, car la profondeur change.`
      : `T₀ : tension au début de ces ${court(dt, 1)} min à ${court(s.d, 1)} m, ${s.sg.ccr ? `sur la boucle (${s.sg.name})` : s.sg.name === 'Air' ? 'à l\'air' : 'avec ' + s.sg.name}.`);
  }
  // GF à cet instant : le même choix que dans le plan
  const rampe = i > sim.endBottom && sim.plan.first && s.d < sim.plan.first - 1e-9, lo = st.lo / 100, hi = st.hi / 100;
  const gf1 = rampe ? `${deci(hi)} − (${deci(hi)} − ${deci(lo)}) × ${court(s.d, 2)} ÷ ${sim.plan.first} = ${res(gf, '')}, soit ${court(s.gf * 100, 1)} %` : `${res(gf, '')}, soit ${court(s.gf * 100, 1)} %`;
  const gf2 = rampe ? 'GF High − (GF High − GF Low) × profondeur ÷ profondeur du premier palier' : i > sim.endBottom && !sim.plan.first ? 'GF High : la remontée se fait sans palier' : 'GF Low, jusqu\'au premier palier';
  const pc = x => f(x, 4).replace('-', '−'), T = v.tx ? 'tension totale' : 'tension', brut = (v.tolb - PS) * 10;
  const lignes = [
    ligne('pa', PA, `${court(s.d, 3)} ÷ 10 + 1,013 = ${res(f(v.pa, 3))}`, 'Pression ambiante : profondeur ÷ 10 + pression de l\'air en surface'),
    ligne('pi', v.tx ? 'P inerte inspirée' : 'PpN₂ inspirée', insp1, insp2),
    ligne('t', v.tx ? 'Tension N₂ + He' : 'Tension N₂', t1, t2, t3),
    ligne('grad', 'Gradient', `${q(v.pi)} − ${q(v.p)} = ${res(signe(v.grad, 3))}`, `${v.tx ? 'P inerte' : 'PpN₂'} inspirée − ${T}`),
    ligne('ab', 'a et b', v.tx ? [`a = (${q(c.a)} × ${q(v.pn)} + ${q(c.ah)} × ${q(v.ph)}) ÷ ${q(v.p)} = ${res(q(v.ea), '')}`, `b = (${q(c.b)} × ${q(v.pn)} + ${q(c.bh)} × ${q(v.ph)}) ÷ ${q(v.p)} = ${res(q(v.eb), '')}`] : `${res(q(c.a), '')} et ${res(q(c.b), '')}`,
      `${v.tx ? 'Valeurs de N₂ et de He, pondérées par leur tension.' : `Valeurs de ${c.id}.`} Elles sont dans la ${xc('table des coefficients')}${v.tx ? `, comme la période de He (T½ ${f(c.hh, 2)} min)` : ''}`),
    ligne('m', xr('x-m', 'Valeur M'), `${q(v.ea)} + ${q(v.pa)} ÷ ${q(v.eb)} = ${res(f(v.M, 3))}`, `a + ${PA} ÷ b. C'est la tension maximale tolérée à cette pression ambiante`),
    ligne('gf', 'GF en cours', gf1, gf2),
    ligne('lim', 'Limite au GF', `${q(v.pa)} + ${gf} × (${q(v.M)} − ${q(v.pa)}) = ${res(f(v.lim, 3))}`, `${PA} + GF × (M − ${PA})`),
    ligne('tol', 'P amb tolérée', `(${q(v.p)} − ${gf} × ${q(v.ea)}) ÷ (${gf} ÷ ${q(v.eb)} − ${gf} + 1) = ${res(f(v.tolb, 3))}`, `(${T} − GF × a) ÷ (GF ÷ b − GF + 1)`),
    ligne('plaf', `Plafond de ${c.id} seul`, `(${q(v.tolb)} − 1,013) × 10 = ${v.ce > 0 ? res(ceilTxt(v.ce), '') : `${f(brut, 1).replace('-', '−')} m, donc ${res('aucun', '')}`}`, `(P amb tolérée − pression en surface) × 10${v.ce > 0 ? '' : '. Résultat négatif : la surface est permise'}`),
    ligne('sur', xr('x-sat', 'Sursaturation'), `${q(v.p)} − ${q(v.pa)} = ${res(signe(v.p - v.pa, 3))}`, `${T} − ${PA}`),
    ligne('g99', xr('x-gf', 'GF99'), `(${q(v.p)} − ${q(v.pa)}) ÷ (${q(v.M)} − ${q(v.pa)}) = ${pc(s.g99[st.sel] / 100)}, soit ${res(Math.round(s.g99[st.sel]) + '', '%')}`, `(${T} − ${PA}) ÷ (M − ${PA})`),
    ligne('surf', xr('x-gf', 'SurfGF'), `(${q(v.p)} − 1,013) ÷ (${q(v.ea)} + 1,013 ÷ ${q(v.eb)} − 1,013) = ${pc(s.surf[st.sel] / 100)}, soit ${res(Math.round(s.surf[st.sel]) + '', '%')}`, `Comme le GF99, avec la pression de surface (1,013 bar) à la place de ${PA}`)
  ].map(l => l.replace(/ (?=(?:[;:%]|(?:bar|m|min|s)(?![\wà-ÿ]))(?!=))/g, '\u00a0'));
  const histoire = `<p class="hist"><span class="hist-t">Pour l'histoire</span> Workman (US Navy, 1965) écrivait M = M<sub>0</sub> + ΔM × profondeur, avec la profondeur relative sous la surface et non la pression absolue. C'est la même droite : pente ΔM = 1 / b = ${f(1 / v.eb, 3)} bar par bar d'eau, soit ${f(0.1 / v.eb, 4)} bar par mètre, et M<sub>0</sub> = a + P<sub>surf</sub> / b = ${f(v.ea + PS / v.eb, 3)} bar. Les coefficients et tables de Workman ne servent plus dans les ordinateurs actuels ; la notation a/b de Bühlmann s'est imposée, car elle s'écrit en pression absolue et s'applique directement en altitude.</p>`;
  return `<ol>${lignes.filter(l => (chiffre === 'lim' ? ['gf', 'lim'] : [chiffre]).some(k => l.startsWith(`<li id="cl-${k}"`))).join('')}</ol>${chiffre === 'm' ? histoire : ''}`;
}
function fiche(s, pa) {
  const i = st.sel, c = ZH[i], pn = s.Tn[i], ph = s.Th[i], p = pn + ph, M = s.Ms[i], lim = pa + s.gf * (M - pa);
  const ip = insp(s.gas, pa), tolb = s.tols[i], ce = Math.max(0, (tolb - PS) / 0.1), pi = ip.n + ip.h;
  const ea = p > 0 ? (c.a * pn + c.ah * ph) / p : c.a, eb = p > 0 ? (c.b * pn + c.bh * ph) / p : c.b;
  const tx = st.he > 0 || s.Th.some(v => v > 0.001), grad = pi - p;
  // Sens des échanges. Avec de l'hélium, l'écart total ne suffit pas : l'hélium va environ 2,65 fois plus vite que l'azote, c'est la variation de la tension totale (bar/min) qui décide.
  const gn = ip.n - pn, gh = ip.h - ph, vite = Math.LN2 * (gn / c.ht + gh / c.hh), pareil = tx ? Math.abs(gn) < 0.005 && Math.abs(gh) < 0.005 : Math.abs(grad) < 0.005;
  const sens = pareil || (tx && Math.abs(vite) < 0.0005) ? 0 : (tx ? vite : grad) > 0 ? 1 : -1;
  const trend = pareil ? 'à l\'équilibre' : ['désature', 'stable', 'se charge'][sens + 1];
  const N = (id, k, v) => `<button type="button" class="chif" data-cl="${k}" data-chif="${id}" aria-expanded="${id === chifre}" title="${id === chifre ? 'Fermer' : 'Voir'} le calcul">${v}</button>`;
  const rows = tx
    ? [['Tension N₂ + He', f(p, 3) + ' bar', 't'], ['dont N₂ / He', f(pn, 3) + ' / ' + f(ph, 3), 't'], ['P inerte inspirée', f(pi, 3) + ' bar', 'pi']]
    : [['Tension N₂', f(p, 3) + ' bar', 't'], ['PpN₂ inspirée', f(pi, 3) + ' bar', 'pi']];
  rows.push(['Gradient (inspiré − tension)', signe(grad, 3) + ' bar', 'grad'], [xr('x-m', 'Valeur M') + ' ici', f(M, 3) + ' bar', 'm'],
    ['Limite au GF ' + Math.round(s.gf * 100) + ' %', f(lim, 3) + ' bar', 'lim'], ['P amb tolérée', f(tolb, 3) + ' bar', 'tol'], [`Plafond de ${c.id} seul`, ceilTxt(ce), 'plaf'],
    [xr('x-sat', 'Sursaturation') + ' (tension − P amb)', signe(p - pa, 3) + ' bar', 'sur'], [xr('x-gf', 'GF99'), Math.round(s.g99[i]) + ' %', 'g99'], [xr('x-gf', 'SurfGF'), Math.round(s.surf[i]) + ' %', 'surf']);
  if (tx) rows.push([xc('a / b pondérés'), f(ea, 4) + ' / ' + f(eb, 4), 'ab'], ['T½ He', f(c.hh, 2) + ' min', 'ab']);
  else rows.push(['a / b (N₂)', f(c.a, 4) + ' / ' + f(c.b, 4), 'ab']);
  rows.push(['Pression ambiante', f(pa, 3) + ' bar', 'pa']);
  const vals = { pa, p, pn, ph, M, lim, ip, pi, tolb, ce, ea, eb, tx, grad };
  // Le calcul ouvert suit son cadre dans la page ; la grille le place sous la rangée et ramène les cadres suivants à côté du premier (grid-auto-flow: dense).
  const cadre = ([titre, valeur, k], n) => { const id = k + (rows.findIndex(r => r[2] === k) < n ? '2' : ''); return `<div class="${id === chifre ? 'vu' : ''}"><dt>${titre}</dt><dd>${N(id, k, valeur.replace(/-(?=\d)/g, '−'))}</dd></div>${id === chifre ? `<div class="cf un"><dd>${calculs(s, vals, k)}</dd></div>` : ''}`; };
  const gas = tx ? 'de gaz inerte' : 'd\'azote';
  let why = pareil
    ? `Le tissu ${c.id} est à l'équilibre : sa tension égale la pression ${gas} inspirée (${f(pi, 2)} bar). Il est saturé à cette profondeur et n'échange plus rien.`
    : tx ? deuxGaz(gn, gh, c, sens)
    : grad > 0
      ? `Le tissu ${c.id} se charge : la pression ${gas} inspirée (${f(pi, 2)} bar) dépasse sa tension (${f(p, 2)} bar). Ce gradient de +${f(grad, 2)} bar fait entrer le gaz ; l'écart se réduit de moitié toutes les ${f(c.ht, 1)} min.`
      : `Le tissu ${c.id} désature : sa tension (${f(p, 2)} bar) dépasse la pression ${gas} inspirée (${f(pi, 2)} bar). Le gradient de −${f(-grad, 2)} bar fait sortir le gaz ; l'écart se réduit de moitié toutes les ${f(c.ht, 1)} min.`;
  why += ` ${xr('x-sat', 'Sursaturation')} : on compare cette fois la tension à la pression ambiante absolue (${f(pa, 2)} bar), pas à la pression inspirée.` + (p > pa
    ? (sens > 0 ? ' Le tissu se charge alors qu\'il est déjà sursaturé : c\'est l\'effet de la contre-diffusion.' : sens < 0 ? ' Le tissu désature tout en étant sursaturé : c\'est la situation recherchée aux paliers.' : ' Il est sursaturé.')
    : sens > 0 ? (s.ndl !== null ? ' Il se charge sans être sursaturé : situation normale à la descente et au fond.' : ' Il se charge encore, sans être sursaturé : c\'est courant au début de la remontée, puis pour les tissus lents aux paliers.')
    : sens < 0 ? ' Il désature sans être sursaturé : aucune contrainte.' : ' Il n\'est pas sursaturé : aucune contrainte.');
  why += Math.round(s.g99[i]) < 0
    ? ` ${xr('x-gf', 'GF99')} négatif : ce tissu ne contraint pas la remontée ici.`
    : ` ${xr('x-gf', 'GF99')} ${Math.round(s.g99[i])} % : il utilise ${Math.round(s.g99[i])} % de la marge entre la pression ambiante et sa valeur M.`;
  return `<div class="ftete"><b>${c.id} · T½ ${f(c.ht, 1)} min</b> <span class="mut">${trend}${i === s.lead ? ' · tissu directeur' : ''} · ${xr('x-who', 'qui est directeur ?')}</span></div>${stopBox(s)}<p class="why expl">${why}</p><dl>${rows.map(cadre).join('')}</dl>
    <p class="mut arr">Touchez un chiffre pour voir son calcul. Résultats arrondis à l'affichage : l'appli garde toutes les décimales.</p>`;
}

