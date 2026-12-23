/* Contrôle des écrans dans un vrai navigateur, au format ordinateur et téléphone : tout s'ouvre, aucune erreur,
   aucune valeur absurde, et l'appli marche hors ligne comme après une mise à jour. */
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after, before } from 'node:test';
import { chromium } from 'playwright';
import M from './moteur.mjs';
import { servir } from './serveur.mjs';

const SITE = join(import.meta.dirname, '..', 'site');
const ECRANS = { ordinateur: { viewport: { width: 1280, height: 900 } }, telephone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } };
let nav, serveur;
before(async () => { nav = await chromium.launch(); serveur = await servir(SITE); });
after(async () => { await nav?.close(); await serveur?.fermer(); });

/* Ouvre l'appli ; toute erreur du navigateur est retenue dans « erreurs ». */
async function ouvrir(options = {}, { hash = '', etat } = {}) {
  const ctx = await nav.newContext({ serviceWorkers: 'block', reducedMotion: 'reduce', ...options }), p = await ctx.newPage(), erreurs = [];
  p.setDefaultTimeout(10000);
  p.on('pageerror', e => erreurs.push('erreur : ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED/.test(m.text())) erreurs.push('console : ' + m.text()); });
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
      await p.click('#tapcue');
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
        await saine(p, erreurs, `bulle ${b}`); await bouton.click();
      }
      for (const c of await p.locator('.calcq').all()) { await c.click(); await saine(p, erreurs, 'Voir le calcul'); }
    }

    // Rubriques repliées, sigles, liens « ? » et retour
    for (const s of await p.locator('#comprendre details > summary').all()) { await s.click(); await saine(p, erreurs, 'rubrique ' + await s.innerText()); }
    await p.locator('.sig:visible').first().click(); assert.ok(await p.isVisible('#sigpop')); await saine(p, erreurs, 'sigle'); await p.keyboard.press('Escape');
    for (const q of await p.locator('.read .q:visible, .read2 .q:visible').all()) { await q.click(); await calme(p); await saine(p, erreurs, 'lien « ? »'); if (await p.isVisible('#backbtn')) await p.click('#backbtn'); }

    // Comparaison
    await p.click('#cmpbtn'); await saine(p, erreurs, 'comparaison');
    await p.click('#bcirc [data-c=ccr]'); await saine(p, erreurs, 'comparaison CCR'); await p.click('#bcirc [data-c=oc]');
    await p.locator('#bgasB button').last().click(); await p.locator('#bdeco button').first().click();
    for (const k of ['eb', 'p1', 'out', 't']) { await p.click(`#cmpsync-b [data-k=${k}]`); await saine(p, erreurs, 'comparaison, ' + k); }
    assert.ok(await p.locator('#cmptab tbody tr').count() >= 10); await p.click('#cmpbtn');

    // Recycleur et bailout
    await p.click('#circ [data-c=ccr]'); await saine(p, erreurs, 'CCR');
    await p.click('#bail [data-b="1"]'); await saine(p, erreurs, 'bailout'); await p.click('#circ [data-c=oc]');

    // Exercices
    await p.click('#exbtn');
    for (const niveau of ['r', 't']) {
      await p.click(`#exlvl [data-l=${niveau}]`); await saine(p, erreurs, 'exercice'); await p.click('#exchk');
      assert.match(await p.innerText('#exscore'), /Score\s:\s\d\s\/\s4/); await saine(p, erreurs, 'exercice corrigé'); await p.click('#exapp'); await saine(p, erreurs, 'exercice dans le simulateur');
    }
    await ctx.close();
  });
}

