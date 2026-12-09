'use strict';
/* ===== Estado, historial, interacción en planta ===== */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const S = {
  m: null, sel: null, tool: 'sel', view: 'plan', undo: [], redo: [], pv: { ox: 40, oy: 40, s: 40 }, hand: false, draft: null, elevSide: 'S', elevV: { ox: 0, oy: 0, s: 40, fit: true },
  defs: { door: { mat: 'madera', w: 0.9, hinge: 'L', swingIn: true, head: 2.1 }, win: { w: 1.2, h: 1.2, head: 2.1, div: 0, arch: false }, floorMat: 'ceramica', floorMode: 'rect', roofedNew: true, colSize: 0.25, wallMode: 'line', terrMode: null, plantKind: 'arbol' },
  imported: null, impT: { x: 0, z: 0, s: 1, rot: 0 }, v3name: 'calle', dirty3: true, roomIdx: 0
};
const LSI = 'easyplan.idx', LSP = 'easyplan.p.';
function idxGet() { try { return JSON.parse(localStorage.getItem(LSI) || '[]'); } catch (e) { return []; } }
function newId() { return 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }
function save() { try { if (!S.pid) return; localStorage.setItem(LSP + S.pid, JSON.stringify(S.m)); const ix = idxGet().filter(q => q.id !== S.pid); ix.unshift({ id: S.pid, name: S.m.info.name, t: Date.now(), a: Math.round(G.polyArea(S.m.terrain.pts)) }); localStorage.setItem(LSI, JSON.stringify(ix)); } catch (e) { } }
function loadP(id) { try { const t = localStorage.getItem(LSP + id); if (t) { const m = JSON.parse(t); if (m && m.walls) return G.migrate(m); } } catch (e) { } return null; }
function migrateOld() { try { if (idxGet().length) return; const t = localStorage.getItem('easyhouse.v1'); if (t) { const m = JSON.parse(t); if (m && m.walls) { S.m = G.migrate(m); S.pid = newId(); save(); } } } catch (e) { } }
G.migrate = m => { const e = G.empty(); Object.keys(e).forEach(k => { if (m[k] === undefined) m[k] = e[k]; }); m.layers = Object.assign({}, e.layers, m.layers); m.perim = Object.assign({}, e.perim, m.perim); m.roof = Object.assign({}, e.roof, m.roof); return m; };
let saveT = 0;
function changed() { S.dirty3 = true; clearTimeout(saveT); saveT = setTimeout(save, 400); updateUndoBtns(); renderAll(); renderPanel(); }
function snap() { S.undo.push(JSON.stringify(S.m)); if (S.undo.length > 60) S.undo.shift(); S.redo = []; }
function act(fn) { snap(); fn(); try { if (!HSEEN[S.tool]) { HSEEN[S.tool] = 1; localStorage.setItem('easyplan.h', JSON.stringify(HSEEN)); } } catch (_) { } changed(); }
let HSEEN = {}; try { HSEEN = JSON.parse(localStorage.getItem('easyplan.h') || '{}'); } catch (_) { }
function undo() { if (!S.undo.length) return; S.redo.push(JSON.stringify(S.m)); S.m = JSON.parse(S.undo.pop()); fixSel(); changed(); }
function redo() { if (!S.redo.length) return; S.undo.push(JSON.stringify(S.m)); S.m = JSON.parse(S.redo.pop()); fixSel(); changed(); }
function updateUndoBtns() { $('#bUndo').disabled = !S.undo.length; $('#bRedo').disabled = !S.redo.length; }
function fixSel() { if (S.sel && !getSel()) S.sel = null; }
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2200); }
function D() { return G.derive(S.m); }
function RD() { const d = D(); if (d._rd === undefined) d._rd = G.roofData(S.m, d); return d._rd; }
function getSel() {
  const s = S.sel, m = S.m; if (!s) return null;
  const map = { wall: m.walls, op: m.ops, floor: m.floors, col: m.cols, room: m.rooms, plant: m.plants };
  return (map[s.type] || []).find(o => o.id === s.id) || null;
}
function select(type, id) { if (type) enterFocus({ type, id }); else { S.sel = null; renderPlan(); renderPanel(); } }

