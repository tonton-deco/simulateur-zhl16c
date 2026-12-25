/* Propositions de la bulle « Qu'est-ce qui fait remonter en premier ? » : chacune est refaite ici avec la simulation complète. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import M from './moteur.mjs';

const lire = f => fs.readFileSync(new URL('../source/' + f, import.meta.url), 'utf8');
const [ocDeco, vitesse] = ['ocDeco', 'vitesse'].map(n => lire('js/calcul.js').match(new RegExp(`^const ${n} = .*$`, 'm'))[0]);
const ctx = vm.createContext({});
vm.runInContext(`${lire('moteur.js')}
const DECO = [['EAN50', 50], ['EAN80', 80], ['O2', 100]], S50 = 50, num = String;
${ocDeco}
${vitesse}
${lire('js/propositions.js')}
globalThis.A = { vitesse, conso, propositions, regleTenue, profMax };`, ctx);
const { vitesse: vit, conso, propositions, regleTenue, profMax } = ctx.A;

/* Litres relevés sur les échantillons de la simulation affichée, comme dans le « Bilan des blocs ». */
function releve(P) {
  const ccr = P.circ === 'ccr', boucle = sp => ({ name: 'CCR', ccr: true, sp, o2: P.o2, he: P.he }), b = ccr ? { name: 'bailout', o2: P.bo2, he: P.bhe } : { name: 'fond', o2: P.o2, he: P.he };
  const deco = [['EAN50', 50, 21], ['EAN80', 80, 9], ['O2', 100, 6]].filter(d => P.deco.includes(d[0]) && d[2] < P.dep).map(([name, o, sw]) => ({ name, o2: o / 100, he: 0, sw }));
  const r = M.simulate(P.dep, P.bot, P.lo / 100, P.hi / 100, ccr ? boucle(P.sph) : b, deco, { vdesc: P.vdesc, va: vit(P), ...(ccr ? { ascBottom: b, desc: { gas: boucle(P.spl), sw: P.spsw } } : {}) }), S = r.S, d = {}, k = P.rbf * P.rbn;
  let atEnd = 0, pm = 0;
  for (let i = 1; i < S.length; i++) {
    const x = (S[i].t - S[i - 1].t) * (M.pAmb(S[i - 1].d) + M.pAmb(S[i].d)) / 2, g = S[i].sg;
    if (i <= r.endBottom) atEnd += x * P.sacb; else if (g === b) pm += x; else d[g.name] = (d[g.name] || 0) + x * P.sacd * (ccr ? k : 1.5);
  }
  const pmPlan = pm; // la remontée prévue, sans panne
  // Remontée de secours : les paliers d'un fond prolongé des minutes de résolution, respirées sur le gaz de fond ou le bailout.
  const e = S[r.endBottom], T = M.seg({ n: e.Tn, h: e.Th }, P.dep, P.dep, P.rbt, b), G = M.makeGas(b, deco, vit(P)), sec = new Map(), plan = M.planAscent(T, P.dep, P.lo / 100, P.hi / 100, G, b);
  const pas = (a, z, entre, g) => { for (const [x, y, t] of M.trajets(G.va, a, z, entre)) { const c = [x, ...deco.map(q => q.sw).filter(q => q < x && q > y).sort((m, n) => n - m), y]; for (let i = 1; i < c.length; i++) { const q = g || G.at(c[i - 1]); sec.set(q, (sec.get(q) || 0) + t * (c[i - 1] - c[i]) / (x - y) * (M.pAmb(c[i - 1]) + M.pAmb(c[i])) / 2); } } };
  if (P.rbt > 0) {
    const direct = !plan.first && M.ceilBar(M.makeGas(b, [], G.va).asc(T, P.dep, 0), P.hi / 100) <= M.PS + 1e-9;
    pas(P.dep, plan.first, false, direct ? b : null);
    for (const s of plan.stops) { sec.set(G.at(s.d), (sec.get(G.at(s.d)) || 0) + s.m * M.pAmb(s.d)); pas(s.d, s.d - 3, true, G.at(s.d)); }
    pm = sec.get(b) || 0; if (ccr) for (const g of deco) { delete d[g.name]; if (sec.get(g)) d[g.name] = sec.get(g) * P.sacd * k; }
  }
  const rbL = (P.rbt * M.pAmb(P.dep) + pm) * P.sacb * k, c = { V: P.vb, P0: P.pb, atEnd, total: atEnd + pmPlan * P.sacd, rbL, rbBar: Math.ceil(rbL / P.vb / 10) * 10, d };
  c.petits = [...((ccr ? rbL <= P.vb * P.pb + 1e-9 : regleTenue(P.meth, c)) ? [] : ['fond']), ...Object.keys(d).filter(n => d[n] > ((P.dv || {})[n] || 7) * ((P.dp || {})[n] || 200) + 1e-9)];
  return c;
}

