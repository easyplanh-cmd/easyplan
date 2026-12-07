'use strict';
/* ===== Elevaciones técnicas (blanco y negro, cotas estilo Revit) ===== */
Draw.SIDES = { S: 'Fachada frontal', N: 'Fachada posterior', E: 'Lateral derecha', W: 'Lateral izquierda' };
Draw.elevMap = function (side, X0, X1, Y0, Y1) {
  // devuelve funciones: u(x,y) coordenada horizontal en pantalla, dist(x,y) distancia al observador
  if (side === 'S') return { u: (x, y) => x, dist: (x, y) => Y1 - y, axes: 'x' };
  if (side === 'N') return { u: (x, y) => -x, dist: (x, y) => y - Y0, axes: 'x' };
  if (side === 'E') return { u: (x, y) => -y, dist: (x, y) => X1 - x, axes: 'y' };
  return { u: (x, y) => y, dist: (x, y) => x - X0, axes: 'y' };
};
Draw.elevExtent = function (m, rd, side) {
  const E = G.extent(m), mp = Draw.elevMap(side, E.x0, E.x1, E.y0, E.y1);
  const us = [mp.u(E.x0, E.y0), mp.u(E.x1, E.y1), mp.u(E.x0, E.y1), mp.u(E.x1, E.y0)];
  const B = G.bounds(m); const bu = [mp.u(B.x0, B.y0), mp.u(B.x1, B.y1)];
  let zt = G.NPT_IN + m.wallH + (rd ? G.roofMax(rd) : 0) + 0.3;
  return { u0: Math.min(bu[0], bu[1]) - 1.5, u1: Math.max(bu[0], bu[1]) + 1.5, zt, E };
};

