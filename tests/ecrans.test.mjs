/* Contrôle des écrans dans un vrai navigateur, au format ordinateur et téléphone : tout s'ouvre, aucune erreur,
   aucune valeur absurde, et l'appli marche hors ligne comme après une mise à jour. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after, before } from 'node:test';
import { chromium } from 'playwright';
import { controler } from './controle.mjs';
import M from './moteur.mjs';
import { servir } from './serveur.mjs';

const SITE = join(import.meta.dirname, '..', 'site');
const ECRANS = { ordinateur: { viewport: { width: 1280, height: 900 } }, telephone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } };
let nav, serveur;
// Lettres dessinées comme sur la machine de GitHub, un peu plus larges : un texte trop juste échoue ici aussi, avant l'envoi.
before(async () => { nav = await chromium.launch({ args: ['--font-render-hinting=full'] }); serveur = await servir(SITE); });
after(async () => { await nav?.close(); await serveur?.fermer(); });

/* Hors ligne, une image du décor pas encore gardée manque sans gêner l'appli. */
const coupes = new WeakSet(), horsLigne = ctx => coupes.has(ctx), couper = async ctx => { coupes.add(ctx); await ctx.setOffline(true); };

/* Ouvre l'appli ; toute erreur du navigateur est retenue dans « erreurs ». */
async function ouvrir(options = {}, { hash = '', etat } = {}) {
  const ctx = await nav.newContext({ serviceWorkers: 'block', reducedMotion: 'reduce', ...options }), p = await ctx.newPage(), erreurs = [];
  p.setDefaultTimeout(10000);
  p.on('pageerror', e => erreurs.push('erreur : ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED/.test(m.text()) && !(horsLigne(ctx) && m.location().url.includes('/fond/'))) erreurs.push('console : ' + m.text()); });
  p.on('response', r => { if (r.status() >= 400) erreurs.push(r.status() + ' ' + r.url()); });
  if (etat) await ctx.addInitScript(e => { if (!localStorage.getItem('zhl16c-sim-v1')) localStorage.setItem('zhl16c-sim-v1', JSON.stringify(e)); }, etat);
  await p.goto(serveur.url + hash);
  await p.waitForSelector('#r-depth');
  return { ctx, p, erreurs };
}
/* Deux images d'affichage : l'appli recalcule à l'image suivante. */
const calme = p => p.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok)))));