/* ---------- vista planta ---------- */
const cPlan = $('#cPlan'); let pctx = cPlan.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2.5);
function sizeCanvas(cv) { const r = cv.getBoundingClientRect(); const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; return true; } return false; }
const w2s = (x, y) => [S.pv.ox + x * S.pv.s, S.pv.oy + y * S.pv.s];
const s2w = (px, py) => [(px - S.pv.ox) / S.pv.s, (py - S.pv.oy) / S.pv.s];
function fitPlan() {
  const r = cPlan.getBoundingClientRect(); if (!r.width) return; const m = S.m, B = G.bounds(m), has = m.walls.length || m.cols.length; let x0, x1, y0, y1, pad = 12;
  if (has) { const mg = m.layers.cotas ? 3.3 : 0.6; x0 = B.x0 - mg; x1 = B.x1 + mg; y0 = B.y0 - mg; y1 = B.y1 + mg; pad = 8; } else { const E = G.siteBox(m); x0 = E.x0; x1 = E.x1; y0 = E.y0; y1 = E.y1; }
  const s = Math.max(6, Math.min((r.width - 2 * pad) / (x1 - x0), (r.height - 2 * pad) / (y1 - y0))); S.pv.s = s; S.pv.ox = (r.width - (x1 - x0) * s) / 2 - x0 * s; S.pv.oy = (r.height - (y1 - y0) * s) / 2 - y0 * s; S._fit = [S.pv.s, S.pv.ox, S.pv.oy].join();
}
function planFs() { return G.clamp(S.pv.s * 0.36, 6, 24); }
function renderPlan() {
  if (S.view !== 'plan') return; if (S.focus && !getSel()) exitFocus(true); sizeCanvas(cPlan); const r = cPlan.getBoundingClientRect(); const ctx = pctx; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, r.width, r.height); ctx.fillStyle = '#fafaf8'; ctx.fillRect(0, 0, r.width, r.height);
  const m = S.m, d = D(), rd = (m.layers.techo && S.tool === 'techo') ? RD() : null; const V = S.pv;
  // cuadrícula
  const g = V.s * 1, st = V.s >= 30 ? 1 : V.s >= 15 ? 2 : 5; ctx.strokeStyle = 'rgba(0,0,0,.05)'; ctx.lineWidth = 1; ctx.beginPath(); const [wx0, wy0] = s2w(0, 0), [wx1, wy1] = s2w(r.width, r.height);
  for (let x = Math.floor(wx0 / st) * st; x < wx1; x += st) { ctx.moveTo(V.ox + x * V.s, 0); ctx.lineTo(V.ox + x * V.s, r.height); } for (let y = Math.floor(wy0 / st) * st; y < wy1; y += st) { ctx.moveTo(0, V.oy + y * V.s); ctx.lineTo(r.width, V.oy + y * V.s); } ctx.stroke(); void g;
  // fondo DXF
  if (m.underlay && m.layers.terreno) { ctx.strokeStyle = 'rgba(120,120,140,.55)'; ctx.lineWidth = 0.8; ctx.beginPath(); m.underlay.forEach(l => { ctx.moveTo(V.ox + l[0] * V.s, V.oy + l[1] * V.s); ctx.lineTo(V.ox + l[2] * V.s, V.oy + l[3] * V.s); }); ctx.stroke(); }
  Draw.plan(ctx, m, d, V, { sel: S.sel, roof: rd, fs: planFs(), roomTint: S.tool === 'amb', hideDims: !!S.focus });
  overlayPlan(ctx, r);
}
/* ---------- modo edición (enfoque) ---------- */
const FTYPES = { muro: ['wall'], puerta: ['op'], ventana: ['op'], piso: ['floor'], col: ['col'], amb: ['room'], terreno: ['plant'], arbol: ['plant'] };
function toolHit(wx, wy) {
  const ty = FTYPES[S.tool]; if (!ty) return null; const h = hitTest(wx, wy, ty); if (!h) return null;
  if (h.type === 'op') { const op = S.m.ops.find(o => o.id === h.id); if (!op || (S.tool === 'puerta') !== (op.type === 'door')) return null; }
  return h;
}
function focusBox(sel, type) {
  const m = S.m;
  if (type === 'wall') return [Math.min(sel.a[0], sel.b[0]) - .3, Math.min(sel.a[1], sel.b[1]) - .3, Math.max(sel.a[0], sel.b[0]) + .3, Math.max(sel.a[1], sel.b[1]) + .3];
  if (type === 'floor') return [sel.x - .2, sel.y - .2, sel.x + sel.w + .2, sel.y + sel.h + .2];
  if (type === 'col') { let b = [sel.x - .8, sel.y - .8, sel.x + .8, sel.y + .8], bd = 1e9, bp = null; m.walls.forEach(w => { const [dd, t] = distSeg(sel.x, sel.y, w.a, w.b); if (dd < bd) { bd = dd; bp = [w.a[0] + (w.b[0] - w.a[0]) * t, w.a[1] + (w.b[1] - w.a[1]) * t]; } }); const ex = (x, y) => { b = [Math.min(b[0], x - .5), Math.min(b[1], y - .5), Math.max(b[2], x + .5), Math.max(b[3], y + .5)]; }; if (bp && bd < 40) ex(bp[0], bp[1]); let od = 1e9, oc = null; m.cols.forEach(o => { if (o === sel) return; const dd = Math.hypot(o.x - sel.x, o.y - sel.y); if (dd < od) { od = dd; oc = o; } }); if (oc && od < 40) ex(oc.x, oc.y); return b; }
  if (type === 'plant') return [sel.x - 1.5, sel.y - 1.5, sel.x + 1.5, sel.y + 1.5];
  if (type === 'room') { const d = D(), c = d.comps[d.at(sel.seed[0], sel.seed[1])]; return c ? [c.bx0 - .3, c.by0 - .3, c.bx1 + .3, c.by1 + .3] : [sel.seed[0] - 2, sel.seed[1] - 2, sel.seed[0] + 2, sel.seed[1] + 2]; }
  if (type === 'op') { const w = G.wallById(m, sel.wall), e = G.wdir(w), c = G.opCenter(w, sel), whole = e.L <= 8, h = whole ? e.L / 2 + .4 : sel.w / 2 + 2.5, cx = whole ? (w.a[0] + w.b[0]) / 2 : c[0], cy = whole ? (w.a[1] + w.b[1]) / 2 : c[1]; return [cx - Math.abs(e.ux) * h - .9, cy - Math.abs(e.uy) * h - .9, cx + Math.abs(e.ux) * h + .9, cy + Math.abs(e.uy) * h + .9]; }
  return [0, 0, 1, 1];
}
function fitFocus() {
  const sel = getSel(); if (!S.focus || !sel) return; sizeCanvas(cPlan);
  const bx = focusBox(sel, S.sel.type), r = cPlan.getBoundingClientRect(), pad = Math.min(36, r.width * 0.07);
  const w = Math.max(bx[2] - bx[0], 0.5), hh = Math.max(bx[3] - bx[1], 0.5), s = G.clamp(Math.min((r.width - 2 * pad) / w, (r.height - 2 * pad) / hh), 12, 260);
  S.pv.s = s; S.pv.ox = r.width / 2 - (bx[0] + bx[2]) / 2 * s; S.pv.oy = r.height / 2 - (bx[1] + bx[3]) / 2 * s; renderPlan();
}
function enterFocus(h) {
  S.draft = null; S.sel = h; if (!getSel()) { S.sel = null; return; }
  if (!S.focus) S.focus = { prev: { ox: S.pv.ox, oy: S.pv.oy, s: S.pv.s } };
  document.body.classList.add('focus'); renderPanel(); fitFocus();
}
function exitFocus(quiet) {
  if (S.focus) Object.assign(S.pv, S.focus.prev);
  S.focus = null; S.sel = null; document.body.classList.remove('focus'); if (!quiet) { renderPanel(); renderPlan(); }
}
function focusDims(ctx, sel, type) {
  const V = S.pv, X = x => V.ox + x * V.s, Y = y => V.oy + y * V.s, fs = planFs(), f = Draw.fmt, o = { force: true }, off = fs * 2.8;
  if (type === 'floor') { Draw.dim(ctx, [X(sel.x), Y(sel.y)], [X(sel.x + sel.w), Y(sel.y)], [0, -off], f(sel.w), fs, o); Draw.dim(ctx, [X(sel.x), Y(sel.y)], [X(sel.x), Y(sel.y + sel.h)], [-off, 0], f(sel.h), fs, o); }
  if (type === 'room') { const d = D(), c = d.comps[d.at(sel.seed[0], sel.seed[1])]; if (c) { Draw.dim(ctx, [X(c.bx0), Y(c.by0)], [X(c.bx1), Y(c.by0)], [0, -off], f(c.bx1 - c.bx0), fs, o); Draw.dim(ctx, [X(c.bx0), Y(c.by0)], [X(c.bx0), Y(c.by1)], [-off, 0], f(c.by1 - c.by0), fs, o); } }
  if (type === 'wall') { const e = G.wdir(sel); Draw.dim(ctx, [X(sel.a[0]), Y(sel.a[1])], [X(sel.b[0]), Y(sel.b[1])], [e.nx * off, e.ny * off], f(e.L), fs, o); }
  if (type === 'op') { const w = G.wallById(S.m, sel.wall); if (!w) return; const e = G.wdir(w), p = u => [X(w.a[0] + e.ux * u), Y(w.a[1] + e.uy * u)], l = sel.t - sel.w / 2, r = sel.t + sel.w / 2, of = [e.nx * off, e.ny * off];
    if (e.L <= 8) { if (l > 0.01) Draw.dim(ctx, p(0), p(l), of, f(l), fs, o); Draw.dim(ctx, p(l), p(r), of, f(sel.w), fs, o); if (e.L - r > 0.01) Draw.dim(ctx, p(r), p(e.L), of, f(e.L - r), fs, o); } else Draw.dim(ctx, p(l), p(r), of, f(sel.w), fs, o); }
}
function overlayPlan(ctx, r) {
  const m = S.m, V = S.pv, sel = getSel(), AC = '#9f2f3b';
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  S.lblHits = []; {
    const sw = getSel(), T = S.sel && S.sel.type, add = (x, y, t, fn) => { lbl(ctx, x, y, t); S.lblHits.push({ x, y, fn }); };
    let lw = null; if (S.focus && sw && T === 'wall') lw = sw; else if (S.tool === 'muro' && S.lastW) lw = G.wallById(S.m, S.lastW);
    if (lw && !(S.draft && S.draft.b)) { const a = w2s(...lw.a), b = w2s(...lw.b); add((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 16, G.dist(lw.a, lw.b).toFixed(2) + ' m', () => editLen(lw.id)); }
    if (S.focus && sw && T === 'op') { const w = G.wallById(S.m, sw.wall); if (w) { const e = G.wdir(w), c = w2s(...G.opCenter(w, sw)), sg = (e.ny < -0.3 || (Math.abs(e.ny) <= 0.3 && e.nx < 0)) ? -1 : 1; add(c[0] + e.nx * sg * 84, c[1] + e.ny * sg * 84, sw.w.toFixed(2) + ' m', () => askNum('Ancho (m)', sw.w.toFixed(2), v => setPath('sel.w', G.clamp(v, 0.4, 4)))); } }
    if (S.focus && sw && T === 'col') {
      const c = w2s(sw.x, sw.y), ln = (p, q) => { ctx.save(); ctx.strokeStyle = AC; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.restore(); };
      let bw = null, bd = 1e9, bp = null; S.m.walls.forEach(w => { const [dd, t] = distSeg(sw.x, sw.y, w.a, w.b); if (dd < bd) { bd = dd; bw = w; bp = [w.a[0] + (w.b[0] - w.a[0]) * t, w.a[1] + (w.b[1] - w.a[1]) * t]; } });
      if (bw && bd > 1e-6 && bd < 40) { const hw2 = G.wt(bw) / 2, q = w2s(...bp); ln(c, q); add((c[0] + q[0]) / 2, (c[1] + q[1]) / 2 - 14, (bd - hw2).toFixed(2) + ' m', () => askNum('Distancia a la pared (m)', (bd - hw2).toFixed(2), v => { const ux = (sw.x - bp[0]) / bd, uy = (sw.y - bp[1]) / bd; act(() => { sw.x = G.r2(bp[0] + ux * (v + hw2)); sw.y = G.r2(bp[1] + uy * (v + hw2)); }); })); }
      let oc = null, od = 1e9; S.m.cols.forEach(o => { if (o === sw) return; const dd = Math.hypot(o.x - sw.x, o.y - sw.y); if (dd < od) { od = dd; oc = o; } });
      if (oc && od > 1e-6 && od < 40) { const q = w2s(oc.x, oc.y); ln(c, q); add((c[0] + q[0]) / 2, (c[1] + q[1]) / 2 + 18, od.toFixed(2) + ' m', () => askNum('Distancia entre columnas (m)', od.toFixed(2), v => { const ux = (sw.x - oc.x) / od, uy = (sw.y - oc.y) / od; act(() => { sw.x = G.r2(oc.x + ux * v); sw.y = G.r2(oc.y + uy * v); }); })); }
    }
    if (S.focus && sw && T === 'op') { const w = G.wallById(S.m, sw.wall); if (w) { const e = G.wdir(w), hw = G.wt(w) / 2, L = e.L, l0 = sw.t - sw.w / 2 - hw, l1 = L - sw.t - sw.w / 2 - hw, sg = (e.ny < -0.3 || (Math.abs(e.ny) <= 0.3 && e.nx < 0)) ? -1 : 1, P = t => w2s(w.a[0] + e.ux * t, w.a[1] + e.uy * t);
      const gap = (t0, t1, val, fn) => { if (val < 0.005) return; const p = P((t0 + t1) / 2); add(p[0] + e.nx * sg * 30, p[1] + e.ny * sg * 30, val.toFixed(2) + ' m', fn); };
      gap(hw, sw.t - sw.w / 2, l0, () => askNum('Distancia al extremo izquierdo (m)', l0.toFixed(2), v => { const t0 = sw.t; act(() => { sw.t = v + hw + sw.w / 2; if (!G.fitOp(S.m, sw)) sw.t = t0; }); }));
      gap(sw.t + sw.w / 2, L - hw, l1, () => askNum('Distancia al extremo derecho (m)', l1.toFixed(2), v => { const t0 = sw.t; act(() => { sw.t = L - hw - sw.w / 2 - v; if (!G.fitOp(S.m, sw)) sw.t = t0; }); })); } }
    if (S.focus && sw && T === 'wall') { const e = G.wdir(sw); let bw = null, bdn = 0, bo = null; S.m.walls.forEach(o => { if (o === sw) return; const e2 = G.wdir(o); if (Math.abs(e.ux * e2.uy - e.uy * e2.ux) > 0.01) return; const dn = (o.a[0] - sw.a[0]) * e.nx + (o.a[1] - sw.a[1]) * e.ny; if (Math.abs(dn) < 0.02) return; const t0 = Math.max(0, Math.min((o.a[0] - sw.a[0]) * e.ux + (o.a[1] - sw.a[1]) * e.uy, (o.b[0] - sw.a[0]) * e.ux + (o.b[1] - sw.a[1]) * e.uy)), t1 = Math.min(e.L, Math.max((o.a[0] - sw.a[0]) * e.ux + (o.a[1] - sw.a[1]) * e.uy, (o.b[0] - sw.a[0]) * e.ux + (o.b[1] - sw.a[1]) * e.uy)); if (t1 - t0 < 0.1) return; if (!bw || Math.abs(dn) < Math.abs(bdn)) { bw = o; bdn = dn; bo = [t0, t1]; } });
      if (bw) { const tm = (bo[0] + bo[1]) / 2, p0 = w2s(sw.a[0] + e.ux * tm, sw.a[1] + e.uy * tm), p1 = w2s(sw.a[0] + e.ux * tm + e.nx * bdn, sw.a[1] + e.uy * tm + e.ny * bdn), face = Math.abs(bdn) - G.wt(sw) / 2 - G.wt(bw) / 2; ctx.save(); ctx.strokeStyle = AC; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke(); ctx.restore();
        add((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 - 14, face.toFixed(2) + ' m', () => askNum('Distancia libre al muro paralelo (m)', face.toFixed(2), v => { const nd = Math.sign(bdn) * (v + G.wt(sw) / 2 + G.wt(bw) / 2), dl = bdn - nd, ao = sw.a.slice(), bo2 = sw.b.slice(); act(() => { moveEndpoint(ao, [ao[0] + e.nx * dl, ao[1] + e.ny * dl]); moveEndpoint(bo2, [bo2[0] + e.nx * dl, bo2[1] + e.ny * dl]); cleanOps(); }); })); } }
    if (S.focus && sw && T === 'floor') { const t = w2s(sw.x + sw.w / 2, sw.y), r = w2s(sw.x + sw.w, sw.y + sw.h / 2); add(t[0], t[1] - 30, sw.w.toFixed(2) + ' m', () => askNum('Ancho (m)', sw.w.toFixed(2), v => setPath('sel.w', G.clamp(v, 0.3, 40)))); add(r[0] - 62, r[1], sw.h.toFixed(2) + ' m', () => askNum('Largo (m)', sw.h.toFixed(2), v => setPath('sel.h', G.clamp(v, 0.3, 40)))); }
  }
  if (S.anchor) { const an = S.anchor, [x, y] = w2s(an.x, an.y); ctx.save(); ctx.strokeStyle = AC; ctx.lineWidth = 2;
    [an.gx, an.gy].forEach(g => { if (g) { const q = w2s(g[0], g[1]); ctx.save(); ctx.setLineDash([5, 4]); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(x, y); ctx.stroke(); ctx.restore(); } });
    if (an.k === 'end') ctx.strokeRect(x - 7, y - 7, 14, 14); else if (an.k === 'mid') { ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 8, y + 6); ctx.lineTo(x - 8, y + 6); ctx.closePath(); ctx.stroke(); } else if (an.k === 'cen') { ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.moveTo(x - 10, y); ctx.lineTo(x + 10, y); ctx.moveTo(x, y - 10); ctx.lineTo(x, y + 10); ctx.stroke(); } else { ctx.beginPath(); ctx.moveTo(x - 6, y - 6); ctx.lineTo(x + 6, y + 6); ctx.moveTo(x + 6, y - 6); ctx.lineTo(x - 6, y + 6); ctx.stroke(); }
    ctx.restore(); }
  if (S.tool === 'mult') { ctx.save(); ctx.strokeStyle = AC; ctx.fillStyle = 'rgba(159,47,59,.2)'; (S.multi || []).forEach(it => { const o = (S.m[MARR[it.type]] || []).find(q => q.id === it.id); if (!o) return; if (it.type === 'wall') { const a = w2s(...o.a), b = w2s(...o.b); ctx.globalAlpha = .45; ctx.lineWidth = G.wt(o) * V.s + 6; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.globalAlpha = 1; } else { const [x, y] = it.type === 'op' ? w2s(...G.opCenter(G.wallById(S.m, o.wall), o)) : it.type === 'floor' ? w2s(o.x + o.w / 2, o.y + o.h / 2) : w2s(o.x, o.y); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.fill(); ctx.stroke(); } }); if (S.mbox) { const [p, q] = S.mbox.map(z => w2s(...z)); ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.fillRect(p[0], p[1], q[0] - p[0], q[1] - p[1]); ctx.strokeRect(p[0], p[1], q[0] - p[0], q[1] - p[1]); } ctx.restore(); }
  const hnd = (x, y) => { const [px, py] = w2s(x, y); ctx.fillStyle = '#fff'; ctx.strokeStyle = AC; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, 8, 0, 7); ctx.fill(); ctx.stroke(); };
  if (sel && S.sel) {
    if (S.focus) focusDims(ctx, sel, S.sel.type);
    ctx.strokeStyle = AC; ctx.fillStyle = 'rgba(159,47,59,.18)'; ctx.lineWidth = 2.5;
    if (S.sel.type === 'wall') { const [ax, ay] = w2s(...sel.a), [bx, by] = w2s(...sel.b); ctx.globalAlpha = .35; ctx.lineWidth = G.T * V.s + 6; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.globalAlpha = 1; hnd(...sel.a); hnd(...sel.b);
      const L = G.dist(sel.a, sel.b); ctx.fillStyle = AC; ctx.font = '600 12px Segoe UI,Roboto,sans-serif'; ctx.textAlign = 'center'; const mx = (ax + bx) / 2, my = (ay + by) / 2; ctx.fillStyle = '#fff'; ctx.fillRect(mx - 24, my - 28, 48, 20); ctx.fillStyle = AC; ctx.fillText(L.toFixed(2) + ' m', mx, my - 14); }
    if (S.sel.type === 'op') { const w = G.wallById(m, sel.wall); if (w) { const e = G.wdir(w), c = G.opCenter(w, sel), [cx, cy] = w2s(...c); ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.atan2(e.uy, e.ux)); ctx.globalAlpha = .9; ctx.strokeRect(-sel.w * V.s / 2 - 3, -(G.T * V.s) / 2 - 4, sel.w * V.s + 6, G.T * V.s + 8); ctx.restore(); drawNudge(ctx, w, sel); } }
    if (S.sel.type === 'floor') { const [px, py] = w2s(sel.x, sel.y); ctx.fillRect(px, py, sel.w * V.s, sel.h * V.s); ctx.strokeRect(px, py, sel.w * V.s, sel.h * V.s); [[sel.x, sel.y], [sel.x + sel.w, sel.y], [sel.x + sel.w, sel.y + sel.h], [sel.x, sel.y + sel.h]].forEach(p => hnd(p[0], p[1])); }
    if (S.sel.type === 'col') { const [px, py] = w2s(sel.x, sel.y), s = sel.s * V.s; ctx.strokeRect(px - s / 2 - 4, py - s / 2 - 4, s + 8, s + 8); }
    if (S.sel.type === 'plant') { const [px, py] = w2s(sel.x, sel.y); ctx.beginPath(); ctx.arc(px, py, 18, 0, 7); ctx.stroke(); }
    if (S.sel.type === 'room') { const d = D(), c = d.comps[d.at(sel.seed[0], sel.seed[1])]; if (c) { const [px, py] = w2s(c.bx0, c.by0); ctx.fillStyle = 'rgba(159,47,59,.12)'; ctx.fillRect(px, py, (c.bx1 - c.bx0) * V.s, (c.by1 - c.by0) * V.s); ctx.strokeRect(px, py, (c.bx1 - c.bx0) * V.s, (c.by1 - c.by0) * V.s); } }
  }
  // borrador
  const dr = S.draft;
  if (dr) {
    ctx.strokeStyle = AC; ctx.fillStyle = AC; ctx.lineWidth = 2;
    if (dr.k === 'wall' && dr.a) { const a = w2s(...dr.a); hnd(...dr.a); if (dr.b) { const b = w2s(...dr.b); ctx.globalAlpha = .55; ctx.lineWidth = G.T * V.s; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.globalAlpha = 1; const L = G.dist(dr.a, dr.b); lbl(ctx, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 16, L.toFixed(2) + ' m'); } }
    if (dr.k === 'rect' && dr.a && dr.b) { const x0 = Math.min(dr.a[0], dr.b[0]), y0 = Math.min(dr.a[1], dr.b[1]), w = Math.abs(dr.a[0] - dr.b[0]), h = Math.abs(dr.a[1] - dr.b[1]); const [px, py] = w2s(x0, y0); ctx.fillStyle = 'rgba(159,47,59,.15)'; ctx.fillRect(px, py, w * V.s, h * V.s); ctx.strokeRect(px, py, w * V.s, h * V.s); lbl(ctx, px + w * V.s / 2, py + h * V.s / 2, w.toFixed(2) + ' × ' + h.toFixed(2) + ' m'); }
    if (dr.k === 'poly') { ctx.beginPath(); dr.pts.forEach((p, i) => { const q = w2s(...p); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); if (dr.cur) { const q = w2s(...dr.cur); ctx.lineTo(q[0], q[1]); } ctx.stroke(); dr.pts.forEach(p => hnd(...p)); }
  }
  ctx.restore();
}
function lbl(ctx, x, y, t) { ctx.font = '600 11px Segoe UI,Roboto,sans-serif'; const w = ctx.measureText(t).width + 10; ctx.fillStyle = 'rgba(255,255,255,.62)'; ctx.strokeStyle = 'rgba(159,47,59,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 10, w, 20, 10); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(122,31,43,.9)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y); }
function nudgePos(w, op) {
  const e = G.wdir(w), c = G.opCenter(w, op), V = S.pv, [cx, cy] = w2s(...c), half = op.w * V.s / 2 + 30;
  return [[cx - e.ux * half, cy - e.uy * half, -1], [cx + e.ux * half, cy + e.uy * half, 1]];
}
function drawNudge(ctx, w, op) {
  const e = G.wdir(w); nudgePos(w, op).forEach(([x, y, sg]) => { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.strokeStyle = 'rgba(159,47,59,.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 16, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(159,47,59,.8)'; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(e.uy * sg, e.ux * sg)); ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4, -8); ctx.lineTo(-4, 8); ctx.closePath(); ctx.fill(); ctx.restore(); });
}
function nudgeOp(op, dt) { act(() => { const o = G.wallById(S.m, op.wall); const t0 = op.t; op.t += dt; if (!G.fitOp(S.m, op)) op.t = t0; }); }

