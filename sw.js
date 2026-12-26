// Cache hors ligne. Changer VERSION et DATE à chaque mise à jour des fichiers : le bas de page les affiche.
const VERSION = 'zhl16c-v211'; // DATE 2026-12-26
const FILES = ['./', './index.html', './manifest.webmanifest', './fonts/fonts.css',
  './fonts/Barlow-400.woff2', './fonts/Barlow-500.woff2', './fonts/Barlow-600.woff2',
  './fonts/BarlowSemiCondensed-500.woff2', './fonts/BarlowSemiCondensed-600.woff2', './fonts/BarlowSemiCondensed-700.woff2', './fonts/FiraSans-200.woff2',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './favicon-tonton-32.png', './favicon-tonton.ico'];
// cache: 'reload' : sans lui, une version publiée moins de 10 min après la précédente reprendrait les anciens fichiers du cache HTTP (max-age=600 sur GitHub Pages).
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
/* Le support (plusieurs Mo) ne se télécharge que si on l'ouvre. Il a son propre cache, que les mises à jour de l'appli gardent.
   Sa clé porte l'empreinte du fichier : tant que support.json annonce la même, il ressert sans rien retélécharger. */
const SUPPORT = 'support', PDF = new URL('./comprendre-la-decompression.pdf', self.location).href, cle = sha => PDF + '?sha256=' + sha;
async function garder(r) {
  const corps = await r.arrayBuffer(), sha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', corps))].map(x => x.toString(16).padStart(2, '0')).join('');
  const c = await caches.open(SUPPORT);
  await c.put(cle(sha), new Response(corps, { headers: { 'Content-Type': 'application/pdf' } }));
  for (const k of await c.keys()) if (k.url !== cle(sha)) await c.delete(k);
}
async function support(e) {
  const c = await caches.open(SUPPORT), vieux = async () => { const [k] = await c.keys(); return k && c.match(k); };
  try {
    const { sha256 } = await (await fetch('./support.json', { cache: 'no-cache' })).json(), ici = await c.match(cle(sha256));
    if (ici) return ici;
  } catch { const v = await vieux(); if (v) return v; }
  try {
    const r = await fetch(e.request.headers.has('range') ? e.request : PDF, { cache: 'no-cache' });
    if (r.status === 200) { const copie = r.clone(); e.waitUntil(garder(copie).catch(() => {})); }
    return r;
  } catch { return await vieux() || Response.error(); }
}
/* Images du décor : gardées dans leur propre cache dès qu'elles ont servi, d'une version à l'autre. L'adresse porte l'empreinte du fichier : une image changée remplace l'ancienne. */
const FOND = 'fond';
async function fond(e) {
  const c = await caches.open(FOND), ici = await c.match(e.request.url);
  if (ici) return ici;
  const r = await fetch(e.request);
  if (r.status === 200) {
    const copie = r.clone(), nom = u => new URL(u).pathname;
    e.waitUntil(c.put(e.request.url, copie).then(() => c.keys()).then(ks => Promise.all(ks.filter(k => k.url !== e.request.url && nom(k.url) === nom(e.request.url)).map(k => c.delete(k)))).catch(() => {}));
  }
  return r;
}
/* Avant la v194, le support était rangé avec l'appli : on le reprend au lieu de le retélécharger. */
async function reprendre() {
  if (await caches.has(SUPPORT)) return;
  const r = await caches.match(PDF); if (r) await garder(r);
}
self.addEventListener('activate', e => e.waitUntil(
  reprendre().catch(() => {}).then(() => caches.keys()).then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== SUPPORT && k !== FOND).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Réseau d'abord (revalidé) pour l'appli ; cache d'abord pour le reste.
const APP = new URL('./index.html', self.location).href, ROOT = new URL('./', self.location).href;
function fresh(e, key) {
  const range = e.request.headers.has('range');
  const net = range ? fetch(e.request, { cache: 'no-cache' }) : fetch(key, { cache: 'no-cache' });
  e.respondWith(net.then(r => {
    if (r.status === 200) { const c = r.clone(); e.waitUntil(caches.open(VERSION).then(x => x.put(key, c)).catch(() => {})); }
    return r;
  }).catch(() => caches.match(key).then(r => r || Response.error())));
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = e.request.url.split(/[?#]/)[0];
  if (u === PDF) { e.waitUntil(new Promise(ok => { e.respondWith(support(e).finally(ok)); })); return; }
  if (u === APP || u === ROOT) return fresh(e, APP);
  if (new URL(u).pathname.includes('/fond/')) return e.respondWith(fond(e));
  if (e.request.mode === 'navigate') return; // autre page : ne jamais la ranger à la place de l'appli
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