/* Ce qui ne doit jamais se voir, quel que soit l'écran. */
async function saine(p, erreurs, ou) {
  await calme(p);
  const v = await p.evaluate(() => {
    const t = document.body.innerText, faux = t.match(/.{0,40}(\bNaN\b|\bundefined\b|\bnull\b|Infinity|\[object).{0,20}/);
    const svg = [...document.querySelectorAll('#bars, #prof')].find(s => !s.childElementCount || /NaN|undefined|Infinity/.test(s.innerHTML));
    const vide = [...document.querySelectorAll('.read .v, .read2 .v')].filter(e => !e.textContent.trim()).map(e => e.id);
    return { faux: faux && faux[0], svg: svg && svg.id, vide, large: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  assert.deepEqual({ ...v, erreurs }, { faux: null, svg: undefined, vide: [], large: 0, erreurs: [] }, ou);
}
const regler = (p, id, v) => p.locator('#' + id).evaluate((e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, String(v));
const lireEtat = p => p.evaluate(() => JSON.parse(localStorage.getItem('zhl16c-sim-v1')));
const paliersAffiches = p => p.locator('#stops .st').evaluateAll(l => l.map(e => e.dataset.d + '/' + parseInt(e.querySelector('.r').textContent, 10)).join(' '));

for (const [nom, options] of Object.entries(ECRANS)) {
  test(`${nom} : chaque écran s'ouvre`, async () => {
    const { ctx, p, erreurs } = await ouvrir(options);
    await saine(p, erreurs, 'ouverture');
    assert.equal(await p.locator('#coef tbody tr').count(), 16);

    // Vues, détail de chaque compartiment, instants de la plongée
    for (const vue of ['t', 'c']) {
      await p.click(`#mode [data-m=${vue}]`);
      for (const instant of [0, 60, 500, 900, 1000]) { await regler(p, 'cur', instant); await saine(p, erreurs, `vue ${vue}, instant ${instant}`); }
      await regler(p, 'cur', 700);
      for (let i = 0; i < 16; i++) {
        await p.locator(`#bars [data-i="${i}"]`).last().dispatchEvent('click');
        assert.match(await p.innerText('#detail'), new RegExp(`^${M.ZH[i].id} · `), 'détail du compartiment');
        await saine(p, erreurs, `vue ${vue}, compartiment ${i + 1}`);
      }
      assert.equal(await p.locator('#tapcue').isVisible(), false, 'seul « Quitter le détail » ferme la fiche');
      await p.click('#selquit');
      assert.equal(await p.locator('#selrow').isVisible(), false, 'détail quitté');
    }
    await p.click('#tapcue'); await p.click('#zoom'); await saine(p, erreurs, 'zoom'); await p.click('#zoom');

    // Règles de consommation, et chaque bulle de Tonton visible
    for (const regle of ['t', 's', 'rb']) {
      await p.click(`#meth [data-m=${regle}]`);
      const bulles = await p.locator('.ttq:visible').evaluateAll(l => l.map(b => b.dataset.tip));
      assert.ok(bulles.length >= 7, `${bulles.length} bulles`);
      for (const b of bulles) {
        const bouton = p.locator(`.ttq[data-tip="${b}"]`), cible = p.locator('#' + b), avant = await bouton.getAttribute('aria-expanded');
        await bouton.click(); assert.notEqual(await bouton.getAttribute('aria-expanded'), avant, `bulle ${b}`);
        if (avant === 'false') { assert.ok(await cible.isVisible(), `bulle ${b}`); assert.ok((await cible.innerText()).length > 40, `bulle ${b} vide`); }
        await saine(p, erreurs, `bulle ${b}`);
        await bouton.locator('xpath=../*[contains(concat(" ", @class, " "), " ttx ")]').click(); // le texte de la question agit comme la tête de Tonton
        assert.equal(await bouton.getAttribute('aria-expanded'), avant, `texte de la question, bulle ${b}`);
      }
      for (const c of await p.locator('.calcq').all()) { await c.click(); await saine(p, erreurs, 'Voir le calcul'); }
    }

    // Rubriques repliées, sigles, liens « ? » et retour
    for (const s of await p.locator('#comprendre details > summary').all()) { await s.click(); await saine(p, erreurs, 'rubrique ' + await s.innerText()); }
    await p.locator('.sig:visible').first().click(); assert.ok(await p.isVisible('#sigpop')); await saine(p, erreurs, 'sigle'); await p.keyboard.press('Escape');
    for (const q of await p.locator('.read .q:visible, .read2 .q:visible').all()) { await q.click(); await calme(p); await saine(p, erreurs, 'lien « ? »'); if (await p.isVisible('#backbtn')) await p.click('#backbtn'); }

    // « CCR » souligné dans le bouton : la définition s'ouvre sans changer de circuit, à la souris ou au doigt comme au clavier. « PpO₂ » : au-dessus de ses réglages, seulement en recycleur.
    const definition = async (sel, sens) => {
      const el = p.locator(sel), circuit = (await lireEtat(p)).circ;
      for (const ouvre of [() => el.click(), () => el.press('Enter'), () => el.press('Space')]) {
        await ouvre(); assert.match(await p.innerText('#sigpop'), sens); assert.equal((await lireEtat(p)).circ, circuit); await saine(p, erreurs, 'définition ' + sel); await p.keyboard.press('Escape'); assert.ok(!await p.isVisible('#sigpop'));
      }
    };
    await p.click('#circ [data-c=oc]'); assert.ok(!await p.isVisible('#spset'), 'réglages de PpO₂ cachés en circuit ouvert');
    await definition('#circ .sig[data-s="CCR"]', /recycleur à circuit fermé[^]*§ 7\.3/);
    await p.locator('#circ').evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await calme(p); const avant = (await p.locator('#circ').boundingBox()).y; await p.click('#circ [data-c=ccr]'); await calme(p); await p.waitForTimeout(200);
    const ecart = (await p.locator('#circ').boundingBox()).y - avant; assert.ok(Math.abs(ecart) < 2, `les boutons du circuit ont bougé de ${ecart} px`); assert.ok(await p.isVisible('#sph'));
    await definition('#spset .sig[data-s="PpO₂"]', /loi de Dalton[^]*§ 1\.4/);
    await p.click('#spset .ttq'); assert.match(await p.innerText('#tip-sp'), /visée[^]*respirez réellement/); await saine(p, erreurs, 'setpoint ou PpO₂'); await p.click('#spset .ttq');
    await definition('#r-gas-n .sig[data-s="setpoint"]', /visée[^]*respire réellement[^]*§ 7\.3/);
    await regler(p, 'sph', 1.2); await calme(p); assert.equal((await lireEtat(p)).sph, 1.2); assert.match(await p.innerText('#sph-o'), /1,2\sbar/); assert.match(await p.innerText('#gasinfo'), /boucle\s1,20/); await regler(p, 'sph', 1.3); await p.click('#circ [data-c=oc]');
    if (options.hasTouch) for (const cote of ['centre', 'gauche']) { // un doigt au milieu du bouton, ou tout près du sigle, choisit bien le recycleur
      const c = await p.locator('#circ [data-c=ccr]').boundingBox(), g = await p.locator('#circ .sig[data-s="CCR"]').boundingBox();
      await p.touchscreen.tap(cote === 'centre' ? c.x + c.width / 2 : g.x - 6, c.y + c.height / 2);
      assert.equal((await lireEtat(p)).circ, 'ccr', cote); assert.ok(!await p.isVisible('#sigpop')); await p.click('#circ [data-c=oc]');
    }

    // Comparaison
    await p.click('#cmpbtn'); await saine(p, erreurs, 'comparaison');
    await p.click('#bcirc [data-c=ccr]'); await saine(p, erreurs, 'comparaison CCR'); await p.click('#bcirc [data-c=oc]');
    await p.locator('#bgasB button').last().click(); await p.locator('#bdeco button').first().click();
    for (const k of ['eb', 'p1', 'out', 't']) { await p.click(`#cmpsync-b [data-k=${k}]`); await saine(p, erreurs, 'comparaison, ' + k); }
    assert.ok(await p.locator('#cmptab tbody tr').count() >= 10); await p.click('#cmpbtn');

    // Recycleur et bailout
    await p.click('#circ [data-c=ccr]'); await saine(p, erreurs, 'CCR');
    await p.locator('#bail').evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await calme(p);
    const haut = async () => { await calme(p); await p.waitForTimeout(200); return p.evaluate(() => [document.querySelector('#bail').getBoundingClientRect().top, ...['#circ', '#gas', '#bail'].map(s => document.querySelector(s).getBoundingClientRect().top + scrollY)]); };
    const boucle = await haut(); await p.click('#bail [data-b="1"]'); const secours = await haut(); assert.ok(boucle.every((y, i) => Math.abs(y - secours[i]) < 2), `le choix du bailout fait bouger la page : ${boucle} puis ${secours}`);
    assert.ok(await p.isVisible('#bo.bail #bgas') && await p.isVisible('#bo.bail #deco') && await p.isDisabled('#spd'), 'réglages du bailout regroupés'); await saine(p, erreurs, 'bailout');
    await p.click('#bail [data-b="0"]'); const retour = await haut(); assert.ok(boucle.every((y, i) => Math.abs(y - retour[i]) < 2), `le retour sur la boucle fait bouger la page : ${boucle} puis ${retour}`); assert.ok(await p.isHidden('#bgas') && await p.isEnabled('#spd')); await p.click('#bail [data-b="1"]'); await p.click('#circ [data-c=oc]');

    // Exercices
    await p.click('#exbtn');
    for (const niveau of ['r', 't']) {
      await p.click(`#exlvl [data-l=${niveau}]`); await saine(p, erreurs, 'exercice'); await p.click('#exchk');
      assert.match(await p.innerText('#exscore'), /Score\s:\s\d\s\/\s4/); await saine(p, erreurs, 'exercice corrigé'); await p.click('#exapp'); await saine(p, erreurs, 'exercice dans le simulateur');
    }
    await ctx.close();
  });
}

test('vitesse de remontée : le menu change le calcul, cite sa source, et les quatre barres n\'apparaissent que pour « Personnalisé »', async () => {
  const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone, { etat: { ...MES_REGLAGES, dep: 60, bot: 20, vdesc: 20 } });
  assert.equal(await p.inputValue('#asc'), 'buhlmann'); assert.equal(await p.locator('#asc-o').innerText(), '10 m/min'); assert.equal(await p.isVisible('#ascset'), false);
  const vus = new Set();
  for (const k of ['buhlmann', 'cmas', 'neuf', 'shearwater', 'suunto', 'descentx10', 'descentmk3', 'quad2', 'scubapro']) {
    await p.selectOption('#asc', k); await calme(p);
    assert.equal(await p.isVisible('#ascset'), false, k); assert.ok(await p.locator('#ascsrc a[href^=http]').count() >= 1, k); vus.add(await p.locator('#stops').innerText());
    await saine(p, erreurs, k);
  }
  assert.ok(vus.size >= 3, [...vus].join(' | '));
  await p.selectOption('#asc', 'perso'); await calme(p); assert.equal(await p.isVisible('#ascset'), true);
  await regler(p, 'va3', 3); await calme(p); await p.reload(); await calme(p);
  assert.equal(await p.inputValue('#asc'), 'perso'); assert.equal(await p.inputValue('#va3'), '3'); assert.equal(await p.locator('#va3-o').innerText(), '3 m/min');
  await saine(p, erreurs, 'perso'); await ctx.close();
  // Réglage abîmé : l'appli repart de valeurs sûres.
  const b = await ouvrir(ECRANS.telephone, { etat: { ...MES_REGLAGES, asc: 'inconnu', va: [0, 'x'] } });
  assert.equal(await b.p.inputValue('#asc'), 'buhlmann'); await saine(b.p, b.erreurs, 'réglage abîmé'); await b.ctx.close();
});

test('vitesse de remontée : un palier à 10 m/min et aucun ici, ou l\'inverse, est expliqué avec les chiffres du moteur', async () => {
  const air = { name: 'Air', o2: .21, he: 0 }, base = { ...MES_REGLAGES, o2: .21, he: 0, deco: [], vdesc: 20, circ: 'oc' };
  for (const [etat, montre] of [[{ dep: 30, bot: 15, lo: 85, hi: 85, asc: 'quad2' }, 1], [{ dep: 60, bot: 2, lo: 20, hi: 80, asc: 'scubapro' }, 1], [{ dep: 30, bot: 15, lo: 85, hi: 85, asc: 'buhlmann' }, 0], [{ dep: 30, bot: 15, lo: 85, hi: 85, asc: 'shearwater' }, 0], [{ dep: 40, bot: 25, lo: 85, hi: 85, asc: 'quad2' }, 0]]) {
    const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone, { etat: { ...base, ...etat } }), ou = JSON.stringify(etat);
    assert.equal(await p.isVisible('#ecartline'), !!montre, ou);
    if (montre) {
      await p.click('[data-tip=tip-ecart]'); const t = (await p.locator('#tip-ecart').innerText()).replace(/\u00a0/g, ' ');
      for (const asc of ['buhlmann', etat.asc]) {
        const e = M.simulate(etat.dep, etat.bot, 9.99, 9.99, air, [], { vdesc: 20, va: M.VITESSES[asc] }).S.at(-1); assert.ok(t.includes(`: ${Math.round(e.surfMax)} % (`), ou + asc + t);
      }
      await p.selectOption('#asc', 'buhlmann'); await calme(p); assert.equal(await p.isVisible('#tip-ecart'), false, ou);
    }
    await saine(p, erreurs, ou); await ctx.close();
  }
});

test('GF Low bas : la question apparaît quand il faut, avec les chiffres du moteur et le lien vers l\'encart Pyle', async () => {
  const base = { ...MES_REGLAGES, o2: .21, he: 0, deco: [], vdesc: 20, circ: 'oc', asc: 'buhlmann' };
  for (const [etat, attendu] of [[{ dep: 40, bot: 20, lo: 30, hi: 85 }, 'plus'], [{ dep: 30, bot: 25, lo: 75, hi: 85 }, 'pareil'], [{ dep: 18, bot: 20, lo: 30, hi: 85 }, 'aucun'], [{ dep: 40, bot: 20, lo: 85, hi: 85 }, ''], [{ dep: 60, bot: 20, lo: 30, hi: 70, o2: .18, he: .45 }, 'plus'], [{ dep: 60, bot: 20, lo: 20, hi: 80, o2: .18, he: .45 }, 'plus']]) {
    const e = { ...base, ...etat }, ou = JSON.stringify(etat), { ctx, p, erreurs } = await ouvrir(ECRANS.telephone, { etat: e });
    assert.equal(await p.isVisible('#gflline'), !!attendu, ou);
    if (attendu) {
      const plan = lo => M.simulate(e.dep, e.bot, lo / 100, e.hi / 100, { name: 'x', o2: e.o2, he: e.he }, [], { vdesc: 20, va: M.VITESSES.buhlmann }).plan, a = plan(e.hi), b = plan(e.lo), txt = async s => (await p.locator(s).innerText()).replace(/\u00a0/g, ' ');
      const q = await txt('#gflline'); assert.equal(q.includes(`premier palier à ${b.first} m au lieu de ${a.first} m`), attendu === 'plus', ou + q);
      await p.click('[data-tip=tip-gfl]'); const t = await txt('#tip-gfl');
      if (attendu === 'plus') { const m = x => x.stops.reduce((s, y) => s + y.m, 0) + ' min'; assert.ok(t.includes(`Durée des paliers : ${m(b)}, contre ${m(a)}`), ou + t); }
      assert.equal(t.includes('reste à'), attendu === 'pareil', ou); assert.equal(t.includes('ne change rien'), attendu === 'aucun', ou);
      assert.equal(t.includes('sous ce repère'), e.he > 0 && e.lo < 30, ou);
      assert.ok(await p.locator('#tip-gfl a[href$="comprendre-la-decompression.pdf#page=64"]').isVisible());
      for (const id of ['src-pyle', 'src-baker-gf', 'src-nedu']) { // le lien mène à la liste des sources, et c'est elle qui mène au document
        await p.click(`#tip-gfl a[data-open="${id}"]`); await calme(p);
        assert.ok(await p.locator('#' + id).evaluate(x => { const r = x.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; }), id + ' visible');
        assert.match(await p.locator(`#${id} a`).getAttribute('href'), /^https:/); await p.evaluate(() => { document.getElementById('x-src').open = false; });
      }
      await p.click('#gfp button[data-l="85"]'); await calme(p); assert.equal(await p.isVisible('#tip-gfl') || await p.isVisible('#gflline'), false, ou);
    }
    await saine(p, erreurs, ou); await ctx.close();
  }
});

test('remontée trop rapide : alerte au bon seuil, essai à 18 m/min puis retour aux vitesses d\'avant', async () => {
  const base = { ...MES_REGLAGES, o2: .21, he: 0, deco: [], circ: 'oc', dep: 30, bot: 10, lo: 85, hi: 85, asc: 'perso', vb: 24, pb: 230 };
  for (const [etat, attendu] of [[{ va: [20, 15, 14, 14] }, /plutôt rapide : 14/], [{ va: [20, 15, 15, 15] }, /trop rapide : 15.*CMAS/s], [{ va: [18, 18, 18, 18], dep: 60, bot: 25, lo: 30 }, /trop rapide : 18.*CMAS juge/s], [{ va: [20, 15, 16, 16] }, /trop rapide : 16.*FFESSM/s], [{ va: [20, 15, 10, 16], dep: 30 }, /trop rapide : 16/], [{ va: [20, 15, 12, 12] }, null],
    [{ va: [30, 15, 10, 5], dep: 60 }, /en profondeur : 30/],
    // Les deux alertes ensemble ; un court ralenti n'efface pas une remontée rapide ; un bref excès ne suffit pas.
    [{ va: [30, 30, 13, 9], dep: 45 }, /en profondeur : 30[^]*plutôt rapide : 13/], [{ va: [20, 15, 30, 15], dep: 19 }, /trop rapide : 27,3 m\/min en moyenne sur 10 m[^]*FFESSM/], [{ va: [20, 15, 10, 5], dep: 19 }, null], [{ asc: 'quad2', dep: 60 }, null], [{ asc: 'scubapro', dep: 60 }, null], [{ asc: 'scubapro' }, null], [{ asc: 'buhlmann' }, null]]) {
    const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone, { etat: { ...base, ...etat } }), ou = JSON.stringify(etat);
    assert.equal(await p.isVisible('#tropbox'), !!attendu, ou); if (attendu) assert.match((await p.innerText('#trop')).replace(/\u00a0/g, ' '), attendu, ou);
    assert.ok(await p.locator('.addvid:visible').count() <= 1, ou); await saine(p, erreurs, ou); await ctx.close();
  }
  const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone, { etat: { ...base, asc: 'cmas', va: [9, 8, 7, 6] } });
  await p.click('[data-tip=tip-vite]'); assert.match((await p.innerText('#vite-calc')).replace(/\u00a0/g, ' '), /SurfGF de \d+ % à l'arrivée à 10 m\/min, et de \d+ % à 18 m\/min/);
  await p.click('#vtest'); await calme(p); assert.equal(await p.inputValue('#asc'), 'perso'); assert.ok(await p.isVisible('#tropbox')); await saine(p, erreurs, 'essai');
  await p.reload(); await calme(p); await p.click('#vtest'); await calme(p);
  const st = await lireEtat(p); assert.deepEqual([st.asc, st.va, st.vtest], ['cmas', [9, 8, 7, 6], undefined]); assert.equal(await p.isVisible('#tropbox'), false);
  await p.click('#vtest'); await regler(p, 'va3', 6); await calme(p); assert.match(await p.innerText('#vtest'), /^Essayer/); await saine(p, erreurs, 'retour'); await ctx.close();
});

test('80 réglages au hasard : rien d\'absurde à l\'écran, et le plan affiché est celui du moteur', async () => {
  // Ce test vérifie des calculs, pas des appuis (testés ailleurs) : 340 appuis simulés de suite, un seul perdu par le navigateur l'a fait échouer sur GitHub le 25/12/2026.
  const presser = e => { if (!e.offsetHeight) throw new Error('bouton invisible'); e.click(); };
  let graine = 12345; const alea = () => (graine = graine * 1103515245 + 12345 & 0x7fffffff) / 0x7fffffff, choix = l => l[Math.floor(alea() * l.length)];
  const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone), DECO = { EAN50: 50, EAN80: 80, O2: 100 };
  let verifies = 0, avecPaliers = 0;
  for (let k = 0; k < 80; k++) {
    await p.locator(`#circ [data-c=${alea() < .25 ? 'ccr' : 'oc'}]`).evaluate(presser);
    if (await p.isVisible('#bail')) await p.locator('#bail button').nth(alea() < .5 ? 0 : 1).evaluate(presser);
    await p.locator('#gas button').nth(Math.floor(alea() * 7)).evaluate(presser);
    if (await p.isVisible('#deco')) await p.locator('#deco button').nth(Math.floor(alea() * 3)).evaluate(presser);
    await regler(p, 'dep', 10 + Math.floor(alea() * 91)); await regler(p, 'bot', choix([5, 5, 10, 15, 20, 30])); await regler(p, 'vdesc', choix([5, 10, 20, 30]));
    const asc = choix(['buhlmann', 'cmas', 'neuf', 'shearwater', 'suunto', 'descentx10', 'descentmk3', 'quad2', 'scubapro', 'perso']); await p.selectOption('#asc', asc);
    if (asc === 'perso') for (const i of [0, 1, 2, 3]) await regler(p, 'va' + i, choix([3, 6, 9, 15, 30]));
    if (alea() < .5) { const b = p.locator('#gfp button'); await b.nth(Math.floor(alea() * await b.count())).evaluate(presser); }
    else { await regler(p, 'gfl', choix([10, 20, 40, 60, 100])); await regler(p, 'gfh', choix([30, 70, 85, 100])); }
    if (await p.isVisible('#meth')) await p.locator('#meth button').nth(Math.floor(alea() * 3)).evaluate(presser);
    await calme(p); await regler(p, 'cur', Math.floor(alea() * 1001));
    const st = await lireEtat(p), ou = JSON.stringify(st);
    await saine(p, erreurs, ou);
    if (st.circ !== 'oc') continue;
    const deco = Object.entries(DECO).filter(([n]) => st.deco.includes(n)).map(([name, o]) => ({ name, o2: o / 100, he: 0, sw: M.switchDepth(o / 100) }));
    const r = M.simulate(st.dep, st.bot, st.lo / 100, st.hi / 100, { name: 'fond', o2: st.o2, he: st.he }, deco, { vdesc: st.vdesc, va: st.asc === 'perso' ? { bandes: [[50, st.va[0]], [30, st.va[1]], [10, st.va[2]], [0, st.va[3]]] } : M.VITESSES[st.asc] });
    assert.equal(await paliersAffiches(p), r.plan.stops.map(s => s.d + '/' + s.m).join(' '), ou); verifies++; if (r.plan.stops.length) avecPaliers++;
  }
  assert.ok(verifies > 40 && avecPaliers > 25, `${verifies} plans comparés, dont ${avecPaliers} avec paliers`);
  await ctx.close();
});

test('« Plouf ! » joue la plongée jusqu\'à la surface', async () => {
  const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone);
  await p.click('#play'); await p.waitForFunction(() => document.getElementById('cur').value === '1000', null, { timeout: 60000 });
  assert.match(await p.innerText('#play'), /Plouf/); assert.equal(await p.innerText('#r-depth'), '0,0 m'); await saine(p, erreurs, 'fin de lecture'); await ctx.close();
});

for (const [nom, options] of Object.entries(ECRANS)) test(`${nom} : pendant « Plouf ! », rien ne bouge à l'écran, fiche ouverte comprise`, async () => {
  const base = { ...MES_REGLAGES, deco: [], o2: .21, he: 0, circ: 'oc', vit: 1, sel: 4 };
  await Promise.all([{ dep: 61, bot: 22, lo: 85, hi: 85 }, { dep: 40, bot: 20, lo: 30, hi: 85 }, { dep: 70, bot: 20, o2: .18, he: .45, deco: ['EAN50'] }, { dep: 60, bot: 20, circ: 'ccr', bail: 1, o2: .18, he: .45 }].map(async etat => {
    const { ctx, p, erreurs } = await ouvrir(options, { etat: { ...base, ...etat } });
    await p.click(`#detail .chif[data-cl=${{ 61: 'm', 40: 't', 70: 'lim', 60: 'pi' }[etat.dep]}] >> nth=0`); await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    // La lecture est avancée pas à pas, sans attendre l'horloge.
    const bouge = await p.evaluate(() => {
      let pas; window.setInterval = f => { pas = f; return -1; };
      const cur = document.getElementById('cur'), play = document.getElementById('play'), vus = {}; play.click();
      for (let n = 0; +cur.value < 1000 && n < 600; n++) {
        if (!document.getElementById('stopdlg').hidden) document.getElementById('stopdlg-go').click(); else if (!/Pause/.test(play.textContent)) play.click();
        pas(); if (document.querySelector('.autopause')) continue;
        document.querySelectorAll('.read>div, .read2>div, .read .gab, .read2 .gab, .read .q, .player, #bars, #prof, #detail, #detail>*, #detail dl>div, .un li, .un .hist, .stopbox>*, #detail .ttx, #detail .tt-say').forEach((e, i) => {
          const r = e.getBoundingClientRect(); (vus[i] = vus[i] || new Set()).add([e.className.split?.(' ')[0], r.left, r.top + scrollY, r.width, r.height].map(x => typeof x === 'number' ? Math.round(x) : x === 'sb-vide' ? '' : x).join(' '));
        });
      }
      return { fin: cur.value, mobiles: Object.values(vus).filter(v => v.size > 1).map(v => [...v].slice(0, 3)) };
    });
    assert.deepEqual(bouge, { fin: '1000', mobiles: [] }, JSON.stringify(etat)); await saine(p, erreurs, 'lecture'); await ctx.close();
  }));
});

