/* Rampe GF Low → GF High (support § 4.2, étape 4). Les GF viennent du plan calculé par le moteur, jamais d'un calcul à part. */
function rampTip() {
  const p = sim.plan, lo = st.lo, hi = st.hi, n = p.stops.length, pc = x => Math.round(x) + ' %';
  const bars = rows => `<div class="ramp">${rows.map(([d, g, t]) => `<div><b>${d}</b><i style="width:${g}%">${pc(g)}</i>${t ? `<small>${t}</small>` : ''}</div>`).join('')}</div>`;
  const pts = x => f(x, Math.abs(x - Math.round(x)) < 0.05 ? 0 : 1);
  const ex = `<p><b>Exemple du support</b> : GF 40/80, premier palier à 12 m. Il y a 40 points à gagner sur 4 tranches de 3 m, soit 10 points par palier.</p>${bars([['12 m', 40], ['9 m', 50], ['6 m', 60], ['3 m', 70], ['Surface', 80]])}`;
  let o = `<p>Le GF Low s'applique au premier palier, le GF High à la sortie de l'eau. Entre les deux, le GF autorisé monte <b>en ligne droite</b> à mesure que l'on remonte : c'est la <b>rampe</b>.</p>`;
  if (!n) o += `<p><b>Votre plongée</b> : pas de palier, donc pas de rampe. Seul le GF High compte (${hi} %) : il fixe la limite à l'arrivée en surface.</p>` + ex;
  else {
    const rows = p.stops.map((s, i) => { const nx = p.stops[i + 1]; return [s.d + ' m', s.gf * 100, `pour repartir : ${nx ? pc(nx.gf * 100) + ' au plus à ' + nx.d + ' m' : hi + ' % au plus en surface'}`]; }).concat([['Surface', hi]]);
    if (lo === hi) o += `<p><b>Votre plongée</b> (GF ${lo}/${hi}) : les deux chiffres sont égaux, la rampe est donc plate. Le GF autorisé reste à ${hi} % du premier palier (${p.first} m) à la surface.</p>` + ex;
    else o += `<p><b>Votre plongée</b> (GF ${lo}/${hi}, premier palier à ${p.first} m) : ${hi - lo} points à gagner sur ${p.first / 3} tranche${p.first > 3 ? 's' : ''} de 3 m${p.first > 3 ? `, soit ${pts((hi - lo) / (p.first / 3))} points par palier` : ''}.</p>${bars(rows)}`;
  }
  o += `<p><b>Quand quitte-t-on un palier ?</b> Quand les 16 compartiments respectent déjà le GF de la profondeur suivante, 3 m plus haut. Le dernier palier se quitte donc au GF High.</p>
    <p><b>Et si le tissu directeur change en route ?</b> Le même GF s'applique aux 16 compartiments. Un nouveau directeur à 6 m reçoit le GF de la rampe à 6 m, il ne repart pas au GF Low. Avant le premier palier, le GF reste au GF Low.</p>
    <p class="refs">📖 Support : <a href="https://tonton-deco.github.io/simulateur-zhl16c/comprendre-la-decompression.pdf#page=56" target="_blank" rel="noopener">§ 4.2, étape 4, p. 48</a> <span class="rsep">·</span> ▶ Vidéo : <a href="https://youtu.be/81UMlaVoIws?t=43" target="_blank" rel="noopener">Facteurs de gradient, à 0:43</a></p>`;
  $('tip-ramp-t').innerHTML = o.replace(/ ([:?%»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) m\b/g, '$1\u00a0m');
}

function renderPlan() {
  rampTip(); renderEcart();
  const p = sim.plan, mx = Math.max(1, ...p.stops.map(s => s.m));
  if (!p.stops.length) {
    $('stops').innerHTML = `<p>Pas de palier obligatoire : remontée directe${ascPhrase(st)}.${st.asc === 'cmas' ? ' La fiche CMAS ne traite pas ce cas : garder 10 m/min jusqu\'à la surface est un choix de l\'appli.' : ''}</p><div class="tt"><span class="tt-av"></span><div class="tt-say">Pas de palier obligatoire… mais le palier de sécurité de 3 à 5 min entre 3 et 5 m reste recommandé.${tropVite().n === 2 ? ' Et ici, vous remontez trop vite : voyez l\'alerte sous « Vitesse de remontée ».' : ''}</div></div>`;
  } else {
    $('stops').innerHTML = p.stops.map(s => `<div class="st" data-d="${s.d}"><b>${s.d} m</b><div><div class="bar" style="width:${Math.max(4, s.m / mx * 100)}%"></div></div><span class="r">${s.m} min · ${s.gas} · GF ${Math.round(s.gf * 100)}</span></div>`).join('');
  }
  const dz = planDanger(sim.S); $('planwarn').hidden = !dz; if (dz) $('planwarn').innerHTML = dz === 'hyper' ? '⛔ <b>Plan théorique, à ne pas plonger.</b> La PpO₂ dépasse 1,6 bar pendant cette plongée.' : '⛔ <b>Plan théorique, à ne pas plonger sans gaz de voyage.</b> Le gaz de fond est hypoxique près de la surface (PpO₂ sous 0,16 bar) ; l\'appli ne simule pas le gaz de voyage.'; $('stops').classList.toggle('danger', dz); $('sum').classList.toggle('danger', dz);
  const stopT = p.stops.reduce((a, s) => a + s.m, 0);
  $('sum').innerHTML = `<span>Remontée totale <b>${Math.round(sim.ascent)} min</b></span><span>Paliers <b>${stopT} min</b></span><span>Plongée <b>${Math.round(sim.total)} min</b></span>${p.first ? `<span>Premier palier calculé <b>${p.first} m</b></span>` : ''}<span>CNS <b>${cnsTxt(sim.ox.cns, sim.ox.cnsOver)}</b></span><span>OTU <b>${Math.round(sim.ox.otu)}</b></span><span>Densité max <b>${f(sim.ox.rhoMax, 1)} g/L</b></span>`;
  oxWarn();
  $('relays').innerHTML = sim.relays.map(r => `<span>${ZH[r.i].id} à ${mmss(r.t)} (${f(r.d, 0)} m)</span>`).join('');
}

