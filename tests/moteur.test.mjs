/* Contrôle du calcul : aucune plongée ne doit dépasser son plafond, et les résultats témoins ne doivent pas bouger. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controler } from './controle.mjs';
import M from './moteur.mjs';
import { calculerTemoins, lireTemoins } from './temoins.mjs';

const oc = (o2, he = 0) => ({ name: `${o2}/${he}`, o2: o2 / 100, he: he / 100 });
const EAN50 = { ...oc(50), sw: 21 }, EAN80 = { ...oc(80), sw: 9 }, O2 = { ...oc(100), sw: 6 };
const paliers = r => r.plan.stops.map(s => s.d + '/' + s.m).join(' ');

test('le plafond n\'est jamais dépassé, de la plongée très courte à la plongée longue', () => {
  const GF = [[.85, .85], [.2, .8], [.3, .7], [.4, .85], [.5, .8], [1, 1]], defauts = [];
  let n = 0;
  const voir = (nom, d, t, [lo, hi], gaz, deco, opt) => {
    const r = M.simulate(d, t, lo, hi, gaz, deco, opt), c = controler(r, lo, hi), S = r.S; n++;
    const pb = [];
    if (c.depassement > .03) pb.push(`plafond dépassé de ${c.depassement.toFixed(2)} m`);
    if (c.gfSurface > hi * 100 + .2) pb.push(`GF de ${c.gfSurface.toFixed(1)} % en surface`);
    if (c.ecart > .002) pb.push(`tension fausse de ${c.ecart.toFixed(4)} bar`);
    if (S.at(-1).d !== 0) pb.push('la plongée ne finit pas en surface');
    if (S.some((s, i) => i && !(s.t > S[i - 1].t))) pb.push('le temps n\'avance pas');
    if (S.some((s, i) => i > r.endBottom && s.d > S[i - 1].d + 1e-9)) pb.push('redescente pendant la remontée');
    const e = S[r.endBottom].stop;
    if ((e ? e.d : 0) !== r.plan.first) pb.push('premier palier annoncé différent du plan');
    if (pb.length) defauts.push(`${nom}, ${d} m, ${t} min, GF ${lo * 100}/${hi * 100}, ${deco.length} gaz de déco, descente ${opt.vdesc} : ${pb.join(' ; ')}`);
  };
  // Plongées courtes : toutes les combinaisons, c'est là que les erreurs se cachaient. Plongées longues, bien plus lentes à calculer : un échantillon.
  for (const [gaz, profs] of [[oc(21), [20, 30, 40, 50, 60, 70]], [oc(32), [20, 30, 40]], [oc(18, 45), [45, 60, 70]], [oc(10, 70), [70, 100]]])
    for (const d of profs) for (const deco of [[], [EAN50], [EAN50, EAN80, O2]]) {
      for (const t of [1, 2, 3, 5, 6, 8]) for (const gf of GF) for (const vdesc of [10, 20]) voir(gaz.name, d, t, gf, gaz, deco, { vdesc });
      if (d <= 40 || deco.length) for (const gf of [GF[0], GF[2]]) for (const t of [15, 25]) voir(gaz.name, d, t, gf, gaz, deco, { vdesc: 20 });
    }
  for (const [o2, he, profs] of [[21, 0, [20, 30, 40]], [18, 45, [45, 60]], [10, 70, [80, 100]]]) for (const d of profs) for (const t of [2, 8, 20]) for (const gf of [GF[0], GF[2], GF[4]]) {
    const b = { ...oc(o2, he), ccr: 1, sp: 1.3 }, desc = { gas: { ...b, sp: .7 }, sw: 10 };
    voir('CCR ' + b.name, d, t, gf, b, [], { vdesc: 20, desc });
    voir('bailout ' + b.name, d, t, gf, b, [EAN50, O2], { vdesc: 20, desc, ascBottom: oc(o2, he) });
  }
  assert.ok(n > 3000, n + ' plongées contrôlées');
  assert.deepEqual(defauts, []);
});

test('erreurs déjà corrigées en v118 : elles ne doivent pas revenir', () => {
  // Plongées profondes et très courtes : premier palier trop haut, donc au-dessus du plafond.
  assert.equal(paliers(M.simulate(60, 2, .2, .8, oc(21), [])), '18/1 15/1 12/1 9/1 6/1 3/2');
  assert.equal(paliers(M.simulate(60, 2, .3, .7, oc(21), [])), '15/1 12/1 9/1 6/1 3/4');
  // Plongée banale avec EAN50 : la remontée sans palier n'est permise que par le gaz de déco, elle doit donc le respirer.
  const r = M.simulate(30, 15, .85, .85, oc(21), [EAN50], { vdesc: 20 });
  assert.equal(paliers(r), '');
  assert.deepEqual(r.switches.map(s => s.name), ['50/0']);
  assert.ok(controler(r, .85, .85).gfSurface <= 85);
});

test('changement de gaz : affiché dès l\'arrivée à sa profondeur, sauf au départ en bailout', () => {
  const b = { ...oc(18, 45), ccr: 1, sp: 1.3 }, ccr = { vdesc: 20, desc: { gas: { ...b, sp: .7 }, sw: 10 } };
  for (const [d, t, gf, gaz, deco, opt] of [[45, 25, [.5, .8], oc(21), [EAN50, O2], {}], [45, 25, [.85, .85], oc(21), [EAN80, O2], {}], [60, 20, [.3, .7], oc(18, 45), [EAN50, EAN80, O2], {}], [45, 20, [.5, .8], b, [], ccr]]) {
    const { S } = M.simulate(d, t, ...gf, gaz, deco, opt);
    // Gaz affiché à l'échantillon i = gaz respiré juste après.
    S.forEach((s, i) => { if (i < S.length - 1) assert.equal(s.gas, S[i + 1].sg, `${d} m, ${t} min, à ${s.d} m`); });
  }
});

test('temps sans palier : même règle que le plan, gaz de déco compris', () => {
  const b = { ...oc(21), ccr: 1, sp: 1.3 };
  for (const d of [22, 30, 40]) for (const gf of [[.85, .85], [.3, .7]]) for (const [gaz, deco, opt] of [[oc(21), [], {}], [oc(21), [EAN50], {}], [oc(21), [EAN50, O2], {}], [b, [EAN50], { ascBottom: oc(21) }]]) {
    const r = M.simulate(d, 60, ...gf, gaz, deco, { vdesc: 20, ...opt }), fond = r.S.slice(0, r.endBottom + 1).filter(s => s.d === d), palier = fond.find(s => s.deco)?.t ?? Infinity, ou = `${d} m, GF ${gf}, ${deco.length} gaz de déco`;
    for (const s of fond) {
      // Compté en minutes entières : il annonce le premier palier à moins d'une minute près, jamais trop tard.
      if (s.deco) assert.equal(s.ndl, 0, ou); else if (palier < Infinity) assert.ok(s.t + s.ndl < palier + 1e-6 && s.t + s.ndl > palier - 1.1, `${ou}, à ${s.t} min : NDL ${s.ndl}, premier palier à ${palier}`);
    }
  }
  // À 22 m, l'EAN50 repousse le premier palier de 3 min environ.
  const t = deco => { const r = M.simulate(22, 40, .85, .85, oc(21), deco, { vdesc: 20 }); return r.S.find(s => s.deco).t; };
  const ecart = t([EAN50]) - t([]); assert.ok(ecart > 2 && ecart < 4, ecart + ' min');
});

// Audit Gemini, décembre 2026, rapport 1 : réglages que l'appli permet vraiment.
const boucle = sp => ({ ...oc(21), name: 'CCR ' + sp, ccr: true, sp });
test('setpoint de déco : appliqué même sans palier, et compté même s\'il est plus bas qu\'au fond', () => {
  const plongee = (d, t, haut, deco, des) => M.simulate(d, t, .85, .85, boucle(haut), deco ? [{ ...boucle(deco), sw: des }] : [], { vdesc: 20 });
  // 55 m, 5 min, 1,5 bar au fond, 1,0 bar dès 30 m : sans palier à 1,5 bar constant, mais pas avec le setpoint baissé.
  assert.equal(paliers(plongee(55, 5, 1.5)), '');
  assert.notEqual(paliers(plongee(55, 5, 1.5, 1, 30)), '');
  for (const [haut, deco] of [[1.5, 1], [1, 1.5]]) for (const des of [6, 15, 30]) for (const d of [35, 45, 55]) for (const t of [5, 8, 12]) {
    const r = plongee(d, t, haut, deco, des), ou = `${d} m, ${t} min, ${haut} puis ${deco} bar dès ${des} m`, fin = r.S.at(-1);
    assert.ok(Math.max(...fin.surf) <= 85.2, `${ou} : GF ${Math.max(...fin.surf)} en surface`);
    assert.ok(r.S.every((s, i) => i <= r.endBottom || !i || s.sg.sp === (r.S[i - 1].d <= des + 1e-9 ? deco : haut)), ou + ' : setpoint respiré');
  }
});

test('hyperoxie au départ en bailout : comptée au pic, à toutes les vitesses', () => {
  for (const [o2, limite] of [[32, 41], [36, 35]]) for (const d of [limite - 1, limite, limite + 1]) for (const v of [3, 10, 30]) {
    const r = M.simulate(d, 10, .85, .85, boucle(1.3), [], { vdesc: 20, ascBottom: oc(o2), va: { bandes: [[0, v]] } }), pic = o2 / 100 * M.pAmb(d), ou = `${o2} % à ${d} m, ${v} m/min`;
    assert.ok(Math.abs(r.ox.po2Max - Math.max(pic, 1.3)) < 1e-9, ou); assert.equal(r.ox.cnsOver, pic > 1.615, ou);
    assert.ok(!r.S[r.endBottom].cnsOver, ou + ' : rien avant le départ');
  }
});

test('aucun pas de durée nulle quand le setpoint bas va jusqu\'au fond', () => {
  for (const sw of [10, 15, 30]) { const { S } = M.simulate(15, 10, .85, .85, boucle(1.3), [], { vdesc: 20, desc: { gas: boucle(.7), sw } }); assert.ok(S.every((s, i) => !i || s.t > S[i - 1].t), 'jusqu\'à ' + sw + ' m'); }
});

test('TTS +5 pendant les paliers : la rampe du plan continue, elle ne repart pas au GF Low', () => {
  for (const [lo, hi] of [[.2, .85], [.3, .7], [.85, .85]]) for (const [d, t, deco] of [[45, 20, []], [60, 20, []], [45, 25, [EAN50]]]) {
    const r = M.simulate(d, t, lo, hi, oc(21), deco, { vdesc: 20 }), G = M.makeGas(oc(21), deco), f = r.plan.first;
    for (const s of r.S.slice(r.endBottom + 1).filter((s, i) => s.d > 0 && s.d <= f && !(i % 5))) {
      // Sans rester plus longtemps, on retrouve la TTS du plan, à deux minutes près (paliers comptés en minutes entières).
      const x = M.finRemontee({ n: s.Tn, h: s.Th }, s.d, lo, hi, G, f);
      assert.ok(Math.abs(x - s.tts) <= 2, `${d} m, ${t} min, GF ${lo}/${hi}, à ${s.d} m : ${x} pour ${s.tts}`);
    }
  }
});

test('oxygène et densité : valeurs publiées', () => {
  assert.deepEqual([.6, 1, 1.3, 1.4, 1.6].map(M.cnsLimit), [720, 300, 180, 150, 45]);
  assert.equal(M.cnsLimit(.5), Infinity);
  assert.deepEqual([.5, .8, 1].map(M.switchDepth), [21, 9, 6]);
  assert.equal(M.gasDensity(oc(21), M.pAmb(40)).toFixed(1), '6.4');
});

test('résultats témoins inchangés', () => {
  assert.deepEqual(calculerTemoins(), lireTemoins(), 'Changement voulu ? npm run figer-temoins');
});
