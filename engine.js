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
const ASC = 10, DESC = 10; // m/min
const pAmb = d => PS + d * BAR_M;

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
function makeGas(bottom, deco) {
  const list = deco.filter(g => g.sw > 0).sort((x, y) => y.sw - x.sw);
  const at = d => { let g = bottom; for (const x of list) if (d <= x.sw + 1e-9) g = x; return g; };
  // Remontée d0 → d1 découpée aux profondeurs de passage ; chaque tronçon sur le gaz de son départ.
  const asc = (T, d0, d1) => {
    let P = T, cur = d0;
    for (const x of list) if (x.sw < cur - 1e-9 && x.sw > d1 + 1e-9) { P = seg(P, cur, x.sw, (cur - x.sw) / ASC, at(cur)); cur = x.sw; }
    return seg(P, cur, d1, (cur - d1) / ASC, at(cur));
  };
  return { list, at, asc };
}

/* Plan de remontée depuis l'état T à la profondeur d (convention Bühlmann/Baker, identique à DecoTengu) :
   - sans palier si la remontée directe sur le gaz de fond respecte le GF High en surface ;
   - premier palier = plafond au GF Low arrondi aux 3 m supérieurs, recalculé pendant la remontée,
     avec un arrêt à chaque profondeur de passage de gaz pour changer de gaz ;
   - on quitte un palier quand le plafond, au GF du palier suivant, est au-dessus du palier suivant. */
function planAscent(T, d, gfLo, gfHi, G, bottom, minOne = true) {
  if (d <= 0 || okAt(seg(T, d, 0, d / ASC, bottom), 0, gfHi))
    return { stops: [], first: 0, tts: d / ASC };
  const lim = U => Math.max(0, Math.ceil((ceilBar(U, gfLo) - PS) / BAR_M / 3 - 1e-9) * 3);
  const nextSw = c => Math.max(0, ...G.list.map(x => x.sw).filter(s => s < c - 1e-9));
  let cur = d, P = T, t = 0, L = Math.max(lim(P), nextSw(cur));
  while (cur > L) {
    P = G.asc(P, cur, L); t += (cur - L) / ASC; cur = L;
    L = Math.max(lim(P), nextSw(cur));
  }
  if (cur === 0) return { stops: [], first: 0, tts: t };
  if (cur % 3) { const c3 = Math.floor(cur / 3) * 3; P = G.asc(P, cur, c3); t += (cur - c3) / ASC; cur = c3; }
  const first = cur, gfAt = x => gfHi - (gfHi - gfLo) * x / first, stops = [];
  while (cur >= 3) {
    const nx = cur - 3, g = gfAt(nx), gas = G.at(cur);
    let m = 0;
    if (minOne) { P = seg(P, cur, cur, 1, gas); m = 1; }
    while (m < 999 && !okAt(P, nx, g)) { P = seg(P, cur, cur, 1, gas); m++; }
    if (m) stops.push({ d: cur, m, gf: gfAt(cur), gas: gas.name });
    t += m + 3 / ASC; P = G.asc(P, cur, nx); cur = nx;
  }
  return { stops, first, tts: t };
}

/* Temps restant sans palier à profondeur constante d (GF High, remontée sur le gaz de fond). */
function ndlAt(T, d, gfHi, g, ga = g) {
  const ok = U => okAt(seg(U, d, 0, d / ASC, ga), 0, gfHi);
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

/* Simulation complète, échantillons toutes les 5 s pour l'affichage.
   bottom = {name, o2, he} ; deco = [{name, o2, he, sw}] */
function simulate(depth, bt, gfLo, gfHi, bottom, deco, opt = {}) {
  // opt.desc = {gas, sw} : gaz de descente jusqu'à sw m (CCR : setpoint bas) ;
  // opt.ascBottom : gaz de début de remontée s'il diffère du gaz de fond (CCR : bailout en circuit ouvert)
  const asc0 = opt.ascBottom || bottom, G = makeGas(asc0, deco), DT = 5 / 60, S = [];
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
  const onBottom = () => bottom, ds = opt.desc && Math.min(opt.desc.sw, depth);
  push(0, 'Surface', gfLo, opt.desc ? opt.desc.gas : bottom);
  if (ds > 0) run(0, ds, ds / DESC, 'Descente', () => gfLo, () => opt.desc.gas);
  run(ds || 0, depth, (depth - (ds || 0)) / DESC, 'Descente', () => gfLo, onBottom);
  run(depth, depth, bt, 'Fond', () => gfLo, onBottom);
  const endBottom = S.length - 1, tEnd = t;
  const plan = planAscent(T, depth, gfLo, gfHi, G, asc0);
  const gfAt = x => plan.first ? (x >= plan.first ? gfLo : gfHi - (gfHi - gfLo) * x / plan.first) : gfHi;
  if (!plan.first) run(depth, 0, depth / ASC, 'Remontée directe', gfAt, () => asc0);
  else {
    const m = Object.fromEntries(plan.stops.map(s => [s.d, s.m]));
    const cuts = [...G.list.map(x => x.sw).filter(s => s > plan.first && s < depth), plan.first].sort((x, y) => y - x);
    let c = depth;
    for (const s of cuts) { run(c, s, (c - s) / ASC, 'Remontée', () => gfLo, G.at); c = s; }
    for (let d = plan.first; d >= 3; d -= 3) {
      if (m[d]) run(d, d, m[d], 'Palier ' + d + ' m', () => gfAt(d), G.at);
      run(d, d - 3, 3 / ASC, 'Remontée', gfAt, () => G.at(d));
    }
    S[S.length - 1].gas = G.at(0);
  }
  for (let i = 0; i < S.length; i++) {
    const s = S[i];
    if (i <= endBottom) {
      const U = { n: s.Tn, h: s.Th };
      const p = planAscent(U, s.d, gfLo, gfHi, G, asc0);
      s.tts = p.tts; s.deco = p.stops.length > 0;
      s.ndl = s.deco ? 0 : ndlAt(U, s.d, gfHi, s.gas, asc0);
    } else { s.tts = t - s.t; s.deco = plan.stops.length > 0 && s.t < t - 0.3; s.ndl = null; }
  }
  const relays = [];
  let prev = -1;
  S.forEach(s => { if (s.t > 0 && s.lead !== prev) { relays.push({ t: s.t, d: s.d, i: s.lead }); prev = s.lead; } });
  const switches = [];
  S.forEach((s, i) => { if (i && s.gas !== S[i - 1].gas) switches.push({ t: s.t, d: s.d, name: s.gas.name }); });
  return { S, plan, endBottom, tEnd, total: t, ascent: t - tEnd, relays, switches };
}

if (typeof module !== 'undefined') module.exports = { ZH, seg, insp, ppO2, planAscent, simulate, ceilBar, pAmb, ndlAt, makeGas, switchDepth, PS, PH2O };
