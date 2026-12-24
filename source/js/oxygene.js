/* Toxicité O₂ et densité à l'instant affiché */
function oxRead(s) {
  const O = sim.ox, lim = cnsLimit(s.po2);
  ecrire('r-po2', f(s.po2, 2) + ' bar'); teinte('r-po2', s.po2 > PO2_HI ? 'ko' : s.po2 > 1.4 + 1e-9 ? 'wa' : '');
  ecrire('r-po2-n', `max de la plongée ${f(O.po2Max, 2)} bar`);
  ecrire('r-cns', cnsTxt(s.cns, s.cnsOver)); teinte('r-cns', s.cnsOver || s.cns >= 100 ? 'ko' : '');
  ecrire('r-cns-n', s.po2 > PO2_HI ? 'PpO₂ au-delà de 1,6 bar : hors de la table NOAA. Un CNS bas ne protège pas de la convulsion.'
    : s.cnsOver ? 'PpO₂ passée au-delà de 1,6 bar pendant la plongée : hors de la table NOAA.'
    : (isFinite(lim) ? `limite NOAA ici ${Math.round(lim)} min` : 'sous 0,6 bar : non compté') + ` · fin ${O.cnsOver ? 'hors table' : f(O.cns, O.cns < 10 ? 1 : 0) + ' %'}`);
  ecrire('r-otu', Math.round(s.otu)); teinte('r-otu', s.otu > 850 ? 'ko' : '');
  ecrire('r-otu-n', `fin ${Math.round(O.otu)} · repère 1 jour : 850`);
  ecrire('r-rho', f(s.rho, 1) + ' g/L'); teinte('r-rho', s.rho > 6.2 + 1e-9 ? 'ko' : s.rho > 5.2 + 1e-9 ? 'wa' : 'ok');
  ecrire('r-rho-n', `max ${f(O.rhoMax, 1)} g/L à ${f(O.rhoD, 0)} m · repères 5,2 / 6,2`);
}
function oxWarn() {
  const O = sim.ox, w = [];
  if (O.rhoMax > 6.2 + 1e-9) w.push(`<span class="ko">Densité du gaz ${f(O.rhoMax, 1)} g/L à ${f(O.rhoD, 0)} m : au-delà du maximum absolu de 6,2 g/L (Anthony et Mitchell 2016). C'est l'une des raisons du trimix en profondeur : l'hélium, très léger, fait baisser la densité${st.he > 0 ? '.' : ' : <a href="#gas-l" data-open="gas-l">essayez dans l\'appli !</a>'}</span>`);

  const dead = O.cnsOver || O.po2Max > PO2_HI ? [`<strong>DANGER DE MORT</strong> : la PpO₂ monte jusqu'à ${f(O.po2Max, 2)} bar pendant la plongée, ${beyond(O.po2Max)}. ${HYPER} Hors de la table NOAA : le CNS ne se calcule plus, l'appli affiche « hors table ».`] : [];
  $('oxdead').innerHTML = dead.map(x => `<p>${x}</p>`).join(''); $('oxdeadbox').hidden = !dead.length;
  if (O.cns >= 100 && !O.cnsOver) w.push(`<span class="ko">CNS ${Math.round(O.cns)} % : limite d'exposition unique NOAA dépassée.</span>`);
  if (O.otu > 850) w.push(`<span class="ko">${Math.round(O.otu)} OTU : au-delà du repère REPEX de 850 OTU pour une journée.</span>`);
  $('oxwarn').innerHTML = w.map(x => `<p>${x}</p>`).join(''); $('oxwarnbox').hidden = !w.length;
  const t = $('oxtip'), soft = O.rhoMax > 5.2 + 1e-9 && O.rhoMax <= 6.2 + 1e-9;
  t.hidden = !soft;
  if (soft) t.querySelector('.tt-say').innerHTML = `Ça commence à être épais à respirer : ${f(O.rhoMax, 1)} g/L à ${f(O.rhoD, 0)} m, au-dessus des 5,2 g/L idéaux (maximum absolu 6,2 g/L). Un peu d’hélium allégerait le mélange.`;
}

