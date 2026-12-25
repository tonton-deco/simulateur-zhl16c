const $ = id => document.getElementById(id);
/* « EAN50 », « EAN50 et O2 », « EAN50, EAN80 et O2 ». */
const liste = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1] : l.join('');
const f = (x, n = 0) => x.toFixed(n).replace('.', ',');
const mmss = m => { const s = Math.max(0, Math.round(m * 60)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const GASES = [['Air', 21, 0], ['EAN32', 32, 0], ['EAN36', 36, 0], ['Tx 21/35', 21, 35], ['Tx 18/45', 18, 45], ['Tx 15/55', 15, 55], ['Tx 10/70', 10, 70]];
const DECO = [['EAN50', 50], ['EAN80', 80], ['O2', 100]];
const gName = (o, h) => (GASES.find(g => g[1] === o && g[2] === h) || [h ? `Tx ${o}/${h}` : o === 21 ? 'Air' : `EAN${o}`])[0];
const PRESETS = [
  [90, 90, '', 'Air et nitrox : FFESSM (manuel N2, 85 à 90 %) et CMAS (80 à 90 %)'],
  [85, 85, '', 'Air et nitrox : FFESSM (manuel N2, 85 à 90 %) et CMAS (80 à 90 %)'],
  [80, 80, '', 'Air et nitrox : CMAS (80 à 90 %)'],
  [50, 80, 'hélium', 'Mélanges à l\'hélium : CMAS (GF Low 30 à 50, GF High 70 à 80)'],
  [30, 70, 'hélium', 'Mélanges à l\'hélium : CMAS (GF Low 30 à 50, GF High 70 à 80)'],
  [100, 100, 'brut', 'Bühlmann brut (GF 100 %) : référence pédagogique, non recommandé en plongée']];
/* Un des gaz respirés de la plongée P contient de l'hélium : gaz de fond ou diluant, ou bailout de fond en recycleur. Les gaz de déco n'en ont pas. */
const avecHe = P => P.he > 0 || (P.circ === 'ccr' && !!P.bail && P.bhe > 0);
/* Boutons de GF de la plongée P. Ceux de l'hélium n'apparaissent qu'avec de l'hélium ; les curseurs, eux, permettent toujours ces valeurs. */
const gfBoutons = P => PRESETS.filter(x => x[2] !== 'hélium' || avecHe(P)).map(([l, h, t, tip]) => `<button type="button" data-l="${l}" data-h="${h}" title="${tip}" class="${l === P.lo && h === P.hi ? 'on' : ''}">${l}/${h}${t ? ' ' + t : ''}</button>`).join('');
const KEY = 'zhl16c-sim-v1';
const spf = x => String(Math.round(x * 100) / 100).replace('.', ',');

const openTips = new Set();
const dangerKind = (g, d) => { const po = ppO2(g, pAmb(d)); return po > PO2_HI ? 'hyper' : po < 0.16 ? 'hypo' : ''; };
// Danger à l'instant s. L'hyperoxie se juge sur s.pic : au départ en bailout, le gaz le plus riche est respiré à la profondeur du fond.
const dangerDe = s => s.pic > PO2_HI ? 'hyper' : dangerKind(s.gas, s.d);
const planDanger = S => { const k = new Set(S.map(dangerDe)); return k.has('hyper') ? 'hyper' : k.has('hypo') ? 'hypo' : ''; };
const playAck = new Set();
let ackResume = false;
// Après « Continuer pour comprendre » face à une hyperoxie : cercueil jusqu'à la fin de la lecture, même si la PpO₂ redescend.
// L'hypoxie n'y a pas droit : un gaz de voyage, non modélisé ici, la règle en surface.
let hyperGo = false, playMode = false, stopKind = '';
const endPlay = () => { hyperGo = false; playMode = false; };
const RELIEF = 160; // durée de la bulle « ça va déjà mieux », en millièmes de curseur (2 s de lecture)
// Instants où l'END repasse sous 40 m à la remontée, et premier instant d'hyperoxie.
function fxMarks(r) {
  if (r.fx) return r.fx;
  const up = []; let hyper = -1, was = false;
  r.S.forEach((s, i) => {
    if (hyper < 0 && dangerDe(s) === 'hyper') hyper = i;
    const on = isNarc(s);
    if (was && !on && i > r.endBottom && hyper < 0) up.push(i);
    was = on;
  });
  return r.fx = { up, hyper };
}
function fxNow(i) {
  const m = fxMarks(sim);
  return { danger: !!dangerDe(sim.S[i]), coffin: hyperGo && playMode && i >= m.hyper, relief: m.up.some(u => i >= u && i < u + RELIEF / 1000 * sim.S.length) };
}
/* Une durée s'arrondit à la minute supérieure, comme le TTS du tableau de bord : jamais moins que la réalité. */
const minSup = t => Math.ceil(t - 1e-6);
const barTxt = (p, V) => p >= 0 ? Math.round(p) + ' bar' : 'Vide';
const manque = (p, V) => `vide : il manque ${Math.round(-p * V)} L`;
const cnsTxt = (c, over) => over ? 'hors table' : f(c, c < 10 ? 1 : 0) + ' %';
const HYPER = 'Hyperoxie : risque de convulsions, souvent sans signe avant-coureur, puis de noyade.';
const HYPO = 'Hypoxie : perte de connaissance souvent sans signe d\'alerte perçu, puis noyade.';
const beyond = p => (p < 1.8 ? 'au-delà' : p < 2.2 ? 'nettement au-delà' : 'très loin au-delà') + ' de 1,6 bar';
let st = { dep: 30, bot: 15, o2: 0.21, he: 0, deco: [], lo: 85, hi: 85, cur: 0, sel: -1, mode: 'c', meth: 'rb', sacb: 20, sacd: 15, vb: 15, pb: 200, vd: 7, pd: 200, rbt: 1, rbf: 2, rbn: 2, vit: 1, circ: 'oc', spl: 0.7, spsw: 10, sph: 1.3, spd: 1.3, spdd: 6, bail: 0, bo2: 0.21, bhe: 0, vdesc: 20, asc: 'buhlmann', va: [20, 15, 10, 5], zoom: 0, sync: 't', cmp: 0, B: { circ: 'oc', o2: 0.21, he: 0, deco: [], lo: 30, hi: 70 } };
try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
st.cur = 0; st.sync = 't'; // chaque ouverture repart du début de la plongée
st.B = Object.assign({ circ: 'oc', o2: 0.21, he: 0, deco: [], lo: 30, hi: 70 }, st.B || {});
const hot = window.claude && window.claude.hot;

let sim = null, timer = null, raf = 0;
// Pause automatique quand la seconde case apparaît de palier : état au pas précédent, curseur où la lecture s'est arrêtée, et nombre de pauses depuis le début de la plongée.
let twoBefore = false, pausedAt = -1, pauses = 0;

const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
  if (hot) hot.snapshot(() => st);
};

function idx() { return Math.round(st.cur / 1000 * (sim.S.length - 1)); }

