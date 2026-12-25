/* Moteur ZH-L16C (azote + hélium) + Schreiner + facteurs de gradient (Baker) + changements de gaz. */
// [id, T½ N2, a N2, b N2, T½ He, a He, b He]
const ZH = [
  ['C1b', 5.0, 1.1696, 0.5578, 1.88, 1.6189, 0.4770], ['C2', 8.0, 1.0000, 0.6514, 3.02, 1.3830, 0.5747],
  ['C3', 12.5, 0.8618, 0.7222, 4.72, 1.1919, 0.6527], ['C4', 18.5, 0.7562, 0.7825, 6.99, 1.0458, 0.7223],
  ['C5', 27.0, 0.6200, 0.8126, 10.21, 0.9220, 0.7582], ['C6', 38.3, 0.5043, 0.8434, 14.48, 0.8205, 0.7957],
  ['C7', 54.3, 0.4410, 0.8693, 20.53, 0.7305, 0.8279], ['C8', 77.0, 0.4000, 0.8910, 29.11, 0.6502, 0.8553],
  ['C9', 109.0, 0.3750, 0.9092, 41.20, 0.5950, 0.8757], ['C10', 146.0, 0.3500, 0.9222, 55.19, 0.5545, 0.8903],
  ['C11', 187.0, 0.3295, 0.9319, 70.69, 0.5333, 0.8997], ['C12', 239.0, 0.3065, 0.9403, 90.34, 0.5189, 0.9073],
  ['C13', 305.0, 0.2835, 0.9477, 115.29, 0.5181, 0.9122], ['C14', 390.0, 0.2610, 0.9544, 147.42, 0.5176, 0.9171],
  ['C15', 498.0, 0.2480, 0.9602, 188.24, 0.5172, 0.9217], ['C16', 635.0, 0.2327, 0.9653, 240.03, 0.5119, 0.9267]
].map(([id, ht, a, b, hh, ah, bh]) => ({ id, ht, a, b, k: Math.LN2 / ht, hh, ah, bh, kh: Math.LN2 / hh }));

const PS = 1.013;      // pression de surface (bar)
const BAR_M = 0.1;     // bar par mètre d'eau
const PH2O = 0.0627;   // vapeur d'eau alvéolaire (bar), valeur Bühlmann
const DESC = 10; // m/min
const pAmb = d => PS + d * BAR_M;

/* Vitesse de remontée (m/min) : bandes = [au-dessus de cette profondeur, vitesse], de la plus profonde à la surface ;
   entre = vitesse après le premier palier (entre les paliers, puis jusqu'à la surface), si elle diffère.
   Ce sont les vitesses du plongeur simulé ; elles n'imitent pas le calcul des ordinateurs cités.
   buhlmann : tables de 1986, 10 m/min partout (Müller, caisson 2020/1, p. 21 et 28 ; Fock, DHM 2007;37(3):126).
   cmas : fiche 25-024/CMAS/TC (2025). neuf : Aqualung i300C (p. 13) et i770R (p. 29) ; US Navy rév. 7 (30 pieds/min).
   shearwater : Petrel 3 (p. 11) et Perdix 3 (p. 23), 10 m/min dans leur calcul, comme Bühlmann. suunto : Nautic (p. 25, 39 et 54), idem.
   quad2 : Mares Quad 2, p. 18, Puck 4, p. 11, et Genius, p. 16.
   descentx10 (p. 11 et 18) et descentmk3 (p. 27, 38 et 42) : Garmin. Le manuel ne dit pas la vitesse du calcul : ce sont les limites avant l'alerte.
   scubapro : Aladin Square (p. 37) et Galileo Luna (p. 41). */
const VITESSES = {
  buhlmann: { bandes: [[0, 10]] },
  cmas: { bandes: [[0, 10]], entre: 6 },
  neuf: { bandes: [[0, 9]] },
  shearwater: { bandes: [[0, 10]] },
  suunto: { bandes: [[0, 10]] },
  descentx10: { bandes: [[0, 10]] },
  descentmk3: { bandes: [[0, 9]] },
  quad2: { bandes: [[50, 20], [30, 15], [10, 10], [0, 5]] },
  scubapro: { bandes: [[50, 20], [44, 19], [39, 18], [35, 17], [31, 15], [27, 13], [23, 11], [18, 10], [12, 9], [6, 8], [0, 7]] }
};
/* Remontée a → b découpée en trajets à vitesse constante : [départ, arrivée, durée]. */
function trajets(va, a, b, entre) {
  const l = entre && va.entre ? [[0, va.entre]] : va.bandes, r = [];
  let c = a;
  for (const [p, v] of l) if (c > p && c > b) { const x = Math.max(p, b); r.push([c, x, (c - x) / v]); c = x; }
  return r;
}
const dureeMontee = (va, a, b, entre) => trajets(va, a, b, entre).reduce((s, e) => s + e[2], 0);
/* Remontée a → b sur un seul gaz. */
const monteeSeg = (T, a, b, g, va, entre) => trajets(va, a, b, entre).reduce((P, [x, y, t]) => seg(P, x, y, t, g), T);