Draw.elev = function (ctx, m, d, rd, side, V, o) {
  o = o || {}; const fs = o.fs || 12, s = V.s, Ly = m.layers, T = G.T;
  const E = G.extent(m), mp = Draw.elevMap(side, E.x0, E.x1, E.y0, E.y1);
  const SX = u => V.ox + u * s, SZ = z => V.oy - z * s;
  const base = G.NPT_IN, H = G.NPT_IN + m.wallH;
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const wx = (a, b) => ({ ua: mp.u(a[0], a[1]), ub: mp.u(b[0], b[1]), da: mp.dist(a[0], a[1]), db: mp.dist(b[0], b[1]) });
  // elementos con distancia para painter
  const items = [];
  const B = G.bounds(m);
  m.walls.forEach(w => { if (!Ly.paredes) return; const q = wx(w.a, w.b); items.push({ dist: (q.da + q.db) / 2, kind: 'wall', w, q }); });
  m.cols.forEach(c => { if (!Ly.paredes) return; items.push({ dist: mp.dist(c.x, c.y), kind: 'col', c }); });
  const beams = m.colLintel !== 'ninguno' ? G.colBeams(m) : [];
  beams.forEach(([a, b]) => { if (!Ly.paredes) return; const ua = mp.u(a.x, a.y), ub = mp.u(b.x, b.y); if (Math.abs(ua - ub) > 0.1) items.push({ dist: (mp.dist(a.x, a.y) + mp.dist(b.x, b.y)) / 2 + 0.001, kind: 'beam', a, b, ua, ub }); });
  if (o.fence !== false && m.perim.on && Ly.terreno) {
    const ps = m.terrain.pts, g = m.perim.gate, tb = G.terrainBounds(m);
    for (let i = 0; i < ps.length; i++) { const a = ps[i], b = ps[(i + 1) % ps.length]; const q = wx(a, b); const front = G.isGateEdge(m, a, b); items.push({ dist: (q.da + q.db) / 2 + (front ? -0.02 : 0), kind: 'fence', a, b, q, front, g }); }
  }
  items.sort((p, q) => q.dist - p.dist);
  // suelo
  if (Ly.terreno) {
    const tbs = G.terrainBounds(m), us = [mp.u(tbs.x0, tbs.y0), mp.u(tbs.x1, tbs.y1), mp.u(tbs.x0, tbs.y1), mp.u(tbs.x1, tbs.y0)], gu0 = Math.min(...us), gu1 = Math.max(...us);
    ctx.strokeStyle = '#555'; ctx.lineWidth = 0.7; ctx.beginPath();
    for (let u = gu0; u <= gu1; u += 0.35) { ctx.moveTo(SX(u), SZ(0)); ctx.lineTo(SX(u - 0.2), SZ(-0.25)); } ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, fs / 5); ctx.beginPath(); ctx.moveTo(SX(gu0), SZ(0)); ctx.lineTo(SX(gu1), SZ(0)); ctx.stroke();
  }
  const rectFill = (u0, u1, z0, z1) => { ctx.fillStyle = PAPER; ctx.fillRect(SX(u0), SZ(z1), (u1 - u0) * s, (z1 - z0) * s); ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.3, fs / 8); ctx.strokeRect(SX(u0), SZ(z1), (u1 - u0) * s, (z1 - z0) * s); };
  const hatch = (u0, u1, z0, z1, step) => { ctx.save(); ctx.beginPath(); ctx.rect(SX(u0), SZ(z1), (u1 - u0) * s, (z1 - z0) * s); ctx.clip(); ctx.strokeStyle = '#8a8f96'; ctx.lineWidth = 0.7; ctx.beginPath(); const st = step || 0.28; for (let k = -(z1 - z0); k < (u1 - u0); k += st) { ctx.moveTo(SX(u0 + k), SZ(z0)); ctx.lineTo(SX(u0 + k + (z1 - z0)), SZ(z1)); } ctx.stroke(); ctx.restore(); };
  const archPts = (uc, hw2, zs, rise, n) => { const p = []; for (let i = 0; i <= n; i++) { const t = i / n, x = -hw2 + 2 * hw2 * t; p.push([uc + x, zs + rise * (1 - Math.pow(Math.abs(x) / hw2, 2.2))]); } return p; };
  items.forEach(it => {
    if (it.kind === 'wall') {
      const { w, q } = it, du = Math.abs(q.ua - q.ub), dd = Math.abs(q.da - q.db);
      if (du >= dd) { // cara visible
        const u0 = Math.min(q.ua, q.ub) - T / 2, u1 = Math.max(q.ua, q.ub) + T / 2; rectFill(u0, u1, 0, H);
        const e = G.wdir(w); const sgn = (q.ub - q.ua) >= 0 ? 1 : -1;
        m.ops.filter(op => op.wall === w.id).forEach(op => {
          if (!(op.type === 'win' ? Ly.ventanas : Ly.puertas)) return;
          const c = w.a[0] + e.ux * op.t, c2 = w.a[1] + e.uy * op.t, uc = mp.u(c, c2), z = G.opZ(m, op), z0 = base + z.z0, z1 = base + z.z1, hw2 = op.w / 2;
          Draw.openingElev(ctx, m, op, uc, z0, z1, hw2, SX, SZ, s, fs, rectFill, hatch, archPts, sgn);
        });
      } else rectFill(Math.min(q.ua, q.ub) - T / 2, Math.max(q.ua, q.ub) + T / 2, 0, H);
    } else if (it.kind === 'col') {
      const c = it.c, u = mp.u(c.x, c.y); Draw.colUnion(ctx, m, [[u - c.s / 2, u + c.s / 2]], [], SX, SZ, s, fs);
    } else if (it.kind === 'beam') {
      const { a, b, ua, ub } = it, sa = Math.min(ua, ub), sb = Math.max(ua, ub);
      const ca = (a.s || 0.25) / 2, cb = (b.s || 0.25) / 2;
      Draw.colUnion(ctx, m, [[sa, sa + 2 * ca], [sb - 2 * cb, sb]], [[sa + ca, sb - cb]], SX, SZ, s, fs);
    } else if (it.kind === 'fence') {
      const { a, b, q } = it, du = Math.abs(q.ua - q.ub), dd = Math.abs(q.da - q.db); const h = m.perim.h;
      if (du >= dd) {
        const u0 = Math.min(q.ua, q.ub), u1 = Math.max(q.ua, q.ub);
        if (it.front) {
          const g = it.g, pA = G.gatePt(m, a, g.x - g.w / 2), pB = G.gatePt(m, a, g.x + g.w / 2), gu0 = Math.min(mp.u(pA[0], pA[1]), mp.u(pB[0], pB[1])), gu1 = Math.max(mp.u(pA[0], pA[1]), mp.u(pB[0], pB[1]));
          rectFill(u0, gu0, 0, h); rectFill(gu1, u1, 0, h);
          ctx.fillStyle = PAPER; ctx.fillRect(SX(gu0), SZ(h - 0.1), (gu1 - gu0) * s, (h - 0.1) * s); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath();
          for (let u = gu0; u <= gu1 + 1e-6; u += 0.12) { ctx.moveTo(SX(u), SZ(0.1)); ctx.lineTo(SX(u), SZ(h - 0.1)); } ctx.moveTo(SX(gu0), SZ(0.1)); ctx.lineTo(SX(gu1), SZ(0.1)); ctx.moveTo(SX(gu0), SZ(h - 0.1)); ctx.lineTo(SX(gu1), SZ(h - 0.1)); ctx.stroke();
        } else rectFill(u0, u1, 0, h);
      } else rectFill(Math.min(q.ua, q.ub) - T / 2, Math.max(q.ua, q.ub) + T / 2, 0, h);
    }
  });
  // techo
  if (rd && Ly.techo) Draw.roofElev(ctx, m, rd, mp, SX, SZ, s, fs);
  // cotas
  if (Ly.cotas) Draw.elevDims(ctx, m, d, rd, side, mp, V, fs, B);
  ctx.restore();
};

