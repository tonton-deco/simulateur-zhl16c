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
const COPIES = ['.nojekyll', 'LICENSE', 'README.md', 'manifest.webmanifest', 'comprendre-la-decompression.pdf', 'partage.jpg',
  'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon-tonton-32.png', 'favicon-tonton.ico',
  ...readdirSync(join(RACINE, 'fonts')).map(f => 'fonts/' + f)];

/* Numéro et nombre de pages du support : support.json, écrit en même temps que le PDF. « @support(version) », « @support(pages) ». */
export const SUPPORT = JSON.parse(readFileSync(join(RACINE, 'support.json'), 'utf8'));

/* « @inclure fichier » seul sur sa ligne : contenu du fichier. « @image(fichier) » : image PNG intégrée à la page. */
export function assembler() {
  const lire = f => readFileSync(join(SOURCE, f), 'utf8');
  const page = lire('page.html').replace(/^@inclure (.+)\n/gm, (_, f) => {
    const texte = lire(f);
    if (!texte.endsWith('\n')) throw new Error(`source/${f} doit finir par un retour à la ligne`);
    return texte;
  }).replace(/@image\(([^)]+\.png)\)/g, (_, f) => 'data:image/png;base64,' + readFileSync(join(SOURCE, f)).toString('base64'))
    .replace(/@support\((version|pages)\)/g, (_, c) => SUPPORT[c]);
  const reste = page.match(/@(inclure|image|support)\b.*/);
  if (reste) throw new Error('Inclusion non reconnue : ' + reste[0].slice(0, 80));
  return page;
}

/* Remplacement obligatoire : échoue si le texte cherché n'est pas présent exactement une fois. */
function remplacer(texte, avant, apres) {
  if (texte.split(avant).length !== 2) throw new Error('Texte attendu une seule fois : ' + String(avant).slice(0, 80));
  return texte.replace(avant, () => apres);
}

export function construireSite(dossier = join(RACINE, 'site')) {
  rmSync(dossier, { recursive: true, force: true });
  mkdirSync(join(dossier, 'fonts'), { recursive: true });
  for (const f of COPIES) copyFileSync(join(RACINE, f), join(dossier, f));
  writeFileSync(join(dossier, 'index.html'), assembler());
  copyFileSync(join(SOURCE, 'moteur.js'), join(dossier, 'engine.js'));
  // L'empreinte des fichiers complète VERSION : le cache hors ligne change dès qu'un fichier change, même si VERSION a été oubliée.
  const sw = readFileSync(join(RACINE, 'sw.js'), 'utf8'), empreinte = createHash('sha256').update(sw);
  for (const f of ['index.html', ...COPIES].filter(f => !/README|LICENSE/.test(f)).sort()) empreinte.update(f).update(readFileSync(join(dossier, f)));
  const version = sw.match(/^const VERSION = '(zhl16c-v\d+)';$/m);
  if (!version) throw new Error('VERSION introuvable dans sw.js');
  const complete = version[1] + '-' + empreinte.digest('hex').slice(0, 10);
  writeFileSync(join(dossier, 'sw.js'), remplacer(sw, version[0], `const VERSION = '${complete}';`));
  return { dossier, version: complete };
}

export function construireApercu(dossier = join(RACINE, 'apercu')) {
  let page = assembler();
  page = remplacer(page, '<link rel="stylesheet" href="fonts/fonts.css">\n<link rel="manifest" href="manifest.webmanifest">\n',
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
    + '<link href="https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:wght@500;600;700&family=Barlow:wght@400;500;600&family=Fira+Sans:wght@200&display=swap" rel="stylesheet">\n');
  page = page.replace(/^<(link rel="(icon|apple-touch-icon)"|meta (property="og:|name="twitter:)).*\n/gm, '');
  page = remplacer(page, page.match(/^<p id="visites".*<\/p>(?=<\/footer>$)/m)?.[0], '');
  page = remplacer(page, '<script>\n' + readFileSync(join(SOURCE, 'js/compteur-de-visites.js'), 'utf8') + '</script>\n', '');
  page = remplacer(page, page.match(/^<script>if\('serviceWorker' in navigator\).*<\/script>\n/m)?.[0], '');
  rmSync(dossier, { recursive: true, force: true });
  mkdirSync(dossier, { recursive: true });
  writeFileSync(join(dossier, 'index.html'), page);
  return { dossier };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = process.argv.includes('--apercu') ? construireApercu() : construireSite();
  console.log('Construit : ' + r.dossier + (r.version ? ' (' + r.version + ')' : ''));
}