/* Pression de gaz inerte inspirée (alvéolaire) pour un gaz à la pression ambiante pa.
   Circuit ouvert : fraction × (pa − PH2O).
   CCR à PpO2 constante (convention Subsurface) : inerte = (pa − PH2O) − setpoint, réparti N2/He
   comme dans le diluant, borné à 0 (boucle en O2 pur quand le setpoint dépasse la pression)
   et au diluant pur (boucle incapable de descendre sous la PpO2 du diluant). */
function insp(g, pa) {
  const pw = pa - PH2O;
  if (!g.ccr) return { n: (1 - g.o2 - g.he) * pw, h: g.he * pw };
  const fi = 1 - g.o2, inert = Math.max(0, Math.min(pw - g.sp, fi * pw));
  return fi > 0 ? { n: inert * (fi - g.he) / fi, h: inert * g.he / fi } : { n: 0, h: 0 };
}
/* PpO2 réelle dans la boucle (ou du gaz en circuit ouvert). */
const ppO2 = (g, pa) => g.ccr ? Math.min(pa, Math.max(g.sp, g.o2 * pa)) : g.o2 * pa;

/* État des tissus : n = azote, h = hélium (bar). Schreiner exact sur un segment linéaire d0 → d1.
   En CCR, la pression inspirée est linéaire par morceaux : le segment est coupé aux deux points
   de cassure (setpoint = pression, setpoint = PpO2 du diluant), puis Schreiner sur chaque morceau. */
const schr = (p, pi0, R, k, t) => pi0 + R * (t - 1 / k) - (pi0 - p - R / k) * Math.exp(-k * t);
function seg(T, d0, d1, t, g) {
  if (t <= 0) return { n: T.n.slice(), h: T.h.slice() };
  if (g.ccr && d0 !== d1) {
    const ks = [g.sp + PH2O, g.o2 > 0 ? g.sp / g.o2 + PH2O : Infinity].map(p => (p - PS) / BAR_M)
      .filter(x => (x - d0) * (x - d1) < 0).sort((x, y) => (x - d0) / (d1 - d0) - (y - d0) / (d1 - d0));
    if (ks.length) {
      let P = T, a = d0;
      for (const b of [...ks, d1]) { P = seg1(P, a, b, t * (b - a) / (d1 - d0), g); a = b; }
      return P;
    }
  }
  return seg1(T, d0, d1, t, g);
}
function seg1(T, d0, d1, t, g) {
  if (t <= 0) return { n: T.n.slice(), h: T.h.slice() };
  const i0 = insp(g, pAmb(d0)), i1 = insp(g, pAmb(d1)), rn = (i1.n - i0.n) / t, rh = (i1.h - i0.h) / t;
  return {
    n: T.n.map((p, i) => schr(p, i0.n, rn, ZH[i].k, t)),
    h: T.h.map((p, i) => (i0.h || i1.h || p) ? schr(p, i0.h, rh, ZH[i].kh, t) : 0)
  };
}
/* a et b pondérés par les tensions N2 et He (Bühlmann). */
function ab(T, i) {
  const c = ZH[i], pn = T.n[i], ph = T.h[i], P = pn + ph;
  return { P, a: (c.a * pn + c.ah * ph) / P, b: (c.b * pn + c.bh * ph) / P };
}
/* Pression ambiante tolérée (Baker) pour un compartiment. */
const tolI = (T, i, gf) => { const { P, a, b } = ab(T, i); return (P - gf * a) / (gf / b - gf + 1); };
const ceilBar = (T, gf) => Math.max(...ZH.map((_, i) => tolI(T, i, gf)));
const okAt = (T, d, gf) => ceilBar(T, gf) <= pAmb(d) + 1e-9;

