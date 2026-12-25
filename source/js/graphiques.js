/* Légende de l'histogramme en mode comparaison. */
function cmpCap(s, sb, W, R, T = 14) {
  const lb = ZH[s.lead].id, lbB = ZH[sb.lead].id;
  return `<text x="${W - R}" y="${Math.max(10, T - 8)}" text-anchor="end" style="paint-order:stroke;stroke:var(--card);stroke-width:4px"><tspan style="fill:var(--aqua)">A ${f(s.d, 1)} m · GF ${Math.round(s.gf * 100)} · dir. ${lb}</tspan>   <tspan style="fill:var(--cmpb)">B ${f(sb.d, 1)} m · GF ${Math.round(sb.gf * 100)} · dir. ${lbB}</tspan></text>`;
}
const SYNC = [['t', 'Même instant'], ['eb', 'Fin du fond'], ['p1', 'Arrivée au 1er palier'], ['out', 'Sortie']];
function syncChips() {
  $('cmpsync').hidden = !st.cmp;
  $('cmpsync-b').innerHTML = SYNC.map(([k, l]) => `<button type="button" data-k="${k}" class="${st.sync === k ? 'on' : ''}">${l}</button>`).join('');
}

function drawBars(s, pa, sb) {
  const svg = $('bars'), W = svg.clientWidth || 600, H = 270, L = 40, R = 6, T = 14, B = 26;
  const yMax = Math.ceil(pAmb(st.dep) + 0.4), w = W - L - R, h = H - T - B;
  const y = v => T + h - Math.max(0, Math.min(yMax, v)) / yMax * h;
  const slot = w / 16, bw0 = Math.max(6, slot * 0.66), bw = sb ? bw0 / 2 : bw0, step = yMax > 8 ? 2 : 1;
  let o = '';
  for (let v = 0; v <= yMax; v += step) o += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  const ip = insp(s.gas, pa), pi = ip.n + ip.h;
  o += `<line x1="${L}" x2="${W - R}" y1="${y(pa)}" y2="${y(pa)}" stroke="var(--mut)" stroke-dasharray="2 4"/>`;
  o += `<line x1="${L}" x2="${W - R}" y1="${y(pi)}" y2="${y(pi)}" stroke="var(--grn)" stroke-width="1.5" stroke-dasharray="6 4"/>`;
  ZH.forEach((c, i) => {
    const pn = s.Tn[i], ph = s.Th[i], p = pn + ph, M = s.Ms[i], lim = pa + s.gf * (M - pa);
    const over = p > lim + 1e-6, lead = i === s.lead, x = L + i * slot + (slot - bw) / 2;
    const cn = over ? 'var(--cor)' : lead ? 'var(--yel)' : 'var(--aqua)', ch = over ? 'var(--cor)' : lead ? 'var(--yel2)' : 'var(--he)';
    const op = lead || over ? 1 : .8, sel = i === st.sel ? 'stroke="var(--ink)" stroke-width="2"' : '';
    o += `<rect x="${x}" y="${y(pn)}" width="${bw}" height="${Math.max(1, T + h - y(pn))}" fill="${cn}" fill-opacity="${op}" ${sel}/>`;
    if (ph > 0.005) o += `<rect x="${x}" y="${y(p)}" width="${bw}" height="${Math.max(1, y(pn) - y(p))}" fill="${ch}" fill-opacity="${op}" ${sel}/>`;
    if (M <= yMax) o += `<line x1="${x - 2}" x2="${x + bw + 2}" y1="${y(M)}" y2="${y(M)}" stroke="var(--cor)" stroke-width="1.5"/>`;
    if (lim <= yMax) o += `<line x1="${x - 3}" x2="${x + bw + 3}" y1="${y(lim)}" y2="${y(lim)}" stroke="var(--ink)" stroke-width="2.5"/>`;
    if (slot > 26 || i % 2 === 0 || lead) o += `<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" ${lead ? 'style="fill:var(--yel)"' : ''}>${slot > 34 ? c.id : i + 1}</text>`;
    if (sb) {
      const xb = x + bw, bn = sb.Tn[i], bp = bn + sb.Th[i], pab = pAmb(sb.d), limb = pab + sb.gf * (sb.Ms[i] - pab), leadB = i === sb.lead;
      o += `<rect x="${xb}" y="${y(bn)}" width="${bw}" height="${Math.max(1, T + h - y(bn))}" fill="var(--cmpb)" fill-opacity="${leadB ? 1 : .7}" ${leadB ? 'stroke="#fff" stroke-width="1.5"' : ''}/>`;
      if (sb.Th[i] > 0.005) o += `<rect x="${xb}" y="${y(bp)}" width="${bw}" height="${Math.max(1, y(bn) - y(bp))}" fill="#ffc58f" fill-opacity=".85"/>`;
      if (limb <= yMax) o += `<line x1="${xb}" x2="${xb + bw + 2}" y1="${y(limb)}" y2="${y(limb)}" stroke="#ffe0bf" stroke-width="2.5"/>`;
    }
    o += `<rect data-i="${i}" x="${L + i * slot}" y="${T}" width="${slot}" height="${h + B}" fill="transparent"/>`;
  });
  // Étiquette de la pression ambiante : au plus près de sa ligne, dans le premier espace libre au-dessus des barres et des traits.
  const traits = []; let etiq = y(pa) - 5;
  ZH.forEach((c, i) => {
    if (L + (i + 1) * slot < W - R - 100) return;
    for (const [e, amb] of sb ? [[s, pa], [sb, pAmb(sb.d)]] : [[s, pa]]) {
      etiq = Math.min(etiq, y(e.Tn[i] + e.Th[i]) - 5);
      for (const v of [e.Ms[i], amb + e.gf * (e.Ms[i] - amb)]) if (v <= yMax) traits.push(y(v));
    }
  });
  for (const t of traits.sort((m, n) => n - m)) if (t > etiq - 13 && t < etiq + 4) etiq = t - 5;
  o += `<text id="pamb" x="${W - R}" y="${Math.max(T + 10, etiq)}" text-anchor="end" style="paint-order:stroke;stroke:var(--card);stroke-width:4px;pointer-events:none">P amb ${f(pa, 2)} bar</text>`;
  if (sb) o += cmpCap(s, sb, W, R);
  svg.innerHTML = o;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
}

