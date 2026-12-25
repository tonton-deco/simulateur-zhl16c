/* Réglage « Vitesse de remontée » : préréglages du menu, avec leur source (document et page). Les vitesses elles-mêmes sont dans moteur.js (VITESSES). */
const lien = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
// Noms courts : le menu fermé doit les montrer en entier, même sur un petit écran ou avec le zoom du navigateur (testé).
const VIT = [
  ['buhlmann', 'Bühlmann, tables de 1986', () => `${lien('https://www.gtuem.org/images/caisson/2020_1.pdf', 'Müller, revue <i>caisson</i>, 2020, p. 21 et 28')} ; ${lien('https://www.dhmjournal.com/images/IndividArticles/37Sept/Fock_dhm.37.3.125-132.pdf', 'Fock, <i>Diving and Hyperbaric Medicine</i>, 2007')}`],
  ['shearwater', 'Shearwater Petrel/Perdix 3', () => `${lien('https://shearwater.com/pages/petrel-3-support', 'manuel du Petrel 3, p. 11')} ; ${lien('https://shearwater.com/pages/perdix-3-support', 'manuel du Perdix 3, p. 23')}`],
  ['suunto', 'Suunto Nautic', () => lien('https://ns.suunto.com/Manuals/Suunto_Nautic/Userguides//Suunto_Nautic_UserGuide_FR.pdf', 'manuel du Suunto Nautic, p. 25, 39 et 54')],
  ['descentx10', 'Garmin Descent X10', () => lien('https://www8.garmin.com/manuals/webhelp/GUID-37C32736-0573-4321-80D9-890456695047/FR-FR/Descent_X10_OM_FR-FR.pdf', 'manuel du Descent X10, p. 11 et 18')],
  ['descentmk3', 'Garmin Descent Mk3', () => lien('https://www8.garmin.com/manuals/webhelp/GUID-9183E86B-2399-4CFC-AB50-EAFC6D6ED326/FR-FR/Descent_Mk3_Series_OM_FR-FR.pdf', 'manuel du Descent Mk3, p. 27, 38 et 42')],
  ['neuf', 'Aqua Lung i300C, US Navy', () => `${lien('https://www.boutiqueplongequilibre.com/img/cms/i300C.pdf', 'manuel de l\'i300C, p. 13')} ; ${lien('https://www.divetable.info/workshop/USN_Rev7_Tables.pdf', 'tables US Navy, révision 7 (30 pieds/min)')}`],
  ['cmas', 'CMAS : 10, puis 6 m/min', () => lien('https://www.cmas.org/fact-sheets/la-bonne-vitesse-de-remont%C3%A9e.html', 'CMAS, fiche « La bonne vitesse de remontée », 2025')],
  ['quad2', 'Mares Quad 2/Puck 4/Genius', () => `${lien('https://manuals.plus/mares/quad-2-dive-computer-manual', 'manuel du Quad 2, p. 18')} ; ${lien('https://ipad.auvieuxcampeur.fr/media/catalog/product/documents/1336058-1.pdf', 'manuel du Puck 4, p. 11 (p. 13 dans une autre édition)')} ; ${lien('https://www.scubadoctor.com.au/downloads/computer-manuals/Mares-Genius-Instruction-Manual-ENG.V1.pdf', 'manuel du Genius, p. 11 (en anglais ; p. 16 en français)')}`],
  ['scubapro', 'Scubapro Galileo Luna', () => `${lien('https://www.scubapro.tw/Content/manuals/scp_productmanual_aladinsquare_16_en.pdf', 'manuel de l\'Aladin Square, p. 37')} ; ${lien('https://www.scubadoctor.com.au/downloads/computer-manuals/Scubapro_galileo_luna_eng.pdf', 'manuel du Galileo Luna, p. 41')}`],
  ['perso', 'Personnalisé', null]
];
/* Menu regroupé par type de vitesse ; « Personnalisé » reste seul, à la fin. */
const VIT_GROUPES = [['10 m/min partout', ['buhlmann', 'shearwater', 'suunto', 'descentx10']], ['Autres vitesses fixes', ['neuf', 'descentmk3', 'cmas']], ['Vitesse selon la profondeur', ['quad2', 'scubapro']]];
const vitOption = k => `<option value="${k}">${VIT.find(v => v[0] === k)[1]}</option>`;
$('asc').innerHTML = VIT_GROUPES.map(([t, l]) => `<optgroup label="${t}">${l.map(vitOption).join('')}</optgroup>`).join('') + vitOption('perso');
/* Mêmes vitesses que Bühlmann, donc même plan : ce sont les alertes de l'ordinateur qui diffèrent. */
const ALERTES = {
  shearwater: 'jaune au-delà de 9 m/min, rouge clignotant au-delà de 18',
  suunto: 'jaune au-delà de 8 m/min, rouge au-delà de 10, alarme si cela dure 5 secondes'
};
/* Le manuel ne donne pas la vitesse du calcul : l'appli prend la plus rapide que l'ordinateur accepte sans alerte. */
const LIMITES = {
  descentx10: 'la limite avant la zone noire de l\'indicateur, « trop élevé » (plus de 10,1 m/min). La zone grise commence à 7,9 m/min, et le message « Ralentir remontée » vient au-delà de 18,2 m/min pendant plus de 10 secondes',
  descentmk3: 'la limite avant le message « Vous remontez trop vite » (plus de 9,1 m/min pendant plus de 5 secondes). L\'indicateur passe au jaune à 7,9 m/min et au rouge au-delà de 10,1'
};
/* Vitesses que la plongée P traverse vraiment, du fond à la surface : [de, à, vitesse]. Deux tranches voisines de même vitesse n'en font qu'une. */
function tranches(P) {
  const r = [];
  for (const [a, b, t] of trajets(vitesse(P), P.dep, 0)) { const v = Math.round((a - b) / t), e = r[r.length - 1]; if (e && e[2] === v) e[1] = b; else r.push([a, b, v]); }
  return r;
}
/* Vitesses qui ne font que baisser, ou que monter, du fond à la surface ? Sinon (réglage personnel), un début et une fin cacheraient la vitesse du milieu : on les cite toutes. */
const sensUnique = v => v.every((x, i) => !i || x < v[i - 1]) || v.every((x, i) => !i || x > v[i - 1]);
const enSuite = v => v.slice(0, -1).join(', ') + ', puis ' + v[v.length - 1];
/* « 10 m/min », « 10 à 5 m/min », « 10, 20, puis 10 m/min » : résumé à côté du titre du réglage. */
function ascTexte(P) {
  const v = tranches(P).map(e => e[2]);
  return (v.length === 1 ? v[0] : sensUnique(v) ? `${v[0]} à ${v[v.length - 1]}` : enSuite(v)) + ' m/min';
}
/* Dans une phrase, après « remontée directe » : « à 10 m/min, puis à 5 m/min ». */
function ascPhrase(P) {
  const n = tranches(P).map(e => e[2]), v = n.map(x => x + ' m/min');
  if (!sensUnique(n)) return ` à ${enSuite(n)} m/min`;
  return v.length === 1 ? ' à ' + v[0] : v.length === 2 ? ` à ${v[0]}, puis à ${v[1]}` : `, de ${v[0]} au fond à ${v[v.length - 1]} près de la surface`;
}
/* Remontée directe simulée, sans aucun palier (GF démesurés) : ce que le moteur regarde pour décider s'il faut des paliers. */
function directe(P) {
  const r = build(Object.assign({}, P, { lo: 999, hi: 999 })), e = r.S[r.S.length - 1], i = e.surf.indexOf(Math.max(...e.surf));
  return { t: r.ascent, sg: e.surf[i], c: ZH[i].id };
}
/* Un palier à 10 m/min partout et aucun avec les vitesses choisies, ou l'inverse : question et réponse chiffrées. Sinon, null. */
function ascEcart() {
  const ref = Object.assign({}, st, { asc: 'buhlmann' });
  if (JSON.stringify(vitesse(st)) === JSON.stringify(vitesse(ref))) return null;
  const R = build(ref).plan.stops, ici = sim.plan.stops.length > 0; if (R.length > 0 === ici) return null;
  const a = directe(ref), b = directe(st), v = st.hi, net = d => [a, b].every(x => +x.sg.toFixed(d) > v === x.sg > v && +x.sg.toFixed(d) !== v) && a.sg.toFixed(d) !== b.sg.toFixed(d), dec = [0, 1, 2].find(net) ?? 3, pc = x => f(x, dec) + ' %';
  const T = R.length ? R : sim.plan.stops, tot = T.reduce((s, x) => s + x.m, 0), pal = `${tot} min ${T.length > 1 ? 'de paliers, à partir de' : 'à'} ${T[0].d} m`;
  const long = b.t > a.t + .05, court = b.t < a.t - .05, vit = tranches(st).map(e => e[2]), freine = vit[vit.length - 1] < vit[0];
  const pourquoi = !long && !court
    ? `Les deux remontées durent presque autant. C'est la répartition qui change : ${ici ? 'la vôtre passe plus de temps en profondeur, où les tissus absorbent encore du gaz, et moins près de la surface, où ils éliminent.' : 'la vôtre passe moins de temps en profondeur, où les tissus absorbent encore du gaz, et plus près de la surface, où ils éliminent.'}`
    : ici
    ? long ? 'Votre remontée est plus longue, mais une partie de ce temps se passe encore en profondeur : les tissus continuent d\'y absorber du gaz.' : 'Votre remontée est plus courte : les tissus ont moins de temps pour éliminer.'
    : long ? 'Votre remontée est plus longue : les tissus rapides ont plus de temps pour éliminer avant la surface. ' + (freine ? 'Ralentir près de la surface' : 'Remonter plus lentement') + ' joue ici le rôle du palier.' : 'Votre remontée passe moins de temps en profondeur, où les tissus absorbent encore : ils arrivent un peu moins chargés. Ce n\'est pas un avantage pour autant : le modèle ne compte que le gaz dissous, pas les bulles, et une remontée plus rapide en a donné davantage dans ' + lien('https://thieme-connect.de/products/ejournals/abstract/10.1055/s-2000-7411?lang=en', 'une étude sur 28 plongeurs') + '.';
  return {
    q: ici ? `Pourquoi ${T.length > 1 ? 'des paliers' : 'un palier'} ici, et aucun à 10 m/min ?` : 'Pourquoi aucun palier ici, alors qu\'il y en a à 10 m/min ?',
    t: `<p><b>Le calcul est le même, seules les vitesses changent.</b> L'appli simule d'abord une remontée directe, puis regarde le SurfGF à l'arrivée. S'il dépasse votre GF High (${v} %), il faut des paliers.</p>
      <ul><li><b>À 10 m/min partout</b> : ${pc(a.sg)} (${a.c}), remontée directe en ${mmss(a.t)}. ${R.length ? `Donc ${pal}.` : 'Donc aucun palier.'}</li><li><b>Avec vos vitesses</b> : ${pc(b.sg)} (${b.c}), remontée directe en ${mmss(b.t)}. ${ici ? `Donc ${pal}.` : 'Donc aucun palier.'}</li></ul>
      <p>${pourquoi}</p>
      <p><b>Regardez les compartiments :</b> lancez « Plouf ! » avec chaque réglage et suivez ${a.c === b.c ? a.c : `${a.c} et ${b.c}`} pendant la remontée. C'est là que tout se joue.</p>
      ${SANS_IMITER.has(st.asc) ? '<p>Ce résultat n\'est pas celui de l\'ordinateur cité : l\'appli ne reprend que ses vitesses.</p>' : ''}`.replace(/ ([:?!%»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) (?=(?:min|m)\b)/g, '$1\u00a0')
  };
}
const SANS_IMITER = new Set(['neuf', 'shearwater', 'suunto', 'descentx10', 'descentmk3', 'quad2', 'scubapro']); // préréglages tirés de manuels d'ordinateurs
/* Question qui n'apparaît que dans certains cas : e = { q, t }, ou null pour la cacher. Ses éléments s'appellent <id>line, <id>-q, tip-<id> et tip-<id>-t. */
function renderAsk(id, e) {
  const tip = 'tip-' + id, open = openTips.has(tip); $(id + 'line').hidden = !e; $(tip).hidden = !e || !open; if (!e) return;
  const b = document.querySelector(`[data-tip=${tip}]`), q = e.q.replace(/ ([:?])/g, '\u00a0$1').replace(/(\d) m\b/g, '$1\u00a0m'); $(id + '-q').textContent = b.title = q; b.setAttribute('aria-label', 'Tonton explique : ' + q);
  b.setAttribute('aria-expanded', open ? 'true' : 'false'); $(tip + '-t').innerHTML = e.t;
}
function ascSync() {
  // Réglages rendus par une ancienne version, ou abîmés : repartir de valeurs sûres.
  if (!VIT.some(v => v[0] === st.asc)) st.asc = 'buhlmann';
  if (!Array.isArray(st.va) || st.va.length !== 4 || !st.va.every(v => Number.isInteger(v) && v >= 3 && v <= 30)) st.va = [20, 15, 10, 5];
  if (st.vtest && !(st.asc === 'perso' && st.va.every(v => v === VITE))) delete st.vtest; // réglage changé depuis l'essai
  $('vtest').hidden = !st.vtest && st.asc === 'perso' && st.va.every(v => v === VITE); // déjà à cette vitesse : rien à essayer
  $('vtest').textContent = st.vtest ? 'Revenir à mes vitesses' : `Essayer une remontée trop rapide (${VITE}\u00a0m/min)`;
  const va = vitesse(st), k = st.asc, [, , src] = VIT.find(v => v[0] === k), t = tranches(st);
  $('asc').value = k; $('asc-o').textContent = va.entre ? `${va.bandes[0][1]}, puis ${va.entre} m/min` : ascTexte(st);
  $('ascset').hidden = k !== 'perso';
  st.va.forEach((v, i) => { $('va' + i).value = v; $('va' + i + '-o').textContent = v + ' m/min'; });
  // La fiche CMAS ne traite pas la plongée sans palier obligatoire : le choix de l'appli est annoncé, surtout quand il s'applique.
  $('ascinfo').innerHTML = va.entre ? `${va.bandes[0][1]} m/min jusqu'au premier palier, puis ${va.entre} m/min entre les paliers et jusqu'à la surface.<br><b>Sans palier obligatoire</b>, la fiche CMAS ne dit pas quand ralentir. L'appli garde alors ${va.bandes[0][1]} m/min jusqu'à la surface : c'est notre choix, pas une consigne de la CMAS.`
    : t.length === 1 ? `Dans le calcul : ${t[0][2]} m/min du fond à la surface.`
    : `Dans le calcul : ${t.map(([a, b, v]) => `${v} m/min de ${a} ${b ? `à ${b} m` : 'm à la surface'}`).join(' ; ')}.`;
  if (ALERTES[k]) $('ascinfo').innerHTML += ` Le plan est donc le même qu'avec Bühlmann. Seules les alertes de l'ordinateur diffèrent : ${ALERTES[k]}.`;
  if (LIMITES[k]) $('ascinfo').innerHTML += ` Le manuel ne dit pas quelle vitesse l'ordinateur utilise dans son calcul. L'appli prend donc ${LIMITES[k]}.`.replace(/ ([:?!%»;])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) (?=m\b)/g, '$1\u00a0');
  if (SANS_IMITER.has(k)) $('ascinfo').innerHTML += '<br><b>Seules les vitesses viennent du manuel.</b> Le calcul des paliers reste celui de l\'appli, avec vos facteurs de gradient : elle n\'imite pas cet ordinateur.';
  $('ascsrc').innerHTML = src ? '📖 Source : ' + src() : st.vtest ? 'Essai : ce ne sont pas vos vitesses. Le bouton « Revenir à mes vitesses », plus bas, les remet.'.replace(' :', '\u00a0:').replace('« ', '«\u00a0').replace(' »', '\u00a0»') : 'Vitesses choisies par vous. Au départ, celles du Mares Quad 2.';
}
$('asc').onchange = e => { st.asc = e.target.value; syncInputs(); recompute(); save(); };
[0, 1, 2, 3].forEach(i => { $('va' + i).oninput = e => { st.va = st.va.map((v, j) => j === i ? +e.target.value : v); syncInputs(); later(recompute); save(); }; });
/* « Et si je remonte trop vite ? » : essai à une vitesse que la CMAS et la FFESSM jugent trop rapide, puis retour aux vitesses d'avant. */
const VITE = 18;
$('vtest').onclick = () => {
  if (st.vtest) { Object.assign(st, { asc: st.vtest.asc, va: st.vtest.va }); delete st.vtest; } else { st.vtest = { asc: st.asc, va: st.va }; st.asc = 'perso'; st.va = [VITE, VITE, VITE, VITE]; }
  syncInputs(); recompute(); save();
};
/* Plus grande vitesse moyenne tenue sur 10 m d'un même trajet, entre 30 m et la surface. Une moyenne, car un bref ralenti n'efface pas une remontée rapide.
   Elle est la plus grande quand la fenêtre de 10 m commence ou finit à un changement de vitesse. */