/* Profondeur de passage d'un gaz de déco : multiple de 3 m le plus profond où PpO2 ≤ 1,62 bar. */
const switchDepth = o2 => Math.floor(((1.62 / o2 - PS) / BAR_M + 1e-9) / 3) * 3;

/* Gaz respiré pendant la remontée : le plus riche dont la profondeur de passage est atteinte. */
function makeGas(bottom, deco, va = VITESSES.buhlmann) {
  const list = deco.filter(g => g.sw > 0).sort((x, y) => y.sw - x.sw);
  const at = d => { let g = bottom; for (const x of list) if (d <= x.sw + 1e-9) g = x; return g; };
  // Remontée d0 → d1 découpée aux profondeurs de passage ; chaque tronçon sur le gaz de son départ.
  const asc = (T, d0, d1, entre) => {
    let P = T, cur = d0;
    for (const x of list) if (x.sw < cur - 1e-9 && x.sw > d1 + 1e-9) { P = monteeSeg(P, cur, x.sw, at(cur), va, entre); cur = x.sw; }
    return monteeSeg(P, cur, d1, at(cur), va, entre);
  };
  // Remontée d'un trait depuis d0. Un setpoint de déco (CCR) se règle d'avance : il s'applique toujours, même s'il est plus bas qu'au fond.
  // Un gaz de déco est dans un bloc à part : on n'en change que si le gaz de fond ne suffit pas (voir planAscent).
  const auto = deco.some(g => g.ccr), directe = (T, d0, gaz) => auto ? asc(T, d0, 0) : monteeSeg(T, d0, 0, gaz, va);
  return { list, at, asc, auto, directe, va, duree: (a, b, entre) => dureeMontee(va, a, b, entre) };
}

/* Durée maximale d'un palier (min). Avec un GF très bas et un gaz pauvre en oxygène, les tissus ne descendent jamais assez : il faut une fin.
   Un plan qui l'atteint n'est pas valable, l'appli le dit. */
const MAX_PALIER = 999;

/* Plan de remontée depuis l'état T à la profondeur d (convention Bühlmann/Baker, identique à DecoTengu, sauf l'écart voulu ci-dessous) :
   - sans palier si la remontée directe sur le gaz de fond (en CCR, avec le setpoint de déco réglé) respecte le GF High en surface ;
   - premier palier = plafond au GF Low arrondi vers le fond au multiple de 3 m, recalculé pendant la remontée,
     avec un arrêt à chaque profondeur de passage de gaz pour changer de gaz ; si le plafond est descendu entre-temps
     (plongée profonde et très courte), on s'arrête plus bas, là où DecoTengu signale une erreur (plafond dépassé) ;
   - on quitte un palier quand le plafond, au GF du palier suivant, est au-dessus du palier suivant. */
function planAscent(T, d, gfLo, gfHi, G, bottom) {
  if (d <= 0 || okAt(G.directe(T, d, bottom), 0, gfHi))
    return { stops: [], first: 0, tts: G.duree(d, 0) };
  const lim = U => Math.max(0, Math.ceil((ceilBar(U, gfLo) - PS) / BAR_M / 3 - 1e-9) * 3);
  const nextSw = c => Math.max(0, ...G.list.map(x => x.sw).filter(s => s < c - 1e-9));
  let cur = d, P = T, t = 0, L = Math.max(lim(P), nextSw(cur));
  while (cur > L) {
    // Les tissus peuvent encore se charger au début de la remontée : si le plafond est plus profond que
    // l'arrêt visé en y arrivant, on s'arrête un cran de 3 m plus bas.
    let to = L, Q = G.asc(P, cur, to);
    while (to < cur && lim(Q) > to) { to = Math.min(cur, Math.floor(to / 3 + 1e-9) * 3 + 3); Q = to < cur ? G.asc(P, cur, to) : P; }
    if (to >= cur) break;
    P = Q; t += G.duree(cur, to); cur = to;
    L = Math.max(lim(P), nextSw(cur));
  }
  if (cur === 0) return { stops: [], first: 0, tts: t };
  if (cur % 3) { const c3 = Math.floor(cur / 3) * 3; P = G.asc(P, cur, c3); t += G.duree(cur, c3); cur = c3; }
  const first = cur, gfAt = x => gfHi - (gfHi - gfLo) * x / first, stops = [], arr = evalState(P, first, gfLo);
  while (cur >= 3) {
    const nx = cur - 3, g = gfAt(nx), gas = G.at(cur);
    let m = 1; P = seg(P, cur, cur, 1, gas); // une minute au moins à chaque palier
    while (m < MAX_PALIER && !okAt(P, nx, g)) { P = seg(P, cur, cur, 1, gas); m++; }
    stops.push({ d: cur, m, gf: gfAt(cur), gas: gas.name });
    t += m + G.duree(cur, nx, true); P = G.asc(P, cur, nx, true); cur = nx;
  }
  return { stops, first, tts: t, arr: { c: arr.ceilM, lead: arr.lead } }; // arr : plafond du plongeur en arrivant au premier palier
}