/* ---------- ajuste (snap) y búsqueda ---------- */
function snapPt(x, y, free) {
  const tol = 14 / S.pv.s, m = S.m; let best = null, bd = tol, kind = ''; S.anchor = null;
  const tryP = (px, py, k) => { const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = [px, py]; kind = k; } }, ends = [];
  m.walls.forEach(w => { tryP(w.a[0], w.a[1], 'end'); tryP(w.b[0], w.b[1], 'end'); tryP((w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2, 'mid'); ends.push(w.a, w.b); });
  m.cols.forEach(c => { tryP(c.x, c.y, 'cen'); ends.push([c.x, c.y]); });
  m.floors.forEach(f => { [[f.x, f.y], [f.x + f.w, f.y], [f.x, f.y + f.h], [f.x + f.w, f.y + f.h]].forEach(p => { tryP(p[0], p[1], 'end'); ends.push(p); }); tryP(f.x + f.w / 2, f.y + f.h / 2, 'cen'); });
  const tb = G.terrainBounds(m); [[tb.x0, tb.y0], [tb.x1, tb.y0], [tb.x0, tb.y1], [tb.x1, tb.y1]].forEach(p => { tryP(p[0], p[1], 'end'); ends.push(p); });
  if (S.draft && S.draft.a && S.draft.k !== 'poly') ends.push(S.draft.a);
  if (best) { S.anchor = { x: best[0], y: best[1], k: kind }; return best.slice(); }
  let px = free ? x : G.snap(x), py = free ? y : G.snap(y), gx = null, gy = null, bx = tol * 0.7, by = tol * 0.7;
  ends.forEach(p => { const dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); if (dx < bx) { bx = dx; px = p[0]; gx = p; } if (dy < by) { by = dy; py = p[1]; gy = p; } });
  if (gx || gy) S.anchor = { x: px, y: py, k: 'al', gx, gy };
  return [px, py];
}
function orthoSnap(a, p) { const dx = p[0] - a[0], dy = p[1] - a[1], L = Math.hypot(dx, dy); if (L < 0.2) return p; const ang = Math.atan2(dy, dx) * 180 / Math.PI; for (const t of [0, 90, 180, -90, -180]) if (Math.abs(ang - t) < 4) return (t % 180 === 0) ? [p[0], a[1]] : [a[0], p[1]]; return p; }
function distSeg(px, py, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9; let t = ((px - a[0]) * dx + (py - a[1]) * dy) / L2; t = G.clamp(t, 0, 1); return [Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t), t]; }
function hitTest(x, y, only) {
  const m = S.m, tol = 12 / S.pv.s, d = D(), ok = t => !only || only.includes(t);
  if (ok('op')) for (const op of m.ops) { const w = G.wallById(m, op.wall); if (!w) continue; const e = G.wdir(w), px = x - w.a[0], py = y - w.a[1], u = px * e.ux + py * e.uy, v = px * e.nx + py * e.ny; if (Math.abs(u - op.t) <= op.w / 2 + tol * 0.4 && Math.abs(v) <= G.T / 2 + tol * 0.6) return { type: 'op', id: op.id }; }
  if (ok('col')) for (const c of m.cols) if (Math.abs(c.x - x) <= c.s / 2 + tol * 0.5 && Math.abs(c.y - y) <= c.s / 2 + tol * 0.5) return { type: 'col', id: c.id };
  let bw = null, bdw = G.T / 2 + tol * 0.5; if (ok('wall')) m.walls.forEach(w => { const [dd] = distSeg(x, y, w.a, w.b); if (dd < bdw) { bdw = dd; bw = w; } }); if (bw) return { type: 'wall', id: bw.id };
  if (ok('plant')) for (const p of m.plants) if (Math.hypot(p.x - x, p.y - y) < Math.max(0.5, tol)) return { type: 'plant', id: p.id };
  if (ok('room')) for (const r of m.rooms) { const c = d.at(r.seed[0], r.seed[1]); if (c && c === d.at(x, y)) return { type: 'room', id: r.id }; }
  if (ok('floor')) for (let i = m.floors.length - 1; i >= 0; i--) { const f = m.floors[i]; if (x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h) return { type: 'floor', id: f.id }; }
  return null;
}
function nearestWall(x, y, maxd) { let best = null, bd = maxd; S.m.walls.forEach(w => { const [dd, t] = distSeg(x, y, w.a, w.b); if (dd < bd) { bd = dd; best = { w, t: t * G.wdir(w).L }; } }); return best; }

