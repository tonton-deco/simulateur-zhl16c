// Cache hors ligne. Changer VERSION et DATE à chaque mise à jour des fichiers : le bas de page les affiche.
const VERSION = 'zhl16c-v176'; // DATE 2026-12-24
const FILES = ['./', './index.html', './manifest.webmanifest', './fonts/fonts.css',
  './fonts/Barlow-400.woff2', './fonts/Barlow-500.woff2', './fonts/Barlow-600.woff2',
  './fonts/BarlowSemiCondensed-500.woff2', './fonts/BarlowSemiCondensed-600.woff2', './fonts/BarlowSemiCondensed-700.woff2', './fonts/FiraSans-200.woff2',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './favicon-tonton-32.png', './favicon-tonton.ico', './comprendre-la-decompression.pdf'];
// cache: 'reload' : sans lui, une version publiée moins de 10 min après la précédente reprendrait les anciens fichiers du cache HTTP (max-age=600 sur GitHub Pages).
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Réseau d'abord (revalidé) pour l'appli et le PDF, chacun rangé sous sa propre clé ; cache d'abord pour le reste.
const APP = new URL('./index.html', self.location).href, ROOT = new URL('./', self.location).href, PDF = new URL('./comprendre-la-decompression.pdf', self.location).href;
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
  if (u === PDF) return fresh(e, PDF);
  if (u === APP || u === ROOT) return fresh(e, APP);
  if (e.request.mode === 'navigate') return; // autre page : ne jamais la ranger à la place de l'appli
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