/* Remontée déjà commencée : durée (min) jusqu'à la surface depuis la profondeur d, sur la rampe du plan en cours (premier palier à first).
   planAscent ne convient pas ici : il ferait repartir la rampe au GF Low à la profondeur du moment. */
function finRemontee(T, d, gfLo, gfHi, G, first) {
  const gfAt = x => gfHi - (gfHi - gfLo) * x / first;
  let cur = d, P = T, t = 0;
  while (cur > 1e-9) {
    const nx = Math.ceil(cur / 3 - 1e-9) * 3 - 3, g = gfAt(nx);
    let m = 0;
    while (m < MAX_PALIER && (!okAt(P, nx, g) || (cur < d && m < 1))) { P = seg(P, cur, cur, 1, G.at(cur)); m++; }
    t += m + G.duree(cur, nx, true); P = G.asc(P, cur, nx, true); cur = nx;
  }
  return t;
}

/* Temps restant sans palier à profondeur constante d : minutes que l'on peut encore passer ici avant que planAscent prévoie un palier.
   Même règle que le plan, gaz de déco compris : il tombe à 0 quand le premier palier apparaît. */
function ndlAt(T, d, gfLo, gfHi, g, G, bottom) {
  const ok = U => !planAscent(U, d, gfLo, gfHi, G, bottom).stops.length;
  if (!ok(T)) return 0;
  let U = T, n = 0;
  while (n < 99) { const V = seg(U, d, d, 1, g); if (!ok(V)) break; U = V; n++; }
  return n;
}

function evalState(T, d, gf) {
  const pa = pAmb(d), tols = [], surf = [], g99 = [], Ms = [];
  ZH.forEach((_, i) => {
    const { P, a, b } = ab(T, i);
    tols.push((P - gf * a) / (gf / b - gf + 1));
    surf.push((P - PS) / (a + PS / b - PS) * 100);
    g99.push((P - pa) / (a + pa / b - pa) * 100);
    Ms.push(a + pa / b);
  });
  let lead = 0;
  tols.forEach((v, i) => { if (v > tols[lead]) lead = i; });
  const cb = tols[lead];
  if (cb <= PS) surf.forEach((v, i) => { if (v > surf[lead]) lead = i; });
  return { tols, lead, cb, ceilM: Math.max(0, (cb - PS) / BAR_M), surf, g99, Ms,
    surfMax: Math.max(0, ...surf), g99Max: Math.max(0, ...g99) };
}


/* Toxicité de l'oxygène et densité du gaz (Hamilton 1997, SPUMS J 27(1):43-47 ; Anthony & Mitchell 2016).
   CNS : table NOAA 1991 (exposition unique), interpolation linéaire entre les lignes, somme des fractions temps / limite.
   OTU : t × ((PpO₂ − 0,5) / 0,5)^0,83, compté au-dessus de 0,5 bar.
   Densité : ρ = Σ pᵢ·Mᵢ / (R·T) à 0 °C, sans vapeur d'eau. */
const NOAA_CNS = [[0.6, 720], [0.7, 570], [0.8, 450], [0.9, 360], [1.0, 300], [1.1, 240], [1.2, 210], [1.3, 180], [1.4, 150], [1.5, 120], [1.6, 45]];
/* Seuil de danger PpO₂ : 1,6 bar + 0,015 de tolérance. Avec 1,013 bar en surface, l'O₂ à 6 m donne 1,613 bar ;
   la convention 10 m = 1 bar le compte comme 1,6 bar, comme les profondeurs de passage des gaz de déco. */
