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
    <p class="refs">📖 Support : <a href="https://tonton-deco.github.io/simulateur-zhl16c/comprendre-la-decompression.pdf#page=56" target="_blank" rel="noopener">§ 4.2, étape 4, p. 48</a> <span class="rsep">·</span> ▶ Vidéo : <a href="https://youtu.be/81UMlaVoIws?t=43" target="_blank" rel="noopener">Gradient factors (GF) en plongée, à 0:43</a></p>`;
  $('tip-ramp-t').innerHTML = o.replace(/ ([:?%»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) m\b/g, '$1\u00a0m');
}

/* GF Low plus bas que GF High : ce qu'il change au premier palier, comparé à des GF égaux, et l'histoire des paliers profonds.
   Pas de seuil choisi : avec de l'hélium, la question apparaît dès que le premier palier est plus profond ; sans hélium, dès que les GF diffèrent. */
function gfLowBas() {
  if (!(st.lo < st.hi)) return null;
  const he = avecHe(st), a = build(Object.assign({}, st, { lo: st.hi })).plan, b = sim.plan, tot = p => p.stops.reduce((s, x) => s + x.m, 0) + ' min';
  const plus = b.stops.length > 0 && b.first > (a.first || 0), avant = a.first ? `${a.first} m` : 'aucun palier';
  if (he && !plus) return null;
  const D = 'https://tonton-deco.github.io/simulateur-zhl16c/comprendre-la-decompression.pdf#';
  const reperes = `<b>${he ? 'Avec de l\'hélium' : 'À l\'air et au nitrox'}</b>, ${he
    ? `la CMAS garde un GF Low plus bas que le GF High : de 30 à 50 pour le premier, de 70 à 80 pour le second.${st.lo < 30 ? ` Votre GF Low (${st.lo}) est sous ce repère.` : ''} À l'air et au nitrox, elle recommande au contraire des GF égaux.`
    : 'la FFESSM et la CMAS recommandent des GF égaux. Avec de l\'hélium, la CMAS garde un GF Low plus bas.'} <a class="xr" href="#h-gf" data-open="h-gf">Voir les repères publiés</a>`;
  return {
    q: plus ? `GF Low à ${st.lo} : premier palier à ${b.first} m au lieu de ${avant}. ${he ? 'D\'où vient cette idée ?' : 'Est-ce conseillé ?'}` : `GF Low plus bas que GF High, sans hélium : est-ce conseillé ?`,
    t: `<p>${reperes}</p>
      <p><b>Sur votre plongée</b>, ${plus ? `le GF ${st.lo}/${st.hi} place le premier palier à ${b.first} m, contre ${avant} avec des GF égaux (${st.hi}/${st.hi}). Durée des paliers : ${tot(b)}, contre ${tot(a)}. Aux paliers profonds, les tissus rapides se vident, mais les plus lents peuvent encore se charger.` : b.stops.length ? `le premier palier reste à ${b.first} m, comme avec des GF égaux (${st.hi}/${st.hi}). Plus bas, le GF Low donnerait des paliers plus profonds.` : 'il n\'y a pas de palier obligatoire : le GF Low ne change rien.'}</p>
      <p><b>Deux paliers profonds à ne pas confondre :</b></p>
      <ul><li><b>Le palier de Pyle</b> s'ajoute au calcul. Richard Pyle étudie les poissons. En remontant, il s'arrêtait 2 à 3 min pour vider leur vessie natatoire, et se sentait moins fatigué ces jours-là. Il en a tiré une règle : un arrêt à mi-distance entre le fond et le premier palier (<a class="xr" href="#src-pyle" data-open="src-pyle">Pyle</a>).</li>
      <li><b>Le palier profond d'un GF Low bas</b> vient du calcul. Erik Baker a prévu ce réglage pour cela : plus il est bas, plus le premier palier est profond (<a class="xr" href="#src-baker-gf" data-open="src-baker-gf">Baker</a>).</li></ul>
      <p><b>Ce qu'un essai a montré depuis.</b> En 2011, à l'air, à 52 m et à durée de paliers égale, la US Navy a compté plus d'accidents avec des paliers profonds (<a class="xr" href="#src-nedu" data-open="src-nedu">NEDU, 2011</a>). Cet essai n'a testé ni la règle de Pyle, ni un réglage de GF.</p>
      <p class="refs">📖 Support : <a href="${D}page=64" target="_blank" rel="noopener">encart Pyle, p. 55 bis</a> et <a href="${D}nameddest=section.4.3" target="_blank" rel="noopener">§ 4.3, p. 50</a> <span class="rsep">·</span> ▶ Vidéo : <a href="https://youtu.be/_qD_-5n6vLo?t=265" target="_blank" rel="noopener">Paliers profonds en plongée, à 4:25</a></p>`.replace(/ ([:?!%»])/g, '\u00a0$1').replace(/(\d) (?=(?:min|m)\b)/g, '$1\u00a0')
  };
}

function renderPlan() {
  rampTip(); renderAsk('ecart', ascEcart()); renderAsk('gfl', gfLowBas());
  const p = sim.plan, mx = Math.max(1, ...p.stops.map(s => s.m));
  if (!p.stops.length) {
    $('stops').innerHTML = `<p>Pas de palier obligatoire : remontée directe${ascPhrase(st)}.${st.asc === 'cmas' ? ' La fiche CMAS ne traite pas ce cas : garder 10 m/min jusqu\'à la surface est un choix de l\'appli.' : ''}</p><div class="tt"><span class="tt-av"></span><div class="tt-say">Pas de palier obligatoire… mais le palier de sécurité de 3 à 5 min entre 3 et 5 m reste recommandé.${tropVite().n === 2 ? ' Et ici, vous remontez trop vite : voyez l\'alerte sous « Vitesse de remontée ».' : ''}</div></div>`;
  } else {
    $('stops').innerHTML = p.stops.map(s => `<div class="st" data-d="${s.d}"><b>${s.d} m</b><div><div class="bar" style="width:${Math.max(4, s.m / mx * 100)}%"></div></div><span class="r">${s.m} min · ${s.gas} · GF ${Math.round(s.gf * 100)}</span></div>`).join('');
  }
  const dz = planDanger(sim.S); $('planwarn').hidden = !dz; if (dz) $('planwarn').innerHTML = dz === 'hyper' ? '⛔ <b>Plan théorique, à ne pas plonger.</b> La PpO₂ dépasse 1,6 bar pendant cette plongée.' + (sim.S.some(s => dangerKind(s.gas, s.d) === 'hypo') ? ' Et près de la surface, elle passe sous 0,16 bar.' : '') : '⛔ <b>Plan théorique, à ne pas plonger sans gaz de voyage.</b> Le gaz de fond est hypoxique près de la surface (PpO₂ sous 0,16 bar) ; l\'appli ne simule pas le gaz de voyage.'; 
  // Palier jamais terminé (GF très bas, gaz pauvre en oxygène) : le moteur s'arrête à MAX_PALIER, le plan ne vaut plus rien.
  const infini = p.stops.find(s => s.m >= MAX_PALIER);
  if (infini) { $('planwarn').hidden = false; $('planwarn').innerHTML = `${dz ? $('planwarn').innerHTML + '<br>' : ''}⛔ <b>Calcul interrompu, ce plan n'est pas valable.</b> À ${infini.d}\u00a0m, vos tissus ne sont toujours pas assez vides après ${MAX_PALIER}\u00a0min. Montez le GF High, raccourcissez la plongée ou changez de gaz.`; }
  $('stops').classList.toggle('danger', !!(dz || infini)); $('sum').classList.toggle('danger', !!(dz || infini));
  const stopT = p.stops.reduce((a, s) => a + s.m, 0);
  $('sum').innerHTML = `<span>Remontée totale <b>${minSup(sim.ascent)} min</b></span><span>Paliers <b>${stopT} min</b></span><span>Plongée <b>${minSup(sim.total)} min</b></span>${p.first ? `<span>Premier palier calculé <b>${p.first} m</b></span>` : ''}<span>CNS <b>${cnsTxt(sim.ox.cns, sim.ox.cnsOver)}</b></span><span>OTU <b>${Math.round(sim.ox.otu)}</b></span><span>Densité max <b>${f(sim.ox.rhoMax, 1)} g/L</b></span>`;
  oxWarn();
  $('relays').innerHTML = sim.relays.map(r => `<span>${ZH[r.i].id} à ${mmss(r.t)} (${f(r.d, 0)} m)</span>`).join('');
}