for (const [nom, options] of Object.entries(ECRANS)) test(`${nom} : la ligne « Plouf ! » reste en haut devant les graphiques et la fiche, puis s'efface`, async () => {
  const { ctx, p, erreurs } = await ouvrir(options, { etat: { ...MES_REGLAGES, dep: 33, bot: 33, deco: [], o2: .21, he: 0, circ: 'oc', sel: 4 } });
  const voir = async (id, marge) => { await p.evaluate(([i, m]) => scrollTo(0, document.getElementById(i).getBoundingClientRect().top + scrollY - m), [id, marge]); await calme(p); return p.evaluate(() => { const l = document.getElementById('lect'), r = l.getBoundingClientRect(); return { haut: Math.round(r.top), h: r.height, colle: l.classList.contains('colle'), page: document.documentElement.scrollHeight, places: [...l.querySelectorAll('#play, #cur, .ici')].map(e => { const q = e.getBoundingClientRect(); return [q.left, q.top - r.top, q.width].map(Math.round).join(' '); }) }; }); };
  const avant = await voir('lect', 200), fiche = await voir('detail', 200);
  assert.deepEqual([avant.haut, avant.colle, fiche.haut, fiche.colle], [200, false, 0, true]);
  assert.deepEqual([fiche.h, fiche.places, fiche.page], [avant.h, avant.places, avant.page], 'rien ne change de place quand la ligne se colle');
  const lire = () => p.evaluate(() => [document.getElementById('p-temps').textContent, document.getElementById('p-prof').textContent, document.querySelector('#detail dl').innerText]), un = await lire();
  await p.locator('#cur').focus(); for (let i = 0; i < 150; i++) await p.keyboard.press('ArrowRight'); await calme(p);
  const deux = await lire(); assert.ok(un.every((x, i) => i === 1 || x !== deux[i]), 'les flèches du clavier déplacent le plongeur'); assert.match(deux[0] + deux[1], /^\d+ min[\d,]+ m$/);
  assert.ok((await voir('dep', 10)).haut <= -60, 'la ligne ne suit pas jusqu\'aux réglages');
  await saine(p, erreurs, 'ligne en haut'); await ctx.close();
});

test('gaz dangereux : alerte affichée et lecture interrompue', async () => {
  const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone);
  await regler(p, 'dep', 70); await calme(p);
  assert.match(await p.innerText('#moddead'), /DANGER DE MORT/); assert.ok(await p.isVisible('#planwarn'));
  await p.click('#play'); await p.waitForSelector('#stopdlg:not([hidden])', { timeout: 30000 }); await saine(p, erreurs, 'arrêt');
  await p.click('#stopdlg-go'); await calme(p); assert.ok(!await p.isVisible('#stopdlg')); await p.click('#play'); await saine(p, erreurs, 'reprise'); await ctx.close();
});

test('bailout trop riche, gaz de déco sans effet, palier sans fin : l\'appli le dit', async () => {
  const base = { ...MES_REGLAGES, deco: [], o2: .21, he: 0, lo: 85, hi: 85, bot: 10, circ: 'oc', bail: 0 }, ccr = { circ: 'ccr', bail: 1, bo2: .36, bhe: 0, sph: 1.3, spl: .7, spsw: 10 };
  await Promise.all([
    [{ ...ccr, dep: 34 }, { plan: null, deco: null }], [{ ...ccr, dep: 35 }, { plan: /PpO₂ dépasse 1,6 bar/, deco: null, mort: /1,6[23] bar/ }],
    [{ dep: 22, deco: ['EAN50'] }, { plan: null, deco: null }], [{ dep: 21, deco: ['EAN50', 'O2'] }, { plan: null, deco: /^EAN50 : sans effet ici.*en arrivant à 21 m, et votre fond est à 21 m\.$/ }],
    [{ dep: 40, bot: 60, o2: .1, he: .7, lo: 30, hi: 30 }, { plan: /Calcul interrompu, ce plan n'est pas valable/, deco: null }]
  ].map(async ([etat, veut]) => {
    const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone, { etat: { ...base, ...etat } }), ou = JSON.stringify(etat), lire = async id => await p.isVisible(id) ? (await p.innerText(id)).replace(/\u00a0/g, ' ') : null;
    const plan = await lire('#planwarn'), deco = await lire('#deco-n');
    if (veut.plan) assert.match(plan ?? '', veut.plan, ou); else assert.equal(plan, null, ou);
    if (veut.deco) assert.match(deco ?? '', veut.deco, ou); else assert.equal(deco, null, ou);
    if (veut.mort) { assert.match(await lire('#oxdead') ?? '', veut.mort, ou); await p.click('#play'); await p.waitForSelector('#stopdlg:not([hidden])', { timeout: 30000 }); }
    await saine(p, erreurs, ou); await ctx.close();
  }));
});

test('fiche du compartiment : chaque case affichée est expliquée, et la deuxième annoncée tant qu\'elle est absente', async () => {
  const { ctx, p, erreurs } = await ouvrir({}, { etat: { dep: 60, bot: 7, lo: 85, hi: 85 } });
  await p.locator('#bars [data-i="0"]').last().dispatchEvent('click');
  for (const b of ['stopwhy', 'tip-inst']) await p.click(`.ttq[data-tip="${b}"]`);
  const vus = new Set(), annonces = [];
  for (let i = 0; i <= 1000; i += 20) {
    await regler(p, 'cur', i); await calme(p);
    const { cases, texte } = await p.evaluate(() => ({ cases: [...document.querySelectorAll('.stopbox .sb-k')].map(e => e.textContent), texte: ['stopwhy', 'tip-inst'].map(x => document.getElementById(x).innerText).join(' ') + document.querySelector('.sb-up').innerText }));
    vus.add(cases.length);
    const cites = [...texte.matchAll(/«\u00a0([^»]+)\u00a0»/g)].map(m => m[1]);
    assert.deepEqual(cites.filter(c => !cases.includes(c)), [], `instant ${i}`);
    assert.equal(cites.length, cases.length, `instant ${i} : chaque case affichée est expliquée`);
    assert.doesNotMatch(texte, cases.length === 1 ? /[Cc]ase\sB|en\s[AB]\b/ : /deuxième case/, `instant ${i}`);
    // Chaque case a son repère, et la phrase, le titre et les deux bulles nomment les deux cases quand elles sont là.
    const marques = await p.evaluate(() => ['.stopbox .sb-t', '.sb-up', '.stopbox+.ttline .ttx', '#stopwhy', '#stopwhy+.ttline .ttx', '#tip-inst'].map(q => [...new Set([...document.querySelectorAll(q + ' .rep')].map(e => e.textContent))].sort().join('')));
    if (cases.length === 2) assert.deepEqual(marques, Array(6).fill('AB'), `instant ${i} : repères`); else assert.ok(marques[0] === 'A' && marques.slice(1, 5).every(x => !x), `instant ${i} : ${marques}`);
    annonces.push([cases.length, /apparaîtra plus tard/.test(texte), /peut apparaître, mais plus/.test(texte)]);
  }
  const der = annonces.findLastIndex(a => a[0] === 2);
  annonces.forEach(([n, oui, plus], i) => assert.deepEqual([oui, plus], n === 2 ? [false, false] : [i < der, i > der], `annonce ${i}`));
  assert.deepEqual([...vus].sort(), [1, 2]); await saine(p, erreurs, 'fiche'); await ctx.close();
});

test('fiche : le sens des échanges suit chaque gaz, et le texte ne se contredit pas', async () => {
  const sens = new Set(), cas = new Set(), nb = x => +x.replace(',', '.').replace('−', '-');
  await Promise.all([[{ dep: 60, bot: 20, o2: .18, he: .45, deco: ['EAN50', 'O2'], lo: 50, hi: 80 }, [0, 4, 9]], [{ dep: 50, bot: 15, o2: .21, he: 0, circ: 'ccr', bail: 1, bo2: .18, bhe: .45, sph: 1.3, spl: .7, spsw: 10, deco: [] }, [0, 5]], [{ dep: 40, bot: 25, o2: .21, he: 0, deco: [] }, [0, 8, 15]]].flatMap(([etat, tissus]) => tissus.map(async i => {
    const { ctx, p, erreurs } = await ouvrir({}, { etat: { ...MES_REGLAGES, circ: 'oc', bail: 0, cur: 0, ...etat } });
    await p.locator(`#bars [data-i="${i}"]`).last().dispatchEvent('click'); await calme(p);
    const lus = await p.evaluate(async () => { const c = document.getElementById('cur'), l = []; for (let v = 0; v <= 1000; v += 8) { c.value = v; c.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok)))); l.push([document.querySelector('.ftete').innerText, document.querySelector('.expl').innerText, [...document.querySelectorAll('#detail dl > div')].map(e => e.innerText).join(' ; ')].map(x => x.replace(/\s+/g, ' '))); } return l; });
    for (const [tete, mot, val] of lus) {
      const ou = `${etat.dep} m, compartiment ${i} : ${tete} | ${mot}`, dit = mot.match(/^Le tissu C\d+b? (?:est )?(se charge|désature|stable|à l'équilibre)\s:/)?.[1]; assert.ok(dit && tete.includes(dit) && mot.startsWith('Le tissu ' + tete.split(' ')[0] + ' '), ou); sens.add(dit);
      const e = ['azote', 'hélium'].map(g => mot.match(new RegExp(`L'${g} .*?(?:écart de ([+−][\\d,]+) bar\\))?, avec une période de ([\\d,]+) min`)));
      if (e[0]) {
        const v = e.reduce((s, m) => s + (m[1] ? nb(m[1]) : 0) / nb(m[2]), 0);
        if (Math.abs(v) > .004) assert.equal(dit, v > 0 ? 'se charge' : 'désature', ou);
        if (/sens inverse/.test(mot)) cas.add((/l'azote l'emporte/.test(mot) ? 'azote ' : 'hélium ') + dit);
      }
      if (dit === "à l'équilibre") assert.ok(!/entre|sort|Il (se charge|désature)/.test(mot), ou);
      assert.ok(!/[−-]0,00 bar/.test(mot), ou); assert.equal(/GF99 négatif/.test(mot), /GF99 −/.test(val), ou);
    }
    await saine(p, erreurs, JSON.stringify(etat)); await ctx.close();
  })));
  if (process.env.VOIR) console.log([...sens], [...cas]);
  assert.ok(['se charge', 'désature', "à l'équilibre"].every(x => sens.has(x)), [...sens].join()); assert.ok(cas.size >= 2, [...cas].join());
});

test('liens du support PDF : la bonne rubrique s\'ouvre', async () => {
  for (const id of ['x-m', 'x-gf', 'x-o2', 'coef', 'ex', 'cmp', 'cons-t', 'reglages']) {
    const { ctx, p, erreurs } = await ouvrir({}, { hash: '#' + id });
    await p.waitForFunction(i => { const r = document.getElementById(i).getBoundingClientRect(); return r.height > 0 && r.top > -50 && r.top < innerHeight; }, id);
    await p.waitForTimeout(800); await saine(p, erreurs, id); await ctx.close();
  }
});

test('les réglages enregistrés sont retrouvés à la réouverture', async () => {
  const { ctx, p, erreurs } = await ouvrir({}, { etat: { dep: 42, bot: 22, lo: 40, hi: 80, deco: ['EAN50'] } });
  assert.equal(await p.innerText('#dep-o'), '42 m'); await regler(p, 'dep', 37); await calme(p); await p.reload(); await calme(p);
  assert.equal(await p.innerText('#dep-o'), '37 m'); assert.equal(await p.innerText('#gfl-o'), '40 %'); await saine(p, erreurs, 'réouverture'); await ctx.close();
});

test('hors ligne, puis mise à jour : jamais un mélange de deux versions', async () => {
  const v2 = mkdtempSync(join(tmpdir(), 'atelier-'));
  try {
    cpSync(SITE, v2, { recursive: true });
    const remplace = (f, a, b) => { const t = readFileSync(join(v2, f), 'utf8'); assert.ok(t.includes(a)); writeFileSync(join(v2, f), t.replace(a, b)); };
    remplace('index.html', '<title>', '<title>V2 '); remplace('sw.js', "const VERSION = '", "const VERSION = 'v2-"); remplace('fonts/fonts.css', '', '/* V2 */');
    const { ctx, p, erreurs } = await ouvrir({ serviceWorkers: 'allow' });
    const cache = async v => {
      const pret = () => p.evaluate(async x => { const c = await caches.keys(); return c.filter(n => !['support', 'fond'].includes(n)).length === 1 && c.some(n => n.startsWith(x)) && !!navigator.serviceWorker.controller; }, v);
      for (const fin = Date.now() + 30000; !await pret();) { assert.ok(Date.now() < fin, `cache ${v} absent`); await p.waitForTimeout(100); }
    };
    const police = () => p.evaluate(async () => (await (await fetch('fonts/fonts.css')).text()).startsWith('/* V2'));
    await cache('zhl16c-');
    const support = () => p.evaluate(async () => (await (await fetch('comprendre-la-decompression.pdf')).blob()).size);
    const demandes = () => serveur.vus.filter(u => u.endsWith('.pdf')).length;
    assert.equal(demandes(), 0, 'le support ne se télécharge pas tout seul');
    assert.ok(await support() > 1e6); await p.waitForFunction(async () => (await (await caches.open('support')).keys()).length === 1);
    await support(); assert.equal(demandes(), 1, 'rouvert : pas de second téléchargement');
    await couper(ctx); await p.reload(); await saine(p, erreurs, 'hors ligne');
    assert.equal(await p.locator('#bars [data-i]').count() >= 16, true);
    assert.ok(await support() > 1e6, 'support PDF hors ligne');
    assert.equal(await police(), false);

    serveur.dossier = v2; await ctx.setOffline(false); await p.reload();
    assert.match(await p.title(), /^V2 /, 'la nouvelle version s\'affiche dès l\'ouverture');
    await cache('v2-'); assert.ok(await support() > 1e6); assert.equal(demandes(), 1, 'appli mise à jour, support inchangé : pas de téléchargement');
    writeFileSync(join(v2, 'comprendre-la-decompression.pdf'), 'nouveau support'); remplace('support.json', JSON.parse(readFileSync(join(SITE, 'support.json'), 'utf8')).sha256, createHash('sha256').update('nouveau support').digest('hex'));
    assert.equal(await support(), 15, 'support changé : le nouveau'); await p.waitForFunction(async () => (await (await caches.open('support')).keys()).length === 1);
    await couper(ctx); await p.reload(); assert.equal(await support(), 15);
    assert.match(await p.title(), /^V2 /); assert.equal(await police(), true); await saine(p, erreurs, 'hors ligne après mise à jour'); await ctx.close();
  } finally { serveur.dossier = SITE; rmSync(v2, { recursive: true, force: true }); }
});