/* ---------- gestos ---------- */
const ptrs = new Map(); let gest = null, hold = null;
function evPos(e) { const r = cPlan.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
cPlan.addEventListener('pointerdown', e => {
  try { cPlan.setPointerCapture(e.pointerId); } catch (_) { } ptrs.set(e.pointerId, evPos(e));
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; gest = { k: 'pinch', d0: Math.hypot(a[0] - b[0], a[1] - b[1]), s0: S.pv.s, c0: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], o0: [S.pv.ox, S.pv.oy] }; cancelDraft(true); return; }
  if (ptrs.size > 2) return;
  const [px, py] = evPos(e), [wx, wy] = s2w(px, py);
  gest = { k: 'down', p0: [px, py], w0: [wx, wy], moved: false, tool: S.tool };
  // flechas de empuje
  const sel = getSel();
  if (sel && S.sel.type === 'op') { const w = G.wallById(S.m, sel.wall); if (w) { const nb = nudgePos(w, sel); for (const [x, y, sg] of nb) if (Math.hypot(px - x, py - y) < 22) { nudgeOp(sel, 0.05 * sg); hold = { sg, op: sel, t: setTimeout(function rep() { nudgeOp(hold.op, 0.05 * hold.sg); hold.t = setTimeout(rep, 90); }, 380) }; gest.k = 'nudge'; return; } } }
  { const lh = (S.lblHits || []).find(q => Math.abs(px - q.x) < 48 && Math.abs(py - q.y) < 16); if (lh) { gest.k = 'lbl'; gest.fn = lh.fn; return; } }
  if (S.focus) { focusDown(sel, px, py, wx, wy); return; }
  if (S.tool === 'mult') { let h = hitTest(wx, wy); if (h && !MARR[h.type]) h = null; gest.w0 = [wx, wy]; if (h && (S.multi || []).some(q => q.id === h.id)) { gest.k = 'mdrag'; gest.start = JSON.stringify(S.m); gest.orig = JSON.parse(gest.start); } else { gest.k = 'mtap'; gest.h = h; } return; }
  if (S.hand || S.tool === 'sel') { gest.k = 'pan'; gest.o0 = [S.pv.ox, S.pv.oy]; if (S.tool === 'sel' && !S.hand) { const h = hitTest(wx, wy); if (h && MARR[h.type]) gest.vh = h; } return; }
  const eh = (S.draft && S.draft.k === 'wall' && S.draft.a) ? null : toolHit(wx, wy);
  if (eh) { gest.k = 'etap'; gest.h = eh; gest.pend = [px, py, wx, wy]; return; }
  toolDown(S.tool, px, py, wx, wy);
});
function focusDown(sel, px, py, wx, wy) {
  const t = S.sel.type;
    // asas
    if (t === 'wall') for (const k of ['a', 'b']) { const [hx, hy] = w2s(...sel[k]); if (Math.hypot(px - hx, py - hy) < 20) { gest.k = 'wend'; gest.end = k; snap(); return; } }
    if (t === 'floor') { const cs = [[sel.x, sel.y, 'tl'], [sel.x + sel.w, sel.y, 'tr'], [sel.x + sel.w, sel.y + sel.h, 'br'], [sel.x, sel.y + sel.h, 'bl']]; for (const c of cs) { const [hx, hy] = w2s(c[0], c[1]); if (Math.hypot(px - hx, py - hy) < 20) { gest.k = 'fcorner'; gest.c = c[2]; snap(); return; } } }
  const h = hitTest(wx, wy, [t]);
  if (h && h.id === S.sel.id) { gest.k = 'drag'; gest.h = h; gest.start = JSON.stringify(S.m); gest.orig = JSON.parse(JSON.stringify(sel)); gest.owalls = JSON.parse(JSON.stringify(S.m.walls)); return; }
  gest.k = 'outside'; gest.o = [wx, wy];
}
function toolDown(tool, px, py, wx, wy) {
  if (tool === 'muro') {
    const p = snapPt(wx, wy); if (S.defs.wallMode === 'rect') { S.draft = { k: 'rect', a: p, b: p }; gest.k = 'rectw'; }
    else { const dr = S.draft && S.draft.k === 'wall' ? S.draft : (S.draft = { k: 'wall', a: null }); if (!dr.a) { dr.a = p; gest.k = 'wstart'; } else { dr.b = orthoSnap(dr.a, snapPt(wx, wy)); gest.k = 'wnext'; } }
    renderPlan(); return;
  }
  if (tool === 'piso') { const p = snapPt(wx, wy); S.draft = { k: 'rect', a: p, b: p }; gest.k = 'rectf'; return; }
  if (tool === 'puerta' || tool === 'ventana') { gest.k = 'tapop'; return; }
  gest.k = 'tap';
}
cPlan.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, evPos(e)); if (!gest) return;
  if (gest.k === 'pinch' && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; const s = G.clamp(gest.s0 * d / gest.d0, 4, 400); const wx = (gest.c0[0] - gest.o0[0]) / gest.s0, wy = (gest.c0[1] - gest.o0[1]) / gest.s0; S.pv.s = s; S.pv.ox = c[0] - wx * s; S.pv.oy = c[1] - wy * s; renderPlan(); return; }
  if (ptrs.size > 1) return;
  const [px, py] = evPos(e), [wx, wy] = s2w(px, py); const mv = Math.hypot(px - gest.p0[0], py - gest.p0[1]); if (mv > 7) gest.moved = true;
  if (gest.k === 'etap' && gest.moved) { const t = S.tool, [qx, qy, qwx, qwy] = gest.pend; if (t === 'muro' || t === 'piso') toolDown(t, qx, qy, qwx, qwy); else { gest.k = 'pan'; gest.o0 = [S.pv.ox, S.pv.oy]; } }
  if (gest.k === 'mdrag') { if (gest.moved) { const dx = G.snap(wx - gest.w0[0]), dy = G.snap(wy - gest.w0[1]); S.multi.forEach(it => { const arr = MARR[it.type], c = S.m[arr].find(q => q.id === it.id), o = gest.orig[arr].find(q => q.id === it.id); if (!c || !o) return; if (it.type === 'op') return; if (it.type === 'wall') { c.a = [o.a[0] + dx, o.a[1] + dy]; c.b = [o.b[0] + dx, o.b[1] + dy]; } else { c.x = o.x + dx; c.y = o.y + dy; } }); renderPlan(); } return; }
  if (gest.k === 'mtap' && gest.moved) gest.k = 'mbox';
  if (gest.k === 'mbox') { S.mbox = [gest.w0, [wx, wy]]; renderPlan(); return; }
  if (gest.k === 'pan') { S.pv.ox = gest.o0[0] + px - gest.p0[0]; S.pv.oy = gest.o0[1] + py - gest.p0[1]; renderPlan(); return; }
  if (gest.k === 'wend') { const sel = getSel(); if (!sel) return; const old = sel[gest.end], p = orthoSnap(gest.end === 'a' ? sel.b : sel.a, snapPt(wx, wy)); moveEndpoint(old, p); renderPlan(); renderPanel(); return; }
  if (gest.k === 'fcorner') { const f = getSel(); if (!f) return; const [px2, py2] = snapPt(wx, wy); let x0 = f.x, y0 = f.y, x1 = f.x + f.w, y1 = f.y + f.h; if (gest.c[1] === 'l') x0 = px2; else x1 = px2; if (gest.c[0] === 't') y0 = py2; else y1 = py2; if (x1 - x0 > 0.2 && y1 - y0 > 0.2) { f.x = x0; f.y = y0; f.w = x1 - x0; f.h = y1 - y0; } renderPlan(); return; }
  if (gest.k === 'drag' && gest.moved) {
    const sel = getSel(); if (!sel) return; const h = gest.h;
    if (h.type === 'op') { const w = G.wallById(S.m, sel.wall), e = G.wdir(w); const t0 = sel.t; sel.t = (wx - w.a[0]) * e.ux + (wy - w.a[1]) * e.uy; if (!G.fitOp(S.m, sel)) sel.t = t0; sel.t = G.snap(sel.t, 0.05); G.fitOp(S.m, sel); }
    else if (h.type === 'col') { const p = snapPt(wx, wy); sel.x = p[0]; sel.y = p[1]; }
    else if (h.type === 'plant') { sel.x = G.snap(wx, 0.1); sel.y = G.snap(wy, 0.1); }
    else if (h.type === 'floor') { const dx = wx - gest.w0[0], dy = wy - gest.w0[1]; sel.x = G.snap(gest.orig.x + dx); sel.y = G.snap(gest.orig.y + dy); }
    else if (h.type === 'wall') { const dx = G.snap(wx - gest.w0[0]), dy = G.snap(wy - gest.w0[1]); moveWall(sel, gest, dx, dy); }
    else if (h.type === 'room') { /* sin movimiento */ }
    renderPlan(); return;
  }
  if (gest.k === 'wstart' || gest.k === 'wnext') { if (gest.moved || gest.k === 'wnext') { const dr = S.draft; if (!dr) return; dr.b = orthoSnap(dr.a, snapPt(wx, wy)); renderPlan(); } return; }
  if (gest.k === 'rectw' || gest.k === 'rectf') { const dr = S.draft; if (dr) { dr.b = snapPt(wx, wy); renderPlan(); } return; }
  if (S.draft && S.draft.k === 'poly') { S.draft.cur = [G.snap(wx), G.snap(wy)]; renderPlan(); }
});
function endPtr(e) { S.anchor = null;
  ptrs.delete(e.pointerId); if (hold) { clearTimeout(hold.t); hold = null; }
  if (!gest) return; if (ptrs.size > 0 && gest.k !== 'pinch') return;
  if (gest.k === 'pinch') { if (ptrs.size === 0) gest = null; return; }
  const g = gest; gest = null; const [px, py] = e.type === 'pointercancel' ? g.p0 : evPos(e), [wx, wy] = s2w(px, py), m = S.m;
  if (e.type === 'pointercancel') { cancelDraft(); return; }
  switch (g.k) {
    case 'lbl': if (!g.moved) g.fn(); break;
    case 'mdrag': if (g.moved) { S.undo.push(g.start); S.redo = []; changed(); } break;
    case 'mtap': if (g.h) { const i = S.multi.findIndex(q => q.id === g.h.id); if (i >= 0) S.multi.splice(i, 1); else S.multi.push({ type: g.h.type, id: g.h.id }); } renderPanel(); renderPlan(); break;
    case 'mbox': { const [p, q] = S.mbox || [g.w0, g.w0], x0 = Math.min(p[0], q[0]), x1 = Math.max(p[0], q[0]), y0 = Math.min(p[1], q[1]), y1 = Math.max(p[1], q[1]), In = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1; S.multi = []; S.mbox = null; m.walls.forEach(w => { if (In(...w.a) && In(...w.b)) S.multi.push({ type: 'wall', id: w.id }); }); m.ops.forEach(o => { const w = G.wallById(m, o.wall); if (w && In(...G.opCenter(w, o))) S.multi.push({ type: 'op', id: o.id }); }); m.cols.forEach(c => { if (In(c.x, c.y)) S.multi.push({ type: 'col', id: c.id }); }); m.plants.forEach(c => { if (In(c.x, c.y)) S.multi.push({ type: 'plant', id: c.id }); }); m.floors.forEach(f => { if (In(f.x + f.w / 2, f.y + f.h / 2)) S.multi.push({ type: 'floor', id: f.id }); }); renderPanel(); renderPlan(); break; }
    case 'wend': cleanOps(); changed(); break;
    case 'fcorner': changed(); break;
    case 'drag': if (g.moved) { S.undo.push(g.start); S.redo = []; if (g.h.type === 'wall') cleanOps(); fixSel(); changed(); } else renderPanel(); break;
    case 'wstart': { const dr = S.draft; if (g.moved && dr && dr.b && G.dist(dr.a, dr.b) > 0.1) { commitWall(dr.a, dr.b); } break; }
    case 'wnext': { const dr = S.draft; if (dr && dr.b && G.dist(dr.a, dr.b) > 0.1) commitWall(dr.a, dr.b); break; }
    case 'rectw': { const dr = S.draft; S.draft = null; if (dr && dr.b) { const [x0, x1] = [Math.min(dr.a[0], dr.b[0]), Math.max(dr.a[0], dr.b[0])], [y0, y1] = [Math.min(dr.a[1], dr.b[1]), Math.max(dr.a[1], dr.b[1])]; if (x1 - x0 >= 0.6 && y1 - y0 >= 0.6) act(() => { if (S.defs.rname) m.rooms.push({ id: G.uid(), name: S.defs.rname, seed: [G.r2((x0 + x1) / 2), G.r2((y0 + y1) / 2)], fv: -1, showFurn: false }); [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]].forEach(w => m.walls.push(Object.assign({ id: G.uid(), a: [w[0], w[1]], b: [w[2], w[3]] }, wprops()))); }); else renderPlan(); } break; }
    case 'rectf': { const dr = S.draft; S.draft = null; if (dr && dr.b) { const [x0, x1] = [Math.min(dr.a[0], dr.b[0]), Math.max(dr.a[0], dr.b[0])], [y0, y1] = [Math.min(dr.a[1], dr.b[1]), Math.max(dr.a[1], dr.b[1])]; if (x1 - x0 >= 0.3 && y1 - y0 >= 0.3) act(() => { const f = { id: G.uid(), x: x0, y: y0, w: x1 - x0, h: y1 - y0, mat: S.defs.floorMat, roofed: false }; autoRoofed(f); m.floors.push(f); S.sel = { type: 'floor', id: f.id }; }); else floorTap(wx, wy); } break; }
    case 'tapfill': { const d = D(), id = d.at(wx, wy); if (id) act(() => { const rs = G.compRects(d, id), c = d.comps[id]; m.floors = m.floors.filter(f => !(f.x + f.w / 2 >= c.bx0 && f.x + f.w / 2 <= c.bx1 && f.y + f.h / 2 >= c.by0 && f.y + f.h / 2 <= c.by1 && d.at(f.x + f.w / 2, f.y + f.h / 2) === id)); rs.forEach(r => m.floors.push({ id: G.uid(), x: G.r2(r[0]), y: G.r2(r[1]), w: G.r2(r[2]), h: G.r2(r[3]), mat: S.defs.floorMat, roofed: false }));  }); else toast('Toca dentro de un ambiente cerrado por muros'); break; }
    case 'tapop': { const type = S.tool === 'puerta' ? 'door' : 'win'; const nw = nearestWall(wx, wy, 0.35 + 8 / S.pv.s); if (!nw) { toast('Toca sobre un muro'); break; } act(() => { const df = type === 'door' ? S.defs.door : S.defs.win; const op = Object.assign({ id: G.uid(), wall: nw.w.id, t: G.snap(nw.t, 0.05), type, h: type === 'win' ? df.h : 2.1, head: df.head, mat: type === 'win' ? 'aluminio' : df.mat, swingIn: true, hinge: 'L', div: 0, arch: false }, JSON.parse(JSON.stringify(df))); op.id = G.uid(); op.wall = nw.w.id; op.t = G.snap(nw.t, 0.05); op.type = type; if (!G.fitOp(m, op)) { toast('No cabe en ese tramo del muro'); S.undo.pop(); return; } m.ops.push(op); S.sel = { type: 'op', id: op.id }; }); break; }
    case 'etap': if (!g.moved) enterFocus(g.h); break;
    case 'outside': if (!g.moved) { const h2 = toolHit(wx, wy); if (h2 && h2.id !== S.sel.id) enterFocus(h2); else exitFocus(); } break;
    case 'tap': tapTool(wx, wy); break;
    case 'down': break;
  }
  if (g.k === 'pan' && !g.moved && g.vh) enterFocus({ type: g.vh.type, id: g.vh.id });
  if (g.k === 'pan') renderPlan();
  if (!S.focus && S.sel) { S.sel = null; renderPanel(); renderPlan(); }
}
cPlan.addEventListener('pointerup', endPtr); cPlan.addEventListener('pointercancel', endPtr);
cPlan.addEventListener('wheel', e => { e.preventDefault(); const [px, py] = evPos(e), [wx, wy] = s2w(px, py); const k = e.deltaY < 0 ? 1.12 : 1 / 1.12; S.pv.s = G.clamp(S.pv.s * k, 4, 400); S.pv.ox = px - wx * S.pv.s; S.pv.oy = py - wy * S.pv.s; renderPlan(); }, { passive: false });
function cancelDraft(keep) { if (!keep) S.draft = S.draft && S.draft.k === 'wall' ? S.draft : null; if (S.draft && S.draft.k !== 'wall' && S.draft.k !== 'poly') S.draft = null; if (S.draft && S.draft.k === 'wall') S.draft.b = null; renderPlan(); }
function commitWall(a, b) {
  const m = S.m; a = a.slice(); b = b.slice(); act(() => { const nw = Object.assign({ id: G.uid(), a, b }, wprops()); m.walls.push(nw); S.lastW = nw.id; });
  const dr = S.draft; dr.a = b; dr.b = null;
  // cerrar cadena si vuelve al inicio
  if (dr.first && Math.hypot(dr.first[0] - b[0], dr.first[1] - b[1]) < 0.01) { S.draft = null;  } else if (!dr.first) dr.first = a;
  renderPlan();
}
function endChain() { S.draft = null; S.lastW = null; renderPlan(); }
function autoRoofed(f) { const d = D(); if (G.floorIsInterior(d, f)) { f.roofed = false; return; } const touch = S.m.walls.some(w => { const [dd] = distSeg(f.x + f.w / 2, f.y + f.h / 2, w.a, w.b); return dd < Math.max(f.w, f.h) / 2 + 0.3; }) && S.defs.roofedNew; f.roofed = !!touch; }
function moveEndpoint(old, p) {
  const o0 = old.slice(); S.m.walls.forEach(w => { ['a', 'b'].forEach(k => { if (Math.abs(w[k][0] - o0[0]) < 1e-6 && Math.abs(w[k][1] - o0[1]) < 1e-6) { w[k][0] = p[0]; w[k][1] = p[1]; } }); });
  refitOps();
}
function moveWall(w, g, dx, dy) {
  const oa = g.orig.a, ob = g.orig.b, near = (p, q) => Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6;
  g.owalls.forEach(ow => { const cw = S.m.walls.find(x => x.id === ow.id); if (!cw) return;
    if (ow.id === w.id) { cw.a = [oa[0] + dx, oa[1] + dy]; cw.b = [ob[0] + dx, ob[1] + dy]; return; }
    ['a', 'b'].forEach(k => { if (near(ow[k], oa)) cw[k] = [oa[0] + dx, oa[1] + dy]; else if (near(ow[k], ob)) cw[k] = [ob[0] + dx, ob[1] + dy]; else cw[k] = ow[k].slice(); }); });
  refitOps();
}
function refitOps() { S.m.ops.forEach(op => { const t = op.t, w = op.w; if (!G.fitOp(S.m, op)) { op.t = t; op.w = w; } }); }
function cleanOps() { const n = S.m.ops.length; S.m.ops = S.m.ops.filter(op => G.fitOp(S.m, op)); if (S.m.ops.length < n) toast('Se quitaron aberturas que ya no caben'); }
function tapTool(x, y) {
  const m = S.m, tool = S.tool;
  if (tool === 'col') { const d = D(); if (d.at(x, y) || d.cellAt(x, y) === -1) { toast('Las columnas solo van en exterior'); return; } let nid = null; const sp = snapPt(x, y); act(() => { const c = { id: G.uid(), x: sp[0], y: sp[1], s: S.defs.colSize }; if (m.cols.some(o => Math.hypot(o.x - c.x, o.y - c.y) < 0.2)) return; m.cols.push(c); nid = c.id; }); if (nid) enterFocus({ type: 'col', id: nid }); return; }
  if (tool === 'amb') { const d = D(), id = d.at(x, y); if (!id) { toast('Toca dentro de un ambiente cerrado'); return; } const ex = m.rooms.find(r => d.at(r.seed[0], r.seed[1]) === id); if (ex) { select('room', ex.id); return; } let nid = null; act(() => { const used = m.rooms.map(r => r.name); const nm = G.ROOMNAMES.find(n => !used.includes(n)) || 'Sala'; const r = { id: G.uid(), name: nm, seed: [G.r2(x), G.r2(y)], fv: -1, showFurn: false }; m.rooms.push(r); S.sel = { type: 'room', id: r.id }; nid = r.id; }); if (nid) enterFocus({ type: 'room', id: nid }); return; }
  if (tool === 'arbol') { act(() => { const k = S.defs.plantKind || 'arbol', p = { id: G.uid(), x: G.snap(x, 0.1), y: G.snap(y, 0.1), k, h: k === 'arbol' ? 4 : 0.8 }; m.plants.push(p); }); return; }
  if (tool === 'terreno') {
    if (S.defs.terrMode === 'poly') { const p = [G.snap(x), G.snap(y)]; if (!S.draft || S.draft.k !== 'poly') S.draft = { k: 'poly', pts: [] }; S.draft.pts.push(p); renderPlan(); renderPanel(); return; }
    if (S.defs.terrMode === 'plant') { act(() => { const k = S.defs.plantKind, p = { id: G.uid(), x: G.snap(x, 0.1), y: G.snap(y, 0.1), k, h: k === 'arbol' ? 4 : 0.8 }; m.plants.push(p); S.sel = { type: 'plant', id: p.id }; }); return; }
    const h = hitTest(x, y); if (h && h.type === 'plant') enterFocus({ type: 'plant', id: h.id });
  }
}
function deleteSel() {
  const s = S.sel, m = S.m; if (!s) return; act(() => {
    if (s.type === 'wall') { m.walls = m.walls.filter(w => w.id !== s.id); m.ops = m.ops.filter(o => o.wall !== s.id); }
    if (s.type === 'op') m.ops = m.ops.filter(o => o.id !== s.id); if (s.type === 'floor') m.floors = m.floors.filter(o => o.id !== s.id);
    if (s.type === 'col') m.cols = m.cols.filter(o => o.id !== s.id); if (s.type === 'room') m.rooms = m.rooms.filter(o => o.id !== s.id); if (s.type === 'plant') m.plants = m.plants.filter(o => o.id !== s.id);
    S.sel = null;
  });
  if (S.focus) exitFocus();
}
function zoomBy(k) { const r = cPlan.getBoundingClientRect(), cx = r.width / 2, cy = r.height / 2, [wx, wy] = s2w(cx, cy); S.pv.s = G.clamp(S.pv.s * k, 4, 400); S.pv.ox = cx - wx * S.pv.s; S.pv.oy = cy - wy * S.pv.s; renderPlan(); }

