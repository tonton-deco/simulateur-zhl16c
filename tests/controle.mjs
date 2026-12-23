/* Contrôle indépendant du moteur : les coefficients ZH-L16C sont retapés ici, et la plongée est recalculée
   pas à pas à partir de sa seule trace (temps, profondeur, gaz), sans reprendre aucune fonction du moteur.
   Si un coefficient ou une formule de source/moteur.js est modifié par erreur, ce contrôle le voit. */
// T½ N₂, a N₂, b N₂, T½ He, a He, b He
const C = [
  [5, 1.1696, .5578, 1.88, 1.6189, .4770], [8, 1, .6514, 3.02, 1.383, .5747], [12.5, .8618, .7222, 4.72, 1.1919, .6527],
  [18.5, .7562, .7825, 6.99, 1.0458, .7223], [27, .62, .8126, 10.21, .922, .7582], [38.3, .5043, .8434, 14.48, .8205, .7957],
  [54.3, .441, .8693, 20.53, .7305, .8279], [77, .4, .891, 29.11, .6502, .8553], [109, .375, .9092, 41.2, .595, .8757],
  [146, .35, .9222, 55.19, .5545, .8903], [187, .3295, .9319, 70.69, .5333, .8997], [239, .3065, .9403, 90.34, .5189, .9073],
  [305, .2835, .9477, 115.29, .5181, .9122], [390, .261, .9544, 147.42, .5176, .9171], [498, .248, .9602, 188.24, .5172, .9217],
  [635, .2327, .9653, 240.03, .5119, .9267]];
const SURFACE = 1.013, VAPEUR = .0627, amb = d => SURFACE + d / 10;

function inerte(g, pa) {
  const sec = pa - VAPEUR;
  if (!g.ccr) return [(1 - g.o2 - g.he) * sec, g.he * sec];
  const po2 = Math.min(sec, Math.max(g.sp, g.o2 * sec)), n2 = 1 - g.o2 - g.he;
  return [(sec - po2) * n2 / (n2 + g.he), (sec - po2) * g.he / (n2 + g.he)];
}

/* Rend le pire dépassement de plafond pendant la remontée (m), le pire GF en surface (%) et l'écart maximal de tension avec le moteur (bar). */
export function controler(r, gfBas, gfHaut) {
  const n = C.map(() => .79 * (SURFACE - VAPEUR)), h = C.map(() => 0), premier = r.plan.stops.length ? r.plan.stops[0].d : 0;
  let depassement = 0, ecart = 0;
  for (let i = 1; i < r.S.length; i++) {
    const p = r.S[i - 1], s = r.S[i], dt = s.t - p.t, [in2, ihe] = inerte(s.sg, (amb(p.d) + amb(s.d)) / 2);
    const gf = !premier ? gfHaut : s.d >= premier ? gfBas : gfHaut - (gfHaut - gfBas) * s.d / premier;
    C.forEach(([tn, an, bn, th, ah, bh], k) => {
      n[k] += (in2 - n[k]) * (1 - 2 ** (-dt / tn)); h[k] += (ihe - h[k]) * (1 - 2 ** (-dt / th));
      ecart = Math.max(ecart, Math.abs(n[k] - s.Tn[k]), Math.abs(h[k] - s.Th[k]));
      if (i <= r.endBottom) return;
      const P = n[k] + h[k], a = (an * n[k] + ah * h[k]) / P, b = (bn * n[k] + bh * h[k]) / P;
      depassement = Math.max(depassement, ((P - gf * a) / (gf / b - gf + 1) - amb(s.d)) * 10);
    });
  }
  const gfSurface = 100 * Math.max(...C.map(([, an, bn, , ah, bh], k) => {
    const P = n[k] + h[k], a = (an * n[k] + ah * h[k]) / P, b = (bn * n[k] + bh * h[k]) / P;
    return (P - SURFACE) / (a + SURFACE / b - SURFACE);
  }));
  return { depassement, gfSurface, ecart };
}