test('décor : un téléphone ne charge que la surface, un grand écran retrouve toutes les images hors ligne', async () => {
  const demandees = () => new Set(serveur.vus.filter(u => u.startsWith('/fond/')).map(u => u.slice(6, -5)));
  for (const page of ['', 'videos/']) {
    serveur.vus.length = 0;
    const ctx = await nav.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
    await p.goto(serveur.url + page, { waitUntil: 'networkidle' });
    await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(500);
    assert.deepEqual([...demandees()].filter(f => !['mer', 'mer-devant', 'nuage', 'nuage-gauche', 'nuage-droite', 'semi-rigide', 'soleil'].includes(f)), [], 'téléphone, /' + page);
    await ctx.close();
  }
  const { ctx, p } = await ouvrir({ serviceWorkers: 'allow', viewport: { width: 1920, height: 1080 } });
  const total = readdirSync(join(SITE, 'fond')).length;
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  await p.reload();
  const gardees = () => p.evaluate(async () => (await (await caches.open('fond')).keys()).length);
  for (const fin = Date.now() + 20000; await gardees() < total && Date.now() < fin;) await p.waitForTimeout(200);
  assert.equal(await gardees(), total, 'images gardées');
  await couper(ctx); await p.reload();
  for (const i of await p.locator('.decor img').all()) { await i.evaluate(e => e.scrollIntoView({ behavior: 'instant', block: 'center' })); await p.waitForTimeout(40); }
  const manquantes = () => p.evaluate(() => [...document.querySelectorAll('.decor img,.sky img,.boat img')].filter(i => !i.complete || !i.naturalWidth).map(i => i.src));
  for (const fin = Date.now() + 15000; (await manquantes()).length && Date.now() < fin;) await p.waitForTimeout(200);
  assert.deepEqual(await manquantes(), []);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 1920);
  await ctx.close();
});

/* Paliers attendus du réglage A, puis du réglage B, à chaque étape du parcours. */
const PARCOURS = [['', null], ['6/1 3/8', null], ['9/1 6/5 3/12', '18/1 15/1 12/1 9/2 6/5 3/12'], ['6/1 3/8', '3/2'], ['9/1 6/5 3/12', null],
  ['12/2 9/5 6/10 3/25', '12/1 9/4 6/6 3/14'], ['6/2 3/5', null], ['24/1 21/1 18/2 15/2 12/3 9/5 6/10 3/19', '27/1 24/1 21/1 18/2 15/2 12/3 9/6 6/9 3/19'],
  ['27/1 24/1 21/1 18/2 15/2 12/3 9/6 6/9 3/19', '24/1 21/1 18/2 15/3 12/3 9/5 6/7 3/13']];
const planDe = s => {
  const gf = [s.lo / 100, s.hi / 100], boucle = sp => ({ name: 'CCR', ccr: true, sp, o2: s.o2, he: s.he });
  const deco = s.deco.map(name => ({ name, o2: .5, he: 0, sw: 21 }));
  const r = s.circ === 'ccr' ? M.simulate(s.dep, s.bot, ...gf, boucle(s.sph), [], { vdesc: s.vdesc, desc: { gas: boucle(s.spl), sw: s.spsw } })
    : M.simulate(s.dep, s.bot, ...gf, { name: 'fond', o2: s.o2, he: s.he }, deco, { vdesc: s.vdesc });
  const c = controler(r, ...gf); assert.ok(c.depassement <= .03 && c.gfSurface <= s.hi + .2 && c.ecart <= .002, JSON.stringify(c));
  return r.plan.stops.map(x => x.d + '/' + x.m).join(' ');
};
const MES_REGLAGES = { dep: 42, bot: 22, lo: 40, hi: 80, deco: ['EAN50'], vb: 18, meth: 't', sacb: 17 };

