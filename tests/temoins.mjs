/* Résultats témoins : toutes les valeurs affichées par l'appli pour quelques plongées, figées dans temoins.json.
   Le test signale tout changement. S'il est voulu : npm run figer-temoins, puis relire les différences avant d'enregistrer. */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import M from './moteur.mjs';

const FICHIER = new URL('./temoins.json', import.meta.url);
const oc = (o2, he = 0) => ({ name: he ? `Tx ${o2}/${he}` : `O2 ${o2} %`, o2: o2 / 100, he: he / 100 });
const deco = (...l) => l.map(o2 => ({ ...oc(o2), sw: M.switchDepth(o2 / 100) }));
const boucle = (o2, he, sp) => ({ ...oc(o2, he), name: 'CCR', ccr: 1, sp });
const n = (x, c = 4) => x === null ? null : +x.toFixed(c);

export function calculerTemoins() {
  const cas = [];
  for (const [d, t] of [[20, 30], [30, 15], [40, 20], [50, 25], [60, 5]]) for (const gf of [[85, 85], [30, 70]])
    for (const v of [10, 20]) cas.push([d, t, gf, oc(21), [], { vdesc: v }]);
  for (const [d, t] of [[25, 40], [33, 30]]) cas.push([d, t, [90, 90], oc(32), [], { vdesc: 20 }], [d, t, [90, 90], oc(32), deco(50), { vdesc: 20 }]);
  for (const [d, t, o, h] of [[45, 20, 21, 35], [60, 25, 18, 45], [75, 20, 15, 55], [100, 15, 10, 70]])
    for (const g of [[], deco(50), deco(50, 100), deco(50, 80, 100)]) cas.push([d, t, [50, 80], oc(o, h), g, { vdesc: 20 }]);
  for (const [d, t, o, h] of [[30, 40, 21, 0], [60, 30, 18, 45], [100, 20, 10, 70]]) {
    const bas = { desc: { gas: boucle(o, h, .7), sw: 10 }, vdesc: 20 };
    cas.push([d, t, [50, 80], boucle(o, h, 1.3), [], bas], [d, t, [50, 80], boucle(o, h, 1.3), deco(50, 100), { ...bas, ascBottom: oc(o, h) }]);
  }
  return cas.map(([d, t, [lo, hi], gaz, dk, opt]) => {
    const r = M.simulate(d, t, lo / 100, hi / 100, gaz, dk, opt), f = r.S[r.endBottom];
    return {
      plongee: `${d} m, ${t} min, ${gaz.name}${gaz.ccr ? ` ${gaz.o2 * 100}/${gaz.he * 100}` : ''}${dk.map(g => ' + ' + g.name).join('')}${opt.ascBottom ? ', bailout' : ''}, GF ${lo}/${hi}, descente ${opt.vdesc} m/min`,
      paliers: r.plan.stops.map(s => `${s.d} m ${s.m} min ${s.gas} GF ${n(s.gf * 100, 2)}`).join(' | '),
      remontee: n(r.ascent), total: n(r.total), tts: n(f.tts), relais: r.relays.map(x => `${M.ZH[x.i].id} ${n(x.t, 2)}`).join(' '),
      changements: r.switches.map(x => `${x.name} ${n(x.d, 2)} m`).join(' '), cns: n(r.ox.cns), otu: n(r.ox.otu), ppo2: n(r.ox.po2Max), densite: n(r.ox.rhoMax),
      finDuFond: { plafond: n(f.ceilM), surfGF: n(f.surfMax), gf99: n(f.g99Max), arret: f.stop && `${f.stop.d} m ${f.stop.m} min` },
      ndl: r.S.filter((s, i) => i <= r.endBottom && i % 60 === 0).map(s => s.ndl).join(' ')
    };
  });
}
export const lireTemoins = () => JSON.parse(readFileSync(FICHIER, 'utf8'));
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(FICHIER, JSON.stringify(calculerTemoins(), null, 1) + '\n');
  console.log('Témoins enregistrés dans tests/temoins.json');
}
