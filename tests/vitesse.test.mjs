/* Vitesse de remontée : chaque préréglage est respecté mètre par mètre, sans jamais dépasser le plafond. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controler } from './controle.mjs';
import M from './moteur.mjs';

const oc = (o2, he = 0) => ({ name: `${o2}/${he}`, o2: o2 / 100, he: he / 100 });
const EAN50 = { ...oc(50), sw: 21 }, O2 = { ...oc(100), sw: 6 };
/* Vitesses retapées ici depuis les manuels, sans reprendre la table du moteur : vitesse à la profondeur d ; apres = premier palier passé. */
const ALADIN = [[6, 7], [12, 8], [18, 9], [23, 10], [27, 11], [31, 13], [35, 15], [39, 17], [44, 18], [50, 19], [Infinity, 20]];
const ATTENDU = {
  buhlmann: () => 10, shearwater: () => 10, suunto: () => 10, descentx10: () => 10, descentmk3: () => 9, neuf: () => 9, cmas: (d, apres) => apres ? 6 : 10,
  quad2: d => d < 10 ? 5 : d < 30 ? 10 : d < 50 ? 15 : 20,
  scubapro: d => ALADIN.find(([p]) => d < p)[1],
  perso: d => d < 10 ? 3 : d < 30 ? 9 : d < 50 ? 12 : 18
};
const va = nom => nom === 'perso' ? { bandes: [[50, 18], [30, 12], [10, 9], [0, 3]] } : M.VITESSES[nom];

test('chaque préréglage est contrôlé', () => assert.deepEqual([...Object.keys(M.VITESSES), 'perso'].sort(), Object.keys(ATTENDU).sort()));

test('vitesse respectée à chaque instant, plafond jamais dépassé, tensions justes', () => {
  const defauts = []; let n = 0;
  const voir = (nom, d, t, [lo, hi], gaz, deco, plus = {}) => {
    const r = M.simulate(d, t, lo, hi, gaz, deco, { vdesc: 20, va: va(nom), ...plus }), S = r.S, c = controler(r, lo, hi), pb = new Set(); n++;
    for (let i = r.endBottom + 1; i < S.length; i++) {
      const a = S[i - 1], b = S[i]; if (a.d - b.d < 1e-9) continue;
      const v = (a.d - b.d) / (b.t - a.t), prevu = ATTENDU[nom]((a.d + b.d) / 2, r.plan.first > 0 && a.d <= r.plan.first + 1e-9);
      if (Math.abs(v - prevu) > 1e-6) pb.add(`${v.toFixed(2)} au lieu de ${prevu} m/min vers ${a.d.toFixed(1)} m`);
    }
    if (c.depassement > .03) pb.add(`plafond dépassé de ${c.depassement.toFixed(2)} m`);
    if (c.gfSurface > hi * 100 + .2) pb.add(`GF de ${c.gfSurface.toFixed(1)} % en surface`);
    if (c.ecart > .002) pb.add(`tension fausse de ${c.ecart.toFixed(4)} bar`);
    if (S.at(-1).d !== 0) pb.add('la plongée ne finit pas en surface');
    if (Math.abs(S[r.endBottom].tts - r.ascent) > 1e-6) pb.add('TTS différente de la remontée jouée');
    if ((S[r.endBottom].stop?.d || 0) !== r.plan.first) pb.add('premier palier annoncé différent du plan');
    if (pb.size) defauts.push(`${nom}, ${gaz.name}, ${d} m, ${t} min, GF ${lo * 100}/${hi * 100}, ${deco.length} gaz de déco : ${[...pb].join(' ; ')}`);
  };
  for (const nom of Object.keys(ATTENDU)) for (const gf of [[.85, .85], [.3, .7], [.2, .8], [1, 1]]) {
    for (const d of [8, 10, 18, 30, 33, 45, 61]) for (const t of [2, 8, 20]) for (const deco of [[], [EAN50, O2]]) voir(nom, d, t, gf, oc(21), deco);
    for (const d of [60, 80]) for (const t of [3, 15]) { voir(nom, d, t, gf, oc(18, 45), [EAN50, O2]); const b = { ...oc(18, 45), ccr: 1, sp: 1.3 }; voir(nom, d, t, gf, b, []); voir(nom, d, t, gf, b, [EAN50, O2], { ascBottom: oc(18, 45) }); }
  }
  assert.ok(n > 1000, n + ' plongées contrôlées');
  assert.deepEqual(defauts, []);
});

test('sans réglage, la remontée se fait à 10 m/min', () => {
  assert.deepEqual(M.trajets(M.VITESSES.buhlmann, 40, 0), [[40, 0, 4]]);
  assert.equal(M.simulate(18, 20, .85, .85, oc(21), []).ascent.toFixed(6), '1.800000');
});

test('état « en palier » : il cesse à la fin du palier de 3 m, quelle que soit la vitesse', () => {
  for (const nom of Object.keys(ATTENDU)) {
    const { S, endBottom } = M.simulate(40, 25, 30, 85, oc(21), [], { vdesc: 20, va: va(nom) });
    const fin = Math.max(...S.filter(s => s.phase === 'Palier 3 m').map(s => s.t));
    for (const s of S.slice(endBottom + 1)) if (Math.abs(s.t - fin) > 1e-6) assert.equal(s.deco, s.t < fin, `${nom}, ${s.phase}, ${s.d.toFixed(1)} m`);
  }
});
