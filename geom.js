'use strict';
/* ===== Geometría y modelo de CasaFácil ===== */
const G = {};
G.wt = w => (w && w.t) || G.T;
G.FASC = 0.3;
G.T = 0.15;            // espesor de muro
G.NPT_IN = 0.15;       // nivel piso interior sobre terreno
G.NPT_EX = 0.10;       // nivel piso exterior
G.MINLEAF = 0.50;      // ancho mínimo de hoja de ventana
G.uid = () => Math.random().toString(36).slice(2, 8);
G.r2 = v => Math.round(v * 100) / 100;
G.snap = (v, s = 0.05) => Math.round(v / s) * s;
G.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
G.dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

G.empty = function () {
  return {
    v: 2, info: { name: 'Mi casa', client: '', arch: '', city: 'Managua, Nicaragua', date: new Date().toISOString().slice(0, 10) },
    terrain: { pts: [[0, 0], [12, 0], [12, 20], [0, 20]] },
    wallH: 2.7, walls: [], ops: [], floors: [], cols: [], plants: [], colLintel: 'recto',
    roof: { kind: 'varias', slope: 0.10, eave: 0.6, ridge: 'auto' },
    rooms: [], perim: { on: false, h: 2.0, gate: { x: 6, w: 3.0 }, gateSide: 'S', acera: 1.5 }, streets: ['S'], env: true,
    layers: { terreno: 1, nivel: 1, paredes: 1, ventanas: 1, puertas: 1, muebles: 1, techo: 1, cotas: 1, ejes: 1 },
    sun: 'auto', north: 0
  };
};

G.darlingOld = function () {
  const m = G.empty();
  m.info.name = 'Casa ejemplo';
  const W = (x1, y1, x2, y2) => { const w = { id: G.uid(), a: [x1, y1], b: [x2, y2] }; m.walls.push(w); return w.id; };
  const w1 = W(1.5, 3, 10.5, 3), w2 = W(10.5, 3, 10.5, 12), w3 = W(10.5, 12, 1.5, 12), w4 = W(1.5, 12, 1.5, 3);
  const p1 = W(6, 3, 6, 8), p2 = W(1.5, 8, 6, 8), p3 = W(6, 8, 10.5, 8), p4 = W(8.2, 8, 8.2, 12);
  const O = (wall, t, type, w, extra) => m.ops.push(Object.assign({ id: G.uid(), wall, t, type, w, h: type === 'win' ? 1.2 : 2.1, head: 2.1, mat: type === 'win' ? 'aluminio' : 'madera', swingIn: true, hinge: 'L', div: 0, arch: false }, extra || {}));
  O(w3, 4.0, 'door', 1.0, { hinge: 'R' });
  O(w3, 7.0, 'win', 1.8); O(w3, 1.2, 'win', 0.8, { h: 0.6 });
  O(w1, 3.6, 'win', 1.6); O(w1, 6.75, 'win', 1.6);
  O(w4, 2.5, 'win', 1.2); O(w4, 6.5, 'win', 1.2);
  O(w2, 2.5, 'win', 1.2); O(w2, 7, 'win', 0.8, { h: 0.6 });
  O(p2, 1.2, 'door', 0.9, { hinge: 'R' });
  O(p3, 1.0, 'door', 0.9); O(p1, 1.4, 'door', 0.9);
  O(p4, 1.3, 'door', 0.8, { hinge: 'L' });
  m.floors.push({ id: G.uid(), x: 1.5, y: 3, w: 9, h: 9, mat: 'ceramica', roofed: false });
  m.floors.push({ id: G.uid(), x: 1.5, y: 12, w: 9, h: 2, mat: 'concreto', roofed: true });
  m.floors.push({ id: G.uid(), x: 5.2, y: 14, w: 1.3, h: 4.2, mat: 'adoquin', roofed: false });
  [1.5, 4.5, 7.5, 10.5].forEach(x => m.cols.push({ id: G.uid(), x, y: 14, s: 0.25 }));
  m.rooms.push({ id: G.uid(), name: 'Dormitorio', seed: [3.5, 5.5], fv: 0 });
  m.rooms.push({ id: G.uid(), name: 'Dormitorio', seed: [8.2, 5.5], fv: 0 });
  m.rooms.push({ id: G.uid(), name: 'Sala-Comedor', seed: [4.5, 10], fv: 0 });
  m.rooms.push({ id: G.uid(), name: 'Baño', seed: [9.3, 10], fv: 0 });
  m.plants.push({ id: G.uid(), x: 2.6, y: 17.5, k: 'arbol', h: 4.2 }, { id: G.uid(), x: 9.8, y: 16.5, k: 'arbol', h: 3.4 }, { id: G.uid(), x: 3.0, y: 15.0, k: 'arbusto', h: 0.8 }, { id: G.uid(), x: 8.5, y: 15.0, k: 'arbusto', h: 0.8 });
  return m;
};

/* ---------- muros ---------- */
G.wdir = function (w) {
  const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], L = Math.hypot(dx, dy) || 1e-9;
  return { L, ux: dx / L, uy: dy / L, nx: -dy / L, ny: dx / L };
};
G.opCenter = (w, op) => { const d = G.wdir(w); return [w.a[0] + d.ux * op.t, w.a[1] + d.uy * op.t]; };
G.wallOps = (m, id) => m.ops.filter(o => o.wall === id).sort((a, b) => a.t - b.t);
G.wallById = (m, id) => m.walls.find(w => w.id === id);

G.maxDiv = op => Math.max(1, Math.floor(op.w / G.MINLEAF + 1e-6));
G.winDiv = op => { const mx = G.maxDiv(op); const n = op.div > 0 ? op.div : Math.round(op.w / 0.9); return G.clamp(n, 1, mx); };
G.winLeaves = op => { const n = G.winDiv(op), lw = op.w / n; return Array.from({ length: n }, (_, i) => ({ u0: i * lw, u1: (i + 1) * lw })); };