function vite10(l) {
  const h = l.map(([a, b, v]) => [Math.min(a, 30), b, v]).filter(([a, b]) => a > b); if (!h.length) return 0;
  const haut = h[0][0], bas = h[h.length - 1][1];
  return Math.max(0, ...h.flatMap(([a, b]) => [a, b + 10]).filter(x => x <= haut + 1e-9 && x - 10 >= bas - 1e-9)
    .map(x => 10 / h.reduce((s, [a, b, v]) => s + Math.max(0, Math.min(a, x) - Math.max(b, x - 10)) / v, 0)));
}
/* Vitesses trop rapides pour la plongée réglée, trajet par trajet (un palier interrompt la remontée).
   n = 2 : remontée rapide selon la FFESSM (plus de 15 m/min sur au moins 10 m, entre 30 m et la surface). 1 : réglage personnel plus rapide que les conseils cités. 0 : rien.
   bas : vitesse personnelle excessive sous 30 m, ou 0. Les deux alertes peuvent s'afficher ensemble. */
function tropVite() {
  const pts = [st.dep, ...sim.plan.stops.map(s => s.d), 0], va = vitesse(st), perso = st.asc === 'perso'; let v2 = 0, haut = 0, bas = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = trajets(va, pts[i - 1], pts[i], i > 1).map(([a, b, t]) => [a, b, Math.round((a - b) / t)]);
    for (const [, b, v] of l) if (b >= 30) bas = Math.max(bas, v); else haut = Math.max(haut, v);
    v2 = Math.max(v2, vite10(l));
  }
  const x = { bas: perso && bas > 20 ? bas : 0 };
  return v2 > 15 + 1e-9 ? { ...x, n: 2, v: Math.ceil(v2 * 10 - 1e-6) / 10 } : perso && haut > 12 ? { ...x, n: 1, v: haut } : { ...x, n: 0 };
}
function renderTrop() {
  const x = tropVite(), F = lien('https://rex.ffessm.fr/wp-content/uploads/2024/10/2024-10-Fiche-guide-Technique-Remontees-anormales.pdf', 'fiche FFESSM, 2024'), C = lien('https://www.cmas.org/fact-sheets/la-bonne-vitesse-de-remont%C3%A9e.html', 'fiche CMAS, 2025');
  $('tropbox').hidden = !x.n && !x.bas;
  if (x.n || x.bas) $('trop').innerHTML = ((x.bas ? `<p><b>Remontée rapide en profondeur : ${x.bas} m/min.</b> Aucun des manuels cités ici ne dépasse 20 m/min, même au-delà de 50 m.</p>` : '') + (x.n === 2
    ? `<p><b>Remontée trop rapide : ${num(x.v)} m/min${Number.isInteger(x.v) ? '' : ' en moyenne sur 10 m'}.</b> Au-delà de 15 m/min sur 10 m ou plus, entre 30 m et la surface, la FFESSM parle de remontée rapide et prévoit une procédure (${F}).</p>${sim.plan.stops.length ? '' : '<p>Le plan n\'affiche aucun palier, mais cela ne rend pas cette remontée sûre.</p>'}<p>Risque d'accident de décompression et de surpression pulmonaire.</p><p id="tropvid"><a class="vid addvid" href="https://youtu.be/Ls9wAnbQb9c" target="_blank" rel="noopener">${document.querySelector('#rbvid svg').outerHTML}L'accident de décompression en vidéo</a></p>`
    : !x.n ? '' : `<p><b>Remontée ${x.v < 15 ? 'plutôt' : 'trop'} rapide : ${x.v} m/min.</b> ${x.v < 15 ? '' : x.v <= 18 ? 'La CMAS juge 15 à 18 m/min trop rapide. ' : 'Au-delà de 18 m/min, la CMAS parle de vitesse excessive. '}${x.v < 15 ? 'La CMAS' : 'Elle'} conseille 10 m/min depuis le fond, 9 à 12 en pratique (${C}).</p>`)).replace(/ ([:?!%»])/g, '\u00a0$1').replace(/(\d) (?=m\b)/g, '$1\u00a0');
  tropVideo();
  viteCalc();
}
/* Le lien vers la vidéo sur l'accident ne s'affiche qu'une fois : l'alerte de gaz insuffisant passe avant. */
function tropVideo() { const e = $('tropvid'); if (e) e.hidden = !!document.querySelector('#cyls .addvid'); }
/* Calculé seulement quand la bulle est ouverte : deux simulations de plus ralentiraient les curseurs sur téléphone. */
function viteCalc() {
  if (!openTips.has('tip-vite')) return;
  // Même plongée, remontée directe à 10 puis à 18 m/min : l'écart du SurfGF, sans aucune mesure du risque.
  const a = directe(Object.assign({}, st, { asc: 'buhlmann' })), b = directe(Object.assign({}, st, { asc: 'perso', va: [VITE, VITE, VITE, VITE] })), pc = v => Math.round(v) + '\u00a0%';
  $('vite-calc').textContent = `Sur votre plongée, une remontée directe donne un SurfGF de ${pc(a.sg)} à l'arrivée à 10\u00a0m/min, et de ${pc(b.sg)} à ${VITE}\u00a0m/min.`;
}
