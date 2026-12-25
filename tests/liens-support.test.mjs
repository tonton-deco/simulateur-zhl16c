/* Liens entre l'appli et le support PDF, dans les deux sens : tout est lu dans le PDF publié, rien n'est écrit à la main. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..'), lire = f => readFileSync(join(RACINE, f), 'utf8'), SITE = 'https://tonton-deco.github.io/simulateur-zhl16c/';
const pdf = await getDocument({ data: new Uint8Array(readFileSync(join(RACINE, 'comprendre-la-decompression.pdf'))), verbosity: 0 }).promise;
const etiquettes = await pdf.getPageLabels(), pageDe = async nom => { const d = await pdf.getDestination(nom); return d ? pdf.getPageIndex(d[0]) : -1; }; // etiquettes : numéros imprimés en bas des pages (« 45 bis » compris)

test('appli vers support : chaque page citée est celle où mène le lien', async () => {
  const sources = ['html', 'js'].flatMap(d => readdirSync(join(RACINE, 'source', d)).filter(f => /\.(html|js)$/.test(f)).map(f => `source/${d}/${f}`)), liens = [];
  for (const f of sources) {
    const t = lire(f);
    for (const [, type, cible, texte] of t.matchAll(/(?:\.pdf#|\$\{D\})(page|nameddest)=([\w.]+)"[^>]*>(.*?)<\/a>/g)) liens.push([f, type, cible, texte]);
    for (const [, sec, texte] of t.matchAll(/sup: \['([\d.]+)', '([^']+)'\]/g)) liens.push([f, 'nameddest', 'section.' + sec, texte]);
  }
  assert.equal(liens.length, sources.reduce((n, f) => n + (lire(f).match(/(?:page|nameddest)=(?!\$)[\w.]+"|sup: \['/g) || []).length, 0), 'un lien vers le support n\'est pas relu');
  let pages = 0;
  for (const [f, type, cible, brut] of liens) {
    const texte = brut.replace(/<[^>]+>|\u00a0/g, m => m === '\u00a0' ? ' ' : ''), ou = `${f}, « ${texte} » (${cible})`;
    let i = cible - 1; if (type === 'nameddest') { i = await pageDe(cible); assert.ok(i >= 0, `${ou} : cette destination n'existe pas dans le PDF`); }
    assert.ok(i >= 0 && i < pdf.numPages, ou);
    const m = texte.match(/p\. (\d+(?: (?:bis|ter))?)(?:-(\d+))?/); if (!m) continue; pages++;
    assert.equal(etiquettes[i], m[1], `${ou} : le lien mène à la page ${etiquettes[i]}`);
    if (m[2]) assert.ok(etiquettes.indexOf(m[2]) > i, ou);
    const fin = texte.match(/§ [\d.]+-([\d.]+)/); // « § 2.1-2.2, p. 19-21 » : la dernière section citée est bien dans ces pages
    if (fin) { const j = await pageDe('section.' + fin[1]); assert.ok(j >= i && j <= etiquettes.indexOf(m[2] || m[1]), `${ou} : le § ${fin[1]} commence page ${etiquettes[j]}`); }
  }
  assert.ok(pages >= 30, `${pages} pages contrôlées seulement`);
});

test('support vers appli : chaque lien et chaque renvoi interne du PDF mène quelque part', async () => {
  const appli = lire('site/index.html'), videos = lire('videos/index.html'), redirige = JSON.parse(videos.match(/const V=(\{.*?\});/)[1]), vus = new Set(), existe = (t, id) => new RegExp(`\\sid="${id.replace(/\W/g, '\\$&')}"`).test(t);
  for (let n = 1; n <= pdf.numPages; n++) for (const a of await (await pdf.getPage(n)).getAnnotations()) {
    // Appels de note des encadrés : la note est sur la même page, LaTeX n'y met pas de cible.
    if (typeof a.dest === 'string' && !a.dest.startsWith('Hfootnote.')) assert.ok(await pageDe(a.dest) >= 0, `page ${etiquettes[n - 1]} : renvoi interne ${a.dest}`);
    const u = a.unsafeUrl || a.url; if (!u?.startsWith(SITE)) continue; vus.add(u);
    const [chemin, id = ''] = u.slice(SITE.length).split('#'), ou = `page ${etiquettes[n - 1]} : ${u}`;
    assert.ok(['', 'videos/', 'comprendre-la-decompression.pdf'].includes(chemin), ou);
    const parcours = chemin === '' && id.match(/^parcours-(\d+)$/); if (parcours) { assert.ok(+parcours[1] >= 1 && +parcours[1] <= lire('source/js/parcours.js').match(/voir: \[/g).length, ou); continue; }
    if (id) assert.ok(existe(chemin ? videos : appli, chemin ? 'v-' + id : id) && (!chemin || redirige[id]), ou); // videos/#otu renvoie aussitôt vers YouTube
  }
  assert.ok(vus.size >= 30, `${vus.size} liens lus seulement`);
});
