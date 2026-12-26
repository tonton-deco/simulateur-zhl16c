/* Petit serveur local pour les tests ; « dossier » peut être changé en route pour simuler une mise en ligne. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json' };

export async function servir(dossier) {
  const s = { dossier, vus: [] }; // vus : chemins demandés
  const http = createServer(async (q, r) => {
    const chemin = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
    s.vus.push(chemin);
    try {
      const f = join(s.dossier, chemin.endsWith('/') ? chemin + 'index.html' : chemin), corps = await readFile(f);
      r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' }).end(corps);
    } catch { r.writeHead(404).end(); }
  });
  await new Promise(ok => http.listen(0, '127.0.0.1', ok));
  s.url = `http://localhost:${http.address().port}/`;
  s.fermer = () => new Promise(ok => { http.close(ok); http.closeAllConnections(); });
  return s;
}