// hojas de puerta según material y ancho (u en 0..w, desde el borde izquierdo mirando desde el lado +n)
G.doorSpec = function (op) {
  const w = op.w, L = [];
  if (op.mat === 'madera') {
    if (w <= 1.2 + 1e-6) L.push({ u0: 0, u1: w, k: 'swing', hinge: op.hinge });
    else if (w <= 1.6 + 1e-6) { L.push({ u0: 0, u1: w / 2, k: 'swing', hinge: 'L' }, { u0: w / 2, u1: w, k: 'swing', hinge: 'R' }); }
    else {
      const dw = w <= 2.6 ? 1.2 : 1.6, s = (w - dw) / 2;
      L.push({ u0: 0, u1: s, k: 'fixed' }, { u0: s, u1: s + dw / 2, k: 'swing', hinge: 'L' }, { u0: s + dw / 2, u1: s + dw, k: 'swing', hinge: 'R' }, { u0: s + dw, u1: w, k: 'fixed' });
    }
  } else {
    if (w <= 1.0 + 1e-6) L.push({ u0: 0, u1: w, k: 'swing', hinge: op.hinge });
    else if (w <= 2.0 + 1e-6) { L.push({ u0: 0, u1: w / 2, k: 'swing', hinge: 'L' }, { u0: w / 2, u1: w, k: 'swing', hinge: 'R' }); }
    else { const n = Math.max(3, Math.ceil(w / 1.0 - 1e-6)); for (let i = 0; i < n; i++) L.push({ u0: i * w / n, u1: (i + 1) * w / n, k: 'slide' }); }
  }
  return L;
};
G.doorLabel = function (op) {
  const L = G.doorSpec(op), sw = L.filter(l => l.k === 'swing').length, fx = L.filter(l => l.k === 'fixed').length, sl = L.filter(l => l.k === 'slide').length;
  if (sl) return sl + ' hojas corredizas';
  if (fx) return sw + ' hojas abatibles + ' + fx + ' paneles de vidrio';
  return sw === 1 ? '1 hoja' : sw + ' hojas (doble apertura)';
};
G.headMax = m => G.r2(m.wallH - 0.2);
// altura del arco
G.archRise = (m, op) => G.clamp(op.w * 0.22, 0.12, Math.max(0.12, m.wallH - 0.15 - op.head));
G.opZ = (m, op) => {
  const head = G.clamp(op.head || 2.1, 2.1, G.headMax(m));
  if (op.type === 'door') return { z0: 0, z1: head };
  const h = G.clamp(op.h, 0.3, head);
  return { z0: head - h, z1: head };
};

/* mantiene la apertura dentro del muro y sin chocar con otras */
G.fitOp = function (m, op) {
  const w = G.wallById(m, op.wall); if (!w) return false;
  const d = G.wdir(w), M = 0.075 + 0.08;
  op.w = G.clamp(op.w, op.type === 'door' ? 0.6 : 0.4, Math.max(0.4, d.L - 2 * M));
  if (op.type === 'win') op.div = op.div > 0 ? G.clamp(op.div, 1, G.maxDiv(op)) : 0;
  const lo = op.w / 2 + M, hi = d.L - op.w / 2 - M;
  if (hi < lo) return false;
  let t = G.clamp(op.t, lo, hi);
  const others = m.ops.filter(o => o.wall === op.wall && o.id !== op.id);
  const ok = tt => others.every(o => Math.abs(o.t - tt) >= (o.w + op.w) / 2 + 0.1 - 1e-6);
  if (!ok(t)) {
    const cands = [];
    others.forEach(o => { cands.push(o.t - (o.w + op.w) / 2 - 0.1, o.t + (o.w + op.w) / 2 + 0.1); });
    let best = null;
    cands.forEach(c => { const cc = G.clamp(c, lo, hi); if (ok(cc) && (best === null || Math.abs(cc - t) < Math.abs(best - t))) best = cc; });
    if (best === null) return false; t = best;
  }
  op.t = G.r2(t); op.head = G.clamp(op.head || 2.1, 2.1, G.headMax(m));
  if (op.type === 'win') op.h = G.clamp(op.h, 0.3, op.head);
  return true;
};

/* ---------- rasterizado: ambientes ---------- */
G._dc = { key: '', d: null };
G.derive = function (m) {
  const key = JSON.stringify([m.terrain, m.walls, m.floors, m.roof, m.wallH, m.cols]);
  if (G._dc.key === key) return G._dc.d;
  const d = G._derive(m); G._dc = { key, d }; return d;
};
G._derive = function (m) {
  const cs = 0.05;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const ext = p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); };
  m.terrain.pts.forEach(ext); m.walls.forEach(w => { ext(w.a); ext(w.b); }); m.cols.forEach(c => ext([c.x, c.y]));
  m.floors.forEach(f => { ext([f.x, f.y]); ext([f.x + f.w, f.y + f.h]); });
  const ox = Math.floor(x0) - 2, oy = Math.floor(y0) - 2, nx = Math.ceil((x1 - ox + 2) / cs), ny = Math.ceil((y1 - oy + 2) / cs);
  const lab = new Int32Array(nx * ny); // 0 libre, -1 muro, -2 exterior, >0 ambiente
  const hw = G.T / 2;
  m.walls.forEach(w => {
    const hw = G.wt(w) / 2, e = G.wdir(w);
    const bx0 = Math.max(0, Math.floor((Math.min(w.a[0], w.b[0]) - hw - ox) / cs)), bx1 = Math.min(nx - 1, Math.ceil((Math.max(w.a[0], w.b[0]) + hw - ox) / cs));
    const by0 = Math.max(0, Math.floor((Math.min(w.a[1], w.b[1]) - hw - oy) / cs)), by1 = Math.min(ny - 1, Math.ceil((Math.max(w.a[1], w.b[1]) + hw - oy) / cs));
    for (let j = by0; j <= by1; j++) for (let i = bx0; i <= bx1; i++) {
      const px = ox + (i + 0.5) * cs - w.a[0], py = oy + (j + 0.5) * cs - w.a[1];
      const s = px * e.ux + py * e.uy, q = px * e.nx + py * e.ny;
      if (s >= -hw - 1e-6 && s <= e.L + hw + 1e-6 && Math.abs(q) <= hw + 1e-6) lab[j * nx + i] = -1;
    }
  });
  // exterior
  const stack = new Int32Array(nx * ny); let sp = 0;
  const push = (i, j) => { const k = j * nx + i; if (lab[k] === 0) { lab[k] = -2; stack[sp++] = k; } };
  for (let i = 0; i < nx; i++) { push(i, 0); push(i, ny - 1); } for (let j = 0; j < ny; j++) { push(0, j); push(nx - 1, j); }
  while (sp) { const k = stack[--sp], i = k % nx, j = (k / nx) | 0; if (i > 0) push(i - 1, j); if (i < nx - 1) push(i + 1, j); if (j > 0) push(i, j - 1); if (j < ny - 1) push(i, j + 1); }
  // ambientes
  const comps = [0]; let id = 0;
  for (let k0 = 0; k0 < lab.length; k0++) if (lab[k0] === 0) {
    id++; let n = 0, sx = 0, sy = 0, bx0 = 1e9, by0 = 1e9, bx1 = -1, by1 = -1; sp = 0; lab[k0] = id; stack[sp++] = k0;
    while (sp) {
      const k = stack[--sp], i = k % nx, j = (k / nx) | 0; n++; sx += i; sy += j;
      if (i < bx0) bx0 = i; if (i > bx1) bx1 = i; if (j < by0) by0 = j; if (j > by1) by1 = j;
      const t = (a, b) => { const kk = b * nx + a; if (lab[kk] === 0) { lab[kk] = id; stack[sp++] = kk; } };
      if (i > 0) t(i - 1, j); if (i < nx - 1) t(i + 1, j); if (j > 0) t(i, j - 1); if (j < ny - 1) t(i, j + 1);
    }
    comps.push({ id, n, area: n * cs * cs, cx: ox + (sx / n + 0.5) * cs, cy: oy + (sy / n + 0.5) * cs, bx0: ox + bx0 * cs, by0: oy + by0 * cs, bx1: ox + (bx1 + 1) * cs, by1: oy + (by1 + 1) * cs });
  }
  const d = { cs, ox, oy, nx, ny, lab, comps };
  d.at = (x, y) => { const i = Math.floor((x - ox) / cs), j = Math.floor((y - oy) / cs); if (i < 0 || j < 0 || i >= nx || j >= ny) return 0; const v = lab[j * nx + i]; return v > 0 ? v : 0; };
  d.cellAt = (x, y) => { const i = Math.floor((x - ox) / cs), j = Math.floor((y - oy) / cs); if (i < 0 || j < 0 || i >= nx || j >= ny) return -2; return lab[j * nx + i]; };
  d.inside = (x, y) => d.at(x, y) > 0;
  return d;
};
// ¿rectángulo contenido en ambiente id?
G.rectIn = function (d, id, x, y, w, h, frac) {
  let tot = 0, ok = 0; const st = 0.1;
  for (let a = x + st / 2; a < x + w; a += st) for (let b = y + st / 2; b < y + h; b += st) { tot++; if (d.at(a, b) === id) ok++; }
  return tot > 0 && ok / tot >= (frac || 0.97);
};
G.floorIsInterior = (d, f) => d.at(f.x + f.w / 2, f.y + f.h / 2) > 0;
G.floorLevel = (d, f) => G.floorIsInterior(d, f) ? G.NPT_IN : G.NPT_EX;
G.roomInfo = function (m, d) {
  return m.rooms.map(r => { const c = d.at(r.seed[0], r.seed[1]); return { r, comp: c ? d.comps[c] : null }; });
};
// descompone un ambiente en rectángulos (relleno de piso)
G.compRects = function (d, id) {
  const { nx, ny, lab, cs, ox, oy } = d, used = new Uint8Array(nx * ny), out = [];
  const c = d.comps[id];
  const i0 = Math.floor((c.bx0 - ox) / cs + 1e-6), i1 = Math.ceil((c.bx1 - ox) / cs - 1e-6), j0 = Math.floor((c.by0 - oy) / cs + 1e-6), j1 = Math.ceil((c.by1 - oy) / cs - 1e-6);
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
    const k = j * nx + i; if (lab[k] !== id || used[k]) continue;
    let w = 1; while (i + w < i1 && lab[k + w] === id && !used[k + w]) w++;
    let h = 1; outer: while (j + h < j1) { for (let a = 0; a < w; a++) { const kk = (j + h) * nx + i + a; if (lab[kk] !== id || used[kk]) break outer; } h++; }
    for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) used[(j + b) * nx + i + a] = 1;
    out.push([ox + i * cs - 0.075, oy + j * cs - 0.075, w * cs + 0.15, h * cs + 0.15]);
  }
  return out;
};

