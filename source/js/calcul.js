/* Vitesse de remontée de la plongée P : un préréglage, ou quatre vitesses au choix (va = plus de 50 m, 30 à 50, 10 à 30, moins de 10 m). */
const vitesse = P => P.asc === 'perso' ? { bandes: [50, 30, 10, 0].map((p, i) => [p, P.va[i]]) } : VITESSES[P.asc] || VITESSES.buhlmann;
/* Gaz de déco utilisables de la plongée P, avec leur profondeur de passage. */
const ocDeco = P => DECO.filter(d => P.deco.includes(d[0])).map(([n, o]) => ({ name: n, o2: o / 100, he: 0, sw: switchDepth(o / 100) })).filter(d => d.sw < P.dep);
function build(P) {
  const dn = gName(Math.round(P.o2 * 100), Math.round(P.he * 100));
  let bottom, deco, opt = {};
  if (P.circ === 'ccr') {
    const loop = sp => ({ name: 'CCR ' + spf(sp), ccr: true, sp, o2: P.o2, he: P.he, dil: dn });
    bottom = loop(P.sph);
    if (P.spl < P.sph && P.spsw > 0) opt.desc = { gas: loop(P.spl), sw: P.spsw };
    if (P.bail) {
      opt.ascBottom = { name: gName(Math.round(P.bo2 * 100), Math.round(P.bhe * 100)) + ' bailout', o2: P.bo2, he: P.bhe };
      deco = ocDeco(P);
    } else deco = P.spd !== P.sph && P.spdd < P.dep ? [Object.assign(loop(P.spd), { sw: P.spdd })] : [];
  } else {
    bottom = { name: dn, o2: P.o2, he: P.he };
    deco = ocDeco(P);
  }
  opt.vdesc = P.vdesc; opt.va = vitesse(P);
  const r = simulate(P.dep, P.bot, P.lo / 100, P.hi / 100, bottom, deco, opt);
  r.G = makeGas(opt.ascBottom || bottom, deco, opt.va); r.bottom = opt.ascBottom || bottom; r.dn = dn;
  return r;
}
let simB = null;
const stB = () => Object.assign({}, st, st.B, { bail: 0 });
function recompute() {
  playAck.clear(); endPlay(); twoBefore = false; pausedAt = -1;
  $('gfnote').hidden = !(st.lo < st.hi && !(st.he > 0));
  sim = build(st);
  simB = st.cmp ? build(stB()) : null;
  setMode(); gasPlan();
  renderPlan(); renderTrop(); renderCmp(); relever(); liberer(); render(); parcCheck();
}


