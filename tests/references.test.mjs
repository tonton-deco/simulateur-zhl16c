/* Paliers calculés par DecoTengu 0.14.1, logiciel libre indépendant, sur 654 plongées (air, trimix, CCR).
   Réglages : surface 1,013 bar, 0,1 bar/m, air à 79 % N₂, compartiment 1b, descente et remontée à 10 m/min.
   Une ligne : type, « profondeur durée GF gaz… » (gaz de déco « O₂:profondeur », ou setpoint en CCR), « palier/minutes ». */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import M from './moteur.mjs';

const oc = (o2, he = 0) => ({ name: `${o2}/${he}`, o2: o2 / 100, he: he / 100 });
const paliers = r => r.plan.stops.map(s => s.d + '/' + s.m).join(' ');

test('654 plongées identiques à DecoTengu 0.14.1', () => {
  const refs = JSON.parse(readFileSync(new URL('./references-decotengu.json', import.meta.url), 'utf8'));
  assert.equal(refs.length, 654);
  const ecarts = [];
  for (const [type, profil, attendu] of refs) {
    const [d, t, gf, ...reste] = profil.split(' '), [lo, hi] = gf.split('/').map(x => x / 100);
    const [o2, he] = (reste[0] || '21/0').split('/').map(Number);
    const gaz = type === 'ccr' ? { ...oc(o2, he), ccr: 1, sp: +reste[1] } : oc(o2, he);
    const deco = type === 'trimix' ? reste.slice(1).map(x => { const [o, sw] = x.split(':').map(Number); return { ...oc(o), sw }; }) : [];
    const obtenu = paliers(M.simulate(+d, +t, lo, hi, gaz, deco));
    if (obtenu !== attendu) ecarts.push(`${type} ${profil} : ${obtenu} au lieu de ${attendu}`);
  }
  assert.deepEqual(ecarts, []);
});