/* ---------- techo ---------- */
G.roofData = function (m, d) {
  if (!d.comps.length) return null;
  const cs = 0.1, ox = d.ox, oy = d.oy, nx = Math.floor(d.nx * d.cs / cs), ny = Math.floor(d.ny * d.cs / cs);
  const F = new Uint8Array(nx * ny);
  // huella: interior dilatado por el espesor del muro
  const f = d.cs, r = Math.round(G.T / f);
  for (let j = 0; j < d.ny; j++) for (let i = 0; i < d.nx; i++) if (d.lab[j * d.nx + i] > 0) {
    const ci = Math.floor(i * f / cs), cj = Math.floor(j * f / cs); if (ci < nx && cj < ny) F[cj * nx + ci] = 1;
  }
  // dilata por el muro (0.15) en cuadrícula de 0.1 => 2 celdas (0.2) aproximado: usar distancia
  m.floors.filter(fl => fl.roofed && !G.floorIsInterior(d, fl)).forEach(fl => {
    const a0 = Math.max(0, Math.round((fl.x - ox) / cs)), a1 = Math.min(nx, Math.round((fl.x + fl.w - ox) / cs)), b0 = Math.max(0, Math.round((fl.y - oy) / cs)), b1 = Math.min(ny, Math.round((fl.y + fl.h - oy) / cs));
    for (let b = b0; b < b1; b++) for (let a = a0; a < a1; a++) F[b * nx + a] = 1;
  });
  let any = false; for (let k = 0; k < F.length; k++) if (F[k]) { any = true; break; } if (!any) return null;
  const dil = (src, rad) => { // dilatación por distancia (chamfer sobre celdas)
    const D = new Float32Array(nx * ny).fill(1e9); for (let k = 0; k < src.length; k++) if (src[k]) D[k] = 0;
    const W1 = 1, W2 = 1;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; let v = D[k]; if (i > 0) v = Math.min(v, D[k - 1] + W1); if (j > 0) { v = Math.min(v, D[k - nx] + W1); if (i > 0) v = Math.min(v, D[k - nx - 1] + W2); if (i < nx - 1) v = Math.min(v, D[k - nx + 1] + W2); } D[k] = v; }
    for (let j = ny - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; let v = D[k]; if (i < nx - 1) v = Math.min(v, D[k + 1] + W1); if (j < ny - 1) { v = Math.min(v, D[k + nx] + W1); if (i < nx - 1) v = Math.min(v, D[k + nx + 1] + W2); if (i > 0) v = Math.min(v, D[k + nx - 1] + W2); } D[k] = v; }
    const o = new Uint8Array(nx * ny); const lim = rad / cs + 1e-6; for (let k = 0; k < o.length; k++) o[k] = D[k] <= lim ? 1 : 0; return o;
  };
  const F2 = dil(F, G.T + 0.02);  // incluye el espesor del muro
  let M, bb = null;
  const bbox = a => { let i0 = 1e9, j0 = 1e9, i1 = -1, j1 = -1; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (a[j * nx + i]) { if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; } return { i0, j0, i1, j1 }; };
  const rf = m.roof, fb = bbox(F2);
  let ridge = rf.ridge; if (ridge === 'auto') ridge = (fb.i1 - fb.i0) >= (fb.j1 - fb.j0) ? 'x' : 'y';
  if (rf.kind === 'dos') {
    M = new Uint8Array(nx * ny);
    const ex = ridge === 'x' ? 0.3 : rf.eave, ey = ridge === 'x' ? rf.eave : 0.3;
    const a0 = Math.round(fb.i0 - ex / cs), a1 = Math.round(fb.i1 + 1 + ex / cs), b0 = Math.round(fb.j0 - ey / cs), b1 = Math.round(fb.j1 + 1 + ey / cs);
    for (let b = Math.max(0, b0); b < Math.min(ny, b1); b++) for (let a = Math.max(0, a0); a < Math.min(nx, a1); a++) M[b * nx + a] = 1;
    bb = { a0, a1, b0, b1 };
  } else M = dil(F2, rf.eave);
  // alturas en vértices
  const vx = nx + 1, vy = ny + 1, Hh = new Float32Array(vx * vy);
  if (rf.kind === 'dos') {
    for (let j = 0; j < vy; j++) for (let i = 0; i < vx; i++) {
      let h;
      if (ridge === 'x') { const mid = (bb.b0 + bb.b1) / 2, half = (bb.b1 - bb.b0) / 2; h = (half - Math.abs(j - mid)) * cs * rf.slope; }
      else { const mid = (bb.a0 + bb.a1) / 2, half = (bb.a1 - bb.a0) / 2; h = (half - Math.abs(i - mid)) * cs * rf.slope; }
      Hh[j * vx + i] = Math.max(0, h);
    }
  } else {
    const D = new Float32Array(vx * vy).fill(1e9);
    for (let j = 0; j < vy; j++) for (let i = 0; i < vx; i++) {
      let edge = false;
      for (let dj = -1; dj <= 0 && !edge; dj++) for (let di = -1; di <= 0; di++) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny || !M[b * nx + a]) { edge = true; break; } }
      if (edge) D[j * vx + i] = 0;
    }
    const W1 = 1, W2 = 1;
    for (let j = 0; j < vy; j++) for (let i = 0; i < vx; i++) { const k = j * vx + i; let v = D[k]; if (i > 0) v = Math.min(v, D[k - 1] + W1); if (j > 0) { v = Math.min(v, D[k - vx] + W1); if (i > 0) v = Math.min(v, D[k - vx - 1] + W2); if (i < vx - 1) v = Math.min(v, D[k - vx + 1] + W2); } D[k] = v; }
    for (let j = vy - 1; j >= 0; j--) for (let i = vx - 1; i >= 0; i--) { const k = j * vx + i; let v = D[k]; if (i < vx - 1) v = Math.min(v, D[k + 1] + W1); if (j < vy - 1) { v = Math.min(v, D[k + vx] + W1); if (i < vx - 1) v = Math.min(v, D[k + vx + 1] + W2); if (i > 0) v = Math.min(v, D[k + vx - 1] + W2); } D[k] = v; }
    for (let k = 0; k < D.length; k++) Hh[k] = D[k] * cs * rf.slope;
  }
  const base = G.NPT_IN + m.wallH + G.FASC;
  const rd = { kind: rf.kind, cs, ox, oy, nx, ny, vx, vy, M, F: F2, H: Hh, base, ridge, bb, fb };
  rd.hAt = (x, y) => { const i = Math.round((x - ox) / cs), j = Math.round((y - oy) / cs); if (i < 0 || j < 0 || i >= vx || j >= vy) return 0; return Hh[j * vx + i]; };
  rd.inM = (x, y) => { const i = Math.floor((x - ox) / cs), j = Math.floor((y - oy) / cs); return i >= 0 && j >= 0 && i < nx && j < ny && M[j * nx + i] === 1; };
  return rd;
};