Draw.colUnion = function (ctx, m, cols, beams, SX, SZ, s, fs) {
  const H = G.COLH(m), shape = m.colLintel, pol = [];
  cols.forEach(([u0, u1]) => pol.push({ rect: [u0, u1, 0, H] }));
  beams.forEach(([u0, u1]) => {
    const span = u1 - u0, soff = 0.25, zs = G.NPT_IN + 2.1;
    if (shape === 'arco') { const rise = G.clamp(span * 0.2, 0.1, Math.max(0.1, H - 0.15 - zs)); const pts = []; const n = 18; for (let i = 0; i <= n; i++) { const t = i / n, x = -span / 2 + span * t; pts.push([u0 + span * t, zs + rise * (1 - Math.pow(Math.abs(x) / (span / 2), 2.2))]); } pol.push({ poly: [[u0 - 0.001, H], [u1 + 0.001, H], ...pts.slice().reverse(), ...[]].concat([]), arc: pts, u0, u1 }); }
    else pol.push({ rect: [u0 - 0.001, u1 + 0.001, H - soff, H] });
  });
  const draw = (stroke) => pol.forEach(p => {
    ctx.beginPath();
    if (p.rect) { const [a, b, z0, z1] = p.rect; ctx.rect(SX(a), SZ(z1), (b - a) * s, (z1 - z0) * s); }
    else { ctx.moveTo(SX(p.u0 - 0.001), SZ(H)); ctx.lineTo(SX(p.u1 + 0.001), SZ(H)); p.arc.slice().reverse().forEach(q => ctx.lineTo(SX(q[0]), SZ(q[1]))); ctx.closePath(); }
    if (stroke) ctx.stroke(); else ctx.fill();
  });
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.3, fs / 8) * 2; draw(true); ctx.fillStyle = PAPER; draw(false);
};