const PO2_HI = 1.615;
function cnsLimit(p) {
  if (p < 0.6) return Infinity;
  if (p >= 1.6) return 45;
  for (let i = 1; i < NOAA_CNS.length; i++) {
    const [p1, l1] = NOAA_CNS[i];
    if (p <= p1) { const [p0, l0] = NOAA_CNS[i - 1]; return l0 + (l1 - l0) * (p - p0) / (p1 - p0); }
  }
  return 45;
}
const otuRate = p => p > 0.5 ? Math.pow((p - 0.5) / 0.5, 0.83) : 0;
const RT0 = 0.0831446 * 273.15; // L·bar/mol à 0 °C
function gasDensity(g, pa) {
  const po = ppO2(g, pa), rest = Math.max(0, pa - po), fi = 1 - g.o2;
  const fhe = fi > 0 ? g.he / fi : 0;
  return (po * 31.998 + rest * ((1 - fhe) * 28.014 + fhe * 4.003)) / RT0;
}
function oxTox(S) {
  // Le danger se juge sur le pic : le gaz respiré pendant le pas, à sa profondeur de départ comme d'arrivée (départ en bailout compris).
  let cns = 0, otu = 0, cnsOver = false, po2Max = 0, rhoMax = 0, rhoD = 0;
  S.forEach((s, i) => {
    const g = s.gas, pa = pAmb(s.d);
    s.po2 = ppO2(g, pa); s.rho = gasDensity(g, pa); s.pic = s.po2;
    if (i) {
      const q = S[i - 1], dt = s.t - q.t, gs = s.sg || g, pm = (ppO2(gs, pAmb(q.d)) + ppO2(gs, pAmb(s.d))) / 2;
      cns += dt / cnsLimit(pm) * 100; otu += dt * otuRate(pm);
      s.pic = Math.max(s.po2, ppO2(gs, pAmb(q.d)), ppO2(gs, pAmb(s.d)));
      const r = Math.max(gasDensity(gs, pAmb(q.d)), gasDensity(gs, pAmb(s.d)));
      if (r > rhoMax) { rhoMax = r; rhoD = Math.max(q.d, s.d); }
    }
    po2Max = Math.max(po2Max, s.pic); cnsOver = po2Max > PO2_HI;
    s.cns = cns; s.otu = otu; s.cnsOver = cnsOver;
  });
  return { cns, otu, cnsOver, po2Max, rhoMax, rhoD };
}

/* Simulation complète, échantillons toutes les 5 s pour l'affichage.
   bottom = {name, o2, he} ; deco = [{name, o2, he, sw}] */
