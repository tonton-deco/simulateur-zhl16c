/* Rien ne doit bouger pendant « Plouf ! » : chaque texte du tableau de bord garde la place de sa version la plus longue de la plongée.
   relever() passe la plongée en revue ; chaque longueur de texte rencontrée devient un gabarit invisible, superposé au texte affiché. */
let releve = null;
function ecrire(id, txt) {
  txt = String(txt);
  if (releve) { (releve[id] = releve[id] || new Set()).add(txt.replace(/\d/g, '0')); return; }
  const e = $(id); if (e.textContent !== txt) e.textContent = txt;
}
const teinte = (id, c) => { const g = $(id).parentNode, k = 'v gab ' + c; if (!releve && g.className !== k) g.className = k; };
function relever() {
  releve = {}; const pas = Math.max(1, Math.floor(sim.S.length / 1000));
  for (let i = 0; i < sim.S.length; i += pas) valeurs(sim.S[i], i);
  const R = releve; releve = null;
  for (const [id, textes] of Object.entries(R)) {
    const e = $(id), g = e.closest('.gab'), cle = [...textes].join('|');
    if (g.dataset.cle === cle) continue; g.dataset.cle = cle;
    g.querySelectorAll('.place').forEach(x => x.remove());
    g.insertAdjacentHTML('beforeend', [...textes].filter(Boolean).map(t => `<span class="place" aria-hidden="true">${t}</span>`).join(''));
  }
}
/* @+5 : TTS si l'on reste 5 min de plus à la profondeur actuelle sur le gaz actuel ; Δ+5 = écart. */
function plus5(s) {
  if (s.d <= 0 || s.t >= sim.total - 1e-6) return ['', ''];
  if (releve) return ['TTS +5 : 000 min', 'Δ+5 : +00 min'];
  const lo = st.lo / 100, hi = st.hi / 100, U = { n: s.Tn, h: s.Th };
  // Une fois le premier palier atteint, on suit la rampe du plan en cours, sans la faire repartir au GF Low.
  const p1 = sim.plan.first, enCours = s.t > sim.tEnd && s.d <= p1 + 1e-6;
  const tts = T => enCours ? finRemontee(T, s.d, lo, hi, sim.G, p1) : planAscent(T, s.d, lo, hi, sim.G, sim.bottom).tts;
  const a = tts(U), b = tts(seg(U, s.d, s.d, 5, s.gas));
  const d5 = Math.round(b - a);
  return [`TTS +5 : ${Math.ceil(s.tts + (b - a) - 1e-9)} min`, `Δ+5 : ${d5 >= 0 ? '+' : ''}${d5} min`];
}
/* Le temps sans palier (NDL) compte sur les gaz de déco, comme le plan : à dire dès qu'il y en a (un changement de setpoint n'en est pas un). */
const blocsDeco = () => sim.G.list.filter(g => !g.ccr);
/* Tous les textes du tableau de bord à l'instant s (échantillon i). */
function valeurs(s, i) {
  const pa = pAmb(s.d), lead = ZH[s.lead], gfpc = Math.round(s.gf * 100), sn = stopNow(s), p5 = plus5(s);
  ecrire('r-phase', `${s.phase} · ${s.gas.name} · PpO₂ ${f(ppO2(s.gas, pa), 2)}`);
  ecrire('r-depth', f(s.d, 1) + ' m');
  ecrire('r-time', mmss(s.t));
  ecrire('p-temps', Math.floor(s.t + 1e-6) + ' min'); ecrire('p-prof', f(s.d, 1).replace(',0', '') + ' m');
  ecrire('r-ceil', s.ceilM > 0 ? aPeine(s.ceilM) ? `> ${aPeine(s.ceilM)} m` : f(s.ceilM, 1) + ' m' : 'aucun'); teinte('r-ceil', s.ceilM > 0 ? 'cor' : 'grn');
  // Les trois lignes sont toujours remplies : une ligne qui apparaît et disparaît clignote à la vitesse Max.
  ecrire('r-ceil-n', `au GF ${gfpc} % · ${f(s.cb, 2)} bar tolérés`);
  ecrire('r-ceil-p', `palier maintenant : ${sn ? sn + ' m' : 'aucun'}`);
  ecrire('r-ceil-r', `${s.stop && s.stop.k === 'est' ? 'si vous remontez' : 'prévu dans le plan'} : ${s.stop ? s.stop.d + ' m' : 'aucun'}`);
  if (s.ndl !== null && !s.deco) {
    ecrire('r-tts-k', 'Sans palier (NDL)');
    ecrire('r-tts', s.ndl >= 99 ? '> 99 min' : s.ndl + ' min');
    ecrire('r-tts-n', blocsDeco().length ? `avec gaz de déco · TTS ${Math.ceil(s.tts - 1e-9)} min` : `TTS ${Math.ceil(s.tts - 1e-9)} min · au GF High`);
  } else {
    ecrire('r-tts-k', 'Remontée (TTS)');
    ecrire('r-tts', Math.ceil(s.tts - 1e-9) + ' min');
    ecrire('r-tts-n', s.ndl === 0 ? 'Paliers obligatoires' : `Total plongée ${minSup(sim.total)} min`);
  }
  ecrire('r-tts-5', p5[0]); ecrire('r-tts-d', p5[1]);
  ecrire('r-lead', lead.id);
  ecrire('r-lead-n', `T½ N₂ ${f(lead.ht, 1)} min · ${f(s.T[s.lead], 2)} bar`);
  ecrire('r-gf', `${Math.round(s.g99Max)} / ${Math.round(s.surfMax)} %`);
  teinte('r-gf', s.g99Max > gfpc + 0.5 ? 'cor' : s.surfMax > st.hi ? 'yel' : 'grn');
  const am = a => a.reduce((m, v, j) => v > a[m] ? j : m, 0);
  const cg = s.g99Max > 0 ? ' ' + ZH[am(s.g99)].id : '', cs = s.surfMax > 0 ? ' ' + ZH[am(s.surf)].id : '';
  ecrire('r-gf-n', `ici${cg} / si sortie immédiate${cs} · sortie ≤ ${st.hi} %`);
  oxRead(s); gasNow(i);
}
function render() {
  const s = sim.S[idx()], pa = pAmb(s.d);
  valeurs(s, idx()); diverState(s, fxNow(idx())); placeFx();
  (st.mode === 'c' ? drawCeils : drawBars)(s, pa, sampleB(idx())); drawProf(s); detail(s, pa);
  document.querySelectorAll('.st').forEach(e => e.classList.toggle('now', s.phase === 'Palier ' + e.dataset.d + ' m'));
}

