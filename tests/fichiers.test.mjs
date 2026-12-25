/* Contrôle des fichiers mis en ligne : assemblage, liste du cache hors ligne, liens internes. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { assembler, construireApercu, APPLI, SUPPORT } from '../outils/construire.mjs';

const RACINE = join(import.meta.dirname, '..'), SITE = join(RACINE, 'site');
const lire = f => readFileSync(join(SITE, f), 'utf8'), page = lire('index.html');

test('tous les morceaux de source/ sont utilisés, une seule fois', () => {
  const dir = d => readdirSync(join(RACINE, 'source', d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? dir(join(d, e.name)) : [join(d, e.name)]);
  const textes = dir('').filter(f => !f.endsWith('.png')).map(f => readFileSync(join(RACINE, 'source', f), 'utf8')).join('\n');
  for (const f of dir('').filter(f => f !== 'page.html')) {
    const n = f.endsWith('.png') ? Math.min(1, textes.split(`@image(${f})`).length - 1) : textes.split(`@inclure ${f}\n`).length - 1;
    assert.equal(n, 1, `source/${f} inclus ${n} fois`);
  }
  assert.equal(page, assembler());
});

test('le numéro du support affiché est celui du PDF publié', () => {
  assert.equal(createHash('sha256').update(readFileSync(join(SITE, 'comprendre-la-decompression.pdf'))).digest('hex'), SUPPORT.sha256, 'support.json et le PDF doivent être changés ensemble');
  assert.ok(page.includes(`(version ${SUPPORT.version}, PDF, ${SUPPORT.pages} pages)`));
});

test('le bas de page affiche la version et la date lues dans sw.js et support.json', () => {
  const pied = page.match(/<footer[\s\S]*<\/footer>/)[0];
  assert.ok(lire('sw.js').includes(`'zhl16c-v${APPLI.version}-`));
  assert.ok(pied.includes(`version ${APPLI.version}</a></b>, mise à jour du ${APPLI.date} · support d'étude version ${SUPPORT.version}, du ${SUPPORT.jour}<`));
  assert.match(APPLI.date, /^\d+(er)? [a-zéû]+ 20\d\d$/);
});

test('les notes de version commencent par la version mise en ligne, avec sa date et ses changements', () => {
  const [tete, ...suite] = page.match(/<details id="notes">[\s\S]*?<\/details>/)[0].split('<h3>').slice(1);
  assert.ok(tete.startsWith(`Version ${APPLI.version} · ${APPLI.date}</h3>`), 'ajouter la nouvelle version en haut de source/html/notes-de-version.html');
  assert.match(tete, /<li>.{20,}<\/li>/); assert.ok(suite.length > 5);
});

test('le code de la page est lisible par le navigateur', () => {
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.ok(scripts.length >= 4);
  scripts.forEach(s => new vm.Script(s));
  new vm.Script(lire('sw.js'));
});

test('hors ligne : chaque fichier de la liste existe, et la page n\'en demande aucun autre', () => {
  const liste = vm.runInNewContext(lire('sw.js').match(/const FILES = (\[[\s\S]*?\]);/)[1]).map(f => f.replace('./', ''));
  for (const f of liste) assert.ok(existsSync(join(SITE, f)), `${f} est dans sw.js mais pas dans site/`);
  const demandes = [...page.matchAll(/<(?:link|img|script)\b[^>]*?\b(?:href|src)="([^":]+)"/g)].map(m => m[1])
    .concat([...lire('fonts/fonts.css').matchAll(/url\(['"]?([^'")]+)/g)].map(m => 'fonts/' + m[1].replace('./', '')),
      JSON.parse(lire('manifest.webmanifest')).icons.map(i => i.src));
  assert.ok(demandes.length > 10);
  for (const f of demandes) assert.ok(liste.includes(f), `${f} est utilisé mais absent de la liste de sw.js`);
});

test('chaque identifiant est unique et chaque lien interne mène quelque part', () => {
  const html = page.replace(/<script>[\s\S]*?<\/script>/g, ''), ids = [...html.matchAll(/\sid="([^"$]+)"/g)].map(m => m[1]);
  assert.deepEqual(ids.filter((x, i) => ids.indexOf(x) !== i), []);
  const cibles = [...page.matchAll(/(?:href="#|data-open="|data-tip="|aria-controls="|xr\(')([\w-]+)["']/g)].map(m => m[1]);
  // Encadrés créés par le code
  const parLeCode = [...page.matchAll(/id="([\w-]+)"/g)].map(m => m[1]);
  assert.deepEqual([...new Set(cibles)].filter(c => !ids.includes(c) && !parLeCode.includes(c)), []);
});

test('la page d\'aperçu se construit, sans compteur ni installation', () => {
  construireApercu();
  const a = readFileSync(join(RACINE, 'apercu/index.html'), 'utf8');
  assert.doesNotMatch(a, /goatcounter|serviceWorker|manifest\.webmanifest|fonts\/fonts\.css/i);
  assert.match(a, /<\/body><\/html>\n$/);
});
