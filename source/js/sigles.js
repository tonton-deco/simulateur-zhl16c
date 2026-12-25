// Sigles cliquables : définition sur place, tirée du lexique (#x-sigles).
(() => {
  const dl = document.querySelector('#x-sigles dl'); if (!dl) return;
  const map = new Map();
  dl.querySelectorAll('dt').forEach(dt => dt.textContent.split('/').forEach(t => map.set(t.trim(), dt)));
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const toks = [...map.keys()].sort((a, b) => b.length - a.length).map(t => t === 'EAN' ? 'EAN\\d*' : esc(t));
  const re = new RegExp(`(^|[^\\p{L}\\p{N}])(${toks.join('|')})(?![\\p{L}\\p{N}])`, 'gu');
  const key = m => map.has(m) ? m : m.replace(/\d+$/, '');
  const SKIP = 'button,a,input,select,option,textarea,label,svg,script,style,.sig,#x-sigles dl,#sigpop,.ttq,.ttline,.place,[hidden]';
  const UNIT = '.ttpop,.tt,details,.box,.read,.read2,header,section';
  const pop = document.createElement('div'); pop.id = 'sigpop'; pop.setAttribute('role', 'dialog'); pop.hidden = true; document.body.appendChild(pop);
  let cur = null;
  function wrap(root) {
    if (!root || root.nodeType !== 1 && root.nodeType !== 3) return;
    const el = root.nodeType === 3 ? root.parentElement : root; if (!el || el.closest(SKIP)) return;
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const nodes = []; while (tw.nextNode()) nodes.push(tw.currentNode);
    for (const n of nodes) {
      re.lastIndex = 0; if (!re.test(n.data)) continue;
      const unit = n.parentElement.closest(UNIT) || document.body;
      const used = new Set([...unit.querySelectorAll('.sig')].filter(s => s.closest(UNIT) === unit && !s.closest('.chips,#spset')).map(s => s.dataset.s));
      const txt = n.data, frag = document.createDocumentFragment(); let last = 0, hit = false, m;
      re.lastIndex = 0;
      while ((m = re.exec(txt))) {
        const k = key(m[2]); if (used.has(k)) continue;
        used.add(k); hit = true;
        const s0 = m.index + m[1].length;
        frag.append(txt.slice(last, s0));
        const sp = document.createElement('span'); sp.className = 'sig'; sp.dataset.s = k; sp.tabIndex = 0;
        sp.setAttribute('role', 'button'); sp.setAttribute('aria-haspopup', 'dialog'); sp.setAttribute('aria-expanded', 'false');
        sp.textContent = m[2]; frag.append(sp); last = s0 + m[2].length;
      }
      if (!hit) continue;
      frag.append(txt.slice(last)); n.replaceWith(frag);
    }
  }
  const mo = new MutationObserver(recs => {
    mo.disconnect();
    for (const r of recs) if (r.target !== pop && !pop.contains(r.target)) wrap(r.target);
    mo.takeRecords(); obs();
  });
  const obs = () => mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  function close(focus) {
    if (!cur) return; pop.hidden = true; cur.setAttribute('aria-expanded', 'false');
    if (focus && cur.isConnected) cur.focus(); cur = null;
  }
  function open(sp) {
    const dt = map.get(sp.dataset.s); if (!dt) return;
    if (cur) cur.setAttribute('aria-expanded', 'false');
    cur = sp; sp.setAttribute('aria-expanded', 'true');
    pop.innerHTML = `<p><b>${dt.innerHTML}</b> : ${dt.nextElementSibling.innerHTML}</p><a class="all" href="#x-sigles">Voir tout le lexique</a>`;
    pop.hidden = false; pop.className = '';
    const r = sp.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, vw = document.documentElement.clientWidth;
    const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), vw - w - 8);
    const up = r.bottom + h + 12 > innerHeight && r.top > h + 12;
    pop.className = up ? 'up' : 'dn';
    pop.style.left = (left + scrollX) + 'px';
    pop.style.top = (up ? r.top + scrollY - h - 9 : r.bottom + scrollY + 9) + 'px';
    pop.style.setProperty('--ax', Math.min(w - 22, Math.max(8, r.left + r.width / 2 - left - 7)) + 'px');
  }
  // Sigle dans un bouton : le navigateur attire vers lui un doigt posé à côté. Seul un toucher sur le sigle même ouvre sa définition ; ailleurs, c'est le bouton qui répond.
  let doigt = null;
  document.addEventListener('pointerdown', e => { doigt = e.clientX; }, true);
  document.addEventListener('click', e => {
    const sp = e.target.closest('button .sig'), x = doigt; doigt = null;
    if (!sp || x === null) return;
    const r = sp.getBoundingClientRect();
    if (x < r.left - 3 || x > r.right + 3) { e.stopPropagation(); e.preventDefault(); sp.closest('button').click(); }
  }, true);
  document.addEventListener('click', e => {
    const sp = e.target.closest('.sig');
    if (sp) { e.preventDefault(); if (cur === sp && !pop.hidden) close(); else open(sp); return; }
    const all = e.target.closest('#sigpop .all');
    if (all) { e.preventDefault(); const from = cur; close(); jumpTo('x-sigles', from); return; }
    if (!e.target.closest('#sigpop')) close();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && cur) { close(true); return; }
    const sp = e.target.closest && e.target.closest('.sig');
    if (sp && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (cur === sp && !pop.hidden) close(); else open(sp); }
  });
  addEventListener('resize', () => close());
  wrap(document.body); obs();
})();