/* caras del techo (planos fusionados + franjas de lámina) */
G.roofFaces = function (rd) {
  const { cs, ox, oy, nx, ny, vx, M, H, base } = rd, out = [];
  const hv = (i, j) => H[j * vx + i];
  const P = (i, j) => [ox + i * cs, base + hv(i, j), oy + j * cs];
  const planar = (i, j) => Math.abs(hv(i, j) + hv(i + 1, j + 1) - hv(i + 1, j) - hv(i, j + 1)) < 1e-4;
  const grad = (i, j) => [(hv(i + 1, j) - hv(i, j) + hv(i + 1, j + 1) - hv(i, j + 1)) / 2 / cs, (hv(i, j + 1) - hv(i, j) + hv(i + 1, j + 1) - hv(i + 1, j)) / 2 / cs];
  const cls = new Int8Array(nx * ny); // 0 vacío, 1 gy-dominante (columnas), 2 gx-dominante (filas), 3 no plano
  const gx = new Float32Array(nx * ny), gy = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i; if (!M[k]) continue;
    if (!planar(i, j)) { cls[k] = 3; continue; }
    const g = grad(i, j); gx[k] = g[0]; gy[k] = g[1];
    cls[k] = Math.abs(g[1]) >= Math.abs(g[0]) ? 1 : 2;
  }
  const same = (a, b) => Math.abs(gx[a] - gx[b]) < 1e-4 && Math.abs(gy[a] - gy[b]) < 1e-4;
  // cls 1: columnas (recorre j)
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny;) {
    const k = j * nx + i; if (cls[k] !== 1) { j++; continue; }
    let e = j; while (e + 1 < ny && cls[(e + 1) * nx + i] === 1 && same(k, (e + 1) * nx + i)) e++;
    out.push({ p: [P(i, j), P(i + 1, j), P(i + 1, e + 1), P(i, e + 1)], st: i, dir: 'y', g: [gx[k], gy[k]] }); j = e + 1;
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx;) {
    const k = j * nx + i; if (cls[k] !== 2) { i++; continue; }
    let e = i; while (e + 1 < nx && cls[j * nx + e + 1] === 2 && same(k, j * nx + e + 1)) e++;
    out.push({ p: [P(i, j), P(e + 1, j), P(e + 1, j + 1), P(i, j + 1)], st: j, dir: 'x', g: [gx[k], gy[k]] }); i = e + 1;
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (cls[j * nx + i] === 3) {
    const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), dd = P(i, j + 1);
    // diagonal que sigue la arista (la de menor altura media)
    if (Math.abs(a[1] - c[1]) < Math.abs(b[1] - dd[1])) { out.push({ p: [a, b, c], st: -1, g: [0, 0] }, { p: [a, c, dd], st: -1, g: [0, 0] }); }
    else { out.push({ p: [a, b, dd], st: -1, g: [0, 0] }, { p: [b, c, dd], st: -1, g: [0, 0] }); }
  }
  return out;
};
// borde del techo (fascia): segmentos de borde con lado exterior
G.roofEdges = function (rd) {
  const { cs, ox, oy, nx, ny, M } = rd, e = [];
  const on = (i, j) => i >= 0 && j >= 0 && i < nx && j < ny && M[j * nx + i] === 1;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (M[j * nx + i]) {
    if (!on(i, j - 1)) e.push([ox + i * cs, oy + j * cs, ox + (i + 1) * cs, oy + j * cs, 0, -1]);
    if (!on(i, j + 1)) e.push([ox + i * cs, oy + (j + 1) * cs, ox + (i + 1) * cs, oy + (j + 1) * cs, 0, 1]);
    if (!on(i - 1, j)) e.push([ox + i * cs, oy + j * cs, ox + i * cs, oy + (j + 1) * cs, -1, 0]);
    if (!on(i + 1, j)) e.push([ox + (i + 1) * cs, oy + j * cs, ox + (i + 1) * cs, oy + (j + 1) * cs, 1, 0]);
  }
  return e;
};
G.roofMax = rd => { let mx = 0; for (let k = 0; k < rd.H.length; k++) if (rd.H[k] > mx) mx = rd.H[k]; return mx; };