Draw.openingElev = function (ctx, m, op, uc, z0, z1, hw2, SX, SZ, s, fs, rectFill, hatch, archPts, sgn) {
  const rise = op.arch ? G.archRise(m, op) : 0, lw = Math.max(1.2, fs / 8);
  const outline = () => { ctx.beginPath(); ctx.moveTo(SX(uc - hw2), SZ(z0)); ctx.lineTo(SX(uc - hw2), SZ(z1)); if (op.arch) archPts(uc, hw2, z1, rise, 20).forEach(p => ctx.lineTo(SX(p[0]), SZ(p[1]))); else ctx.lineTo(SX(uc + hw2), SZ(z1)); ctx.lineTo(SX(uc + hw2), SZ(z0)); ctx.closePath(); };
  ctx.save(); outline(); ctx.fillStyle = '#fafafa'; ctx.fill(); ctx.clip();
  ctx.strokeStyle = '#8a8f96'; ctx.lineWidth = 0.7;
  if (op.type === 'win' || op.mat !== 'madera') { // vidrio con reflejo
    ctx.beginPath(); for (let k = -3; k < op.w * 2; k += 0.35) { ctx.moveTo(SX(uc - hw2 + k), SZ(z0)); ctx.lineTo(SX(uc - hw2 + k + 1.2), SZ(z1 + rise)); } ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = lw; outline(); ctx.stroke();
  if (op.type === 'win') {
    ctx.lineWidth = Math.max(1, fs / 10); ctx.beginPath(); G.winLeaves(op).forEach((l, i) => { const u = uc - hw2 + l.u1; if (i < G.winDiv(op) - 1) { ctx.moveTo(SX(u - 0.03), SZ(z0)); ctx.lineTo(SX(u - 0.03), SZ(z1 + (op.arch ? rise * 0.9 : 0))); ctx.moveTo(SX(u + 0.03), SZ(z0)); ctx.lineTo(SX(u + 0.03), SZ(z1 + (op.arch ? rise * 0.9 : 0))); } }); ctx.stroke();
    ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(SX(uc - hw2 - 0.06), SZ(z0)); ctx.lineTo(SX(uc + hw2 + 0.06), SZ(z0)); ctx.stroke(); // alféizar
  } else {
    const spec = G.doorSpec(op); ctx.lineWidth = Math.max(1, fs / 10); ctx.beginPath();
    spec.forEach(l => { const a = uc - hw2 + l.u0, b = uc - hw2 + l.u1; ctx.moveTo(SX(a), SZ(z0)); ctx.lineTo(SX(a), SZ(z1)); ctx.moveTo(SX(b), SZ(z0)); ctx.lineTo(SX(b), SZ(z1)); if (op.mat === 'madera' && l.k !== 'fixed') { const pw = (b - a) * 0.12; [[0.12, 0.45], [0.55, 0.9]].forEach(([p, q]) => { ctx.rect(SX(a + pw), SZ(z0 + (z1 - z0) * q), (b - a - 2 * pw) * s, (z1 - z0) * (q - p) * s); }); } else if (op.mat !== 'madera') { ctx.moveTo(SX(a), SZ(z0 + (z1 - z0) * 0.45)); ctx.lineTo(SX(b), SZ(z0 + (z1 - z0) * 0.45)); } });
    ctx.stroke();
    if (op.mat === 'madera') spec.forEach(l => { if (l.k === 'fixed') { hatch(uc - hw2 + l.u0, uc - hw2 + l.u1, z0, z1, 0.3); } });
    // manijas
    ctx.fillStyle = INK; spec.forEach(l => { if (l.k === 'swing') { const hx = l.hinge === 'L' ? uc - hw2 + l.u1 - 0.08 : uc - hw2 + l.u0 + 0.08; ctx.fillRect(SX(hx) - 1.5, SZ(z0 + 1.0), 3, 0.12 * s); } });
  }
};

Draw.roofElev = function (ctx, m, rd, mp, SX, SZ, s, fs) {
  const { cs, nx, ny, vx, M, H, ox, oy, base } = rd, top = new Map();
  const bin = (x, y) => Math.round(mp.u(x, y) / cs);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (M[j * nx + i]) {
    const h = Math.max(H[j * vx + i], H[j * vx + i + 1], H[(j + 1) * vx + i], H[(j + 1) * vx + i + 1]);
    const xs = [ox + i * cs, ox + (i + 1) * cs], ys = [oy + j * cs, oy + (j + 1) * cs];
    const b0 = bin(xs[0], ys[0]), b1 = bin(xs[1], ys[1]); const lo = Math.min(b0, b1), hi = Math.max(b0, b1) - (b0 === b1 ? 0 : 1);
    for (let b = lo; b <= Math.max(lo, hi); b++) top.set(b, Math.max(top.get(b) || 0, h));
  }
  const bs = [...top.keys()].sort((a, b) => a - b); if (!bs.length) return;
  const f = G.FASC, zb = base + 0 + (G.NPT_IN === 0 ? 0 : G.NPT_IN * 0) , zbase = rd.base;
  const pts = []; let prev = null;
  bs.forEach((b, i) => { const u0 = b * cs - cs / 2, u1 = b * cs + cs / 2, h = top.get(b); if (i === 0) pts.push([u0, zbase - f]); pts.push([u0, zbase + h]); pts.push([u1, zbase + h]); });
  pts.push([bs[bs.length - 1] * cs + cs / 2, zbase - f]);
  // simplificar
  const sp = [pts[0]]; for (let i = 1; i < pts.length - 1; i++) { const a = sp[sp.length - 1], b = pts[i], c = pts[i + 1]; if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) > 1e-5) sp.push(b); } sp.push(pts[pts.length - 1]);
  ctx.beginPath(); sp.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](SX(p[0]), SZ(p[1]))); ctx.closePath();
  ctx.fillStyle = '#f4f4f4'; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.6, fs / 6); ctx.fill(); ctx.stroke();
  // fascia
  ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(SX(sp[0][0]), SZ(zbase)); ctx.lineTo(SX(sp[sp.length - 1][0]), SZ(zbase)); ctx.stroke();
  // lámina troquelada (rayas) y limahoyas/cumbreras
  ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 0.6; ctx.beginPath(); const u0 = sp[0][0], u1 = sp[sp.length - 1][0];
  if (s * 0.2 > 3) for (let u = u0; u < u1; u += 0.2) { ctx.moveTo(SX(u), SZ(zbase - f)); ctx.lineTo(SX(u), SZ(zbase + G.roofMax(rd) + 0.1)); } ctx.stroke(); ctx.restore();
  // aristas de agua
  Draw.ridges(document.createElement('canvas').getContext('2d'), rd, x => x, y => y, '#000', 1); // calcula rd.R
  const R = rd.R; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, fs / 10); ctx.beginPath();
  if (R) for (let j = 1; j < rd.vy - 1; j++) for (let i = 1; i < vx - 1; i++) if (R[j * vx + i]) {
    [[1, 0], [0, 1], [1, 1], [-1, 1]].forEach(([a, b]) => { if (R[(j + b) * vx + i + a]) { const x1 = ox + i * cs, y1 = oy + j * cs, x2 = ox + (i + a) * cs, y2 = oy + (j + b) * cs; ctx.moveTo(SX(mp.u(x1, y1)), SZ(zbase + H[j * vx + i])); ctx.lineTo(SX(mp.u(x2, y2)), SZ(zbase + H[(j + b) * vx + i + a])); } });
  }
  ctx.stroke();
};