test('80 réglages au hasard : rien d\'absurde à l\'écran, et le plan affiché est celui du moteur', async () => {
  let graine = 12345; const alea = () => (graine = graine * 1103515245 + 12345 & 0x7fffffff) / 0x7fffffff, choix = l => l[Math.floor(alea() * l.length)];
  const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone), DECO = { EAN50: 50, EAN80: 80, O2: 100 };
  let verifies = 0, avecPaliers = 0;
  for (let k = 0; k < 80; k++) {
    await p.locator(`#circ [data-c=${alea() < .25 ? 'ccr' : 'oc'}]`).click();
    if (await p.isVisible('#bail')) await p.locator('#bail button').nth(alea() < .5 ? 0 : 1).click();
    await p.locator('#gas button').nth(Math.floor(alea() * 7)).click();
    if (await p.isVisible('#deco')) await p.locator('#deco button').nth(Math.floor(alea() * 3)).click();
    await regler(p, 'dep', 10 + Math.floor(alea() * 91)); await regler(p, 'bot', choix([5, 5, 10, 15, 20, 30])); await regler(p, 'vdesc', choix([5, 10, 20, 30]));
    if (alea() < .5) await p.locator('#gfp button').nth(Math.floor(alea() * 6)).click();
    else { await regler(p, 'gfl', choix([10, 20, 40, 60, 100])); await regler(p, 'gfh', choix([30, 70, 85, 100])); }
    if (await p.isVisible('#meth')) await p.locator('#meth button').nth(Math.floor(alea() * 3)).click();
    await calme(p); await regler(p, 'cur', Math.floor(alea() * 1001));
    const st = await lireEtat(p), ou = JSON.stringify(st);
    await saine(p, erreurs, ou);
    if (st.circ !== 'oc') continue;
    const deco = Object.entries(DECO).filter(([n]) => st.deco.includes(n)).map(([name, o]) => ({ name, o2: o / 100, he: 0, sw: M.switchDepth(o / 100) }));
    const r = M.simulate(st.dep, st.bot, st.lo / 100, st.hi / 100, { name: 'fond', o2: st.o2, he: st.he }, deco, { vdesc: st.vdesc });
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

test('gaz dangereux : alerte affichée et lecture interrompue', async () => {
  const { ctx, p, erreurs } = await ouvrir(ECRANS.telephone);
  await regler(p, 'dep', 70); await calme(p);
  assert.match(await p.innerText('#moddead'), /DANGER DE MORT/); assert.ok(await p.isVisible('#planwarn'));
  await p.click('#play'); await p.waitForSelector('#stopdlg:not([hidden])', { timeout: 30000 }); await saine(p, erreurs, 'arrêt');
  await p.click('#stopdlg-go'); await calme(p); assert.ok(!await p.isVisible('#stopdlg')); await p.click('#play'); await saine(p, erreurs, 'reprise'); await ctx.close();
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
    assert.doesNotMatch(texte, cases.length === 1 ? /À gauche|À droite|deux valeurs/ : /deuxième case/, `instant ${i}`);
    annonces.push([cases.length, /apparaîtra plus tard/.test(texte), /peut apparaître, mais plus/.test(texte)]);
  }
  const der = annonces.findLastIndex(a => a[0] === 2);
  annonces.forEach(([n, oui, plus], i) => assert.deepEqual([oui, plus], n === 2 ? [false, false] : [i < der, i > der], `annonce ${i}`));
  assert.deepEqual([...vus].sort(), [1, 2]); await saine(p, erreurs, 'fiche'); await ctx.close();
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
      const pret = () => p.evaluate(async x => { const c = await caches.keys(); return c.length === 1 && c[0].startsWith(x) && !!navigator.serviceWorker.controller; }, v);
      for (const fin = Date.now() + 30000; !await pret();) { assert.ok(Date.now() < fin, `cache ${v} absent`); await p.waitForTimeout(100); }
    };
    const police = () => p.evaluate(async () => (await (await fetch('fonts/fonts.css')).text()).startsWith('/* V2'));
    await cache('zhl16c-');
    await ctx.setOffline(true); await p.reload(); await saine(p, erreurs, 'hors ligne');
    assert.equal(await p.locator('#bars [data-i]').count() >= 16, true);
    assert.ok(await p.evaluate(async () => (await (await fetch('comprendre-la-decompression.pdf')).blob()).size > 1e6), 'support PDF hors ligne');
    assert.equal(await police(), false);

    serveur.dossier = v2; await ctx.setOffline(false); await p.reload();
    assert.match(await p.title(), /^V2 /, 'la nouvelle version s\'affiche dès l\'ouverture');
    await cache('v2-'); await ctx.setOffline(true); await p.reload();
    assert.match(await p.title(), /^V2 /); assert.equal(await police(), true); await saine(p, erreurs, 'hors ligne après mise à jour'); await ctx.close();
  } finally { serveur.dossier = SITE; rmSync(v2, { recursive: true, force: true }); }
});