for (const [nom, options] of Object.entries(ECRANS)) {
  test(`${nom} : parcours, les 9 étapes par leur lien direct`, async () => {
    const { ctx, p, erreurs } = await ouvrir(options, { etat: MES_REGLAGES });
    for (const [i, [planA, planB]] of PARCOURS.entries()) {
      const n = i + 1, ou = `étape ${n}`;
      await p.goto(serveur.url + '#parcours-' + n); await p.waitForFunction(k => document.querySelector('.parc-nav [aria-current]')?.dataset.n === k, String(n));
      const st = await lireEtat(p);
      assert.equal(await paliersAffiches(p), planA, ou); assert.equal(planDe(st), planA, ou);
      assert.equal(st.cmp === 1, planB !== null, ou); if (planB !== null) assert.equal(planDe({ ...st, ...st.B }), planB, ou + ', B');
      assert.ok(await p.isVisible('text=Exemple à comprendre, pas une plongée à faire.'), ou); assert.ok(!await p.isVisible('#parc-rep'), ou);
      assert.match(await p.locator('.parc-lire a').first().getAttribute('href'), /#nameddest=section\.\d\.\d$/, ou + ', support avant la question');
      assert.ok(!await p.isVisible('#moddead') && !await p.isVisible('#planwarn'), ou + ' : aucun danger de mort');
      await saine(p, erreurs, ou);
      await p.locator('.parc-rep button').nth(n % 3).click(); await p.click('[data-p=fin]'); await calme(p);
      assert.equal(await p.locator('.parc-rep .juste').count(), 1, ou);
      const texte = await p.innerText('#parc-exp'); assert.equal(texte.split(/[.?!](?:\s|$)/).filter(Boolean).length, 2, `${ou}, deux phrases : ${texte}`);
      assert.match(await p.locator('#parc-rep .refs a').first().getAttribute('href'), /#nameddest=section\.\d\.\d$/);
      await saine(p, erreurs, ou + ', explication');
      await p.click('[data-p=voir]'); await calme(p); await saine(p, erreurs, ou + ', voir');
    }
    assert.equal(await p.locator('.parc-nav .vu').count(), 9);
    await p.click('[data-p=quit]'); await calme(p); const st = await lireEtat(p);
    for (const [k, v] of Object.entries(MES_REGLAGES)) assert.deepEqual(st[k], v, 'réglage retrouvé : ' + k);
    assert.equal(st.cmp, 0); assert.ok(!await p.isVisible('#parcours')); await saine(p, erreurs, 'sortie du parcours');
    await p.reload(); await calme(p); await p.waitForTimeout(500); assert.ok(!await p.isVisible('#parcours'), 'le parcours ne revient pas'); await ctx.close();
  });
}

test('parcours : « Plouf ! », réglage modifié, réouverture', async () => {
  const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone, { etat: MES_REGLAGES });
  await p.click('#parcbtn'); await p.locator('.parc-rep button').first().click(); await p.click('[data-p=play]');
  await p.waitForSelector('#parc-rep', { state: 'attached', timeout: 60000 });
  await p.click('#parcpill'); await calme(p); assert.ok(await p.isVisible('#parc-rep')); assert.ok(!await p.isVisible('#parcpill')); await saine(p, erreurs, 'explication après la lecture');
  await p.click('#parc-rep [data-n="2"]'); await calme(p); assert.ok(!await p.isVisible('#parc-mod'));
  await regler(p, 'dep', 35); await calme(p); assert.ok(await p.isVisible('#parc-mod')); await saine(p, erreurs, 'réglage modifié');
  await p.reload(); await calme(p); assert.ok(await p.isVisible('#parc-mod')); assert.equal(await p.innerText('#dep-o'), '35 m');
  await p.click('[data-p=set]'); await calme(p); assert.ok(!await p.isVisible('#parc-mod')); assert.equal(await p.innerText('#dep-o'), '30 m');
  await p.click('[data-p=quit]'); await calme(p); assert.equal(await p.innerText('#dep-o'), '42 m'); await saine(p, erreurs, 'sortie'); await ctx.close();
});

for (const [nom, options] of Object.entries(ECRANS)) test(`${nom} : parcours et mode exercice se quittent de la même façon`, async () => {
  const { ctx, p, erreurs } = await ouvrir(options, { etat: MES_REGLAGES });
  const rendus = async ou => { await calme(p); const st = await lireEtat(p); for (const [k, v] of Object.entries(MES_REGLAGES)) assert.deepEqual(st[k], v, `${ou}, ${k}`); assert.ok(!st.parc && !st.exo, ou); await saine(p, erreurs, ou); };
  const seul = async id => { await calme(p); assert.deepEqual([await p.isVisible('#parcours'), await p.isVisible('#ex')], [id === 'parcours', id === 'ex']); };
  const simuler = async () => { await p.click('#exchk'); await p.click('#exapp'); await calme(p); assert.ok((await lireEtat(p)).exo); };
  const bouton = b => b.evaluate(e => { const r = e.getBoundingClientRect(), c = e.closest('.box').getBoundingClientRect(); return [Math.round(r.top - c.top), Math.abs(r.right - c.right) < 20 || Math.round(r.left - c.left)]; });
  await p.click('#exbtn'); await seul('ex'); const bEx = await bouton(p.locator('#exquit')); assert.equal(await p.innerText('#exquit'), 'Quitter le mode exercice');
  await simuler(); await p.click('#exnew'); await simuler(); await p.click('#exquit'); await seul(''); await rendus('exercice quitté');
  await p.click('#parcbtn'); await seul('parcours'); assert.equal(await p.innerText('[data-p=quit]'), 'Quitter le mode parcours'); assert.deepEqual(await bouton(p.locator('[data-p=quit]')), bEx, 'même bouton, même place'); await p.click('[data-p=quit]'); await seul(''); await rendus('parcours quitté');
  // D'un mode à l'autre, sans quitter
  await p.click('#exbtn'); await simuler(); await p.click('#parcbtn'); await seul('parcours'); await p.click('#exbtn'); await seul('ex'); await rendus('parcours puis exercice');
  await simuler(); await p.click('#parcbtn'); await p.click('[data-p=quit]'); await rendus('exercice puis parcours quitté');
  // Mode manuel : ferme l'autre mode, rend les réglages, descend aux réglages
  for (const autre of ['', '#exbtn', '#parcbtn']) {
    if (autre) await p.click(autre); if (autre === '#exbtn') await simuler();
    await p.click('#manbtn'); await seul(''); await rendus('mode manuel ' + autre);
    const y = await p.locator('#reglages').evaluate(e => e.getBoundingClientRect().top); assert.ok(y > -10 && y < 60, `réglages à ${y} px`);
    await p.click('#backbtn'); await calme(p); assert.ok(await p.locator('#manbtn').evaluate(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'retour');
  }
  // Page rouverte pendant un exercice
  await p.click('#exbtn'); await simuler(); await p.reload(); await calme(p); await seul(''); await p.click('#exbtn'); await p.click('#exquit'); await rendus('réouverture');
  await ctx.close();
});

test('« Qu\'est-ce qui fait remonter en premier ? » : la plongée réglée et qui décide', async () => {
  const REGLES = { rb: 'le rock bottom', t: 'la règle des tiers', s: 'la règle des 50 bar' }, vus = new Set(), cas = new Set();
  for (const plongee of [{ dep: 18, bot: 10, vb: 24, pb: 230 }, { dep: 30, bot: 15, vb: 15, pb: 200 }, { dep: 40, bot: 30, vb: 12, pb: 200 }, { dep: 60, bot: 7, vb: 10, pb: 150 }, { dep: 15, bot: 60, vb: 15, pb: 200 }]) {
    const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone, { etat: { ...MES_REGLAGES, circ: 'oc', ...plongee } });
    await p.click('#meth [data-m=rb]'); await p.click('.ttq[data-tip=tip-gas]'); await calme(p);
    for (const [m, regle] of Object.entries(REGLES)) {
      await p.click(`#meth [data-m=${m}]`); await calme(p);
      const lire = async s => (await p.locator('#tip-gas ' + s).allInnerTexts()).map(t => t.replace(/\u00a0/g, ' '));
      const ps = await lire('p'), hs = await lire('h4'), li = await lire('li'), ou = `${plongee.dep} m, ${m} : ${ps[0]}`, Nom = regle[0].toUpperCase() + regle.slice(1);
      const tenue = (await p.locator('#cyls .cyl .hd').first().innerText()).match(/insuffisant|non respectée/) === null, prop = (await p.locator('#prop li').allInnerTexts()).length;
      // Règle non tenue : des propositions, avec leur résultat ; règle tenue : aucune.
      assert.deepEqual(hs, ['Avec vos réglages', ...(tenue ? [] : ['Que changer ?']), 'Et avec les autres règles ?'], ou); assert.equal(prop > 0, !tenue, ou);
      if (!tenue) assert.ok(!ps[0].startsWith("C'est le plan qui décide"), ou);
      // Comparaison : trois pressions décroissantes, la règle choisie signalée, et la conclusion qui suit le classement
      const cmp = li.slice(2 + prop), bars = cmp.map(x => +x.match(/ : (\d+) bar/)[1]), fin = ps.at(-1), mien = cmp.filter(x => x.includes('(votre règle)'));
      assert.equal(cmp.length, 3, ou); assert.deepEqual(bars, [...bars].sort((a, b) => b - a), ou); assert.equal(mien.length, 1, ou);
      assert.equal(+mien[0].match(/ : (\d+) bar/)[1], +li[1].match(/ à (\d+) bar/)[1], ou);
      const mins = cmp.map(x => x.includes('plus que le bloc') ? -1 : +(x.match(/après (\d+) min/)?.[1] ?? 999)); assert.deepEqual(mins, [...mins].sort((a, b) => a - b), ou);
      const rang = +mien[0].match(/ : (\d+) bar/)[1] - +cmp.find(x => x.startsWith('Rock bottom')).match(/ : (\d+) bar/)[1];
      if (cmp.every(x => x.endsWith('pas atteint'))) { assert.match(fin, /^Avec ce plan, aucune des trois n'est atteinte/, ou); cas.add('aucune'); }
      else if (m !== 'rb') { assert.ok(fin.startsWith(rang < 0 ? 'Votre règle laisse partir plus tard' : 'Votre règle fait partir plus tôt'), ou); cas.add(m + (rang < 0 ? ' plus tard' : ' plus tôt')); }
      else { assert.equal(/laissent partir plus tard/.test(fin), bars.some(x => x < +li[1].match(/ à (\d+) bar/)[1]), ou); assert.equal(/moins de 50/.test(fin), +cmp.find(x => x.startsWith('50 bar')).match(/ : (\d+) bar/)[1] > +li[1].match(/ à (\d+) bar/)[1], ou); }
      assert.equal(li[0], `Le plan : ${plongee.bot} min de fond à ${plongee.dep} m`); assert.match(li[1], new RegExp(`^${Nom} : (quitter le fond|demi-tour) à \\d+ bar`));
      const r = ps[0].match(/^(?:C'est (.+?) qui décide|(Votre bloc) ne suffit pas|(La réserve) est entamée) : /); assert.ok(r, ou); assert.ok(!r[1] || [regle, 'le plan'].includes(r[1]), ou); vus.add(m + ' ' + (r[2] || r[3] || (r[1] === 'le plan' ? 'plan' : 'règle')));
      if (process.env.VOIR) console.log([...hs, ...li, ...ps].join('\n') + '\n');
      await saine(p, erreurs, ou);
    }
    await ctx.close();
  }
  assert.deepEqual([...vus].sort(), ['rb Votre bloc', 'rb plan', 'rb règle', 's plan', 's règle', 't plan', 't règle']);
  assert.deepEqual([...cas].sort(), ['aucune', 's plus tard', 's plus tôt', 't plus tard', 't plus tôt']);
});

test('consommation : à la limite, les chiffres et les phrases ne se contredisent pas', async () => {
  const { ctx, p, erreurs } = await ouvrir({}, { etat: { ...MES_REGLAGES, dep: 60, bot: 5, deco: ['EAN50'], sacb: 20, sacd: 15, rbt: 1, rbf: 2, rbn: 2, vb: 12, pb: 200 } });
  const balayer = (dep, bot, meths, vbs, pbs) => p.evaluate(async ([dep, bot, meths, vbs, pbs]) => {
    const $ = x => document.getElementById(x), mettre = (id, v) => { $(id).value = v; $(id).dispatchEvent(new Event('input', { bubbles: true })); }, image = () => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok)))), txt = e => e.textContent.replace(/\u00a0/g, ' ').replace(/\s+/g, ' '), vus = [];
    mettre('dep', dep); mettre('bot', bot); await image();
    for (const m of meths) { document.querySelector(`#meth [data-m=${m}]`).click(); await image();
      for (const vb of vbs) for (const pb of pbs) { mettre('vb', vb); mettre('pb', pb); vus.push({ ou: `${dep} m, ${bot} min, ${m}, ${vb} L, ${pb} bar`, ok: !document.querySelector('#cyls .hd .ko'), t: txt($('cyls')), tip: txt($('tip-gas')) }); } }
    return vus;
  }, [dep, bot, meths, vbs, pbs]);
  const pbs = Array.from({ length: 41 }, (_, i) => 100 + 5 * i), vus = [];
  for (const [dep, bot] of [[60, 5], [40, 20], [30, 15], [18, 45]]) vus.push(...await balayer(dep, bot, ['rb', 't', 's'], [7, 12, 18], pbs));
  await p.click('#deco button[data-n=EAN50]'); vus.push(...await balayer(35, 25, ['rb', 't', 's'], [7, 12, 18], pbs));
  await regler(p, 'sacd', 60); vus.push(...await balayer(45, 12, ['t'], [24], pbs)); await regler(p, 'sacd', 15); await p.click('#deco button[data-n=EAN50]');
  const dits = new Set();
  for (const { ou, t, tip } of vus) {
    const tout = t + ' ' + tip, dire = `${ou} : ${tout}`;
    assert.ok(!/[-−]\d+ bar en surface|soit 0 bar|marge \+0 |dépassement 0 |NaN|undefined/.test(tout), dire);
    for (const m of tout.matchAll(/avec (\d+) bar, donc moins de 50/g)) assert.ok(+m[1] < 50, dire);
    for (const m of tout.matchAll(/que (\d+) bar en surface(?:, au lieu de (\d+))?/g)) assert.ok(+m[1] < +(m[2] ?? 50), dire);
    // Règle des 50 bar : le verdict suit la pression affichée.
    const q = t.match(/Quitter le fond à (\d+) bar.*?Fin du fond prévue ?(\d+) bar ?(marge|dépassement|juste)/); if (q) assert.ok(q[3] === 'dépassement' ? +q[2] <= +q[1] : +q[2] >= +q[1], dire);
    // Verdict et arrivée en surface : jamais « respectée » sous 50 bar, ni « non respectée » au-dessus.
    const v = t.match(/règle (respectée|non respectée).*?Arrivée en surface ?(\d+) bar/); if (v) assert.ok(v[1] === 'respectée' ? +v[2] >= 50 : +v[2] <= 50, dire);
    for (const x of ['de moins de 1 bar', 'RB dès le départ', 'pendant la descente', 'prend tout le bloc', 'entame la réserve', 'Plan infaisable avec ce bloc : il faudrait']) if (tout.includes(x)) dits.add(x);
  }
  if (process.env.VOIR) console.log(vus.length, [...dits]);
  assert.equal(dits.size, 6, [...dits].join(' | '));
  // Sans palier, avec un gaz de déco : la bulle ne juge pas la plongée avec un tableau fait pour le seul bloc de fond.
  await regler(p, 'gfh', 85); await regler(p, 'gfl', 85); await regler(p, 'dep', 30); await regler(p, 'bot', 15); await regler(p, 'vb', 12); await regler(p, 'pb', 200); await p.click('#meth [data-m=s]'); await calme(p);
  assert.match((await p.locator('#tip-s50-t').textContent()).replace(/\u00a0/g, ' '), /vous passez sur EAN50 à 21 m\. Le tableau.*ne s'applique donc pas.*elle (ne )?couvre/);
  // Bloc de déco vide : dit en litres manquants, jamais en pression négative.
  await regler(p, 'dep', 45); await regler(p, 'bot', 40); await calme(p); await p.locator('#decoset [data-f=p]').evaluate(e => { e.value = 50; e.dispatchEvent(new Event('input', { bubbles: true })); }); await calme(p);
  assert.match((await p.innerText('#cyls')).replace(/\u00a0/g, ' '), /Bloc vide : il manque \d+ L\./);
  // Un nombre hors des bornes ne compte pas, et la case revient au dernier nombre permis.
  await p.click('#meth [data-m=rb]'); await calme(p); await p.fill('#rbn', '3'); await p.locator('#rbn').blur(); assert.equal((await lireEtat(p)).rbn, 2); assert.equal(await p.inputValue('#rbn'), '2');
  await saine(p, erreurs, 'consommation'); await ctx.close();
});

test('lignes « Support / Vidéo » : le même espace au-dessus partout, curseurs compris', async () => {
  for (const [nom, ecran] of Object.entries(ECRANS)) {
    const { ctx, p } = await ouvrir(ecran); await p.click('#cmpbtn');
    const espaces = await p.evaluate(() => [...document.querySelectorAll('.box > .refs, #deco-w > .refs')].filter(r => r.offsetHeight).map(r => {
      // Dernier élément visible avant la ligne : bas du texte, du bouton, du trait d'un curseur, ou d'un bloc du tableau de bord.
      const haut = r.getBoundingClientRect().top, tw = document.createTreeWalker(r.closest('.box'), NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT); let n, bas = -Infinity;
      while ((n = tw.nextNode()) && n !== r) {
        let y = -Infinity;
        if (n.nodeType === 3) { if (n.data.trim() && n.parentElement.offsetHeight) { const g = document.createRange(); g.selectNodeContents(n); y = g.getBoundingClientRect().bottom; } }
        else if (n.matches('button,svg,input,.read2') && n.offsetHeight !== 0) { const c = n.getBoundingClientRect(); if (c.height) y = n.type === 'range' ? (c.top + c.bottom) / 2 + 8 : c.bottom; }
        if (y <= haut + 3) bas = Math.max(bas, y);
      }
      return [Math.round(haut - bas), r.textContent.slice(0, 40)];
    }));
    assert.ok(espaces.length >= 6, nom); assert.deepEqual(espaces.filter(([e]) => e < 8 || e > 13), [], nom);
    await ctx.close();
  }
});

test('présentation : boutons, liens et questions suivent les mêmes règles partout', async () => {
  const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone, { etat: { ...MES_REGLAGES, circ: 'oc' } });
  await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
  const JAUNE = 'rgb(255, 210, 63)', style = q => p.locator(q).evaluateAll(l => l.filter(e => e.getClientRects().length).map(e => { const c = getComputedStyle(e); return { t: e.innerText.trim(), fond: c.backgroundColor, texte: c.color, bord: c.borderTopColor, taille: c.fontSize }; }));
  // Action principale : jaune plein. Action secondaire : contour jaune. Aucun lien à la couleur par défaut du navigateur.
  const controle = async ou => {
    for (const b of await style('.go, .exbtn, #play')) assert.equal(b.fond, JAUNE, `${ou} : ${b.t}`);
    for (const b of await style('.act')) assert.deepEqual([b.bord, b.taille], [JAUNE, '16px'], `${ou} : ${b.t}`);
    for (const l of await style('a')) assert.ok(!['rgb(158, 158, 255)', 'rgb(0, 0, 238)', 'rgb(208, 173, 240)'].includes(l.texte), `${ou}, lien : ${l.t}`);
    for (const q of await style('.ttx')) assert.equal(q.taille, '16px', `${ou} : ${q.t}`);
    await saine(p, erreurs, ou);
  };
  await controle('page');
  await p.click('#exbtn'); await calme(p); await controle('exercice'); assert.equal((await style('#exchk'))[0].fond, JAUNE);
  await p.click('#parcbtn'); await calme(p); await controle('parcours'); await p.click('[data-p=fin]'); await calme(p); await controle('parcours, explication');
  await ctx.close();
});

test('« Voir le calcul » : chaque chiffre affiché se retrouve à la main', async () => {
  const n = x => +x.replace(',', '.'), base = { ...MES_REGLAGES, sacb: 20, sacd: 15, rbt: 1, rbf: 2, rbn: 2, vb: 15, pb: 230 }, vus = new Set();
  const cas = [{ dep: 61, bot: 7, circ: 'oc', deco: ['EAN50'], meth: 's' }, { dep: 40, bot: 20, circ: 'oc', deco: [], meth: 'rb' }, { dep: 15, bot: 30, circ: 'oc', deco: [], meth: 'rb', vb: 12 }, { dep: 30, bot: 20, circ: 'oc', deco: [], meth: 't' }, { dep: 30, bot: 20, circ: 'oc', deco: [], meth: 't', pb: 200, vb: 12 }, { dep: 45, bot: 20, circ: 'ccr', bail: 1 }];
  for (const k of cas) {
    const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone, { etat: { ...base, ...k } });
    if (k.meth) await p.click(`#meth [data-m=${k.meth}]`);
    for (const b of await p.locator('.calcq').all()) await b.click();
    const ou = JSON.stringify(k), t = (await p.locator('.calc').allInnerTexts()).join('\n').replace(/[\u00a0\t]/g, ' '); assert.ok(t.length > 200, ou);
    const verif = (nom, re, calcul, tol) => { for (const m of t.matchAll(re)) { vus.add(nom); const [att, lu] = calcul(m.slice(1).map(n)); assert.ok(Math.abs(att - lu) <= tol, `${ou}, ${m[0]} : ${att}`); } };
    verif('moyenne', /\(([\d,]+) \+ ([\d,]+)\) ÷ 2 = ([\d,]+) m/g, ([a, b, r]) => [(a + b) / 2, r], .006);
    verif('pression', /([\d,]+) m ÷ 10 = ([\d,]+) bar d'eau, \+ 1,013 bar d'air à la surface = ([\d,]+) bar/g, ([d, e, r]) => [d / 10 + 1.013 + Math.abs(d / 10 - e), r], .001);
    verif('litres', /([\d,]+) L\/min × ([\d,]+) × ([\d,]+) min = ([\d,]+) L/g, ([q, pr, d, r]) => [q * pr * d, r], .6);
    verif('bars', /([\d,]+) L ÷ bloc de ([\d,]+) L = ([\d,]+) bar/g, ([l, v, r]) => [l / v, r], .02);
    verif('tiers', /([\d,]+) bar ÷ 3 = ([\d,]+) bar/g, ([a, r]) => [a / 3, r], .006);
    verif('demi-tour', /([\d,]+) bar − ([\d,]+) bar = ([\d,]+) bar/g, ([a, b, r]) => [a - b, r], .011);
    if (k.meth === 't') { const v = await p.locator('#cyls').innerText(); assert.ok(v.includes(Math.round((k.pb || 230) * 2 / 3) + ' bar'), ou); }
    const debit = k.meth === 's' ? 15 : 80;
    if (k.circ === 'oc') verif('étape', /([\d,]+) m ([\d,]+) bar ([\d,]+) min ([\d,]+) L/g, ([d, pr, mn, l]) => [(d / 10 + 1.013) * mn * debit + Math.abs(d / 10 + 1.013 - pr), l], .6);
    const rb = t.match(/ ([\d,]+) bar[^]{0,160}?Arrondi aux 10 bar supérieurs : (\d+) bar/); if (rb) vus.add('rock bottom');
    await saine(p, erreurs, ou); await ctx.close();
  }
  assert.deepEqual([...vus].sort(), ['bars', 'litres', 'moyenne', 'pression', 'rock bottom', 'étape', 'tiers', 'demi-tour'].sort());
});