/* ---------- elevación ---------- */
const cElev = $('#cElev'); let ectx = cElev.getContext('2d');
function renderElev() {
  if (S.view !== 'elev') return; sizeCanvas(cElev); const r = cElev.getBoundingClientRect(); ectx.setTransform(dpr, 0, 0, dpr, 0, 0); ectx.fillStyle = '#fff'; ectx.fillRect(0, 0, r.width, r.height);
  const m = S.m, d = D(), rd = RD(); const ex = Draw.elevExtent(m, rd, S.elevSide), V = S.elevV;
  if (V.fit) { const wu = ex.u1 - ex.u0 - 3, h = ex.zt + 0.4; const s = Math.max(8, Math.min((r.width - 86 - 150) / wu, (r.height - 150) / h)); V.s = s; V.ox = 86 - (ex.u0 + 1.5) * s; V.oy = (r.height - 20) / 2 + (ex.zt * s) / 2 - 18; }
  Draw.elev(ectx, m, d, rd, S.elevSide, V, { fs: 12, fence: S.elevFence });
  ectx.fillStyle = '#16181d'; ectx.font = '700 14px Segoe UI,Roboto,sans-serif'; ectx.textAlign = 'left'; ectx.fillText(Draw.SIDES[S.elevSide].toUpperCase(), 12, r.height - 12); ectx.font = '12px Segoe UI,Roboto,sans-serif'; ectx.fillStyle = '#6b7280'; ectx.fillText('Elevación técnica · cotas en metros', 12 + 190, r.height - 12);
}
{ const pt = new Map(); let g = null;
  cElev.addEventListener('pointerdown', e => { cElev.setPointerCapture(e.pointerId); const rc = cElev.getBoundingClientRect(); pt.set(e.pointerId, [e.clientX - rc.left, e.clientY - rc.top]); S.elevV.fit = false; const a = [...pt.values()]; if (a.length === 2) g = { k: 'pinch', d0: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), s0: S.elevV.s, o0: [S.elevV.ox, S.elevV.oy], c0: [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2] }; else g = { k: 'pan', p0: a[0], o0: [S.elevV.ox, S.elevV.oy] }; });
  cElev.addEventListener('pointermove', e => { if (!pt.has(e.pointerId)) return; const rc = cElev.getBoundingClientRect(); pt.set(e.pointerId, [e.clientX - rc.left, e.clientY - rc.top]); const a = [...pt.values()]; if (g && g.k === 'pinch' && a.length === 2) { const d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), c = [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2], s = G.clamp(g.s0 * d / g.d0, 6, 300), wx = (g.c0[0] - g.o0[0]) / g.s0, wy = (g.c0[1] - g.o0[1]) / g.s0; S.elevV.s = s; S.elevV.ox = c[0] - wx * s; S.elevV.oy = c[1] - wy * s; renderElev(); } else if (g && g.k === 'pan' && a.length === 1) { S.elevV.ox = g.o0[0] + a[0][0] - g.p0[0]; S.elevV.oy = g.o0[1] + a[0][1] - g.p0[1]; renderElev(); } });
  const up = e => { pt.delete(e.pointerId); if (pt.size === 0) g = null; }; cElev.addEventListener('pointerup', up); cElev.addEventListener('pointercancel', up);
  cElev.addEventListener('wheel', e => { e.preventDefault(); S.elevV.fit = false; const rc = cElev.getBoundingClientRect(), px = e.clientX - rc.left, py = e.clientY - rc.top, V = S.elevV, wx = (px - V.ox) / V.s, wy = (py - V.oy) / V.s, k = e.deltaY < 0 ? 1.12 : 1 / 1.12; V.s = G.clamp(V.s * k, 6, 300); V.ox = px - wx * V.s; V.oy = py - wy * V.s; renderElev(); }, { passive: false });
}