/* ---------- ejes y cotas ---------- */
G.uniq = function (arr, tol) {
  arr = arr.slice().sort((a, b) => a - b); const o = [];
  arr.forEach(v => { if (!o.length || v - o[o.length - 1] > tol) o.push(v); });
  return o;
};
G.axes = function (m) {
  const xs = [], ys = [];
  m.walls.forEach(w => { const e = G.wdir(w); if (e.L < 1) return; if (Math.abs(e.uy) < 0.01) ys.push((w.a[1] + w.b[1]) / 2); else if (Math.abs(e.ux) < 0.01) xs.push((w.a[0] + w.b[0]) / 2); });
  m.cols.forEach(c => { xs.push(c.x); ys.push(c.y); });
  return { xs: G.uniq(xs, 0.2), ys: G.uniq(ys, 0.2) };
};
G.axisName = i => String.fromCharCode(65 + (i % 26));
G.bounds = function (m) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const ext = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  m.walls.forEach(w => { ext(w.a[0], w.a[1]); ext(w.b[0], w.b[1]); });
  m.cols.forEach(c => { ext(c.x - c.s / 2, c.y - c.s / 2); ext(c.x + c.s / 2, c.y + c.s / 2); });
  if (x0 > x1) { m.terrain.pts.forEach(p => ext(p[0], p[1])); }
  return { x0, y0, x1, y1 };
};
G.extent = function (m) {
  const t = G.terrainBounds(m), b = G.bounds(m); let x0 = t.x0, y0 = t.y0, x1 = t.x1, y1 = t.y1;
  if (b.x0 <= b.x1) { x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); }
  m.floors.forEach(f => { x0 = Math.min(x0, f.x); y0 = Math.min(y0, f.y); x1 = Math.max(x1, f.x + f.w); y1 = Math.max(y1, f.y + f.h); });
  return { x0, y0, x1, y1 };
};
G.terrainBounds = m => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; m.terrain.pts.forEach(p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }); return { x0, y0, x1, y1 }; };

/* ===== calles, portón y sitio ===== */
G.SIDES4 = ['S', 'N', 'E', 'W'];
G.STREET_W = 6.5;
G.sgap = (m, s) => Math.max(1, (m.sgap && m.sgap[s] != null) ? m.sgap[s] : m.perim.acera);
G.streetRects = function (m) {
  const tb = G.terrainBounds(m), R = G.STREET_W, sts = m.streets || ['S'], has = s => sts.includes(s), gp = s => G.sgap(m, s), ext = 4, out = { calles: [], aceras: [] };
  const xl = tb.x0 - (has('W') ? gp('W') + R : ext), xr = tb.x1 + (has('E') ? gp('E') + R : ext), yt = tb.y0 - (has('N') ? gp('N') + R : ext), yb = tb.y1 + (has('S') ? gp('S') + R : ext);
  const ax0 = tb.x0 - (has('W') ? gp('W') : ext), ax1 = tb.x1 + (has('E') ? gp('E') : ext), ay0 = tb.y0 - (has('N') ? gp('N') : ext), ay1 = tb.y1 + (has('S') ? gp('S') : ext);
  if (has('S')) { out.calles.push({ side: 'S', x0: xl, x1: xr, y0: tb.y1 + gp('S'), y1: tb.y1 + gp('S') + R }); out.aceras.push({ side: 'S', x0: ax0, x1: ax1, y0: tb.y1, y1: tb.y1 + gp('S') }); }
  if (has('N')) { out.calles.push({ side: 'N', x0: xl, x1: xr, y0: tb.y0 - gp('N') - R, y1: tb.y0 - gp('N') }); out.aceras.push({ side: 'N', x0: ax0, x1: ax1, y0: tb.y0 - gp('N'), y1: tb.y0 }); }
  if (has('E')) { out.calles.push({ side: 'E', x0: tb.x1 + gp('E'), x1: tb.x1 + gp('E') + R, y0: yt, y1: yb }); out.aceras.push({ side: 'E', x0: tb.x1, x1: tb.x1 + gp('E'), y0: ay0, y1: ay1 }); }
  if (has('W')) { out.calles.push({ side: 'W', x0: tb.x0 - gp('W') - R, x1: tb.x0 - gp('W'), y0: yt, y1: yb }); out.aceras.push({ side: 'W', x0: tb.x0 - gp('W'), x1: tb.x0, y0: ay0, y1: ay1 }); }
  return out;
};
G.starter = function () {
  const m = G.empty(); m.info.name = 'Mi proyecto'; m.terrain.pts = [[0, 0], [19.98, 0], [19.98, 25.01], [0, 25.01]]; m.streets = ['S', 'E']; m.sgap = { S: 2, E: 2 }; m.perim.gateSide = 'S'; m.perim.gate = { x: 8.49, w: 3.0 }; return m;
};
G.sideP = function (m, side) {
  const tb = G.terrainBounds(m);
  if (side === 'S') return (u, w) => [tb.x0 + u, tb.y1 + w];
  if (side === 'N') return (u, w) => [tb.x0 + u, tb.y0 - w];
  if (side === 'E') return (u, w) => [tb.x1 + w, tb.y0 + u];
  return (u, w) => [tb.x0 - w, tb.y0 + u];
};
G.sideLen = (m, side) => { const tb = G.terrainBounds(m); return (side === 'S' || side === 'N') ? tb.x1 - tb.x0 : tb.y1 - tb.y0; };
G.siteBox = function (m) {
  const E = G.extent(m), r = G.streetRects(m); let x0 = E.x0, y0 = E.y0, x1 = E.x1, y1 = E.y1;
  r.calles.forEach(c => { x0 = Math.min(x0, c.x0); x1 = Math.max(x1, c.x1); y0 = Math.min(y0, c.y0); y1 = Math.max(y1, c.y1); });
  const tb = G.terrainBounds(m); return { x0: Math.min(x0, tb.x0 - 4), y0: Math.min(y0, tb.y0 - 4), x1: Math.max(x1, tb.x1 + 4), y1: Math.max(y1, tb.y1 + 4) };
};
G.gateVert = m => m.perim.gateSide === 'E' || m.perim.gateSide === 'W';
G.isGateEdge = function (m, a, b) {
  const tb = G.terrainBounds(m), s = m.perim.gateSide || 'S', eq = (p, v, i) => Math.abs(p[i] - v) < 1e-6;
  if (s === 'S') return eq(a, tb.y1, 1) && eq(b, tb.y1, 1); if (s === 'N') return eq(a, tb.y0, 1) && eq(b, tb.y0, 1);
  if (s === 'E') return eq(a, tb.x1, 0) && eq(b, tb.x1, 0); return eq(a, tb.x0, 0) && eq(b, tb.x0, 0);
};
G.gatePt = (m, a, c) => G.gateVert(m) ? [a[0], c] : [c, a[1]];
G.gateRange = m => { const tb = G.terrainBounds(m); return G.gateVert(m) ? [tb.y0, tb.y1] : [tb.x0, tb.x1]; };
G.polyArea = pts => { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
G.inPoly = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { if (((pts[i][1] > y) !== (pts[j][1] > y)) && (x < (pts[j][0] - pts[i][0]) * (y - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0])) c = !c; } return c; };