test('fiche, calculs : chaque ligne se refait à la main et tombe sur le chiffre du tableau', async () => {
  const base = { ...MES_REGLAGES, circ: 'oc', bail: 0, o2: .21, he: 0, deco: [], sel: 0 }, formes = new Set();
  await Promise.all([{ dep: 33, bot: 33, lo: 30, hi: 80 }, { dep: 18, bot: 20, lo: 85, hi: 85, sel: 4 }, { dep: 60, bot: 20, o2: .18, he: .45, deco: ['EAN50', 'O2'], lo: 30, hi: 70, sel: 2 }, { dep: 50, bot: 20, circ: 'ccr', o2: .18, he: .45, sph: 1.3, spl: .7, spsw: 10, spd: 1.3, sel: 1 }, { dep: 66, bot: 15, circ: 'ccr', sph: .9, spl: .7, spsw: 10, spd: .9, sel: 8 }].map(async etat => {
    const { ctx, p, erreurs } = await ouvrir({}, { etat: { ...base, ...etat } });
    const lus = await p.evaluate(async () => { const c = document.getElementById('cur'), l = [];
      for (let v = 0; v <= 1000; v = v < 60 ? v + 6 : v + 47) { c.value = Math.min(1000, v); c.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok))));
        const table = {}; document.querySelectorAll('#detail .chif').forEach(b => { table[b.dataset.cl] ??= b.textContent; });
        l.push({ v, table, lignes: Object.keys(table).flatMap(k => { if (!document.querySelector(`#detail .vu .chif[data-cl=${k}]`)) document.querySelector(`#detail .chif[data-cl=${k}]`).click(); return [...document.querySelectorAll('#detail .un li')]; }).map(li => { const d = li.cloneNode(true); d.querySelector('.cf-f').remove(); d.querySelectorAll('sup').forEach(e => { e.textContent = '**(' + e.textContent + ')'; }); d.querySelectorAll('br').forEach(e => e.replaceWith('\n')); return [li.id.slice(3), d.textContent, d.querySelector('.yel').textContent, li.querySelector('.cf-f').textContent]; }) }); }
      return l; });
    const nb = x => +x.replace(/\s|bar|m$|%/g, '').replace(',', '.').replace('−', '-').replace('+', '');
    for (const { v, table, lignes } of lus) {
      assert.equal(lignes.length, 13);
      for (const [k, texte, fin, formule] of lignes) {
        const ou = `${JSON.stringify(etat)}, instant ${v} : ${texte}`; formes.add(k + ' ' + formule.replace(/[\d,]+/g, '0').slice(0, 40));
        for (const seg of texte.split('\n')) for (const [, calcul, resultat] of seg.matchAll(/([(\d−][^=;]*[×÷−+][^=;]*)= ([+−]?\d+(?:,\d+)?)/g)) {
          const e = calcul.replace(/\u00a0/g, ' ').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/(\d),(\d)/g, '$1.$2'); assert.match(e, /^[\d.()*/+ -]+$/, ou);
          const fait = Function(`return ${e}`)(); assert.ok(Math.abs(fait - nb(resultat)) <= (k === 'plaf' ? .051 : k === 'g99' || k === 'surf' ? .0025 : .0016), `${ou} : ${fait}`);
        }
        if (table[k] && k !== 'ab') assert.equal(fin.replace(/\s/g, ' '), table[k].replace(/\s/g, ' '), ou);
      }
    }
    await saine(p, erreurs, JSON.stringify(etat)); await ctx.close();
  }));
  for (const f of ['t Au départ', 't T₀', 'gf GF Low', 'gf GF High −', 'gf GF High :', 'pi Setpoint', 'pi Le diluant', 'pi (Pamb', 'pi (part']) assert.ok([...formes].some(x => x.replace(/\u00a0/g, ' ').startsWith(f)), `${f} jamais rencontré : ${[...formes].filter(x => x.startsWith(f.slice(0, 2)))}`);
});

test('fiche : toucher un chiffre ouvre son calcul juste dessous, sans déplacer la page', async () => {
  for (const [ecran, etat] of [[ECRANS.telephone, {}], [ECRANS.ordinateur, {}], [ECRANS.telephone, { o2: .18, he: .45 }]]) {
    const { ctx, p, erreurs } = await ouvrir(ecran, { etat: { ...MES_REGLAGES, ...etat, sel: 3 } }), ids = await p.locator('#detail .chif').evaluateAll(l => l.map(e => e.dataset.chif));
    const etatPage = id => p.evaluate(id => { const b = document.querySelector(`#detail .chif[data-chif="${id}"]`), c = b.closest('dl>div').getBoundingClientRect(), u = [...document.querySelectorAll('#detail .un')], r = u[0]?.getBoundingClientRect(); return { y: b.getBoundingClientRect().top, n: u.length, k: u[0]?.querySelector('li:last-child').id, k0: 'cl-' + b.dataset.cl, sous: r && Math.round(r.top - c.bottom), bas: r && r.bottom <= innerHeight, vus: document.querySelectorAll('#detail .vu').length, retour: !![...document.querySelectorAll('button')].find(x => /Revenir où/.test(x.textContent) && x.offsetParent) }; }, id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of [...ids, ids[0]]) { // du premier au dernier, puis retour au premier : l'ancien calcul se ferme au-dessus ou au-dessous
      await p.evaluate(id => { const b = document.querySelector(`#detail .chif[data-chif="${id}"]`); scrollBy({ top: b.getBoundingClientRect().top - 250, behavior: 'instant' }); }, id);
      const y = (await etatPage(id)).y; await p.click(`#detail .chif[data-chif="${id}"]`); await calme(p); const e = await etatPage(id);
      assert.ok(Math.abs(e.y - y) < 1.5, `${id} : le chiffre passe de ${y} à ${e.y}`); assert.deepEqual([e.n, e.k, e.sous, e.bas, e.vus, e.retour], [1, e.k0, 8, true, 1, false], id);
    }
    // En bas de l'écran : juste assez de défilement pour lire le calcul, et le chiffre reste visible.
    await p.evaluate(id => { const b = document.querySelector(`#detail .chif[data-chif="${id}"]`); scrollBy({ top: b.getBoundingClientRect().bottom - innerHeight + 12, behavior: 'instant' }); }, ids[3]);
    await p.click(`#detail .chif[data-chif="${ids[3]}"]`); await calme(p); const e = await etatPage(ids[3]); assert.ok(e.bas && e.y > 250, JSON.stringify(e));
    assert.equal(await p.locator('#detail .calcq').count(), 0);
    await p.click(`#detail .chif[data-chif="${ids[3]}"]`); await calme(p); assert.equal(await p.locator('#detail .un').count(), 0);
    await saine(p, erreurs, 'calcul sous le chiffre'); await ctx.close();
  }
});

for (const [nom, options] of Object.entries({ ...ECRANS, 'grand écran': { viewport: { width: 1920, height: 950 } } })) test(`${nom} : ouvrir ou fermer un panneau laisse son titre à la même place`, async () => {
  const { ctx, p, erreurs } = await ouvrir(options), titres = p.locator('details > summary'), H = options.viewport.height, sauts = [];
  const haut = t => t.evaluate(e => e.getBoundingClientRect().top);
  const n = await titres.count(); assert.ok(n >= 11, 'panneaux trouvés : ' + n);
  for (let i = 0; i < n; i++) for (const place of [20, H / 2, H - 60, 'fin de page']) {
    const t = titres.nth(i);
    await t.evaluate((e, y) => scrollTo({ top: y === 'fin de page' ? document.documentElement.scrollHeight : scrollY + e.getBoundingClientRect().top - y, behavior: 'instant' }), place); await calme(p);
    if (await haut(t) < 0) continue; // en fin de page, les premiers panneaux sont hors de l'écran
    for (const geste of ['ouvrir', 'fermer']) {
      const y = await haut(t), x = (await t.boundingBox()).x;
      await p.mouse.click(x + 60, y + 12); await calme(p); await calme(p);
      assert.equal(await t.evaluate(e => e.parentNode.open), geste === 'ouvrir', `${geste} : panneau ${i}`);
      const y2 = await haut(t); if (Math.abs(y2 - y) > 1) { sauts.push(`${geste} « ${(await t.textContent()).slice(0, 30)} » : ${Math.round(y)} → ${Math.round(y2)}`); await t.evaluate(e => { e.parentNode.open = false; }); break; }
    }
  }
  assert.deepEqual(sauts, []); assert.deepEqual(erreurs, []); await ctx.close();
});
test('pause automatique : « apparaître » la première fois, « réapparaître » ensuite, et un plafond à peine sous un palier se lit sans erreur', async () => {
  const { ctx, p, erreurs } = await ouvrir({}, { etat: { dep: 33, bot: 33, lo: 85, hi: 85, sel: 0 } });
  // Joue jusqu'à la énième pause, sans attendre l'horloge.
  const jouer = n => p.evaluate(n => {
    if (!window.avance) window.setInterval = f => { window.avance = f; return -1; };
    const cur = document.getElementById('cur'), play = document.getElementById('play'), l = [];
    document.querySelector('.stopbox').scrollIntoView({ block: 'center', behavior: 'instant' });
    for (let i = 0; l.length < n && i < 2000; i++) {
      if (!/Pause/.test(play.textContent)) play.click(); window.avance();
      if (document.querySelector('.autopause')) l.push([document.querySelector('.autopause span').textContent, document.querySelector('.sb-main .sb-v').textContent, document.querySelector('.sb-main .sb-n').textContent, document.getElementById('r-ceil').textContent]);
      if (+cur.value >= 1000) break;
    }
    return l;
  }, n);
  const l = await jouer(4), premier = /une seconde case,\sB, vient d'apparaître/, suite = /la seconde case,\sB, vient de réapparaître/;
  assert.equal(l.length, 4); assert.match(l[0][0], premier); l.slice(1).forEach(x => assert.match(x[0], suite));
  assert.deepEqual(l[1].slice(1), ['9 m', 'plafond\u00a0: un peu plus de 6 m (C3), arrondi vers le fond', '> 6 m']);
  await regler(p, 'cur', 0); await calme(p); assert.match((await jouer(1))[0][0], premier, 'plongée relancée depuis le début');
  await regler(p, 'bot', 30); await calme(p); assert.match((await jouer(1))[0][0], premier, 'réglage modifié');
  // Toute la plongée : le plafond affiché ne contredit jamais le palier.
  for (let i = 0; i <= 1000; i += 4) {
    await regler(p, 'cur', i); await calme(p);
    const [v, n] = await p.evaluate(() => ['.sb-v', '.sb-n'].map(x => document.querySelector('.sb-main ' + x).textContent)), c = n.match(/plafond\s: ([\d,]+) m/);
    if (c && v !== 'aucun') assert.equal(Math.ceil(+c[1].replace(',', '.') / 3) * 3, parseInt(v, 10), `instant ${i} : ${v}, ${n}`);
  }
  assert.deepEqual(erreurs, []); await ctx.close();
});
test('fiche : chaque formule nomme son auteur, et le lien mène à sa source', async () => {
  const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone, { etat: { ...MES_REGLAGES, sel: 3 } });
  const cles = await p.locator('#detail .chif').evaluateAll(l => l.map(e => e.dataset.cl)), sans = [], ids = new Set(); assert.ok(cles.includes('pa') && !cles.includes('gf'));
  for (const k of cles) {
    await p.click(`#detail .chif[data-cl=${k}]`); await calme(p); sans.push(...await p.locator('#detail .un li').evaluateAll(l => l.filter(e => !e.querySelector('.cf-q')).map(e => e.id)));
    assert.deepEqual([await p.locator('#detail .un #cl-gf').count(), await p.locator('#detail .un .hist').count()], [+(k === 'lim'), +(k === 'm')], k);
    for (const id of await p.locator('.cf-q a').evaluateAll(l => l.map(a => a.dataset.open))) if (!ids.has(id)) {
      ids.add(id); await p.click(`.cf-q a[data-open="${id}"] >> nth=0`); await calme(p);
      assert.ok(await p.locator('#' + id).evaluate(x => { const r = x.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; }), id + ' visible'); await p.evaluate(() => { document.getElementById('x-src').open = false; });
    }
  }
  assert.deepEqual(sans.sort(), ['cl-grad', 'cl-plaf', 'cl-sur']); assert.ok(ids.size >= 7, [...ids].join()); // simples différences et conversion : pas d'auteur
  await saine(p, erreurs, 'auteurs'); await ctx.close();
});

