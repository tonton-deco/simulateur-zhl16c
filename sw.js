// Cache hors ligne. Changer VERSION à chaque mise à jour des fichiers.
const VERSION = 'zhl16c-v107';
const FILES = ['./', './index.html', './manifest.webmanifest', './fonts/fonts.css',
  './fonts/Barlow-400.woff2', './fonts/Barlow-500.woff2', './fonts/Barlow-600.woff2',
  './fonts/BarlowSemiCondensed-500.woff2', './fonts/BarlowSemiCondensed-600.woff2', './fonts/BarlowSemiCondensed-700.woff2', './fonts/FiraSans-200.woff2',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './favicon-tonton-32.png', './favicon-tonton.ico', './comprendre-la-decompression.pdf'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Réseau d'abord pour la page (mises à jour), cache sinon ; cache d'abord pour le reste.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(VERSION).then(x => x.put('./index.html', c)); return r; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
