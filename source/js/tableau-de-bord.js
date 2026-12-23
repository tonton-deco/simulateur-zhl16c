/* @+5 : TTS si l'on reste 5 min de plus à la profondeur actuelle sur le gaz actuel ; Δ+5 = écart. */
function plus5(s) {
  if (s.d <= 0 || s.t >= sim.total - 1e-6) return '';
  const lo = st.lo / 100, hi = st.hi / 100, U = { n: s.Tn, h: s.Th };
  const a = planAscent(U, s.d, lo, hi, sim.G, sim.bottom).tts;
  const b = planAscent(seg(U, s.d, s.d, 5, s.gas), s.d, lo, hi, sim.G, sim.bottom).tts;
  const d5 = Math.round(b - a);
  return `\nTTS +5 : ${Math.ceil(s.tts + (b - a) - 1e-9)} min\nΔ+5 : ${d5 >= 0 ? '+' : ''}${d5} min`;
}
function render() {
  const s = sim.S[idx()], pa = pAmb(s.d), lead = ZH[s.lead];
  $('r-phase').textContent = `${s.phase} · ${s.gas.name} · PpO₂ ${f(ppO2(s.gas, pa), 2)}`;
  $('r-depth').textContent = f(s.d, 1) + ' m';
  $('r-time').textContent = mmss(s.t);
  const gfpc = Math.round(s.gf * 100);
  $('r-ceil').textContent = s.ceilM > 0 ? f(s.ceilM, 1) + ' m' : 'aucun'; $('r-ceil').className = 'v ' + (s.ceilM > 0 ? 'cor' : 'grn');
  const sn = stopNow(s);
  $('r-ceil-n').textContent = `au GF ${gfpc} % · ${f(s.cb, 2)} bar tolérés\n` + (sn ? `palier d'après vos tissus : ${sn} m` : s.ceilM > 0 && s.ndl !== null ? 'aucun palier au GF High' : 'pas de palier imposé') + (s.stop && s.stop.d !== sn ? `\n${s.stop.k === 'est' ? 'si vous remontez' : 'prévu dans le plan'} : ${s.stop.d} m` : !s.stop && sn ? '\nprévu dans le plan : aucun' : '');
  if (s.ndl !== null && !s.deco) {
    $('r-tts-k').textContent = 'Sans palier (NDL)';
    $('r-tts').textContent = s.ndl >= 99 ? '> 99 min' : s.ndl + ' min';
    $('r-tts-n').textContent = `TTS ${Math.ceil(s.tts - 1e-9)} min · au GF High`;
    $('r-tts-n').textContent += plus5(s);
  } else {
    $('r-tts-k').textContent = 'TTS (temps de remontée)';
    $('r-tts').textContent = Math.ceil(s.tts - 1e-9) + ' min';
    $('r-tts-n').textContent = (s.ndl === 0 ? 'Paliers obligatoires' : `Total plongée ${Math.round(sim.total)} min`) + plus5(s);
  }
  $('r-lead').textContent = lead.id;
  $('r-lead-n').textContent = `T½ N₂ ${f(lead.ht, 1)} min · ${f(s.T[s.lead], 2)} bar`;
  const g99 = $('r-gf');
  g99.textContent = `${Math.round(s.g99Max)} / ${Math.round(s.surfMax)} %`;
  g99.className = 'v ' + (s.g99Max > gfpc + 0.5 ? 'cor' : s.surfMax > st.hi ? 'yel' : 'grn');
  const am = a => a.reduce((m, v, i) => v > a[m] ? i : m, 0);
  const cg = s.g99Max > 0 ? ' ' + ZH[am(s.g99)].id : '', cs = s.surfMax > 0 ? ' ' + ZH[am(s.surf)].id : '';
  $('r-gf-n').textContent = `ici${cg} / si sortie immédiate${cs} · sortie ≤ ${st.hi} %`;
  oxRead(s); diverState(s, fxNow(idx())); placeFx();
  gasNow(idx());
  (st.mode === 'c' ? drawCeils : drawBars)(s, pa, sampleB(idx())); drawProf(s); detail(s, pa);
  document.querySelectorAll('.st').forEach(e => e.classList.toggle('now', s.phase === 'Palier ' + e.dataset.d + ' m'));
}