const base = { o2: .21, he: 0, lo: 85, hi: 85, vdesc: 20, sacb: 20, sacd: 15, rbt: 1, rbf: 2, rbn: 2, vb: 15, pb: 230, deco: [], meth: 'rb', circ: 'oc' };
const plongees = [];
for (const [dep, bot] of [[18, 50], [25, 30], [35, 20], [45, 15], [61, 7], [61, 15]]) for (const deco of [[], ['EAN50'], ['EAN50', 'O2']]) for (const plus of [{}, { lo: 30, hi: 70, vb: 12, pb: 150 }]) plongees.push({ ...base, ...plus, dep, bot, deco });
plongees.push({ ...base, o2: .18, he: .45, dep: 60, bot: 20, lo: 50, hi: 80, vb: 24, deco: ['EAN50'] }, { ...base, dep: 20, bot: 8, sacd: 40, rbf: 1, rbn: 1, vb: 10, pb: 60 });

// Blocs de déco trop petits, et recycleur en bailout
const deco = [[45, 35, ['EAN50']], [45, 28, ['EAN50'], { dp: { EAN50: 120 } }], [60, 40, ['EAN50', 'O2']], [60, 25, ['EAN50'], { dp: { EAN50: 120 } }], [50, 60, ['EAN50', 'EAN80']]].flatMap(([dep, bot, d, plus]) => [{ ...base, dep, bot, deco: d, vb: 30, ...plus }, { ...base, dep, bot, deco: d, vb: 24, o2: .18, he: .45, lo: 50, hi: 80, meth: 't', ...plus }]);
const ccr = [[45, 20, []], [61, 20, []], [60, 25, ['EAN50']], [80, 20, ['EAN50', 'O2']], [40, 40, ['O2']], [30, 40, []]].flatMap(([dep, bot, d]) => [1, 2].flatMap(rbn => [{}, { o2: .18, he: .45, bo2: .18, bhe: .45, lo: 50, hi: 80 }].map(g => ({ ...base, circ: 'ccr', bail: 1, spl: .7, spsw: 10, sph: 1.3, bo2: .21, bhe: 0, dep, bot, deco: d, rbn, ...g }))));

test('le calcul rapide donne les mêmes litres que la simulation', () => {
  const vites = ['cmas', 'neuf', 'quad2', 'scubapro', 'perso'].flatMap(asc => [...plongees, ...deco, ...ccr].map(P => ({ ...P, asc, va: [18, 12, 9, 3] })));
  for (const P of [...plongees, ...deco, ...ccr, ...vites]) {
    const a = conso(P), b = releve(P), ou = JSON.stringify(P);
    assert.ok(Math.abs(a.atEnd - b.atEnd) < .01 && Math.abs(a.total - b.total) < .01, `${ou} : ${a.total} au lieu de ${b.total}`);
    assert.equal(a.rbBar, b.rbBar, ou); assert.deepEqual([...a.petits].sort(), b.petits.sort(), ou);
    for (const g of a.gaz) assert.ok(Math.abs(g.l - b.d[g.n]) < .01, `${ou}, ${g.n} : ${g.l} au lieu de ${b.d[g.n]}`);
  }
});

test('chaque réglage proposé suffit vraiment, et ne touche qu\'à la plongée', () => {
  let n = 0;
  const genres = new Set();
  for (const plongee of plongees) for (const meth of ['rb', 't', 's']) {
    const P = { ...plongee, meth }, avant = releve(P);
    if (regleTenue(meth, avant)) continue;
    const { seuls, combi } = propositions(P), ou = `${meth} ${JSON.stringify(P)}`;
    for (const x of [...seuls, ...combi]) {
      const c = releve({ ...P, ...x.d });
      assert.ok(regleTenue(meth, c), `${ou} : ${x.titre}, ${x.texte}`);
      assert.ok(c.petits.every(g => avant.petits.includes(g)), `${ou} : bloc de déco trop petit, ${x.texte}`);
      assert.ok(Object.keys(x.d).every(k => ['bot', 'dep', 'vb', 'pb', 'deco'].includes(k)), ou);
      genres.add(Object.keys(x.d).sort().join('+')); n++;
    }
    // La durée proposée est la plus longue possible : une minute de plus ne suffit pas.
    const t = seuls.find(x => x.d.bot);
    if (t && t.d.bot + 1 < P.bot) assert.ok(!regleTenue(meth, releve({ ...P, bot: t.d.bot + 1 })) || meth === 'rb', `${ou} : ${t.texte}`);
  }
  assert.ok(n > 100, n + ' propositions'); assert.deepEqual([...genres].sort(), ['bot', 'bot+deco', 'bot+vb', 'deco', 'deco+vb', 'dep', 'pb', 'vb']);
});