/* columnas con dintel: pares alineados consecutivos */
G.colBeams = function (m) {
  const out = [], cs = m.cols;
  const grp = (key, other) => {
    const g = {}; cs.forEach(c => { const k = Math.round(c[key] / 0.05); (g[k] = g[k] || []).push(c); });
    Object.values(g).forEach(a => { a.sort((p, q) => p[other] - q[other]); for (let i = 0; i + 1 < a.length; i++) if (a[i + 1][other] - a[i][other] <= 6.01) out.push([a[i], a[i + 1]]); });
  };
  grp('y', 'x'); grp('x', 'y'); return out;
};
G.COLH = m => G.NPT_IN + m.wallH;   // altura de columna (cota superior)

/* ---------- muebles sugeridos ---------- */
G.FURN = {
  'Sala': [
    [{ t: 'sofa', w: 2.1, d: 0.9, a: 'W' }, { t: 'mesa-centro', w: 1.0, d: 0.55, a: 'F', off: 0.9 }, { t: 'tv', w: 1.5, d: 0.4, a: 'WO' }],
    [{ t: 'sofa-L', w: 2.4, d: 1.6, a: 'C1' }, { t: 'mesa-centro', w: 0.9, d: 0.9, a: 'F', off: 0.7 }, { t: 'tv', w: 1.4, d: 0.4, a: 'WO' }],
  ],
  'Comedor': [
    [{ t: 'mesa', w: 1.8, d: 0.9, a: 'M' }, { t: 'silla', w: 0.45, d: 0.45, a: 'S6' }],
    [{ t: 'mesa', w: 1.2, d: 1.2, a: 'M' }, { t: 'silla', w: 0.45, d: 0.45, a: 'S4' }],
  ],
  'Sala-Comedor': [
    [{ t: 'sofa', w: 2.1, d: 0.9, a: 'W' }, { t: 'mesa-centro', w: 1.0, d: 0.55, a: 'F', off: 0.9 }, { t: 'tv', w: 1.5, d: 0.4, a: 'WO' }, { t: 'mesa', w: 1.6, d: 0.9, a: 'MFAR' }, { t: 'silla', w: 0.45, d: 0.45, a: 'S6' }],
  ],
  'Dormitorio': [
    [{ t: 'cama', w: 1.9, d: 2.0, a: 'WH' }, { t: 'mesita', w: 0.45, d: 0.4, a: 'BL' }, { t: 'mesita', w: 0.45, d: 0.4, a: 'BR' }, { t: 'closet', w: 1.8, d: 0.6, a: 'WC' }],
    [{ t: 'cama', w: 1.4, d: 1.9, a: 'WH' }, { t: 'mesita', w: 0.45, d: 0.4, a: 'BL' }, { t: 'closet', w: 1.5, d: 0.55, a: 'WC' }],
  ],
  'Baño': [[{ t: 'inodoro', w: 0.4, d: 0.7, a: 'W1' }, { t: 'lavamanos', w: 0.55, d: 0.45, a: 'W2' }, { t: 'ducha', w: 0.9, d: 0.9, a: 'CR' }]],
  'Cocina': [[{ t: 'cocina', w: 2.4, d: 0.6, a: 'W' }, { t: 'refri', w: 0.7, d: 0.7, a: 'WE' }, { t: 'isla', w: 1.6, d: 0.8, a: 'M' }]],
  'Lavandería': [[{ t: 'lavadora', w: 0.65, d: 0.65, a: 'W1' }, { t: 'pila', w: 0.9, d: 0.6, a: 'W2' }]],
  'Estudio': [[{ t: 'escritorio', w: 1.4, d: 0.65, a: 'W' }, { t: 'silla', w: 0.5, d: 0.5, a: 'F', off: 0.6 }, { t: 'librero', w: 1.2, d: 0.35, a: 'WC' }]],
  'Porche': [[{ t: 'mecedora', w: 0.7, d: 0.7, a: 'W1' }, { t: 'mecedora', w: 0.7, d: 0.7, a: 'W2' }, { t: 'mesita', w: 0.5, d: 0.5, a: 'WM' }]],
  'Garaje': [[{ t: 'auto', w: 1.9, d: 4.5, a: 'M' }]],
};
G.ROOMNAMES = ['Sala', 'Comedor', 'Sala-Comedor', 'Cocina', 'Dormitorio', 'Baño', 'Lavandería', 'Estudio', 'Porche', 'Garaje', 'Pasillo'];