/* ---------- 3D ---------- */
const c3d = $('#c3d'); const view3 = new V3.View(c3d); let r3t = 0, r3Fast = false;
function ensureScene() { if (!S.dirty3 && view3.scene) return; const m = S.m, d = D(), rd = RD(); view3.model = m; const imp = S.imported ? importedFaces() : null; view3.setScene(V3.build(m, d, rd, { imported: imp })); S.dirty3 = false; }
function sunHour() { return S.m.sun === 'auto' || S.m.sun == null ? V3.autoHour(view3.camAzimuth()) : S.m.sun; }
function render3D(fast) {
  if (S.view !== '3d') return; sizeCanvas3(); ensureScene(); view3.hour = sunHour(); view3.model = S.m; view3.render(fast); const h = view3.hour; $('#sunRange').value = h; $('#sunLbl').textContent = S.m.sun === 'auto' ? 'Auto ' + fmtHour(h) : fmtHour(h); $('#sunAuto').classList.toggle('on', S.m.sun === 'auto');
}
function sizeCanvas3() { const r = c3d.getBoundingClientRect(), k = Math.min(dpr, 1.6); const w = Math.round(r.width * k), h = Math.round(r.height * k); if (c3d.width !== w || c3d.height !== h) { c3d.width = w; c3d.height = h; } }
function fmtHour(h) { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); const ap = hh >= 12 ? 'pm' : 'am', h12 = ((hh + 11) % 12) + 1; return h12 + ':' + String(mm).padStart(2, '0') + ' ' + ap; }
function sched3(fast) { r3Fast = true; render3D(true); clearTimeout(r3t); r3t = setTimeout(() => { r3Fast = false; render3D(false); }, 160); void fast; }
function set3Preset(name) {
  S.v3name = name; ensureScene(); view3.preset(name, S.m); if (name === 'interior') placeInterior(S.roomIdx); if (window.__cam) { const q = window.__cam.split(',').map(Number); Object.assign(view3.cam, { yaw: q[0], pitch: q[1], dist: q[2], tx: q[3], ty: q[4], tz: q[5], fov: q[6] || 46 }); } renderV3Extra(); render3D(false);
}
function interiorSpots() { const d = D(), m = S.m, out = []; m.rooms.forEach(r => { const c = d.comps[d.at(r.seed[0], r.seed[1])]; if (c) out.push({ name: r.name, x: c.cx, z: c.cy, c }); }); if (!out.length) d.comps.forEach((c, i) => { if (i) out.push({ name: 'Ambiente ' + i, x: c.cx, z: c.cy, c }); }); return out; }
function placeInterior(i, v) {
  v = v || view3; const sp = interiorSpots(); const cam = v.cam; cam.mode = 'fp'; cam.fov = 74; cam.ey = G.NPT_IN + 1.6; cam.pitch = -3;
  if (!sp.length) { if (v === view3) toast('Dibuja un ambiente cerrado para ver el interior'); cam.ex = 5; cam.ez = 8; cam.yaw = 0; return; }
  if (v === view3) S.roomIdx = ((i % sp.length) + sp.length) % sp.length; const p = sp[((i % sp.length) + sp.length) % sp.length];
  const c = p.c, cx = (c.bx0 + c.bx1) / 2, cz = (c.by0 + c.by1) / 2; const d = D(); let best = [cx, cz], bs = -1;
  [[c.bx0 + 0.4, c.by0 + 0.4], [c.bx1 - 0.4, c.by0 + 0.4], [c.bx0 + 0.4, c.by1 - 0.4], [c.bx1 - 0.4, c.by1 - 0.4]].forEach(q => { if (d.at(q[0], q[1]) === c.id) { const dd = Math.hypot(q[0] - cx, q[1] - cz); if (dd > bs) { bs = dd; best = q; } } });
  cam.ex = best[0]; cam.ez = best[1]; const vx = cx - best[0], vz = cz - best[1]; cam.yaw = ((Math.atan2(vx, -vz) * 180 / Math.PI) + 360) % 360;
}
function renderV3Extra() {
  const e = $('#v3extra'); e.innerHTML = '';
  if (S.v3name === 'interior') { const sp = interiorSpots(); e.innerHTML = `<button class="chip" data-a="roomPrev">◀</button><span class="pill">${sp.length ? sp[S.roomIdx % sp.length].name : 'Sin ambientes'}</span><button class="chip" data-a="roomNext">▶</button><button class="chip" data-a="stepF">Avanzar</button><button class="chip" data-a="stepB">Retroceder</button>`; }
  else { e.innerHTML = `<button class="chip ${view3.roofOn ? 'on' : ''}" data-a="roofTog">Techo ${view3.roofOn ? 'sí' : 'no'}</button>`; }
}
{ const pt = new Map(); let g = null; const rc = () => c3d.getBoundingClientRect();
  c3d.addEventListener('pointerdown', e => { c3d.setPointerCapture(e.pointerId); const r = rc(); pt.set(e.pointerId, [e.clientX - r.left, e.clientY - r.top]); const a = [...pt.values()], c = view3.cam; if (a.length === 2) g = { k: 'pinch', d0: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), dist0: c.dist, fov0: c.fov }; else g = { k: 'rot', p0: a[0], yaw0: c.yaw, pit0: c.pitch }; });
  c3d.addEventListener('pointermove', e => { if (!pt.has(e.pointerId)) return; const r = rc(); pt.set(e.pointerId, [e.clientX - r.left, e.clientY - r.top]); const a = [...pt.values()], c = view3.cam; if (!g) return;
    if (g.k === 'pinch' && a.length === 2) { const d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); if (c.mode === 'fp') c.fov = G.clamp(g.fov0 * g.d0 / d, 35, 95); else c.dist = G.clamp(g.dist0 * g.d0 / d, 4, 120); sched3(); }
    else if (g.k === 'rot' && a.length === 1) { const dx = a[0][0] - g.p0[0], dy = a[0][1] - g.p0[1]; const k = c.mode === 'fp' ? -0.3 : 0.4; c.yaw = (g.yaw0 + dx * (c.mode === 'fp' ? 0.3 : 0.4) + 720) % 360; if (c.mode === 'fp') c.pitch = G.clamp(g.pit0 + dy * 0.2, -50, 50); else c.pitch = G.clamp(g.pit0 + dy * 0.3, 2, 88); void k; sched3(); } });
  const up = e => { pt.delete(e.pointerId); if (!pt.size) g = null; }; c3d.addEventListener('pointerup', up); c3d.addEventListener('pointercancel', up);
  c3d.addEventListener('wheel', e => { e.preventDefault(); const c = view3.cam; if (c.mode === 'fp') c.fov = G.clamp(c.fov + e.deltaY * 0.05, 35, 95); else c.dist = G.clamp(c.dist * (e.deltaY > 0 ? 1.1 : 0.91), 4, 120); sched3(); }, { passive: false }); }