test('cadres : réglages et résultats se distinguent, et chaque cadre a son rôle', async () => {
  const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone, { etat: MES_REGLAGES });
  const v = await p.evaluate(() => {
    const boite = q => document.querySelector(q).closest('.box'), st = b => { const c = getComputedStyle(b); return c.backgroundColor + c.boxShadow; };
    const reg = ['#dep', '#cons-t', '#cmptab'].map(boite), res = ['#read', '#read2', '#stops', '#cyls', '#bars', '#prof'].map(boite);
    return { roles: reg.every(b => b.matches('.reg')) && res.every(b => b.matches('.res')), reg: [...new Set(reg.map(st))], res: [...new Set(res.map(st))] };
  });
  // « Mode manuel » annonce les réglages dans les cadres au contour bleu clair : ils doivent tous y être.
  assert.match(await p.locator('header').innerText(), /dans les cadres au contour bleu clair, repérés par une icône de curseurs/);
  assert.deepEqual(await p.evaluate(() => ['#dep', '#bot', '#gas', '#deco', '#gfl', '#gfh', '#circ', '#meth', '#sacb', '#vb', '#rbt'].filter(q => !document.querySelector(q).closest('.box.reg'))), []);
  assert.ok(v.roles); assert.equal(v.reg.length, 1); assert.equal(v.res.length, 1); assert.notEqual(v.reg[0], v.res[0]);
  // L'icône de curseurs est réservée aux réglages ; sur téléphone, sans le mot « Réglages », le titre tient sur une ligne.
  const b = await p.evaluate(() => [...document.querySelectorAll('.box>.bandt')].map(e => [e.parentNode.matches('.reg'), getComputedStyle(e, '::before').content !== 'none']));
  assert.ok(b.length >= 7); assert.ok(b.every(([reg, icone]) => reg === icone));
  assert.ok(await p.evaluate(() => ['#dep', '#cons-t'].every(q => document.querySelector(q).closest('.box').querySelector('.bandt').offsetHeight < 45)));
  await saine(p, erreurs, 'cadres'); await ctx.close();
});

test('GF « hélium » : boutons et phrase seulement si un gaz en contient, et jamais de GF changé en silence', async () => {
  const tri = { o2: .18, he: .45 }, air = { o2: .21, he: 0 }, B = x => ({ circ: 'oc', deco: [], lo: 30, hi: 70, ...x });
  await Promise.all([[air, false], [{ o2: .32, he: 0 }, false], [tri, true], [{ circ: 'ccr', bail: 0, ...tri }, true], [{ circ: 'ccr', bail: 0, ...air, bo2: .18, bhe: .45 }, false], [{ circ: 'ccr', bail: 1, ...air, bo2: .18, bhe: .45 }, true], [{ circ: 'oc', bail: 1, ...air, bo2: .18, bhe: .45 }, false]].map(async ([etat, oui]) => {
    const { ctx, p, erreurs } = await ouvrir({}, { etat: { dep: 50, bot: 20, circ: 'oc', deco: [], lo: 30, hi: 70, cmp: 1, B: B(oui ? air : tri), ...etat } }), ou = JSON.stringify(etat);
    assert.equal(await p.locator('#gfp button').count(), oui ? 6 : 4, ou); assert.equal(await p.locator('#gfp .on').count(), oui ? 1 : 0, ou);
    assert.equal(await p.isVisible('#gfp-he'), oui, ou); assert.equal(await p.isVisible('#gfp-sans'), !oui, ou);
    // La comparaison suit le gaz B, pas le gaz A.
    assert.equal(await p.locator('#bgfp button').count(), oui ? 4 : 6, ou); assert.equal(await p.isVisible('#bgfp-sans'), oui, ou);
    await saine(p, erreurs, ou); await ctx.close();
  }));
  const { ctx, p, erreurs } = await ouvrir({}, { etat: { dep: 50, bot: 20, circ: 'oc', deco: [], ...tri, lo: 85, hi: 85 } }), gf = async () => { const e = await lireEtat(p); return [e.lo, e.hi, await p.inputValue('#gfl'), await p.inputValue('#gfh')].join(' '); };
  await p.click('#gfp button[data-l="30"]'); await p.click('#gas button[data-o="32"]'); await calme(p);
  assert.equal(await gf(), '30 70 30 70'); assert.equal(await p.locator('#gfp .on').count(), 0); assert.ok(await p.isVisible('#gflline'));
  await regler(p, 'fhe', 10); await calme(p); assert.equal(await gf(), '30 70 30 70'); assert.equal(await p.locator('#gfp .on').innerText(), '30/70 hélium');
  await saine(p, erreurs, 'hélium retiré puis remis'); await ctx.close();
});

test('hélium : « + He » et sa pastille seulement si la plongée en contient', async () => {
  const B = he => ({ circ: 'oc', o2: .21, he, deco: [], lo: 30, hi: 70 }), tri = { o2: .18, he: .45 };
  await Promise.all([[{}, false, false], [tri, true, true], [{ circ: 'ccr', bail: 0, ...tri }, true, true], [{ circ: 'ccr', bail: 0, bo2: .18, bhe: .45 }, false, false], [{ circ: 'ccr', bail: 1, bo2: .18, bhe: .45 }, true, true],
    [{ cmp: 1, B: B(0) }, false, false], [{ cmp: 1, B: B(.35) }, true, false]].map(async ([etat, titre, pastille]) => {
    const { ctx, p, erreurs } = await ouvrir({}, { etat: { dep: 50, bot: 20, mode: 't', circ: 'oc', o2: .21, he: 0, ...etat } });
    assert.equal(/\+ He/.test(await p.innerText('#b-title')), titre, JSON.stringify(etat)); assert.equal(await p.isVisible('#key-he'), pastille, JSON.stringify(etat));
    assert.deepEqual(erreurs, []); await ctx.close();
  }));
});

test('PpO₂ trop haute, bloc de déco et bailout trop petits : la question apparaît quand il faut', async () => {
  const base = { ...MES_REGLAGES, sacb: 20, sacd: 15, rbt: 1, rbf: 2, rbn: 2, vb: 15, pb: 230, circ: 'oc', deco: [], o2: .21, he: 0, dv: {}, dp: {}, vd: 7, pd: 200 };
  await Promise.all([
    [{ dep: 61, bot: 15 }, 'tip-gas', /PpO₂ trop haute à 61 m : 1,49 bar.*ne dépassez pas 56 m/, true], [{ dep: 40, bot: 20 }, 'tip-gas', /Que changer/, false],
    [{ dep: 45, bot: 35, vb: 30, deco: ['EAN50'] }, 'tip-bloc', /EAN50 dans un bloc de 10 L au lieu de 7 L/, false], [{ dep: 30, bot: 15, deco: ['EAN50'] }, null],
    [{ dep: 61, bot: 20, circ: 'ccr', bail: 1, bo2: .21, bhe: 0 }, 'tip-bloc', /Bailout de fond : il faut \d+ L/, true], [{ dep: 30, bot: 10, circ: 'ccr', bail: 1, bo2: .21, bhe: 0, rbn: 1 }, null], [{ dep: 61, bot: 20, circ: 'ccr', bail: 0 }, null]
  ].map(async ([etat, tip, attendu, rouge]) => {
    const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone, { etat: { ...base, ...etat } }), ou = JSON.stringify(etat);
    const deco = await p.locator('#cyls .cyl').evaluateAll(l => l.some(c => !c.querySelector('.figs') && c.querySelector('.ko')));
    assert.equal(await p.locator('.ttq[data-tip=tip-bloc]').count(), deco ? 1 : 0, ou); assert.equal(deco, tip === 'tip-bloc', ou);
    if (tip) {
      await p.click(`.ttq[data-tip=${tip}]`); await calme(p);
      const t = (await p.locator('#' + tip).innerText()).replace(/\u00a0/g, ' '); assert.match(t, attendu, ou);
      assert.equal(await p.locator(`#${tip} .po2`).count(), rouge ? 1 : 0, ou); assert.equal(await p.locator(`#${tip} .po2m`).count() > 0, rouge, ou);
    }
    await saine(p, erreurs, ou); await ctx.close();
  }));
});

test('menus et curseurs : la main au survol, et le menu des vitesses lisible en entier', async () => {
  // Zoomer dans le navigateur revient à rétrécir la page : 1 280 px à 150 % = 853 px. Toutes les largeurs sont donc passées en revue.
  const { ctx, p, erreurs } = await ouvrir({ viewport: { width: 1600, height: 900 } }); await p.click('#exbtn');
  for (let width = 1600; width >= 320; width -= 40) {
    await p.setViewportSize({ width, height: 900 }); await calme(p);
    const r = await p.evaluate(() => {
      const e = document.getElementById('asc'), cs = getComputedStyle(e), c = document.createElement('canvas').getContext('2d'); c.font = cs.font;
      const place = e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 30; // 30 px : la flèche du menu, avec de la marge car les lettres sont un peu plus larges sur certains ordinateurs
      return { coupes: [...e.options].filter(o => c.measureText(o.text).width > place).map(o => `${o.text} : ${Math.round(c.measureText(o.text).width)} px pour ${place}`),
        fleches: [...document.querySelectorAll('a[href], button, select, summary, input[type=range]')].filter(x => !x.disabled && !x.closest('.eteint') && !x.closest('.sig') && getComputedStyle(x).cursor !== 'pointer').map(x => x.tagName + ' ' + (x.id || x.className)) };
    });
    assert.deepEqual(r, { coupes: [], fleches: [] }, width + ' px');
  }
  await saine(p, erreurs, '320 px'); await ctx.close();
});

test('gaz de déco perdu : le plan et le NDL comptent dessus, et l\'appli dit ce qu\'il faudrait faire sans', async () => {
  const base = { ...MES_REGLAGES, sacb: 20, sacd: 15, rbt: 1, rbf: 2, rbn: 2, vb: 15, pb: 200, circ: 'oc', deco: ['EAN50'], o2: .21, he: 0, bo2: .21, bhe: 0, lo: 85, hi: 85, vdesc: 20, asc: 'buhlmann', dv: {}, dp: {}, vd: 7, pd: 200, sel: 1, bail: 0, spl: .7, spsw: 10, sph: 1.3 };
  await Promise.all([[{ dep: 22, bot: 29 }, false], [{ dep: 45, bot: 25 }, true], [{ dep: 40, bot: 20, deco: ['EAN50', 'O2'], vb: 24 }, null], [{ dep: 40, bot: 20, circ: 'ccr', bail: 1, vb: 10 }, null], [{ dep: 60, bot: 15, o2: .1, he: .7 }, null], [{ dep: 30, bot: 15, deco: [] }, 'rien'], [{ dep: 40, bot: 20, circ: 'ccr', bail: 0 }, 'rien']].map(async ([etat, manque]) => {
    const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone, { etat: { ...base, ...etat } }), ou = JSON.stringify(etat), P = { ...base, ...etat }, q = p.locator('.ttq[data-tip=tip-perte]');
    assert.equal(await q.count(), manque === 'rien' ? 0 : 1, ou);
    if (manque !== 'rien') {
      await q.click(); await calme(p); const t = (await p.locator('#tip-perte').innerText()).replace(/\u00a0/g, ' ');
      const ligne = d => t.split('\n').find(l => l.startsWith(d));
      const gaz = P.circ === 'ccr' ? { name: 'CCR', ccr: 1, sp: P.sph, o2: P.o2, he: P.he } : { name: 'fond', o2: P.o2, he: P.he }, opt = P.circ === 'ccr' ? { ascBottom: { name: 'bail', o2: P.bo2, he: P.bhe }, desc: { gas: { ...gaz, sp: P.spl }, sw: P.spsw } } : {}, total = s => /aucun palier/.test(s) ? 0 : +s.match(/: (\d+) min de paliers?/)[1];
      const r = M.simulate(P.dep, P.bot, .85, .85, gaz, [], { vdesc: 20, ...opt }); // la même plongée, simulée sans gaz de déco
      // Recycleur : la résolution au fond se respire sur le bailout, et ses paliers en plus sont comptés.
      const e = r.S[r.endBottom], b = opt.ascBottom, plan = b ? M.planAscent(M.seg({ n: e.Tn, h: e.Th }, P.dep, P.dep, P.rbt, b), P.dep, .85, .85, M.makeGas(b, []), b) : r.plan;
      assert.equal(total(ligne('Sans')), plan.stops.reduce((s, x) => s + x.m, 0), ou + t);
      let L = 0; for (const s of plan.stops) L += s.m * M.pAmb(s.d); for (const [x, y, d] of M.trajets(M.VITESSES.buhlmann, P.dep, 0)) L += d * (M.pAmb(x) + M.pAmb(y)) / 2;
      L = P.circ === 'ccr' ? (L + P.rbt * M.pAmb(P.dep)) * P.sacb * P.rbf * P.rbn : L * P.sacd;
      assert.ok(Math.abs(+t.match(/il faut (\d+) L/)[1] - L) <= 1.01, `${ou} : ${L} L`);
      const [, faut, reste] = t.match(/il faut (\d+) L.*? (\d+) L :/) || [0, 0, 0]; if (+faut) { assert.equal(/il manque/.test(t), +faut > +reste, ou + t); if (/il manque/.test(t)) assert.equal(+t.match(/il manque (\d+) L/)[1], faut - reste, ou); } else assert.match(t, /déjà vide avant la fin du fond/); if (manque !== null) assert.equal(/il manque/.test(t), manque, ou + t);
      assert.equal(/hypoxie/.test(t), P.o2 < .15, ou);
    }
    if (etat.dep === 22) {
      const r = M.simulate(22, 29, .85, .85, { name: 'Air', o2: .21, he: 0 }, [{ name: 'EAN50', o2: .5, he: 0, sw: 21 }], { vdesc: 20 });
      await regler(p, 'cur', Math.round((r.endBottom - 2) / (r.S.length - 1) * 1000)); await calme(p); assert.match(await p.locator('#r-tts-n').innerText(), /avec gaz de déco/);
      await p.click('.ttq[data-tip=stopwhy]'); await calme(p); assert.match((await p.locator('#stopwhy').innerText()).replace(/\u00a0/g, ' '), /Ce temps compte sur EAN50\. Si vous ne pouviez plus l'utiliser, il faudrait déjà \d+ min de palier à 3 m, sur votre bloc de fond/);
    }
    await saine(p, erreurs, ou); await ctx.close();
  }));
});