function simulate(depth, bt, gfLo, gfHi, bottom, deco, opt = {}) {
  const VD = opt.vdesc > 0 ? opt.vdesc : DESC;
  // opt.desc = {gas, sw} : gaz de descente jusqu'à sw m (CCR : setpoint bas) ;
  // opt.ascBottom : gaz de début de remontée s'il diffère du gaz de fond (CCR : bailout en circuit ouvert)
  const asc0 = opt.ascBottom || bottom, G = makeGas(asc0, deco, opt.va), DT = 5 / 60, S = [];
  let T = { n: ZH.map(() => 0.79 * (PS - PH2O)), h: ZH.map(() => 0) }, t = 0;
  const push = (d, phase, gf, gas) => {
    S.push(Object.assign({ t, d, phase, gf, gas, Tn: T.n, Th: T.h, T: T.n.map((x, i) => x + T.h[i]) }, evalState(T, d, gf)));
  };
  // gasFn(profondeur de départ du pas) ; un pas ne franchit jamais une profondeur de passage
  const run = (d0, d1, dur, phase, gfFn, gasFn) => {
    const n = Math.max(1, Math.round(dur / DT)), dt = dur / n;
    for (let s = 1; s <= n; s++) {
      const a = d0 + (d1 - d0) * (s - 1) / n, b = d0 + (d1 - d0) * s / n;
      const ga = gasFn(a);
      T = seg(T, a, b, dt, ga); t += dt;
      push(b, phase, gfFn(b), gasFn(b)); S[S.length - 1].sg = ga;
    }
  };
  // Remontée : un trajet par vitesse
  const monter = (a, b, phase, gfFn, gasFn, entre) => { for (const [x, y, dur] of trajets(G.va, a, b, entre)) run(x, y, dur, phase, gfFn, gasFn); };
  const onBottom = () => bottom, ds = opt.desc && Math.min(opt.desc.sw, depth);
  push(0, 'Surface', gfLo, opt.desc ? opt.desc.gas : bottom);
  if (ds > 0) { run(0, ds, ds / VD, 'Descente', () => gfLo, () => opt.desc.gas); S[S.length - 1].gas = bottom; }
  if (!(ds >= depth)) run(ds || 0, depth, (depth - (ds || 0)) / VD, 'Descente', () => gfLo, onBottom);
  run(depth, depth, bt, 'Fond', () => gfLo, onBottom);
  const endBottom = S.length - 1, tEnd = t;
  const plan = planAscent(T, depth, gfLo, gfHi, G, asc0);
  const gfAt = x => plan.first ? (x >= plan.first ? gfLo : gfHi - (gfHi - gfLo) * x / plan.first) : gfHi;
  if (!plan.first) {
    // Sans palier sur le gaz de fond seul, sinon grâce au changement de gaz en route
    const alone = !G.auto && okAt(G.directe(T, depth, asc0), 0, gfHi);
    let c = depth;
    for (const s of alone ? [0] : [...G.list.map(x => x.sw).filter(s => s > 0 && s < depth), 0].sort((x, y) => y - x)) {
      monter(c, s, 'Remontée directe', gfAt, alone ? () => asc0 : G.at); c = s;
    }
  }
  else {
    const m = Object.fromEntries(plan.stops.map(s => [s.d, s.m]));
    const cuts = [...G.list.map(x => x.sw).filter(s => s > plan.first && s < depth), plan.first].sort((x, y) => y - x);
    let c = depth;
    for (const s of cuts) { monter(c, s, 'Remontée', () => gfLo, G.at); c = s; }
    for (let d = plan.first; d >= 3; d -= 3) {
      if (m[d]) run(d, d, m[d], 'Palier ' + d + ' m', () => gfAt(d), G.at);
      monter(d, d - 3, 'Remontée', gfAt, () => G.at(d), true);
      S[S.length - 1].gas = G.at(d - 3); // le gaz change dès l'arrivée à sa profondeur de passage
    }
  }
  // Pendant la remontée : palier en cours (avec le temps restant), sinon prochain palier du plan
  const stopEnd = {};
  S.forEach(s => { if (s.phase.startsWith('Palier ')) stopEnd[s.phase] = s.t; });
  const nextStop = s => {
    const name = 'Palier ' + s.d + ' m';
    if (s.phase === name && s.t < stopEnd[name] - 1e-6) return { d: s.d, m: stopEnd[name] - s.t, k: 'now' };
    const p = plan.stops.find(x => x.d < s.d - 1e-6 || (x.d <= s.d + 1e-6 && s.phase !== name));
    if (!p) return null;
    const a = S.find((x, i) => i > endBottom && Math.abs(x.d - p.d) < 1e-6);
    return { d: p.d, m: p.m, k: 'next', arr: { c: a.ceilM, lead: a.lead } };
  };
  const fin3m = dureeMontee(G.va, 3, 0, true);
  for (let i = 0; i < S.length; i++) {
    const s = S[i];
    if (i <= endBottom) {
      const U = { n: s.Tn, h: s.Th };
      const p = planAscent(U, s.d, gfLo, gfHi, G, asc0);
      s.tts = p.tts; s.deco = p.stops.length > 0;
      s.stop = p.stops.length ? { d: p.stops[0].d, m: p.stops[0].m, k: 'est', arr: p.arr } : null;
      s.ndl = s.deco ? 0 : ndlAt(U, s.d, gfLo, gfHi, s.gas, G, asc0);
    } else { s.tts = t - s.t; s.deco = plan.stops.length > 0 && s.t < t - fin3m; s.ndl = null; s.stop = nextStop(s); }
  }
  const relays = [];
  let prev = -1;
  S.forEach(s => { if (s.t > 0 && s.lead !== prev) { relays.push({ t: s.t, d: s.d, i: s.lead }); prev = s.lead; } });
  const switches = [];
  S.forEach((s, i) => { if (i && s.gas !== S[i - 1].gas) switches.push({ t: s.t, d: s.d, name: s.gas.name }); });
  return { S, plan, endBottom, tEnd, total: t, ascent: t - tEnd, relays, switches, ox: oxTox(S) };
}

if (typeof module !== 'undefined') module.exports = { VITESSES, trajets, cnsLimit, gasDensity, oxTox, MAX_PALIER, ZH, seg, insp, ppO2, planAscent, finRemontee, simulate, ceilBar, pAmb, ndlAt, makeGas, switchDepth, PS, PH2O };