/* ---------- modelo importado ---------- */
function importedFaces() {
  const I = S.imported, T = S.impT, out = []; if (!I) return out; const c = Math.cos(T.rot * Math.PI / 180), s = Math.sin(T.rot * Math.PI / 180);
  const X = p => { const x = (p[0] - I.cx) * T.s, z = (p[2] - I.cz) * T.s, y = (p[1] - I.y0) * T.s; return [x * c - z * s + T.x, y, x * s + z * c + T.z]; };
  I.tris.forEach(t => out.push({ pts: [X(t[0]), X(t[1]), X(t[2])], col: t[3] }));
  return out;
}
function renderAll() { renderPlan(); renderElev(); if (S.view === '3d') sched3(); }

const MARR = { op: 'ops', wall: 'walls', col: 'cols', floor: 'floors', plant: 'plants' };
function wprops() { const t = S.defs.wallType || 'ext'; return t === 'int' ? { t: 0.12 } : t === 'los' ? { t: 0.08, h: 2.2 } : {}; }
function mkRoom() {
  const m = S.m, wp = wprops(), t = wp.t || G.T, w = (S.defs.rw || 3) + t, h = (S.defs.rh || 3) + t, [cx, cy] = s2w(cPlan.clientWidth / 2, cPlan.clientHeight * 0.64), x0 = G.snap(cx - w / 2), y0 = G.snap(cy - h / 2), x1 = x0 + w, y1 = y0 + h;
  act(() => { if (S.defs.rname) m.rooms.push({ id: G.uid(), name: S.defs.rname, seed: [G.r2((x0 + x1) / 2), G.r2((y0 + y1) / 2)], fv: -1, showFurn: false }); [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]].forEach(q => m.walls.push(Object.assign({ id: G.uid(), a: [q[0], q[1]], b: [q[2], q[3]] }, wp))); });
}
function editLen(id) {
  const w = G.wallById(S.m, id); if (!w) return;
  askNum('Largo del muro (m)', G.dist(w.a, w.b).toFixed(2), v => { if (v < 0.2 || v > 60) return; act(() => { const e = G.wdir(w), old = w.b.slice(); moveEndpoint(old, [w.a[0] + e.ux * v, w.a[1] + e.uy * v]); cleanOps(); }); });
}
function askNum(title, val, cb) {
  const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:99;display:flex;align-items:center;justify-content:center';
  d.innerHTML = `<div style="background:#fff;border-radius:14px;padding:14px;width:min(86vw,300px);font:600 14px Segoe UI,Roboto,sans-serif;color:#0f172a"><div style="margin-bottom:8px">${title}</div><input type="text" inputmode="decimal" value="${val}" style="width:100%;font-size:20px;padding:8px;border:1px solid #cbd5e1;border-radius:8px;box-sizing:border-box"><div style="display:flex;gap:8px;margin-top:10px"><button data-c style="flex:1;padding:10px;border:0;border-radius:8px;background:#e2e8f0;font:inherit">Cancelar</button><button data-o style="flex:1;padding:10px;border:0;border-radius:8px;background:#9f2f3b;color:#fff;font:inherit">Aceptar</button></div></div>`;
  document.body.appendChild(d); const i = d.querySelector('input');
  const done = ok => { const v = parseFloat(i.value.replace(',', '.')); d.remove(); if (ok && v > 0) cb(v); };
  d.querySelector('[data-c]').onclick = () => done(false); d.querySelector('[data-o]').onclick = () => done(true); i.addEventListener('keydown', e => { if (e.key === 'Enter') done(true); });
  i.focus(); i.select(); setTimeout(() => { i.focus(); i.select(); }, 80);
}
const wtype = w => w.h ? 'los' : w.t ? 'int' : 'ext';
function applyWType() {
  const ids = new Set((S.multi || []).filter(q => q.type === 'wall').map(q => q.id)); if (S.sel && S.sel.type === 'wall') ids.add(S.sel.id); if (!ids.size) return;
  act(() => { S.m.walls.forEach(w => { if (ids.has(w.id)) { delete w.t; delete w.h; Object.assign(w, wprops()); } }); S.m.ops.forEach(o => G.fitOp(S.m, o)); });
}
function floorTap(wx, wy) {
  const m = S.m, d = D(), id = d.at(wx, wy);
  if (id) act(() => { const rs = G.compRects(d, id), c = d.comps[id]; m.floors = m.floors.filter(f => !(f.x + f.w / 2 >= c.bx0 && f.x + f.w / 2 <= c.bx1 && f.y + f.h / 2 >= c.by0 && f.y + f.h / 2 <= c.by1 && d.at(f.x + f.w / 2, f.y + f.h / 2) === id)); rs.forEach(r => m.floors.push({ id: G.uid(), x: G.r2(r[0]), y: G.r2(r[1]), w: G.r2(r[2]), h: G.r2(r[3]), mat: S.defs.floorMat, roofed: false })); });
  else act(() => { const w = S.defs.fw || 3, h = S.defs.fh || 3, f = { id: G.uid(), x: G.snap(wx - w / 2), y: G.snap(wy - h / 2), w, h, mat: S.defs.floorMat, roofed: false }; autoRoofed(f); m.floors.push(f); });
}
function mDel() {
  const m = S.m, ids = new Set((S.multi || []).map(q => q.id)); if (!ids.size) return;
  act(() => { m.walls = m.walls.filter(w => !ids.has(w.id)); m.ops = m.ops.filter(o => !ids.has(o.wall) && !ids.has(o.id)); m.cols = m.cols.filter(o => !ids.has(o.id)); m.floors = m.floors.filter(o => !ids.has(o.id)); m.plants = m.plants.filter(o => !ids.has(o.id)); S.multi = []; });
  renderPanel();
}

