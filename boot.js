'use strict';
(function () {
  migrateOld(); const test = new URLSearchParams(location.hash.slice(1)); const hasTest = test.get('t') || test.get('v') || test.get('ex'); S.m = S.m && S.pid ? S.m : G.empty(); if (S.pid && !hasTest) { /* se abre desde inicio */ }
  $('#projName').value = S.m.info.name;
  buildTools(); updateUndoBtns();
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get('t')) S.tool = hash.get('t');
  if (hash.get('side')) { S.elevSide = hash.get('side'); $$('#elevSides button').forEach(x => x.classList.toggle('on', x.dataset.side === S.elevSide)); }
  if (hash.get('p')) { S.v3name = hash.get('p'); $$('#v3presets button').forEach(x => x.classList.toggle('on', x.dataset.p === S.v3name)); }
  if (hash.get('sun')) S.m.sun = +hash.get('sun');
  if (hash.get('sel')) { const k = hash.get('sel'); const it = (S.m.ops[+k] ? { type: 'op', id: S.m.ops[+k].id } : null); S.sel = it; }
  if (hash.get('cam')) window.__cam = hash.get('cam');
  buildTools();
  const go = () => { setView(hash.get('v') || 'plan'); renderPanel(); fitPlan(); renderPlan(); if (hash.get('foc')) { const [ty, ix] = hash.get('foc').split(':'), mp = { wall: S.m.walls, op: S.m.ops, floor: S.m.floors, col: S.m.cols, room: S.m.rooms }; if (mp[ty] && mp[ty][+ix]) setTimeout(() => enterFocus({ type: ty, id: mp[ty][+ix].id }), 500); } };
  requestAnimationFrame(() => requestAnimationFrame(go));
  if (!hasTest) { if (!idxGet().length) { S.m = G.starter(); S.pid = newId(); save(); $('#projName').value = S.m.info.name; setTimeout(() => setTool('muro'), 50); } else setTimeout(showHome, 100); }
  if (hash.get('ex')) S.m = G.example();
  let rt = 0; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (S.view === 'plan') { fitPlan(); } renderAll(); if (S.view === '3d') render3D(false); }, 120); });
  window.addEventListener('beforeunload', save); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  try { if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) navigator.serviceWorker.register('sw.js').catch(() => { }); } catch (e) { }
  window.addEventListener('error', e => { try { console.log('ERR ' + e.message + ' @' + e.filename + ':' + e.lineno); } catch (_) { } });
})();

try { new ResizeObserver(() => { if (S.view !== 'plan') return; if (S.focus) fitFocus(); else { if (S._fit === [S.pv.s, S.pv.ox, S.pv.oy].join()) fitPlan(); renderPlan(); } }).observe($('#cPlan')); } catch (e) { }
