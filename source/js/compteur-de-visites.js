// Compteur de visites GoatCounter, sans script tiers : une requête /count par ouverture (paramètres : https://www.goatcounter.com/help/pixel).
// Seulement sur le site public ; un échec (hors ligne, bloqueur) est sans effet. 'skipgc' est la clé d'exclusion de GoatCounter.
(() => {
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
  const off = () => store('skipgc') === 't';
  const count = (path, title, event) => {
    if (off() || navigator.webdriver || !navigator.onLine || location.hostname !== 'tonton-deco.github.io' || window.top !== window) return;
    const from = document.referrer && new URL(document.referrer).host !== location.host ? document.referrer : '';
    const q = new URLSearchParams({ p: path, t: title, r: event ? '' : from, rnd: Math.random().toString(36).slice(2, 7) });
    if (event) q.set('e', 'true');
    try { navigator.sendBeacon('https://tonton-deco.goatcounter.com/count?' + q); } catch (e) { /* sans effet */ }
  };
  const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const open = () => installed ? count('/appli-installee', 'Ouverture depuis l’appli installée') : count('/navigateur', 'Ouverture dans un navigateur');
  if (document.visibilityState === 'visible') open();
  else document.addEventListener('visibilitychange', open, { once: true });
  addEventListener('appinstalled', () => count('installation', 'Installation de l’appli', true));
  const b = document.getElementById('nocount'), t = document.getElementById('nocount-s');
  const show = () => { b.textContent = off() ? 'Compter à nouveau mes visites' : 'Ne pas compter mes visites sur cet appareil'; t.textContent = off() ? '✓ Vos visites ne sont pas comptées ici.' : ''; };
  b.onclick = () => { store('skipgc', off() ? null : 't'); show(); };
  show();
})();