function askXY(title, cb) {
  const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:99;display:flex;align-items:center;justify-content:center';
  const inp = l => `<label style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:6px 0;font-weight:500">${l}<input type="text" inputmode="decimal" value="0" style="width:110px;font-size:18px;padding:7px;border:1px solid #cbd5e1;border-radius:8px;box-sizing:border-box"></label>`;
  d.innerHTML = `<div style="background:#fff;border-radius:14px;padding:14px;width:min(88vw,320px);font:600 14px Segoe UI,Roboto,sans-serif;color:#0f172a"><div style="margin-bottom:4px">${title}</div>${inp('Derecha (+) / izquierda (−)')}${inp('Abajo (+) / arriba (−)')}<div style="display:flex;gap:8px;margin-top:10px"><button data-c style="flex:1;padding:10px;border:0;border-radius:8px;background:#e2e8f0;font:inherit">Cancelar</button><button data-o style="flex:1;padding:10px;border:0;border-radius:8px;background:#9f2f3b;color:#fff;font:inherit">Mover</button></div></div>`;
  document.body.appendChild(d); const is = d.querySelectorAll('input'), n = i => parseFloat(String(is[i].value).replace(',', '.')) || 0;
  d.querySelector('[data-c]').onclick = () => d.remove(); d.querySelector('[data-o]').onclick = () => { const x = n(0), y = n(1); d.remove(); cb(x, y); };
  is[0].focus(); is[0].select();
}
function mMove() {
  if (!(S.multi || []).length) return;
  askXY('Mover selección (m)', (dx, dy) => act(() => { S.multi.forEach(it => { const c = (S.m[MARR[it.type]] || []).find(q => q.id === it.id); if (!c || it.type === 'op') return; if (it.type === 'wall') { c.a = [c.a[0] + dx, c.a[1] + dy]; c.b = [c.b[0] + dx, c.b[1] + dy]; } else { c.x += dx; c.y += dy; } }); }));
}
