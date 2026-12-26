/* Assemble l'appli à partir du dossier source/ :
     node outils/construire.mjs            → dossier site/, tel qu'il est mis en ligne
     node outils/construire.mjs --apercu   → apercu/index.html, page seule : polices Google, ni installation ni compteur de visites
   index.html reste un seul fichier : un appareil ne peut donc jamais mélanger des morceaux de deux versions. */
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = join(RACINE, 'source');

/* Fichiers publiés tels quels, en plus de index.html, engine.js et sw.js. */
const COPIES = ['.nojekyll', 'LICENSE', 'README.md', 'manifest.webmanifest', 'comprendre-la-decompression.pdf', 'support.json', 'partage.jpg', 'sitemap.xml', 'google02fd8d39a4715546.html',
  'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon-tonton-32.png', 'favicon-tonton.ico',
  ...readdirSync(join(RACINE, 'fonts')).map(f => 'fonts/' + f), ...readdirSync(join(RACINE, 'fond')).map(f => 'fond/' + f)];

/* Numéro et nombre de pages du support : support.json, écrit en même temps que le PDF. « @support(version) », « @support(pages) », « @support(jour) ». */
const enLettres = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).replace(/^1 /, '1er ');
export const SUPPORT = JSON.parse(readFileSync(join(RACINE, 'support.json'), 'utf8'));
SUPPORT.jour = enLettres(SUPPORT.date);

/* Numéro et date de l'appli, lus dans sw.js. « @appli(version) », « @appli(date) ». */
const LIGNE_VERSION = /^const VERSION = '(zhl16c-v(\d+))'; \/\/ DATE (\d{4}-\d\d-\d\d)$/m;
function lireVersion(sw) {
  const v = sw.match(LIGNE_VERSION);
  if (!v) throw new Error('VERSION ou DATE introuvable dans sw.js');
  return { ligne: v[0], cache: v[1], version: v[2], date: enLettres(v[3]) };
}
export const APPLI = lireVersion(readFileSync(join(RACINE, 'sw.js'), 'utf8'));

/* Images du décor : leur adresse porte l'empreinte du fichier. Une image changée est donc retéléchargée, une image inchangée reste en cache d'une version à l'autre. */
const FOND = /\bfond\/([\w-]+\.webp)/g;
const adresseFond = f => `fond/${f}?v=${createHash('sha256').update(readFileSync(join(RACINE, 'fond', f))).digest('hex').slice(0, 8)}`;

/* « @inclure fichier » seul sur sa ligne : contenu du fichier. « @image(fichier) » : image PNG intégrée à la page. */
const assemblerPage = modele => {
  const lire = f => readFileSync(join(SOURCE, f), 'utf8');
  const page = modele.replace(/^@inclure (.+)\n/gm, (_, f) => {
    const texte = lire(f);
    if (!texte.endsWith('\n')) throw new Error(`source/${f} doit finir par un retour à la ligne`);
    return texte;
  }).replace(/@image\(([^)]+\.png)\)/g, (_, f) => 'data:image/png;base64,' + readFileSync(join(SOURCE, f)).toString('base64'))
    .replace(FOND, (_, f) => adresseFond(f))
    .replace(/@support\((version|pages|jour)\)/g, (_, c) => SUPPORT[c])
    .replace(/@appli\((version|date)\)/g, (_, c) => APPLI[c]);
  const reste = page.match(/@(inclure|image|support|appli)\b.*/);
  if (reste) throw new Error('Inclusion non reconnue : ' + reste[0].slice(0, 80));
  return page;
};
export const assembler = () => assemblerPage(readFileSync(join(SOURCE, 'page.html'), 'utf8'));
/* La page des vidéos partage le décor de l'appli ; elle est un dossier plus bas. */
export const assemblerVideos = () => assemblerPage(readFileSync(join(RACINE, 'videos/index.html'), 'utf8')).replace(/(?<=["(])fond\//g, '../fond/');

/* Remplacement obligatoire : échoue si le texte cherché n'est pas présent exactement une fois. */
function remplacer(texte, avant, apres) {
  if (texte.split(avant).length !== 2) throw new Error('Texte attendu une seule fois : ' + String(avant).slice(0, 80));
  return texte.replace(avant, () => apres);
}

export function construireSite(dossier = join(RACINE, 'site')) {
  rmSync(dossier, { recursive: true, force: true });
  mkdirSync(join(dossier, 'fonts'), { recursive: true });
  for (const d of ['fond', 'videos']) mkdirSync(join(dossier, d), { recursive: true });
  for (const f of COPIES) copyFileSync(join(RACINE, f), join(dossier, f));
  writeFileSync(join(dossier, 'index.html'), assembler());
  writeFileSync(join(dossier, 'videos/index.html'), assemblerVideos());
  copyFileSync(join(SOURCE, 'moteur.js'), join(dossier, 'engine.js'));
  // L'empreinte des fichiers complète VERSION : le cache hors ligne change dès qu'un fichier change, même si VERSION a été oubliée.
  const sw = readFileSync(join(RACINE, 'sw.js'), 'utf8'), empreinte = createHash('sha256').update(sw);
  for (const f of ['index.html', 'videos/index.html', ...COPIES].filter(f => !/README|LICENSE|^google/.test(f)).sort()) empreinte.update(f).update(readFileSync(join(dossier, f)));
  const version = lireVersion(sw), complete = version.cache + '-' + empreinte.digest('hex').slice(0, 10);
  writeFileSync(join(dossier, 'sw.js'), remplacer(sw, version.ligne, `const VERSION = '${complete}';`));
  return { dossier, version: complete };
}

export function construireApercu(dossier = join(RACINE, 'apercu')) {
  let page = assembler().replace(/\bfond\/([\w-]+\.webp)\?v=\w+/g, (_, f) => 'data:image/webp;base64,' + readFileSync(join(RACINE, 'fond', f)).toString('base64'));
  page = remplacer(page, '<link rel="stylesheet" href="fonts/fonts.css">\n<link rel="manifest" href="manifest.webmanifest">\n',
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
    + '<link href="https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:wght@500;600;700&family=Barlow:wght@400;500;600&family=Fira+Sans:wght@200&display=swap" rel="stylesheet">\n');
  page = page.replace(/^<(link rel="(icon|apple-touch-icon|canonical)"|meta (property="og:|name="twitter:)).*\n/gm, '');
  page = remplacer(page, page.match(/^<p id="visites".*<\/p>(?=<\/footer>$)/m)?.[0], '');
  page = remplacer(page, '<script>\n' + readFileSync(join(SOURCE, 'js/compteur-de-visites.js'), 'utf8') + '</script>\n', '');
  page = remplacer(page, page.match(/^<script>if\('serviceWorker' in navigator\).*<\/script>\n/m)?.[0], '');
  page = remplacer(page, '<script>\n' + readFileSync(join(SOURCE, 'js/decor-hors-ligne.js'), 'utf8') + '</script>\n', '');
  rmSync(dossier, { recursive: true, force: true });
  mkdirSync(dossier, { recursive: true });
  writeFileSync(join(dossier, 'index.html'), page);
  return { dossier };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = process.argv.includes('--apercu') ? construireApercu() : construireSite();
  console.log('Construit : ' + r.dossier + (r.version ? ' (' + r.version + ')' : ''));
}