Draw.elevDims = function (ctx, m, d, rd, side, mp, V, fs, B) {
  const s = V.s, SX = u => V.ox + u * s, SZ = z => V.oy - z * s, k = fs * 2.1, base = G.NPT_IN, H = G.NPT_IN + m.wallH;
  // fachada: muros paralelos más cercanos
  const par = m.walls.filter(w => { const a = mp.u(w.a[0], w.a[1]), b = mp.u(w.b[0], w.b[1]); return Math.abs(a - b) > Math.abs(mp.dist(w.a[0], w.a[1]) - mp.dist(w.b[0], w.b[1])) && Math.abs(a - b) > 1; });
  let md = 1e9; par.forEach(w => { md = Math.min(md, (mp.dist(w.a[0], w.a[1]) + mp.dist(w.b[0], w.b[1])) / 2); });
  const fac = par.filter(w => (mp.dist(w.a[0], w.a[1]) + mp.dist(w.b[0], w.b[1])) / 2 - md < 0.3);
  let us = [], zs = [0, base, H];
  fac.forEach(w => { const a = mp.u(w.a[0], w.a[1]), b = mp.u(w.b[0], w.b[1]); us.push(Math.min(a, b) - G.T / 2, Math.max(a, b) + G.T / 2); const e = G.wdir(w);
    m.ops.filter(o => o.wall === w.id).forEach(o => { const c = mp.u(w.a[0] + e.ux * o.t, w.a[1] + e.uy * o.t); us.push(c - o.w / 2, c + o.w / 2); const z = G.opZ(m, o); if (o.type === 'win') zs.push(base + z.z0); zs.push(base + z.z1); }); });
  m.cols.forEach(c => { const u = mp.u(c.x, c.y); us.push(u - c.s / 2, u + c.s / 2); });
  const uAll = [Math.min(...us, 1e9), Math.max(...us, -1e9)];
  if (!us.length) return;
  const zr = rd ? base + m.wallH + G.roofMax(rd) : H; zs.push(zr);
  const zbot = -0.25;
  // cadena inferior: aberturas
  const chainH = (vals, lvl) => { vals = G.uniq(vals, 0.004); for (let i = 0; i + 1 < vals.length; i++) { if (vals[i + 1] - vals[i] < 0.02) continue; Draw.dim(ctx, [SX(vals[i]), SZ(0)], [SX(vals[i + 1]), SZ(0)], [0, k * lvl], Draw.fmt(vals[i + 1] - vals[i]), fs); } };
  chainH(us, 1);
  // ejes
  const A = G.axes(m), ax = (mp.axes === 'x' ? A.xs : A.ys), au = ax.map(v => mp.axes === 'x' ? mp.u(v, 0) : mp.u(0, v));
  if (au.length >= 2) chainH(au, 2);
  chainH([uAll[0], uAll[1]], au.length >= 2 ? 3 : 2);
  // eje bubbles
  if (m.layers.ejes && au.length) { const r = fs * 0.95, yb = SZ(zr + 0.35) - r - fs * 0.3; ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 0.9; ctx.setLineDash([s * 0.5, s * 0.1, s * 0.05, s * 0.1]);
    au.forEach(u => { ctx.beginPath(); ctx.moveTo(SX(u), yb + r); ctx.lineTo(SX(u), SZ(0) + 6); ctx.stroke(); }); ctx.setLineDash([]);
    au.forEach((u, i) => { const idx = mp.axes === 'x' ? (side === 'N' ? ax.length - 1 - i : i) : (side === 'E' ? ax.length - 1 - i : i); Draw.bubble(ctx, SX(u), yb, r, mp.axes === 'x' ? String(idx + 1) : G.axisName(idx), fs * 0.95); }); }
  // cota vertical izquierda
  const zv = G.uniq(zs, 0.004), uL = uAll[0] - 0.3;
  for (let i = 0; i + 1 < zv.length; i++) { if (zv[i + 1] - zv[i] < 0.02) continue; Draw.dim(ctx, [SX(uL), SZ(zv[i])], [SX(uL), SZ(zv[i + 1])], [-k * 0.9, 0], Draw.fmt(zv[i + 1] - zv[i]), fs); }
  Draw.dim(ctx, [SX(uL), SZ(0)], [SX(uL), SZ(zr)], [-k * 1.9, 0], Draw.fmt(zr), fs);
  // niveles a la derecha
  const uR = uAll[1] + 0.35; ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.font = `${fs}px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const lev = (z, txt, dy) => { const x = SX(uR), y = SZ(z) + (dy || 0) * fs * 0.9; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + fs * 0.5, y - fs * 0.8); ctx.lineTo(x - fs * 0.5, y - fs * 0.8); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - fs * 0.5, y - fs * 0.8 - 0.5); ctx.lineTo(x + fs * 4.6, y - fs * 0.8 - 0.5); ctx.stroke(); ctx.fillText(txt, x + fs * 0.7, y - fs * 1.35); };
  lev(0, 'N ±0.00 terreno', 1); lev(base, 'NPT +' + base.toFixed(2), -1); lev(H, 'Losa +' + H.toFixed(2), 0); lev(zr, 'Cumbrera +' + zr.toFixed(2), 0);
};