// calcula muebles (en metros, rect con rotación) para un ambiente y variante
G.layoutFurn = function (m, d, room, variant) {
  const c = d.comps[d.at(room.seed[0], room.seed[1])]; if (!c) return [];
  const sets = G.FURN[room.name]; if (!sets) return [];
  const set = sets[variant % sets.length], res = [], id = c.id;
  const bx0 = c.bx0 + 0.075, by0 = c.by0 + 0.075, bx1 = c.bx1 - 0.075, by1 = c.by1 - 0.075; // nota: bbox ya es interior
  const X0 = c.bx0, Y0 = c.by0, X1 = c.bx1, Y1 = c.by1, W = X1 - X0, Hh = Y1 - Y0;
  const free = (cx, cy, w, h) => G.rectIn(d, id, cx - w / 2, cy - h / 2, w, h, 0.97);
  const used = [];
  const hit = (cx, cy, w, h) => used.some(u => Math.abs(u[0] - cx) < (u[2] + w) / 2 - 0.02 && Math.abs(u[1] - cy) < (u[3] + h) / 2 - 0.02);
  const place = (t, cx, cy, w, h, rot) => { if (!free(cx, cy, rot % 2 ? h : w, rot % 2 ? w : h)) return false; const ww = rot % 2 ? h : w, hh = rot % 2 ? w : h; if (hit(cx, cy, ww, hh)) return false; used.push([cx, cy, ww, hh]); res.push({ t, x: cx, y: cy, w, d: h, rot }); return true; };
  // elegir pared más larga con espacio: probamos 4 lados, escogiendo el primero válido
  const sides = [['N', 0], ['S', 2], ['W', 3], ['E', 1]];
  sides.sort((a, b) => ((a[0] === 'N' || a[0] === 'S') ? W : Hh) < ((b[0] === 'N' || b[0] === 'S') ? W : Hh) ? 1 : -1);
  // geometría local por lado: devuelve posición de un objeto pegado a esa pared
  const atWall = (side, w, dd, along) => { // along 0..1 a lo largo de la pared
    const L = (side === 'N' || side === 'S') ? W : Hh;
    const pos = X0 + 0 * L; void pos;
    if (side === 'N') return [X0 + w / 2 + along * (W - w), Y0 + dd / 2, 0];
    if (side === 'S') return [X0 + w / 2 + along * (W - w), Y1 - dd / 2, 0];
    if (side === 'W') return [X0 + dd / 2, Y0 + w / 2 + along * (Hh - w), 1];
    return [X1 - dd / 2, Y0 + w / 2 + along * (Hh - w), 1];
  };
  const cx = (X0 + X1) / 2, cy = (Y0 + Y1) / 2;
  const main = set[0];
  let placedMain = null;
  for (const [side] of sides) {
    for (const al of [0.5, 0.15, 0.85, 0.3, 0.7, 0]) {
      const p = atWall(side, main.w, main.d, al); const rot = p[2];
      const wide = side === 'N' || side === 'S' ? main.w : main.d, hi = side === 'N' || side === 'S' ? main.d : main.w;
      void wide; void hi;
      if (place(main.t, p[0], p[1], main.w, main.d, side === 'N' ? 0 : side === 'S' ? 2 : side === 'W' ? 3 : 1)) { placedMain = { side, p, al }; break; }
    }
    if (placedMain) break;
  }
  if (!placedMain) { if (!place(main.t, cx, cy, main.w, main.d, 0)) return res; placedMain = { side: 'C', p: [cx, cy, 0], al: .5 }; }
  const ms = placedMain.side, mp = placedMain.p;
  const front = (off) => { // punto frente al mueble principal
    if (ms === 'N') return [mp[0], mp[1] + (off || 1)]; if (ms === 'S') return [mp[0], mp[1] - (off || 1)];
    if (ms === 'W') return [mp[0] + (off || 1), mp[1]]; if (ms === 'E') return [mp[0] - (off || 1), mp[1]]; return [mp[0], mp[1] + (off || 1)];
  };
  const rotOf = ms === 'N' ? 0 : ms === 'S' ? 2 : ms === 'W' ? 3 : ms === 'E' ? 1 : 0;
  set.slice(1).forEach((it, idx) => {
    const a = it.a;
    if (a === 'F') { const f = front(main.d / 2 + (it.off || 0.9) + it.d / 2); place(it.t, f[0], f[1], it.w, it.d, rotOf); }
    else if (a === 'WO') { // pared opuesta
      const opp = ms === 'N' ? 'S' : ms === 'S' ? 'N' : ms === 'W' ? 'E' : 'W'; const p = atWall(opp, it.w, it.d, 0.5);
      place(it.t, p[0], p[1], it.w, it.d, opp === 'N' ? 0 : opp === 'S' ? 2 : opp === 'W' ? 3 : 1);
    } else if (a === 'M') { place(it.t, cx, cy, it.w, it.d, 0) || place(it.t, cx, cy, it.d, it.w, 0); }
    else if (a === 'MFAR') { const f = front(Math.min(3.3, (ms === 'N' || ms === 'S' ? Hh : W) * 0.8)); place(it.t, f[0], f[1], it.w, it.d, 0); }
    else if (a === 'W') { for (const al of [0.5, 0.85, 0.15, 0.3, 0.7, 0]) for (const [s] of sides) { const p = atWall(s, it.w, it.d, al); if (place(it.t, p[0], p[1], it.w, it.d, s === 'N' ? 0 : s === 'S' ? 2 : s === 'W' ? 3 : 1)) return; } }
    else if (a === 'WC' || a === 'WE' || a === 'W1' || a === 'W2' || a === 'WM') {
      const al = { WC: 1, WE: 0, W1: 0.05, W2: 0.55, WM: 0.5 }[a];
      for (const [s] of sides) { const p = atWall(s, it.w, it.d, al); if (place(it.t, p[0], p[1], it.w, it.d, s === 'N' ? 0 : s === 'S' ? 2 : s === 'W' ? 3 : 1)) return; }
    } else if (a === 'BL' || a === 'BR') { // mesitas junto a la cama
      const hw = main.w / 2 + it.w / 2 + 0.03, ex = a === 'BL' ? -1 : 1;
      let q; if (ms === 'N') q = [mp[0] + ex * hw, mp[1] - main.d / 2 + it.d / 2]; else if (ms === 'S') q = [mp[0] - ex * hw, mp[1] + main.d / 2 - it.d / 2];
      else if (ms === 'W') q = [mp[0] - main.d / 2 + it.d / 2, mp[1] - ex * hw]; else q = [mp[0] + main.d / 2 - it.d / 2, mp[1] + ex * hw];
      if (q) place(it.t, q[0], q[1], it.w, it.d, rotOf);
    } else if (a === 'WH') { }
    else if (a === 'CR') { for (const [s] of sides) { const p = atWall(s, it.w, it.d, 1); if (place(it.t, p[0], p[1], it.w, it.d, 0)) return; const p2 = atWall(s, it.w, it.d, 0); if (place(it.t, p2[0], p2[1], it.w, it.d, 0)) return; } }
    else if (a.charAt(0) === 'S') { // sillas alrededor de la mesa
      const tb = res.find(r => r.t === 'mesa'); if (!tb) return; const n = +a.slice(1), long = tb.w >= tb.d;
      const pts = [];
      if (n === 6) { for (const s of [-1, 1]) for (const k of [-0.28, 0.28]) pts.push(long ? [tb.x + k * tb.w, tb.y + s * (tb.d / 2 + 0.25)] : [tb.x + s * (tb.w / 2 + .25), tb.y + k * tb.d]); pts.push(long ? [tb.x - tb.w / 2 - 0.25, tb.y] : [tb.x, tb.y - tb.d / 2 - .25], long ? [tb.x + tb.w / 2 + 0.25, tb.y] : [tb.x, tb.y + tb.d / 2 + .25]); }
      else { pts.push([tb.x, tb.y - tb.d / 2 - 0.25], [tb.x, tb.y + tb.d / 2 + 0.25], [tb.x - tb.w / 2 - 0.25, tb.y], [tb.x + tb.w / 2 + 0.25, tb.y]); }
      pts.forEach(p => { if (free(p[0], p[1], 0.45, 0.45)) res.push({ t: it.t, x: p[0], y: p[1], w: 0.45, d: 0.45, rot: 0 }); });
    }
  });
  return res;
};
G.furnitureAll = function (m, d) { const out = []; m.rooms.forEach(r => { if (r.fv >= 0 && r.fv != null && r.showFurn) G.layoutFurn(m, d, r, r.fv).forEach(f => out.push(f)); }); return out; };