function drawCeils(s, pa, sb) {
  // Plafond propre de chaque compartiment (m), au GF en cours : (P tolérée − P surf) / 0,1
  const svg = $('bars'), W = svg.clientWidth || 600, H = 270, L = 40, R = 6, T = 22, B = 26;
  const dMax = Math.max(st.dep + 3, 15), w = W - L - R, h = H - T - B;
  const y = d => T + Math.max(0, Math.min(dMax, d)) / dMax * h;
  const slot = w / 16, bw0 = Math.max(6, slot * 0.66), bw = sb ? bw0 / 2 : bw0;
  const ce = s.tols.map(v => (v - PS) / 0.1), ceB = sb ? sb.tols.map(v => (v - PS) / 0.1) : null;
  let o = '';
  const dStep = dMax > 40 ? 10 : 5;
  for (let d = 0; d <= dMax; d += dStep) o += `<line x1="${L}" x2="${W - R}" y1="${y(d)}" y2="${y(d)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(d) + 4}" text-anchor="end">${d}</text>`;
  o += `<text x="${L - 6}" y="${T - 8}" text-anchor="end">m</text>`;
  ZH.forEach((c, i) => {
    const x = L + i * slot + (slot - bw) / 2, d = ce[i], lead = i === s.lead && s.cb > PS;
    const col = d > s.d + 1e-6 ? 'var(--cor)' : lead ? 'var(--yel)' : 'var(--aqua)';
    const top = y(Math.max(0, d));
    o += `<rect x="${x}" y="${top}" width="${bw}" height="${Math.max(1, y(dMax) - top)}" rx="2" fill="${col}" fill-opacity="${lead ? .9 : .55}" ${i === st.sel ? 'stroke="var(--ink)" stroke-width="2"' : ''}/>`;
    if (d > 0) o += `<line x1="${x - 2}" x2="${x + bw + 2}" y1="${top}" y2="${top}" stroke="${col}" stroke-width="4" stroke-linecap="round"/>`;
    if (sb) {
      const xb = x + bw, dB = ceB[i], leadB = i === sb.lead && sb.cb > PS, topB = y(Math.max(0, dB));
      o += `<rect x="${xb}" y="${topB}" width="${bw}" height="${Math.max(1, y(dMax) - topB)}" rx="2" fill="var(--cmpb)" fill-opacity="${leadB ? .95 : .5}" ${leadB ? 'stroke="#fff" stroke-width="1.5"' : ''}/>`;
      if (dB > 0) o += `<line x1="${xb}" x2="${xb + bw + 2}" y1="${topB}" y2="${topB}" stroke="var(--cmpb)" stroke-width="4" stroke-linecap="round"/>`;
    }
    if (d > 0 && (lead || i === st.sel || bw > 30)) o += `<text x="${x + bw / 2}" y="${y(d) - 7}" text-anchor="middle" style="fill:${lead ? 'var(--yel)' : 'var(--ink)'};font-weight:600;paint-order:stroke;stroke:var(--card);stroke-width:4px">${f(d, 1)}</text>`;
    if (slot > 26 || i % 2 === 0 || lead) o += `<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" ${lead ? 'style="fill:var(--yel)"' : ''}>${slot > 34 ? c.id : i + 1}</text>`;
    o += `<rect data-i="${i}" x="${L + i * slot}" y="${T}" width="${slot}" height="${h + B}" fill="transparent"/>`;
  });
  o += `<line x1="${L}" x2="${W - R}" y1="${y(s.d)}" y2="${y(s.d)}" stroke="var(--ink)" stroke-width="2"/>`;
  o += `<text x="${W - R}" y="${y(s.d) - T < 22 ? y(s.d) + 17 : y(s.d) - 5}" text-anchor="end" style="paint-order:stroke;stroke:var(--card);stroke-width:4px">plongeur ${f(s.d, 1)} m</text>`;
  if (sb) o += `<line x1="${L}" x2="${W - R}" y1="${y(sb.d)}" y2="${y(sb.d)}" stroke="var(--cmpb)" stroke-width="2" stroke-dasharray="6 4"/>`;
  o += sb ? cmpCap(s, sb, W, R, T) : `<text x="${W - R}" y="${T - 8}" text-anchor="end">calculés au GF ${Math.round(s.gf * 100)} %</text>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = o;
}

/* Hélium respiré à un moment ou à un autre de la plongée r (fond, diluant ou bailout). */
const avecHelium = r => !!r && r.S.some(s => s.gas.he > 0);
function setMode() {
  $('b-title').textContent = st.mode === 'c' ? 'Plafond de chaque compartiment (m)' : avecHelium(sim) || avecHelium(simB) ? 'Tension des gaz inertes, N₂ + He (bar)' : 'Tension du gaz inerte, N₂ (bar)';
  $('key-he').hidden = !avecHelium(sim); // violet = hélium de la plongée A ; celui de B est en orange clair
  $('key-t').hidden = st.mode === 'c'; $('key-c').hidden = st.mode !== 'c';
  document.querySelectorAll('#mode button').forEach(b => b.classList.toggle('on', b.dataset.m === st.mode));
}

/* Index d'échantillon le plus proche d'un instant t (min). */
const idxAt = (S, t) => { let lo = 0, hi = S.length - 1; if (t >= S[hi].t) return hi; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m].t < t) lo = m; else hi = m; } return t - S[lo].t < S[hi].t - t ? lo : hi; };
/* Étapes communes à A et B : fin du fond, arrivée au premier palier, sortie. */
function stepIdx(r, k) {
  const S = r.S;
  if (k === 'eb') { let i = 0; for (let j = 0; j < S.length; j++) if (S[j].phase === 'Fond') i = j; return i; }
  if (k === 'p1') { const j = S.findIndex(x => /^Palier/.test(x.phase)); return j >= 0 ? j : S.length - 1; }
  return S.length - 1;
}
/* Échantillon de B comparé à l'instant A affiché. */
function sampleB(iA) {
  if (!simB) return null;
  return simB.S[st.sync === 't' ? idxAt(simB.S, sim.S[iA].t) : stepIdx(simB, st.sync)];
}
/* Paliers d'un plan : profondeur, début, fin (min), pour l'étiquetage du profil. */
function stopSegs(r) {
  const out = []; let cur = null;
  r.S.forEach(x => { const m = /^Palier (\d+) m/.exec(x.phase); if (m) { const d = +m[1]; if (cur && cur.d === d) cur.t1 = x.t; else { cur = { d, t0: x.t, t1: x.t }; out.push(cur); } } else cur = null; });
  const pl = r.plan.stops; out.forEach(o => { const p = pl.find(z => z.d === o.d); o.m = p ? p.m : Math.round(o.t1 - o.t0); });
  return out;
}

function drawProf(s) {
  const svg = $('prof'), W = svg.clientWidth || 400, H = 270, L = 36, R = 8, T = 10, B = 24;
  const S = sim.S, tEnd = simB ? Math.max(sim.total, simB.total) : sim.total;
  let t0 = 0, t1 = tEnd, dMax = Math.max(st.dep + 3, 15);
  if (st.zoom) {
    t0 = Math.max(0, Math.min(S[stepIdx(sim, 'eb')].t, simB ? simB.S[stepIdx(simB, 'eb')].t : 1e9) - 1);
    const fd = Math.max(sim.plan.first || 0, simB ? simB.plan.first || 0 : 0);
    dMax = Math.min(Math.max(st.dep + 3, 15), Math.max(12, fd + 6));
  }
  const w = W - L - R, h = H - T - B;
  const x = t => L + (t - t0) / (t1 - t0) * w, y = d => T + Math.max(0, d) / dMax * h;
  let o = `<defs><clipPath id="pclip"><rect x="${L}" y="${T}" width="${w}" height="${h}"/></clipPath><clipPath id="plabs"><rect x="${L}" y="0" width="${w}" height="${T + h}"/></clipPath><pattern id="hatchB" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="var(--cmpb)" stroke-width="2.4" stroke-opacity=".75"/></pattern></defs>`;
  const dStep = dMax > 40 ? 10 : dMax > 20 ? 5 : 3;
  for (let d = 0; d <= dMax; d += dStep) o += `<line x1="${L}" x2="${W - R}" y1="${y(d)}" y2="${y(d)}" stroke="var(--line)"/><text x="${L - 5}" y="${y(d) + 4}" text-anchor="end">${d}</text>`;
  const span = t1 - t0, tStep = span > 120 ? 30 : span > 60 ? 15 : span > 25 ? 10 : 5;
  for (let t = Math.ceil(t0 / tStep) * tStep; t <= t1; t += tStep) o += `<text x="${x(t)}" y="${H - 6}" text-anchor="middle">${t}′</text>`;
  const thin = R0 => { const st0 = Math.max(1, Math.floor(R0.length / 500)), p = []; for (let i = 0; i < R0.length; i += st0) p.push(R0[i]); p.push(R0[R0.length - 1]); return p; };
  const pts = thin(S);
  let g = '', gl = '';
  g += `<path d="M${x(0)},${y(0)} ${pts.map(p => `L${x(p.t).toFixed(1)},${y(p.ceilM).toFixed(1)}`).join(' ')} L${x(sim.total)},${y(0)}Z" fill="var(--cor)" fill-opacity="${simB ? .38 : .45}"/>`;
  if (simB) {
    const pb = thin(simB.S);
    g += `<path d="M${x(0)},${y(0)} ${pb.map(p => `L${x(p.t).toFixed(1)},${y(p.ceilM).toFixed(1)}`).join(' ')} L${x(simB.total)},${y(0)}Z" fill="url(#hatchB)" stroke="var(--cmpb)" stroke-width="1.2" stroke-opacity=".8"/>`;
    g += `<path d="${pb.map((p, i) => (i ? 'L' : 'M') + x(p.t).toFixed(1) + ',' + y(p.d).toFixed(1)).join(' ')}" fill="none" stroke="var(--cmpb)" stroke-width="2.6" stroke-dasharray="7 4"/>`;
  }
  g += `<path d="${pts.map((p, i) => (i ? 'L' : 'M') + x(p.t).toFixed(1) + ',' + y(p.d).toFixed(1)).join(' ')}" fill="none" stroke="var(--aqua)" stroke-width="2.6"/>`;
  sim.switches.forEach(w0 => { g += `<circle cx="${x(w0.t)}" cy="${y(w0.d)}" r="4" fill="var(--grn)"/><text x="${x(w0.t) + 7}" y="${y(w0.d) + 16}" style="fill:var(--grn);paint-order:stroke;stroke:var(--card);stroke-width:4px">${w0.name}</text>`; });
  // Étiquettes des paliers (A au-dessus, B en dessous), seulement si la place le permet
  const lab = (r, col, below) => stopSegs(r).forEach(z => {
    const xa = x(z.t0), xb = x(z.t1 + 3 / 10 / 1); if (xb < L || xa > W - R) return;
    const txt = `${z.d} m · ${z.m}′`, cx = (Math.max(L, xa) + Math.min(W - R, x(z.t1))) / 2;
    if (x(z.t1) - xa < (simB ? 30 : 22) && !st.zoom) return;
    gl += `<text x="${cx}" y="${y(z.d) + (below ? 15 : -6)}" text-anchor="middle" style="fill:${col};font-weight:600;font-size:12px;paint-order:stroke;stroke:var(--card);stroke-width:4px">${txt}</text>`;
  });
  lab(sim, 'var(--aqua)', false); if (simB) lab(simB, 'var(--cmpb)', true);
  o += `<g clip-path="url(#pclip)">${g}</g><g clip-path="url(#plabs)">${gl}</g>`;
  if (s.t >= t0) o += `<line x1="${x(s.t)}" x2="${x(s.t)}" y1="${T}" y2="${T + h}" stroke="var(--yel)" stroke-width="2"/><circle cx="${x(s.t)}" cy="${y(Math.min(s.d, dMax))}" r="6" fill="var(--yel)"/>`;
  const sb = simB && sampleB(idx());
  if (sb && sb.t >= t0) o += `<circle cx="${x(sb.t)}" cy="${y(Math.min(sb.d, dMax))}" r="5" fill="var(--cmpb)" stroke="var(--card)" stroke-width="2"/>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = o;
  svg._x = { L, w, t0, t1 };
}