test('blocs de déco et bailout : chaque réglage proposé suffit vraiment', () => {
  const vus = new Set(); let n = 0;
  for (const P of [...deco, ...ccr]) {
    const avant = releve(P).petits, vise = P.circ === 'ccr' ? avant : avant.filter(x => x !== 'fond'), ou = JSON.stringify(P);
    if (!vise.length) continue;
    const { seuls, combi } = propositions(P, vise);
    for (const x of [...seuls, ...combi]) {
      const Q = { ...P, ...x.d }, c = releve(Q);
      assert.ok(c.petits.every(g => !vise.includes(g) && avant.includes(g)), `${ou} : ${x.titre}, ${x.texte} : ${c.petits}`);
      assert.ok(vise.every(g => g === 'fond' || g in c.d), `${ou} : gaz perdu, ${x.texte}`);
      assert.ok(Object.keys(x.d).every(k => ['bot', 'dep', 'vb', 'pb', 'deco', 'dv', 'dp'].includes(k)), ou);
      vus.add((P.circ === 'ccr' ? 'ccr ' : 'déco ') + Object.keys(x.d).sort().join('+')); n++;
    }
  }
  assert.ok(n > 40, n + ' propositions');
  for (const g of ['déco dv', 'déco bot', 'déco dep', 'déco deco', 'déco dp', 'ccr bot', 'ccr dep', 'ccr vb', 'ccr dv', 'ccr deco']) assert.ok(vus.has(g), `${g} jamais proposé : ${[...vus]}`);
});

test('PpO₂ : une profondeur proposée respecte toujours 1,4 bar au fond', () => {
  assert.equal(profMax({ circ: 'oc', o2: .21 }), 56); assert.equal(profMax({ circ: 'oc', o2: .32 }), 33); assert.equal(profMax({ circ: 'ccr', o2: .1, bo2: .21 }), 56);
  let n = 0;
  for (const P of [...plongees, ...deco, ...ccr, { ...base, dep: 61, bot: 7, deco: ['EAN50'] }, { ...base, dep: 40, bot: 25, o2: .36, lo: 80, hi: 80 }]) for (const x of propositions(P, P.circ === 'ccr' ? [...conso(P).petits] : ['fond']).seuls) if (x.d.dep) { n++; assert.ok((P.circ === 'ccr' ? P.bo2 : P.o2) * M.pAmb(x.d.dep) <= 1.4 + 1e-9, `${JSON.stringify(P)} : ${x.texte}`); }
  assert.ok(n > 20, n + ' profondeurs');
});

test('résolution au fond : le rock bottom et le bailout comptent les paliers qu\'elle ajoute, pas la consommation prévue', () => {
  // Même gaz du début à la fin : la remontée de secours est celle du plan lu pour le temps de fond + la résolution.
  for (const [dep, bot, rbt] of [[40, 20, 3], [30, 25, 1], [40, 20, 5]]) {
    const P = { ...base, dep, bot, rbt }, long = conso({ ...P, bot: bot + rbt, rbt: 0 }), c = conso(P), sans = conso({ ...P, rbt: 0 });
    assert.ok(Math.abs(c.rbL - long.rbL - rbt * M.pAmb(dep) * 80) < .01, `${dep} m, ${bot} min : ${c.rbL}`);
    assert.equal(c.total, sans.total); assert.ok(c.rbL > sans.rbL + rbt * M.pAmb(dep) * 80 + 50);
  }
  // Exemple de la vidéo et du support : 30 m, 25 min, bloc de 15 L, RMV 15, stress 1,7.
  const v = conso({ ...base, dep: 30, bot: 25, vb: 15, pb: 200, sacb: 15, sacd: 15, rbf: 1.7 }); assert.ok(v.rbBar >= 90, String(v.rbBar));
});

test('propositions : une durée intermédiaire est trouvée, et un bloc à gonfler suffit sans rien combiner', () => {
  // Trop court : pas de palier, donc pas de gaz de déco, et plus de gaz de fond qu'en restant plus longtemps.
  const P = { ...base, circ: 'ccr', bail: 1, spl: .7, spsw: 10, sph: 1.3, bo2: .21, bhe: 0, rbn: 1, rbt: 0, deco: ['EAN50'], dep: 30, bot: 40 }, besoin = bot => conso({ ...P, bot }).rbL;
  const creux = Array.from({ length: 35 }, (_, i) => i + 5).reduce((a, b) => besoin(b) < besoin(a) ? b : a); assert.ok(besoin(5) > besoin(creux) + 20, `${besoin(5)} L à 5 min, ${besoin(creux)} L à ${creux} min`);
  const Q = { ...P, vb: 10, pb: Math.ceil((besoin(creux) + 5) / 10) }, r = propositions(Q, ['fond']); assert.ok(r.seuls.some(x => x.d.bot >= creux), JSON.stringify(r));
  const R = { ...base, dep: 40, bot: 8, vb: 30, pb: 60 }, x = propositions(R); assert.ok(x.seuls.some(y => y.d.pb === 200)); assert.deepEqual([...x.combi], []); assert.ok(x.seuls.every(y => !y.d.dep || y.d.dep >= 20));
});