if (typeof module !== 'undefined') module.exports = G;

/* ---------- Casa Darling (plano del cliente) ---------- */
G.darling = function () {
  const m = G.starter(); m.info.name = 'Casa Darling'; m.wallH = 2.7;
  const W = (x1, y1, x2, y2, t) => { const w = { id: G.uid(), a: [x1, y1], b: [x2, y2] }; if (t) w.t = t; m.walls.push(w); return w.id; };
  const O = (wall, t, type, w, extra) => m.ops.push(Object.assign({ id: G.uid(), wall, t, type, w, h: type === 'win' ? 1.2 : 2.1, head: 2.1, mat: type === 'win' ? 'aluminio' : 'madera', swingIn: true, hinge: 'L', div: 0, arch: false }, extra || {}));
  const xW = 8.45, x1 = 12.60, x2 = 14.75, xK = 13.32, xS = 15.05, xL = 16.25, xE = 19.90, yT = 3.45, y1 = 5.75, y2 = 8.90, y3 = 12.05, y4 = 17.32, y5 = 22.35;
  const N = W(xW, yT, xE, yT), E = W(xE, yT, xE, y5), Wl = W(xW, yT, xW, y5), S1 = W(xW, y5, xK, y5), S2 = W(xS, y5, xE, y5);
  W(xK, y4, xK, y5); W(xS, y4, xS, y5);
  const hall = W(xK, 18.62, xS, 18.62);
  const I = (...a) => W(...a, 0.12);
  I(xW, y1, x2, y1); I(xW, y2, x1, y2);
  I(x1, 7.75, x1, 10.30); const ssT = I(x1, 7.75, x2, 7.75); I(x1, 10.30, x2, 10.30);
  const be = I(x2, y1, x2, y4);
  I(xW, y3, x2, y3); const ss2 = I(x1, y3, x1, 14.60); I(x1, 14.60, x2, 14.60);
  I(xW, y4, x2, y4);
  const ck = 0; const sw2 = I(xL, 8.78, xE, 8.78); I(xL, 10.93, xE, 10.93); I(xL, 14.08, xE, 14.08);
  const lw = I(xL, 8.78, xL, 14.08);
  const sa = I(xS, y4, xE, y4);
  // puertas y ventanas
  O(N, 7.10, 'door', 1.40); O(N, 3.05, 'win', 1.5);
  [[6.0, 1.8], [12.2, 1.2], [15.7, 1.2], [20.0, 1.8]].forEach(([y, w]) => O(E, y - yT, 'win', w));
  O(E, 9.9 - yT, 'win', 0.6, { h: 0.6 });
  O(Wl, 7.3 - yT, 'win', 1.2); O(Wl, 10.5 - yT, 'win', 1.2); O(Wl, 14.1 - yT, 'door', 1.8, { mat: 'aluminio' }); O(Wl, 18.2 - yT, 'door', 0.9);
  O(S1, 10.9 - xW, 'win', 1.8); O(S2, 17.5 - xS, 'win', 2.0);
  O(hall, 0.865, 'door', 1.40);
  O(ssT, 1.0, 'door', 0.8); O(be, 6.8 - y1, 'door', 0.9); O(be, 11.2 - y1, 'door', 0.9, { hinge: 'R' }); O(be, 15.3 - y1, 'door', 0.9);
  O(ss2, 14.0 - y3, 'door', 0.8); O(lw, 9.85 - 8.78, 'door', 0.8); O(lw, 12.4 - 8.78, 'door', 0.9);
  O(sa, 17.6 - xS, 'door', 1.6);
  // paredes de cocina/sala hacia vestíbulo: puertas
  const wk = m.walls.find(w => w.a[0] === xK && w.a[1] === y4 && w.b[1] === y5), ws = m.walls.find(w => w.a[0] === xS && w.a[1] === y4 && w.b[1] === y5);
  if (wk) O(wk.id, 0.95, 'door', 0.9); if (ws) O(ws.id, 0.95, 'door', 0.9);
  const F = (x0, y0, x1_, y1_, mat, roofed) => m.floors.push({ id: G.uid(), x: x0, y: y0, w: +(x1_ - x0).toFixed(2), h: +(y1_ - y0).toFixed(2), mat: mat || 'ceramica', roofed: !!roofed });
  F(xW, yT, x2, y1); F(x2, yT, xE, 8.78); F(x2, 8.78, xL, y4);
  F(xW, y1, x2, 7.75); F(xW, 7.75, x1, y2); F(xW, y2, x1, y3); F(x1, 10.30, x2, y3);
  F(x1, 7.75, x2, 10.30); F(x1, y3, x2, 14.60); F(xW, y3, x1, y4); F(x1, 14.60, x2, y4);
  F(xL, 8.78, xE, 10.93); F(xL, 10.93, xE, 14.08); F(xL, 14.08, xE, y4);
  F(xW, y4, xK, y5); F(xS, y4, xE, y5); F(xK, y4, xS, 18.62);
  F(xK, 18.62, xS, y5, 'concreto', true);
  F(11.15, 1.45, 17.45, yT, 'concreto', true); F(12.2, y5, 16.15, 23.4, 'concreto', true);
  F(6.45, 12.1, xW, 16.1, 'concreto', true); F(6.45, 17.0, xW, 21.0, 'concreto', true);
  [[11.2, 1.55], [17.4, 1.55], [12.3, 23.3], [16.05, 23.3]].forEach(([x, y]) => m.cols.push({ id: G.uid(), x, y, s: 0.25 }));
  [['Isla', 11.5, 4.6], ['Cuarto 3', 10.5, 7.0], ['Cuarto 2', 10.5, 10.5], ['SS', 13.7, 9.0], ['Cuarto principal', 10.5, 15.0], ['SS principal', 13.7, 13.3], ['Cocina / Comedor', 10.9, 20.0], ['Sala', 17.5, 20.0], ['Antesala', 18.0, 15.6], ['Cuarto de visitas', 18.0, 12.5], ['Lavandería', 18.0, 9.8], ['Sala 2', 17.2, 6.0]].forEach(([name, x, y]) => m.rooms.push({ id: G.uid(), name, seed: [x, y], fv: 0 }));
  m.plants.push({ id: G.uid(), x: 2.5, y: 21.5, k: 'arbol', h: 4.2 }, { id: G.uid(), x: 4.5, y: 4.5, k: 'arbol', h: 3.6 }, { id: G.uid(), x: 3.0, y: 12.5, k: 'arbusto', h: 0.8 });
  return m;
};
G.example = G.darling;
