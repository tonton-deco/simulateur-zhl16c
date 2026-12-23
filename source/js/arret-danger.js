// Arrêt de « Plouf ! » quand la PpO₂ de l'instant devient dangereuse (une fois par lecture et par type de danger).
const stopDlg = (() => {
  const d = document.createElement('div'); d.id = 'stopdlg'; d.hidden = true;
  d.innerHTML = '<div class="box2" role="alertdialog" aria-modal="true" aria-labelledby="stopdlg-t" aria-describedby="stopdlg-p"><h3 id="stopdlg-t">☠︎ Plongée interrompue</h3><p id="stopdlg-p"></p><div class="acts"><button type="button" id="stopdlg-gas">Changer de gaz</button><button type="button" class="sec" id="stopdlg-go">Continuer pour comprendre</button></div></div>';
  document.body.appendChild(d); return d;
})();
let stopRet = null;
function dangerStop() {
  if (!timer) return;
  const s = sim.S[idx()], k = dangerKind(s.gas, s.d); if (!k || playAck.has(k)) return;
  playAck.add(k); stopKind = k; stop();
  const po = ppO2(s.gas, pAmb(s.d)), where = s.d < 0.5 ? 'en surface' : `à ${f(s.d, 0)} m`;
  document.getElementById('stopdlg-p').textContent = k === 'hyper'
    ? `${where[0].toUpperCase() + where.slice(1)} : PpO₂ de ${f(po, 2)} bar, au-delà de 1,6 bar. À cette profondeur, ce gaz peut tuer : convulsion, puis noyade.`
    : `${where[0].toUpperCase() + where.slice(1)} : PpO₂ de ${f(po, 2)} bar, sous 0,16 bar. Ce gaz peut faire perdre connaissance sans prévenir, puis noyer.`;
  stopRet = document.activeElement; stopDlg.hidden = false; document.getElementById('stopdlg-gas').focus();
}
function closeStop(focusBack) { stopDlg.hidden = true; if (focusBack && stopRet && stopRet.focus) stopRet.focus(); }
document.getElementById('stopdlg-gas').onclick = () => { closeStop(false); jumpTo('gas-l', null); const b = document.querySelector('#gas button.on') || document.querySelector('#gas button'); if (b) b.focus({ preventScroll: true }); };
document.getElementById('stopdlg-go').onclick = () => { closeStop(false); ackResume = true; if (stopKind === 'hyper') hyperGo = true; $('play').click(); };
stopDlg.addEventListener('keydown', e => {
  if (e.key === 'Escape') { e.preventDefault(); closeStop(true); return; }
  if (e.key === 'Tab') { const bs = [...stopDlg.querySelectorAll('button')], i = bs.indexOf(document.activeElement); e.preventDefault(); bs[(i + (e.shiftKey ? bs.length - 1 : 1)) % bs.length].focus(); }
});
stopDlg.addEventListener('click', e => { if (e.target === stopDlg) closeStop(true); });