test('blocs : le repère jaune et les alertes disent la même chose que le verdict', async () => {
  const base = { ...MES_REGLAGES, sacb: 20, sacd: 15, rbt: 1, rbf: 2, rbn: 2, vb: 15, pb: 230, circ: 'oc', deco: [], o2: .21, he: 0, lo: 85, hi: 85, vdesc: 20, dv: {}, dp: {}, vd: 7, pd: 200 };
  const lire = async (etat, voir) => { const { ctx, p, erreurs } = await ouvrir(ECRANS.ordinateur, { etat: { ...base, ...etat } }); await voir(p); await saine(p, erreurs, JSON.stringify(etat)); await ctx.close(); };
  const curseur = (dep, bot, deco, trouver) => { const r = M.simulate(dep, bot, .85, .85, { name: 'Air', o2: .21, he: 0 }, deco, { vdesc: 20 }); return Math.round(trouver(r) / (r.S.length - 1) * 1000); };
  const verdicts = new Set();
  await Promise.all([
    // Bloc de déco : la barre atteint le repère exactement quand le bloc suffit, et le repère vaut la moitié du besoin.
    ...[[45, 20], [45, 35], [50, 60]].map(([dep, bot]) => lire({ dep, bot, vb: 30, deco: ['EAN50'] }, async p => {
      const b = await p.evaluate(() => { const c = [...document.querySelectorAll('#cyls .cyl')].find(e => !e.querySelector('.figs')); return { reste: parseFloat(c.querySelector('.left').style.width), repere: parseFloat(c.querySelector('.rb').style.left.match(/[\d.]+/)[0]), ok: !!c.querySelector('.ok'), besoin: +c.innerText.match(/Besoin (\d+) L/)[1] }; });
      assert.equal(b.reste >= b.repere, b.ok, `${dep} m, ${bot} min`); assert.ok(Math.abs(b.repere - Math.min(100, b.besoin / 2 / 1400 * 100)) < .1, `repère à ${b.repere} %`); verdicts.add(b.ok);
    })),
    // 59,3 bar arrondis à 60, rock bottom à 60 : pas d'alerte « 60 ne suffit pas, il faut 60 ».
    lire({ dep: 22, bot: 5, meth: 's', vb: 10, sacd: 20, rbt: 0, rbf: 3 }, async p => {
      assert.match(await p.locator('#cyls').innerText(), /60 bar/); assert.equal(await p.getByText('suffit si tout se passe bien, pas pour remonter').count(), 0);
    }),
    // « Bloc en cours » passe en corail sous le seuil de la règle choisie, quelle qu'elle soit.
    ...['rb', 't', 's'].flatMap(meth => [[10, false], [60, true]].map(([bot, corail]) => lire({ dep: 30, bot, meth }, async p => {
      await regler(p, 'cur', curseur(30, bot, [], r => r.endBottom - 3)); await calme(p);
      assert.equal(await p.locator('#r-gas').evaluate(e => e.parentNode.classList.contains('cor')), corail, `${meth}, ${bot} min`);
    })))
  ]);
  assert.deepEqual([...verdicts].sort(), [false, true]);
});

test('vidéo sur l\'accident de décompression : une seule fois, et seulement si le gaz manque alors qu\'il y a des paliers', async () => {
  const base = { ...MES_REGLAGES, sacb: 20, sacd: 15, rbt: 1, rbf: 2, rbn: 2, vb: 15, pb: 230, circ: 'oc', deco: [], o2: .21, he: 0, dv: {}, dp: {}, vd: 7, pd: 200, meth: 'rb' };
  await Promise.all([
    [{ dep: 40, bot: 20 }, 1], [{ dep: 45, bot: 35, vb: 30, deco: ['EAN50'] }, 1], [{ dep: 61, bot: 20, circ: 'ccr', bail: 1, bo2: .21, bhe: 0 }, 1], // fond, déco, bailout
    [{ dep: 30, bot: 15, vb: 24 }, 0], [{ dep: 18, bot: 30, vb: 5 }, 0], // assez de gaz ; bloc trop petit mais sans palier
    [{ dep: 70, bot: 5, vb: 40, pb: 300, o2: .32 }, 0], [{ dep: 61, bot: 20, circ: 'ccr', bail: 0 }, 0] // PpO₂ trop haute mais assez de gaz ; boucle
  ].map(async ([etat, attendu]) => {
    const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone, { etat: { ...base, ...etat } }), ou = JSON.stringify(etat);
    assert.equal(await p.locator('.addvid').count(), attendu, ou); assert.equal(await p.locator('#cyls .ttwarn a.vid.addvid').count(), attendu, ou);
    await saine(p, erreurs, ou); await ctx.close();
  }));
});

test('règles de consommation : même ordre dans les boutons et la bulle, avatar à côté de son texte', async () => {
  for (const ecran of [ECRANS.telephone, ECRANS.ordinateur]) for (const circ of ['oc', 'ccr']) {
    const { ctx, p, erreurs } = await ouvrir(ecran, { etat: { ...MES_REGLAGES, circ, meth: 'rb', bail: 1 } }), ou = circ;
    assert.equal(await p.locator('#rbvid').isVisible(), circ === 'oc', ou);
    if (circ === 'oc') {
      await p.click('.ttq[data-tip=tip-meth]'); await calme(p);
      const noms = await p.locator('#meth button').allInnerTexts(), bulle = (await p.locator('#tip-meth p > b:first-child').allInnerTexts()).slice(0, 3);
      assert.deepEqual(bulle, noms, ou);
      const a = await p.locator('.ttq[data-tip=tip-meth]').boundingBox(), t = await p.locator('#methrow .ttx').boundingBox(), b = await p.locator('#tip-meth').boundingBox();
      assert.ok(t.x > a.x && t.x - a.x - a.width < 30 && t.y < a.y + a.height && t.y + t.height > a.y, 'texte à côté de l\'avatar'); assert.ok(b.y - a.y - a.height < 40, 'bulle juste dessous');
      // Titre, question sur les règles, boutons, puis RMV ou SAC juste au-dessus des cases RMV
      const ys = []; for (const q of ['#cons-t', '#methrow', '#tip-meth', '#meth', '#sacline', '#sacb']) ys.push((await p.locator(q).boundingBox()).y);
      assert.deepEqual(ys, [...ys].sort((x, y) => x - y)); assert.ok(ys[5] - ys[4] < 90, 'RMV ou SAC à côté des cases');
    }
    await saine(p, erreurs, ou); await ctx.close();
  }
});

test('bulles de Tonton : même tête, même pointe et mêmes marges pour une question, une explication et une alerte', async () => {
  for (const ecran of Object.values(ECRANS)) {
    const { ctx, p, erreurs } = await ouvrir(ecran, { etat: { ...MES_REGLAGES, dep: 61, bot: 15, circ: 'oc', deco: ['EAN50'], meth: 's', sel: 4 } });
    const formes = () => p.evaluate(() => [...document.querySelectorAll('.tt, .ttline')].filter(e => e.getClientRects().length).map(e => {
      const [t, b] = [e.children[0], e.querySelector('.tt-say, .ttx')], c = getComputedStyle(b), f = getComputedStyle(b, '::before'), a = t.getBoundingClientRect(), r = b.getBoundingClientRect();
      return [a.width, r.left - a.right, r.top - a.top, c.borderTopWidth, c.borderTopLeftRadius, c.paddingTop, c.paddingLeft, f.left, f.top].map(x => typeof x === 'number' ? Math.round(x) : x).join(' ');
    }));
    const ferme = await formes(); assert.ok(ferme.length >= 9, `${ferme.length} bulles`); assert.equal(new Set(ferme).size, 1, [...new Set(ferme)].join('\n'));
    for (const q of await p.locator('.ttq:visible').all()) if (await q.getAttribute('aria-expanded') === 'false') await q.click();
    const ouvert = await formes(); assert.equal(new Set([...ferme, ...ouvert]).size, 1, 'ouvertes : ' + [...new Set(ouvert)].join('\n'));
    // L'explication touche la bulle de sa question : les deux n'en font qu'une.
    const ecarts = await p.evaluate(() => [...document.querySelectorAll('.ttq[aria-expanded=true]')].filter(e => e.getClientRects().length).map(e => { const t = document.getElementById(e.dataset.tip); return [e.dataset.tip, Math.round((t.id === 'rbset' ? document.getElementById('scen-i') : t.querySelector('.tt-say')).getBoundingClientRect().top - e.nextElementSibling.getBoundingClientRect().bottom)]; }));
    for (const [id, y] of ecarts) assert.ok(y <= 0 && y >= -4, `${id} : écart de ${y} px`);
    await saine(p, erreurs, 'bulles'); await ctx.close();
  }
});

test('vitesses personnelles qui montent puis redescendent : résumé et explication fidèles', async () => {
  const base = { ...MES_REGLAGES, o2: .21, he: 0, deco: [], circ: 'oc', dep: 40, bot: 5, lo: 85, hi: 85, vdesc: 20, asc: 'perso' };
  for (const [va, resume, phrase] of [[[10, 10, 20, 10], '10, 20, puis 10 m/min', /directe à 10, 20, puis 10 m\/min/], [[20, 15, 10, 5], '15 à 5 m/min', /directe, de 15 m\/min au fond à 5 m\/min/], [[9, 9, 9, 9], '9 m/min', /directe à 9 m\/min/]]) {
    const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone, { etat: { ...base, va } }), lu = async q => (await p.innerText(q)).replace(/\u00a0/g, ' ');
    assert.equal(await lu('#asc-o'), resume); assert.match(await lu('#stops'), phrase); await saine(p, erreurs, resume); await ctx.close();
  }
  // 9 m/min partout supprime un palier : c'est la lenteur, pas un ralenti près de la surface.
  let vu = 0;
  for (let bot = 5; bot < 60 && !vu; bot++) for (const dep of [20, 30, 36]) {
    const g = { name: 'Air', o2: .21, he: 0 }, n = va => M.simulate(dep, bot, .85, .85, g, [], { vdesc: 20, va }).plan.stops.length; if (!(n(M.VITESSES.buhlmann) && !n(M.VITESSES.neuf))) continue;
    const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone, { etat: { ...base, dep, bot, asc: 'neuf' } }); await p.click('.ttq[data-tip=tip-ecart]'); await calme(p);
    const t = await p.innerText('#tip-ecart'); assert.match(t, /Remonter plus lentement joue ici le rôle du palier/); assert.doesNotMatch(t, /près de la surface/); vu++; await saine(p, erreurs, 'ecart'); await ctx.close(); break;
  }
  assert.ok(vu, 'cas trouvé');
  // Déjà à 18 m/min partout : l'essai n'a rien à montrer.
  const { ctx, p } = await ouvrir(ECRANS.telephone, { etat: { ...base, va: [18, 18, 18, 18] } }); assert.equal(await p.isVisible('#vtest'), false); await ctx.close();
});

test('bailout : textes et chiffres se tiennent', async () => {
  const base = { ...MES_REGLAGES, circ: 'ccr', bail: 1, o2: .21, he: 0, bo2: .21, bhe: 0, spl: .7, spsw: 10, sph: 1.3, deco: [], dep: 40, bot: 20, lo: 85, hi: 85, vdesc: 20, asc: 'buhlmann', sacb: 20, sacd: 15, rbt: 3, rbf: 2, rbn: 2, vb: 24, pb: 200, dv: {}, dp: {}, vd: 7, pd: 200 };
  for (const deco of [[], ['EAN50', 'EAN80', 'O2']]) {
    const { ctx, p, erreurs } = await ouvrir(ECRANS.ordinateur, { etat: { ...base, deco } }), lu = async q => (await p.innerText(q)).replace(/\u00a0/g, ' ');
    assert.equal(/gaz de déco/.test(await lu('#ccrcons')), deco.length > 0); assert.equal(await p.locator('#cyls .rb').count(), 0, 'pas de repère sans légende');
    for (const m of (await lu('#cyls')).matchAll(/soit (\d+) bar[^]*?Reste (\d+) bar/g)) assert.equal(+m[1] + +m[2], 200, m[0]);
    await regler(p, 'cur', 1000); await calme(p); assert.doesNotMatch(await p.getAttribute('#gasq', 'title'), /rock bottom/); assert.doesNotMatch(await lu('#r-gas-n'), /-\d/);
    const fin = +(await lu('#r-gas')).match(/\d+/)[0], bloc = (await lu('#r-gas-k')).match(/· (.*?)( bailout)?$/)[1]; // la case finit sur le même reste que le bilan
    assert.ok((await lu('#cyls')).split('\n').some(l => l.includes(`Reste ${fin} bar`)), `${bloc} : ${fin} bar`);
    if (deco.length) { await p.click('.ttq[data-tip=tip-perte]'); await calme(p); assert.match(await lu('#tip-perte'), /EAN50, EAN80 et O2/); }
    await p.locator('.calcq').first().click(); assert.match(await lu('#cyls'), /fond de 23 min \(20 prévues \+ 3 de résolution\)/);
    await saine(p, erreurs, 'bailout'); await ctx.close();
  }
});

test('tableau de bord : la bande de titre remplit la largeur de sa case, et a la même hauteur sur toute la rangée', async () => {
  for (const largeur of [320, 390, 768, 1320]) for (const etat of [{ deco: [] }, { deco: ['EAN50'], circ: 'ccr', bail: 1 }]) {
    const { ctx, p } = await ouvrir({ viewport: { width: largeur, height: 900 } }, { etat: { ...MES_REGLAGES, ...etat } });
    const v = await p.evaluate(() => {
      const cases = [...document.querySelectorAll('#tdb .read>div, #tdb .read2>div:not(.bandt)')], rangs = {}, trous = [];
      for (const c of cases) {
        const r = c.getBoundingClientRect(), k = [...c.querySelectorAll('.k')].map(e => e.getBoundingClientRect()), haut = k.filter(b => Math.abs(b.top - k[0].top) < 1);
        if (Math.abs(haut[0].left - r.left) > 1 || Math.abs(haut.at(-1).right - r.right) > 1) trous.push(c.innerText.slice(0, 30));
        for (const b of haut) (rangs[Math.round(r.top)] = rangs[Math.round(r.top)] || new Set()).add(Math.round(b.top) + ' ' + Math.round(b.height));
      }
      return { n: cases.length, trous, inegales: Object.values(rangs).filter(s => s.size > 1).map(s => [...s]) };
    });
    assert.deepEqual(v, { n: 10, trous: [], inegales: [] }, largeur + ' px'); await ctx.close();
  }
});
