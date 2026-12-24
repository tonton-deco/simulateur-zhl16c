/* Propositions de la bulle « Qu'est-ce qui fait remonter en premier ? » : chacune est refaite ici avec la simulation complète. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import M from './moteur.mjs';

const lire = f => fs.readFileSync(new URL('../source/' + f, import.meta.url), 'utf8');
const ocDeco = lire('js/calcul.js').match(/^const ocDeco = .*$/m)[0];
const ctx = vm.createContext({});
vm.runInContext(`${lire('moteur.js')}
const DECO = [['EAN50', 50], ['EAN80', 80], ['O2', 100]], S50 = 50, dV = () => 7, dP = () => 200, num = String;
${ocDeco}
${lire('js/propositions.js')}
globalThis.A = { conso, propositions, regleTenue };`, ctx);
const { conso, propositions, regleTenue } = ctx.A;

/* Litres relevés sur les échantillons de la simulation affichée, comme dans le « Bilan des blocs ». */
function releve(P) {
  const b = { name: 'fond', o2: P.o2, he: P.he }, deco = [['EAN50', 50, 21], ['EAN80', 80, 9], ['O2', 100, 6]].filter(d => P.deco.includes(d[0]) && d[2] < P.dep).map(([name, o, sw]) => ({ name, o2: o / 100, he: 0, sw }));
  const r = M.simulate(P.dep, P.bot, P.lo / 100, P.hi / 100, b, deco, { vdesc: P.vdesc }), S = r.S, d = {};
  let atEnd = 0, pm = 0;
  for (let i = 1; i < S.length; i++) {
    const x = (S[i].t - S[i - 1].t) * (M.pAmb(S[i - 1].d) + M.pAmb(S[i].d)) / 2, g = S[i].sg;
    if (i <= r.endBottom) atEnd += x * P.sacb; else if (g === b) pm += x; else d[g.name] = (d[g.name] || 0) + x * P.sacd;
  }
  const rbL = (P.rbt * M.pAmb(P.dep) + pm) * P.sacb * P.rbf * P.rbn;
  return { V: P.vb, P0: P.pb, atEnd, total: atEnd + pm * P.sacd, rbL, rbBar: Math.ceil(rbL / P.vb / 10) * 10, petits: Object.keys(d).filter(n => d[n] * 1.5 > 1400 + 1e-9) };
}

const base = { o2: .21, he: 0, lo: 85, hi: 85, vdesc: 20, sacb: 20, sacd: 15, rbt: 1, rbf: 2, rbn: 2, vb: 15, pb: 230, deco: [] };
const plongees = [];
for (const [dep, bot] of [[18, 50], [25, 30], [35, 20], [45, 15], [61, 7], [61, 15]]) for (const deco of [[], ['EAN50'], ['EAN50', 'O2']]) for (const plus of [{}, { lo: 30, hi: 70, vb: 12, pb: 150 }]) plongees.push({ ...base, ...plus, dep, bot, deco });
plongees.push({ ...base, o2: .18, he: .45, dep: 60, bot: 20, lo: 50, hi: 80, vb: 24, deco: ['EAN50'] }, { ...base, dep: 20, bot: 8, sacd: 40, rbf: 1, rbn: 1, vb: 10, pb: 60 });

test('le calcul rapide donne les mêmes litres que la simulation', () => {
  for (const P of plongees) {
    const a = conso(P), b = releve(P), ou = JSON.stringify(P);
    assert.ok(Math.abs(a.atEnd - b.atEnd) < .01 && Math.abs(a.total - b.total) < .01, `${ou} : ${a.total} au lieu de ${b.total}`);
    assert.equal(a.rbBar, b.rbBar, ou); assert.deepEqual([...a.petits], b.petits, ou);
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
