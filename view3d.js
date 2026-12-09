'use strict';
/* ===== Motor 3D propio (canvas 2D, algoritmo del pintor, sombras proyectadas) ===== */
const V3 = {};
V3.hex = h => { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
V3.rng = seed => { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };
V3.FLOORCOL = { ceramica: '#d9c7a8', porcelanato: '#d8dbe0', concreto: '#bdbdb8', adoquin: '#c79a7c', madera: '#b98e60', grama: '#7fae5a' };
V3.FH = { sofa: .8, 'sofa-L': .8, 'mesa-centro': .4, tv: .55, mesa: .75, silla: .85, cama: .55, mesita: .5, closet: 2.0, inodoro: .4, lavamanos: .85, ducha: .05, cocina: .9, refri: 1.7, lavadora: .85, pila: .9, escritorio: .75, librero: 1.8, mecedora: .9, isla: .9, auto: 1.45 };
V3.FC = { sofa: '#7b8794', 'sofa-L': '#7b8794', 'mesa-centro': '#a47c52', tv: '#22252a', mesa: '#a47c52', silla: '#8a6a45', cama: '#e8e4dc', mesita: '#a47c52', closet: '#c9b79c', inodoro: '#f4f4f4', lavamanos: '#f4f4f4', ducha: '#cfe3ea', cocina: '#9aa0a8', refri: '#d5d9de', lavadora: '#e4e6e9', pila: '#cfd3d8', escritorio: '#a47c52', librero: '#8a6a45', mecedora: '#8a6a45', isla: '#b9b2a6', auto: '#b3261e' };

V3.build = function (m, d, rd, o) {
  o = o || {}; const Ly = m.layers, F = [], S = []; // faces, sprites
  const H0 = G.NPT_IN + m.wallH, H = H0, T = G.T, hw = T / 2;
  const add = (pts, col, f) => { f = f || {}; if (f.up) { let sy = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; sy += (a[2] - b[2]) * (a[0] + b[0]); } if (sy < 0) { pts = pts.slice().reverse(); } f.one = true; } const p = new Float32Array(pts.length * 3); pts.forEach((q, i) => { p[i * 3] = q[0]; p[i * 3 + 1] = q[1]; p[i * 3 + 2] = q[2]; });
    // normal (Newell)
    let nx = 0, ny = 0, nz = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
    const l = Math.hypot(nx, ny, nz) || 1; let cx = 0, cy = 0, cz = 0; pts.forEach(q => { cx += q[0]; cy += q[1]; cz += q[2]; });
    F.push({ p, n: [nx / l, ny / l, nz / l], c: typeof col === 'string' ? V3.hex(col) : col, a: f.a == null ? 1 : f.a, g: f.g || 0, cast: !!f.cast, tag: f.tag || 'paredes', k: pts.length, cen: [cx / pts.length, cy / pts.length, cz / pts.length], st: f.st || 0, glass: !!f.glass, cnt: f.cnt, one: !!f.one, flat: !!f.flat }); };
  const box = (x0, y0, z0, x1, y1, z1, col, f) => { // x,z plan; y alto => aquí (x, alto, z)
    const q = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
    [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].forEach(ix => add(ix.map(i => q[i]), col, f)); };
  const shadeC = (c, k) => c.map(v => Math.max(0, Math.min(255, v * k)));
  const tb = G.terrainBounds(m), cxT = (tb.x0 + tb.x1) / 2;
  const W3 = (x, y, z) => [x, z, y];  // (planx, alto, plany) -> (X,Y,Z)
  // ---- suelo ----
  add([[-90, 0, -90], [200, 0, -90], [200, 0, 200], [-90, 0, 200]].map(p => [p[0], 0, p[2]]), '#8fb072', { g: 0, tag: 'terreno' });
  if (Ly.terreno) {
    add(m.terrain.pts.map(p => [p[0], 0.005, p[1]]), '#9bc07c', { g: 0, tag: 'terreno' });
    const SR = G.streetRects(m), CW = 0.12;
    SR.calles.forEach(c => add([[c.x0, 0.002, c.y0], [c.x1, 0.002, c.y0], [c.x1, 0.002, c.y1], [c.x0, 0.002, c.y1]], '#5d6168', { g: 0, tag: 'terreno' }));
    SR.calles.forEach(c => { const h = c.side === 'S' || c.side === 'N'; if (h) { const yy = (c.y0 + c.y1) / 2; for (let x = c.x0; x < c.x1 - 2; x += 4) add([[x, 0.004, yy - 0.06], [x + 2, 0.004, yy - 0.06], [x + 2, 0.004, yy + 0.06], [x, 0.004, yy + 0.06]], '#eeeeee', { g: 0, tag: 'terreno' }); } else { const xx = (c.x0 + c.x1) / 2; for (let y = c.y0; y < c.y1 - 2; y += 4) add([[xx - 0.06, 0.004, y], [xx + 0.06, 0.004, y], [xx + 0.06, 0.004, y + 2], [xx - 0.06, 0.004, y + 2]], '#eeeeee', { g: 0, tag: 'terreno' }); } });
    SR.aceras.forEach(c => {
      add([[c.x0, CW, c.y0], [c.x1, CW, c.y0], [c.x1, CW, c.y1], [c.x0, CW, c.y1]], '#cfd0cc', { g: 0, tag: 'terreno' });
      if (c.side === 'S') add([[c.x0, CW, c.y1], [c.x1, CW, c.y1], [c.x1, 0, c.y1], [c.x0, 0, c.y1]], '#b7b8b3', { g: 1, tag: 'terreno' });
      if (c.side === 'N') add([[c.x1, CW, c.y0], [c.x0, CW, c.y0], [c.x0, 0, c.y0], [c.x1, 0, c.y0]], '#b7b8b3', { g: 1, tag: 'terreno' });
      if (c.side === 'E') add([[c.x1, CW, c.y1], [c.x1, CW, c.y0], [c.x1, 0, c.y0], [c.x1, 0, c.y1]], '#b7b8b3', { g: 1, tag: 'terreno' });
      if (c.side === 'W') add([[c.x0, CW, c.y0], [c.x0, CW, c.y1], [c.x0, 0, c.y1], [c.x0, 0, c.y0]], '#b7b8b3', { g: 1, tag: 'terreno' });
    });
  }
  // ---- losa interior por defecto + pisos ----
  if (Ly.nivel) {
    d.comps.forEach((c, i) => { if (!i) return; G.compRects(d, c.id).forEach(r => add([[r[0], G.NPT_IN, r[1]], [r[0] + r[2], G.NPT_IN, r[1]], [r[0] + r[2], G.NPT_IN, r[1] + r[3]], [r[0], G.NPT_IN, r[1] + r[3]]], '#c9c9c4', { g: 0, tag: 'nivel' })); });
    const sorted = m.floors.slice().sort((a, b) => (G.floorLevel(d, a) - G.floorLevel(d, b)));
    sorted.forEach(f => { const y = G.floorLevel(d, f) + 0.002, col = V3.FLOORCOL[f.mat] || '#ccc';
      add([[f.x, y, f.y], [f.x + f.w, y, f.y], [f.x + f.w, y, f.y + f.h], [f.x, y, f.y + f.h]], col, { g: 0, tag: 'nivel' });
      // cantos
      const y0 = Math.max(0, y - 0.1);
      add([[f.x, y, f.y + f.h], [f.x + f.w, y, f.y + f.h], [f.x + f.w, y0, f.y + f.h], [f.x, y0, f.y + f.h]], shadeC(V3.hex(col), 0.82), { g: 1, tag: 'nivel' });
      add([[f.x + f.w, y, f.y], [f.x + f.w, y, f.y + f.h], [f.x + f.w, y0, f.y + f.h], [f.x + f.w, y0, f.y]], shadeC(V3.hex(col), 0.75), { g: 1, tag: 'nivel' });
      add([[f.x, y, f.y], [f.x, y, f.y + f.h], [f.x, y0, f.y + f.h], [f.x, y0, f.y]], shadeC(V3.hex(col), 0.75), { g: 1, tag: 'nivel' });
    });
  }
  // ---- muros ----
  const wallCol = '#efe9de', wallIn = '#f7f5f0', wallDark = '#d9d2c4';
  const touching = (w, end) => { // muros que tocan el extremo
    const P = end ? w.b : w.a, res = [];
    m.walls.forEach(o => { if (o === w) return; const e = G.wdir(o); const px = P[0] - o.a[0], py = P[1] - o.a[1]; const s = px * e.ux + py * e.uy, q = Math.abs(px * e.nx + py * e.ny); if (q <= hw + 0.01 && s >= -hw - 0.01 && s <= e.L + hw + 0.01) res.push({ o, e, s }); }); return res; };
  if (Ly.paredes) m.walls.forEach(w => {
    const hw = G.wt(w) / 2, H = w.h ? G.NPT_IN + w.h : H0;
    const e = G.wdir(w), L = e.L;
    const P = (u, v, z) => [w.a[0] + e.ux * u + e.nx * v, z, w.a[1] + e.uy * u + e.ny * v];
    // extensión por extremos y lados (+v,-v)
    const ext = [[0, 0], [0, 0]]; // [extremo][lado: 0=+v,1=-v] => offset de u
    [0, 1].forEach(end => {
      const t = touching(w, !!end); if (!t.length) { return; }
      [1, -1].forEach((sg, si) => {
        let covered = false;
        t.forEach(({ o, e: eo, s }) => { const inner = s > hw && s < eo.L - hw; if (inner) { covered = true; return; } const far = s <= hw ? o.b : o.a; const vx = far[0] - (end ? w.b[0] : w.a[0]), vy = far[1] - (end ? w.b[1] : w.a[1]); if ((vx * e.nx + vy * e.ny) * sg > 0.01) covered = true; });
        ext[end][si] = covered ? -hw : hw;   // negativo = recorta, positivo = alarga
      });
    });
    const ops = G.wallOps(m, w.id).filter(op => op.type === 'win' ? Ly.ventanas : Ly.puertas);
    const sides = [{ sg: 1, si: 0 }, { sg: -1, si: 1 }];
    const interior = (v) => { const px = w.a[0] + e.ux * L / 2 + e.nx * (v * (hw + 0.1)), py = w.a[1] + e.uy * L / 2 + e.ny * (v * (hw + 0.1)); return d.at(px, py) > 0; };
    const tile = (u0, u1, z0, z1, f) => { // trocea
      const nu = Math.max(1, Math.ceil((u1 - u0) / 1.4)), nz = Math.max(1, Math.ceil((z1 - z0) / 1.4));
      for (let i = 0; i < nu; i++) for (let j = 0; j < nz; j++) f(u0 + (u1 - u0) * i / nu, u0 + (u1 - u0) * (i + 1) / nu, z0 + (z1 - z0) * j / nz, z0 + (z1 - z0) * (j + 1) / nz);
    };
    sides.forEach(({ sg, si }) => {
      const col = interior(sg) ? wallIn : wallCol;
      const uS = ext[0][si] > 0 ? -hw : hw, uE = ext[1][si] > 0 ? L + hw : L - hw; // extremos efectivos
      const f = { cast: true, tag: 'paredes', g: 1 };
      const face = (u0, u1, z0, z1) => { const pts = [P(u0, sg * hw, z0), P(u1, sg * hw, z0), P(u1, sg * hw, z1), P(u0, sg * hw, z1)]; if (sg < 0) pts.reverse(); add(pts, col, f); };
      let cur = uS;
      ops.forEach(op => {
        const zz = G.opZ(m, op), z0 = G.NPT_IN + zz.z0, z1 = G.NPT_IN + zz.z1, u0 = op.t - op.w / 2, u1 = op.t + op.w / 2;
        if (u0 > cur) tile(cur, u0, 0, H, face);
        if (z0 > 0.001) tile(u0, u1, 0, z0, face);
        if (!op.arch) { if (H - z1 > 0.001) tile(u0, u1, z1, H, face); }
        else { const rise = G.archRise(m, op), n = 14, arc = []; for (let i = 0; i <= n; i++) { const x = -op.w / 2 + op.w * i / n; arc.push([u0 + op.w * i / n, z1 + rise * (1 - Math.pow(Math.abs(x) / (op.w / 2), 2.2))]); }
          const poly = [...arc.map(q => P(q[0], sg * hw, q[1])), P(u1, sg * hw, H), P(u0, sg * hw, H)]; if (sg < 0) poly.reverse(); add(poly, col, f); }
        cur = u1;
      });
      if (uE > cur) tile(cur, uE, 0, H, face);
    });
    // tapa superior
    { const uS0 = ext[0][0] > 0 ? -hw : hw, uS1 = ext[0][1] > 0 ? -hw : hw, uE0 = ext[1][0] > 0 ? L + hw : L - hw, uE1 = ext[1][1] > 0 ? L + hw : L - hw;
      const nseg = Math.max(1, Math.ceil(L / 1.6));
      for (let i = 0; i < nseg; i++) { const a = i / nseg, b = (i + 1) / nseg; const l = (u0, u1, t) => u0 + (u1 - u0) * t;
        add([P(l(uS0, uE0, a), hw, H), P(l(uS0, uE0, b), hw, H), P(l(uS1, uE1, b), -hw, H), P(l(uS1, uE1, a), -hw, H)], '#e6e0d3', { cast: true, tag: 'paredes', g: 1 }); } }
    // topes libres
    [0, 1].forEach(end => { if (touching(w, !!end).length) return; const u = end ? L : 0; add([P(u, hw, 0), P(u, -hw, 0), P(u, -hw, H), P(u, hw, H)], wallDark, { cast: true, tag: 'paredes', g: 1 }); });
    // jambas, dinteles y alféizares
    ops.forEach(op => {
      const zz = G.opZ(m, op), z0 = G.NPT_IN + zz.z0, z1 = G.NPT_IN + zz.z1, u0 = op.t - op.w / 2, u1 = op.t + op.w / 2, f = { tag: 'paredes', g: 1 };
      add([P(u0, -hw, z0), P(u0, hw, z0), P(u0, hw, z1), P(u0, -hw, z1)], wallDark, f);
      add([P(u1, hw, z0), P(u1, -hw, z0), P(u1, -hw, z1), P(u1, hw, z1)], wallDark, f);
      if (z0 > 0.001) add([P(u0, -hw, z0), P(u1, -hw, z0), P(u1, hw, z0), P(u0, hw, z0)], '#f2efe8', f);
      if (!op.arch) add([P(u0, hw, z1), P(u1, hw, z1), P(u1, -hw, z1), P(u0, -hw, z1)], wallDark, f);
      else { const rise = G.archRise(m, op), n = 14; let prev = null; for (let i = 0; i <= n; i++) { const x = -op.w / 2 + op.w * i / n, z = z1 + rise * (1 - Math.pow(Math.abs(x) / (op.w / 2), 2.2)), pt = [u0 + op.w * i / n, z]; if (prev) add([P(prev[0], -hw, prev[1]), P(pt[0], -hw, pt[1]), P(pt[0], hw, pt[1]), P(prev[0], hw, prev[1])], wallDark, f); prev = pt; } }
      // carpintería
      const cen = (u, v, z) => P(u, v, z), rise = op.arch ? G.archRise(m, op) : 0;
      const glassCol = [168, 208, 228];
      const fr = (u0_, u1_, z0_, z1_, col, v) => add([cen(u0_, v, z0_), cen(u1_, v, z0_), cen(u1_, v, z1_), cen(u0_, v, z1_)], col, { tag: op.type === 'win' ? 'ventanas' : 'puertas', g: 1 });
      const tg = op.type === 'win' ? 'ventanas' : 'puertas';
      const glass = (a, b, c, dd) => { add([cen(a, 0, c), cen(b, 0, c), cen(b, 0, dd), cen(a, 0, dd)], glassCol, { a: 0.42, glass: 1, tag: tg, g: 1 }); };
      const archGlass = () => { const n = 14, pts = []; for (let i = 0; i <= n; i++) { const x = -op.w / 2 + op.w * i / n; pts.push(cen(u0 + op.w * i / n, 0, z1 + rise * (1 - Math.pow(Math.abs(x) / (op.w / 2), 2.2)))); } add([cen(u0, 0, z1), cen(u1, 0, z1), ...pts.slice().reverse()], glassCol, { a: 0.42, glass: 1, tag: tg, g: 1 }); const fcc = op.mat === 'madera' ? '#6b4a2f' : '#2d3138'; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[i + 1]; add([a, b, [b[0], b[1] - 0.05, b[2]], [a[0], a[1] - 0.05, a[2]]], fcc, { tag: tg, g: 1 }); } };
      const fc = op.mat === 'madera' ? '#6b4a2f' : '#2d3138', ft = 0.05;
      if (op.type === 'win') {
        glass(u0, u1, z0, z1);
        if (op.arch) archGlass();
        fr(u0, u1, z0, z0 + ft, fc, 0); fr(u0, u1, z1 - ft, z1, fc, 0); fr(u0, u0 + ft, z0, z1, fc, 0); fr(u1 - ft, u1, z0, z1, fc, 0);
        G.winLeaves(op).forEach((l, i, a) => { if (i < a.length - 1) fr(u0 + l.u1 - 0.03, u0 + l.u1 + 0.03, z0, z1, fc, 0); });
        // cuerda superior de hojas correderas
        fr(u0, u1, (z0 + z1) / 2 - 0.015, (z0 + z1) / 2 + 0.015, fc, 0);
      } else {
        const spec = G.doorSpec(op);
        spec.forEach(l => {
          const a = u0 + l.u0, b = u0 + l.u1;
          if (op.mat === 'madera' && l.k !== 'fixed') {
            fr(a + 0.01, b - 0.01, z0, z1 - 0.01, '#8a5a34', 0.03);
            const pw = (b - a) * 0.14; [[0.1, 0.46], [0.54, 0.92]].forEach(([p, q]) => fr(a + pw, b - pw, z0 + (z1 - z0) * p, z0 + (z1 - z0) * q, '#9c6b42', 0.045));
            add([cen(b - 0.1, 0.06, z0 + 0.95), cen(b - 0.1, 0.06, z0 + 1.0), cen(b - 0.14, 0.06, z0 + 1.0)], '#d9c27a', { tag: tg, g: 1 });
          } else {
            glass(a, b, z0, z1); fr(a, b, z0, z0 + ft, fc, 0); fr(a, b, z1 - ft, z1, fc, 0); fr(a, a + ft, z0, z1, fc, 0); fr(b - ft, b, z0, z1, fc, 0); fr(a, b, z0 + (z1 - z0) * 0.45, z0 + (z1 - z0) * 0.45 + 0.04, fc, 0);
          }
        });
        if (op.arch) archGlass();
      }
    });
  });
  // ---- columnas y dinteles ----
  if (Ly.paredes) {
    const CH = G.COLH(m);
    m.cols.forEach(c => box(c.x - c.s / 2, 0, c.y - c.s / 2, c.x + c.s / 2, CH, c.y + c.s / 2, '#efeae0', { cast: true, tag: 'paredes', g: 1 }));
    if (m.colLintel !== 'ninguno') G.colBeams(m).forEach(([a, b]) => {
      const horiz = Math.abs(a.y - b.y) < 0.06, lo = horiz ? Math.min(a.x, b.x) : Math.min(a.y, b.y), hi = horiz ? Math.max(a.x, b.x) : Math.max(a.y, b.y);
      const sa = (horiz ? (a.x < b.x ? a : b) : (a.y < b.y ? a : b)).s / 2, sb = (horiz ? (a.x < b.x ? b : a) : (a.y < b.y ? b : a)).s / 2, s0 = lo + sa, s1 = hi - sb;
      const dpt = (horiz ? a.s : a.s) / 2, fixed = horiz ? a.y : a.x;
      const Pq = (u, z, v) => horiz ? [u, z, fixed + v] : [fixed + v, z, u];
      if (m.colLintel === 'recto') { const bb = horiz ? [s0, CH - 0.25, fixed - dpt, s1, CH, fixed + dpt] : [fixed - dpt, CH - 0.25, s0, fixed + dpt, CH, s1]; box(bb[0], bb[1], bb[2], bb[3], bb[4], bb[5], '#efeae0', { cast: true, tag: 'paredes', g: 1 }); }
      else { const span = s1 - s0, zs = G.NPT_IN + 2.1, rise = G.clamp(span * 0.2, 0.1, Math.max(0.1, CH - 0.15 - zs)), n = 18, arc = [];
        for (let i = 0; i <= n; i++) { const t = i / n, x = -span / 2 + span * t; arc.push([s0 + span * t, zs + rise * (1 - Math.pow(Math.abs(x) / (span / 2), 2.2))]); }
        [-dpt, dpt].forEach(v => { const pts = [Pq(s0, CH, v), Pq(s1, CH, v), ...arc.slice().reverse().map(q => Pq(q[0], q[1], v))]; add(pts, '#efeae0', { cast: true, tag: 'paredes', g: 1 }); });
        add([Pq(s0, CH, -dpt), Pq(s1, CH, -dpt), Pq(s1, CH, dpt), Pq(s0, CH, dpt)], '#e6e0d3', { cast: true, tag: 'paredes', g: 1 });
        for (let i = 0; i < n; i++) add([Pq(arc[i][0], arc[i][1], -dpt), Pq(arc[i + 1][0], arc[i + 1][1], -dpt), Pq(arc[i + 1][0], arc[i + 1][1], dpt), Pq(arc[i][0], arc[i][1], dpt)], '#e2dcce', { tag: 'paredes', g: 1 }); }
    });
  }
  // ---- techo, cielo raso ----
  if (rd && Ly.techo && o.roof !== false) {
    const sheet = V3.hex('#c4c8cc');
    G.roofFaces(rd).forEach(fc => {
      const alt = fc.st >= 0 ? (fc.st % 2 ? 0.93 : 1.0) : 1; add(fc.p, shadeC(sheet, alt), { cast: true, tag: 'techo', g: 1, st: fc.st >= 0 ? 1 : 0, up: true });
    });
    // cielo falso interior (liso, blanco)
    d.comps.forEach((c, i) => { if (!i) return; G.compRects(d, c.id).forEach(r => add([[r[0], H - 0.01, r[1]], [r[0] + r[2], H - 0.01, r[1]], [r[0] + r[2], H - 0.01, r[1] + r[3]], [r[0], H - 0.01, r[1] + r[3]]], '#f4f2ec', { tag: 'techo', g: 1, one: true, flat: true })); });
    // sofito (plano inferior) en filas
    { const { cs, nx, ny, M, ox, oy, base } = rd; const y = base - G.FASC;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx;) { if (!M[j * nx + i]) { i++; continue; } let e = i; while (e + 1 < nx && M[j * nx + e + 1]) e++; add([[ox + i * cs, y, oy + j * cs], [ox + (e + 1) * cs, y, oy + j * cs], [ox + (e + 1) * cs, y, oy + (j + 1) * cs], [ox + i * cs, y, oy + (j + 1) * cs]], '#f6f3ec', { tag: 'techo', g: 1, one: true, flat: true }); i = e + 1; } }
    // fascias
    { const edges = G.roofEdges(rd), fy0 = rd.base - G.FASC, groups = {};
      edges.forEach(ed => { const horiz = ed[5] !== 0, key = (horiz ? 'h' + ed[1].toFixed(3) : 'v' + ed[0].toFixed(3)) + '|' + (horiz ? ed[5] : ed[4]); (groups[key] = groups[key] || { horiz, list: [] }).list.push(ed); });
      Object.values(groups).forEach(g => { g.list.sort((a, b) => g.horiz ? a[0] - b[0] : a[1] - b[1]); let cur = null; const out = [];
        g.list.forEach(ed => { const s0 = g.horiz ? ed[0] : ed[1], s1 = g.horiz ? ed[2] : ed[3]; if (cur && Math.abs(cur.e - s0) < 1e-6) cur.e = s1; else { cur = { s: s0, e: s1, ed }; out.push(cur); } });
        out.forEach(r => { const ed = r.ed, p1 = g.horiz ? [r.s, ed[1]] : [ed[0], r.s], p2 = g.horiz ? [r.e, ed[1]] : [ed[0], r.e]; const n = Math.max(1, Math.ceil((r.e - r.s) / 3));
          for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, a = [p1[0] + (p2[0] - p1[0]) * t0, p1[1] + (p2[1] - p1[1]) * t0], b = [p1[0] + (p2[0] - p1[0]) * t1, p1[1] + (p2[1] - p1[1]) * t1]; add([[a[0], rd.base + 0.02, a[1]], [b[0], rd.base + 0.02, b[1]], [b[0], fy0, b[1]], [a[0], fy0, a[1]]], '#fafafa', { cast: true, tag: 'techo', g: 1 }); } }); }); }
    // hastiales (dos aguas)
    if (rd.kind === 'dos') {
      const bw = (() => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; m.walls.forEach(w => [w.a, w.b].forEach(p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); })); return { x0, y0, x1, y1 }; })();
      const ends = rd.ridge === 'x' ? [[bw.x0 - hw, 0], [bw.x1 + hw, 1]] : [[bw.y0 - hw, 0], [bw.y1 + hw, 1]];
      ends.forEach(([pos, k]) => { const pts = []; const a0 = rd.ridge === 'x' ? bw.y0 - hw : bw.x0 - hw, a1 = rd.ridge === 'x' ? bw.y1 + hw : bw.x1 + hw;
        for (let t = a0; t <= a1 + 1e-6; t += 0.2) { const x = rd.ridge === 'x' ? pos : t, yy = rd.ridge === 'x' ? t : pos; const hh = rd.hAt(rd.ridge === 'x' ? pos + (k ? -0.2 : 0.2) : t, rd.ridge === 'x' ? t : pos + (k ? -0.2 : 0.2)); pts.push(rd.ridge === 'x' ? [x, rd.base + hh, yy] : [x, rd.base + hh, yy]); }
        add([[pts[0][0], H, pts[0][2]], ...pts, [pts[pts.length - 1][0], H, pts[pts.length - 1][2]]], '#efe9de', { cast: true, tag: 'techo', g: 1 }); });
    }
    // cielo raso (más abajo que el sofito, sólo interior)
    // (el sofito ya cubre como cielo para vista interior)
  }
  // ---- muebles ----
  if (Ly.muebles) G.furnitureAll(m, d).forEach(fn => {
    const h = V3.FH[fn.t] || 0.7, col = V3.FC[fn.t] || '#aaa', w2 = (fn.rot % 2 ? fn.d : fn.w) / 2, d2 = (fn.rot % 2 ? fn.w : fn.d) / 2, y0 = G.NPT_IN;
    box(fn.x - w2, y0, fn.y - d2, fn.x + w2, y0 + h * (fn.t === 'sofa' ? 0.55 : 1), fn.y + d2, col, { tag: 'muebles', g: 1, cast: true });
    if (fn.t === 'sofa' || fn.t === 'sofa-L') { const back = fn.rot === 0 ? [fn.x - w2, fn.y - d2, fn.x + w2, fn.y - d2 + 0.2] : fn.rot === 2 ? [fn.x - w2, fn.y + d2 - 0.2, fn.x + w2, fn.y + d2] : fn.rot === 1 ? [fn.x + w2 - 0.2, fn.y - d2, fn.x + w2, fn.y + d2] : [fn.x - w2, fn.y - d2, fn.x - w2 + 0.2, fn.y + d2]; box(back[0], y0, back[1], back[2], y0 + 0.85, back[3], shadeC(V3.hex(col), 0.9), { tag: 'muebles', g: 1 }); }
    if (fn.t === 'cama') { const hd = fn.rot === 0 ? [fn.x - w2, fn.y - d2, fn.x + w2, fn.y - d2 + 0.1] : fn.rot === 2 ? [fn.x - w2, fn.y + d2 - 0.1, fn.x + w2, fn.y + d2] : fn.rot === 1 ? [fn.x + w2 - 0.1, fn.y - d2, fn.x + w2, fn.y + d2] : [fn.x - w2, fn.y - d2, fn.x - w2 + 0.1, fn.y + d2]; box(hd[0], y0, hd[1], hd[2], y0 + 1.1, hd[3], '#8a6a45', { tag: 'muebles', g: 1 }); }
    if (fn.t === 'tv') box(fn.x - w2 * 0.9, y0 + 0.5, fn.y - d2 * 0.2, fn.x + w2 * 0.9, y0 + 1.2, fn.y + d2 * 0.2, '#111', { tag: 'muebles', g: 1 });
  });
  // ---- perímetro ----
  if (m.perim.on && Ly.terreno) {
    const ps = m.terrain.pts, g = m.perim.gate, h = m.perim.h, ft = hw;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i], b = ps[(i + 1) % ps.length], front = G.isGateEdge(m, a, b);
      const seg = (x1, z1, x2, z2, hh) => { const L = Math.hypot(x2 - x1, z2 - z1); if (L < 0.02) return; const ux = (x2 - x1) / L, uz = (z2 - z1) / L, nx = -uz * ft, nz = ux * ft; const n = Math.max(1, Math.ceil(L / 1.5));
        for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, p0 = [x1 + (x2 - x1) * t0, z1 + (z2 - z1) * t0], p1 = [x1 + (x2 - x1) * t1, z1 + (z2 - z1) * t1];
          add([[p0[0] + nx, 0, p0[1] + nz], [p1[0] + nx, 0, p1[1] + nz], [p1[0] + nx, hh, p1[1] + nz], [p0[0] + nx, hh, p0[1] + nz]], '#e9e3d6', { cast: true, tag: 'terreno', g: 1 });
          add([[p0[0] - nx, hh, p0[1] - nz], [p1[0] - nx, hh, p1[1] - nz], [p1[0] - nx, 0, p1[1] - nz], [p0[0] - nx, 0, p0[1] - nz]], '#f1ece2', { cast: true, tag: 'terreno', g: 1 });
          add([[p0[0] + nx, hh, p0[1] + nz], [p1[0] + nx, hh, p1[1] + nz], [p1[0] - nx, hh, p1[1] - nz], [p0[0] - nx, hh, p0[1] - nz]], '#dcd5c6', { tag: 'terreno', g: 1 }); } };
      if (front) { const vt = G.gateVert(m), xa = vt ? Math.min(a[1], b[1]) : Math.min(a[0], b[0]), xb = vt ? Math.max(a[1], b[1]) : Math.max(a[0], b[0]), g0 = g.x - g.w / 2, g1 = g.x + g.w / 2, y = vt ? a[0] : a[1];
        const sg = (u0, u1) => { if (vt) seg(y, u0, y, u1, h); else seg(u0, y, u1, y, h); };
        const bx = (u0, y0_, v0, u1, y1_, v1, col, f) => vt ? box(v0, y0_, u0, v1, y1_, u1, col, f) : box(u0, y0_, v0, u1, y1_, v1, col, f);
        sg(xa, Math.max(xa, g0 - 0.2)); sg(Math.min(xb, g1 + 0.2), xb);
        [g0 - 0.2, g1 + 0.2].forEach(x => bx(x - 0.2, 0, y - 0.2, x + 0.2, h + 0.25, y + 0.2, '#d6b38f', { cast: true, tag: 'terreno', g: 1 }));
        const gh = h - 0.2; for (let x = g0; x <= g1 + 1e-6; x += 0.14) bx(x - 0.015, 0.1, y - 0.015, x + 0.015, gh, y + 0.015, '#2a2e35', { cast: false, tag: 'terreno', g: 1 });
        bx(g0, 0.1, y - 0.02, g1, 0.16, y + 0.02, '#2a2e35', { tag: 'terreno', g: 1 }); bx(g0, gh - 0.06, y - 0.02, g1, gh, y + 0.02, '#2a2e35', { tag: 'terreno', g: 1 });
      } else seg(a[0], a[1], b[0], b[1], h);
    }
  }
  // ---- entorno ----
  const sp = [];
  if (m.env && Ly.terreno) {
    const rnd = V3.rng(7), cols = ['#e8dcc6', '#d9e2e8', '#efd9c4', '#e5e5df', '#dccfbd'], roofc = ['#b4604a', '#6f7782', '#8f6b52'];
    const house = (x0, z0, w, dd, hh) => { box(x0, 0, z0, x0 + w, hh, z0 + dd, '#e3e6ea', { cast: true, tag: 'terreno', g: 1 }); box(x0 - 0.15, hh, z0 - 0.15, x0 + w + 0.15, hh + 0.22, z0 + dd + 0.15, '#d3d8de', { cast: true, tag: 'terreno', g: 1 }); };
    // vecinos laterales (donde no hay calle)
    const sts = m.streets || ['S'];
    if (!sts.includes('W')) { house(tb.x0 - 1.5 - 7.5, tb.y0 + 2.5, 7.5, 9, 3.1, cols[1], roofc[1], 0); house(tb.x0 - 1.5 - 7.5, tb.y1 - 11, 7.5, 8, 3.0, cols[3], roofc[2], 0); }
    if (!sts.includes('E')) { house(tb.x1 + 1.5, tb.y0 + 3.5, 7.5, 9.5, 3.2, cols[2], roofc[0], 0); house(tb.x1 + 1.5, tb.y1 - 12, 7.5, 9, 3.0, cols[0], roofc[1], 0); }
    // casas al otro lado de cada calle, árboles, personas y auto
    const gs = m.perim.gateSide || 'S', aw = G.sgap(m, gs);
    sts.forEach(sd => { const P = G.sideP(m, sd), L = G.sideLen(m, sd), w0 = aw + G.STREET_W + 4.5;
      for (let u = -22, i = 0; u < L + 18; u += 11, i++) { const p = P(u, w0), q = P(u + 8, w0 + 9); house(Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1]), 3.2, cols[(i + 4) % 5], roofc[(i + 5) % 3], sd === 'S' ? -1 : sd === 'N' ? 1 : 0); }
      for (let u = -12; u <= L + 12; u += 7) { const gx = m.perim.gate.x - (sd === 'S' || sd === 'N' ? tb.x0 : tb.y0); if (sd === gs && Math.abs(u - gx) < 8) continue; const p = P(u + rnd() * 1.5, 0.6); sp.push({ k: 'tree', x: p[0], z: p[1], h: 4 + rnd() * 1.5, s: Math.floor(rnd() * 1000) }); }
    });
    { const sd = sts.includes(gs) ? gs : sts[0]; if (sd) { const P = G.sideP(m, sd), gx = m.perim.gate.x - (sd === 'S' || sd === 'N' ? tb.x0 : tb.y0);
      [[gx + 4.5, 0.7, 1.68, 0], [gx + 6.2, 0.6, 1.74, 1], [gx + 6.8, 0.65, 1.1, 2], [gx - 5, 0.8, 1.62, 3]].forEach(([u, w, h, vv]) => { const p = P(u, w); sp.push({ k: 'person', x: p[0], z: p[1], h, v: vv }); });
      const c0 = P(gx + 8, aw + 4.4), c1 = P(gx + 12.4, aw + 6.2), carx = Math.min(c0[0], c1[0]), carz = Math.min(c0[1], c1[1]), hx = Math.abs(c1[0] - c0[0]) > Math.abs(c1[1] - c0[1]);
      if (hx) { box(carx, 0.25, carz, carx + 4.4, 0.85, carz + 1.8, '#2f5d8a', { cast: true, tag: 'terreno', g: 1 }); box(carx + 1.0, 0.85, carz + 0.1, carx + 3.2, 1.4, carz + 1.7, '#2f5d8a', { cast: true, tag: 'terreno', g: 1 }); box(carx + 1.05, 0.9, carz + 0.095, carx + 3.15, 1.35, carz + 0.11, '#b8d4e6', { tag: 'terreno', g: 1 }); }
      else { box(carx, 0.25, carz, carx + 1.8, 0.85, carz + 4.4, '#2f5d8a', { cast: true, tag: 'terreno', g: 1 }); box(carx + 0.1, 0.85, carz + 1.0, carx + 1.7, 1.4, carz + 3.2, '#2f5d8a', { cast: true, tag: 'terreno', g: 1 }); } } }
  }
  if (Ly.terreno) m.plants.forEach(p => sp.push({ k: p.k === 'arbol' ? 'tree' : 'shrub', x: p.x, z: p.y, h: p.h, s: Math.floor(p.x * 31 + p.y * 17) }));
  // ---- modelo importado ----
  if (o.imported) o.imported.forEach(t => add(t.pts, t.col || '#9aa0a6', { g: 1, cast: true, tag: 'paredes' }));
  return { F, S: sp };
};
