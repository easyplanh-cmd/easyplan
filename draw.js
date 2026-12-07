'use strict';
/* ===== Dibujo 2D: planta y elevaciones (canvas) ===== */
const Draw = {};
const FONT = '"Segoe UI",Roboto,Helvetica,Arial,sans-serif';
Draw.FLOORS = {
  ceramica: ['Cerámica', '#ecdfca'], porcelanato: ['Porcelanato', '#e6e8ec'], concreto: ['Concreto pulido', '#d9d9d4'],
  adoquin: ['Adoquín', '#dcb9a0'], madera: ['Madera', '#dcbb92'], grama: ['Grama', '#cfe5b8']
};
const INK = '#16181d', PAPER = '#ffffff';

Draw.bubble = function (ctx, x, y, r, txt, fs) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = PAPER; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = INK; ctx.font = `600 ${fs}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x, y + 0.5);
};

/* cota estilo Revit: líneas de extensión, línea de cota con marca a 45° y texto sobre la línea */
Draw.dim = function (ctx, p1, p2, off, txt, fs, o) {
  o = o || {};
  const a = [p1[0] + off[0], p1[1] + off[1]], b = [p2[0] + off[0], p2[1] + off[1]];
  const ol = Math.hypot(off[0], off[1]) || 1, ux = off[0] / ol, uy = off[1] / ol, gap = fs * 0.3, ext = fs * 0.45;
  ctx.save(); ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineWidth = Math.max(0.8, fs / 12);
  ctx.beginPath();
  if (!o.noExt) {
    [[p1, a], [p2, b]].forEach(([p, q]) => { ctx.moveTo(p[0] + ux * gap, p[1] + uy * gap); ctx.lineTo(q[0] + ux * ext, q[1] + uy * ext); });
  }
  ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  let th = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const t = fs * 0.42;
  ctx.lineWidth = Math.max(1.3, fs / 7); ctx.beginPath();
  [a, b].forEach(p => { const c = Math.cos(th - Math.PI / 4) * t, s = Math.sin(th - Math.PI / 4) * t; ctx.moveTo(p[0] - c, p[1] - s); ctx.lineTo(p[0] + c, p[1] + s); }); ctx.stroke();
  while (th > Math.PI / 2 + 1e-6) th -= Math.PI; while (th <= -Math.PI / 2 - 1e-6) th += Math.PI; if (Math.abs(th - Math.PI / 2) < 1e-6) th = -Math.PI / 2;
  const up = [Math.sin(th), -Math.cos(th)], above = up[0] * ux + up[1] * uy >= -1e-6 || o.above;
  ctx.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); ctx.rotate(th);
  ctx.font = `${fs}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = above ? 'bottom' : 'top';
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!o.force && len < ctx.measureText(txt).width + 8) { ctx.restore(); return; }
  ctx.fillText(txt, 0, above ? -fs * 0.2 : fs * 0.2); ctx.restore();
};
Draw.fmt = v => (Math.round(v * 100) / 100).toFixed(2);

Draw.poly = function (ctx, pts) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); };

/* ---------- símbolos de mobiliario (planta), espalda hacia -y local ---------- */
Draw.furnSym = function (ctx, t, w, d, s) {
  const x = -w / 2, y = -d / 2; ctx.lineWidth = 1; ctx.strokeStyle = '#5b6068'; ctx.fillStyle = '#f7f4ee';
  const rr = (a, b, c, e, r) => { ctx.beginPath(); ctx.roundRect(a, b, c, e, r); ctx.fill(); ctx.stroke(); };
  switch (t) {
    case 'sofa': rr(x, y, w, d, 0.06 * s); rr(x, y, w, d * 0.28, 0.05 * s); rr(x, y + d * 0.28, w * 0.1, d * 0.72, 0.04 * s); rr(x + w * 0.9, y + d * 0.28, w * 0.1, d * 0.72, 0.04 * s); ctx.beginPath(); ctx.moveTo(x + w / 2, y + d * 0.3); ctx.lineTo(x + w / 2, y + d * 0.95); ctx.stroke(); break;
    case 'sofa-L': rr(x, y, w, d * 0.45, 0.06 * s); rr(x + w * 0.62, y, w * 0.38, d, 0.06 * s); break;
    case 'mesa-centro': rr(x, y, w, d, 0.04 * s); break;
    case 'tv': rr(x, y, w, d, 0.02 * s); ctx.fillStyle = '#2a2d33'; ctx.fillRect(x + w * 0.1, y + d * 0.15, w * 0.8, d * 0.1); break;
    case 'mesa': rr(x, y, w, d, 0.04 * s); break;
    case 'isla': rr(x, y, w, d, 0.03 * s); break;
    case 'silla': rr(x, y, w, d, 0.07 * s); break;
    case 'cama': rr(x, y, w, d, 0.04 * s); rr(x + w * 0.06, y + d * 0.04, w * 0.4, d * 0.16, 0.04 * s); rr(x + w * 0.54, y + d * 0.04, w * 0.4, d * 0.16, 0.04 * s); ctx.beginPath(); ctx.moveTo(x, y + d * 0.42); ctx.lineTo(x + w, y + d * 0.42); ctx.stroke(); break;
    case 'mesita': rr(x, y, w, d, 0.03 * s); break;
    case 'closet': rr(x, y, w, d, 0.01 * s); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + d); ctx.moveTo(x + w, y); ctx.lineTo(x, y + d); ctx.stroke(); break;
    case 'inodoro': rr(x + w * 0.05, y, w * 0.9, d * 0.28, 0.03 * s); ctx.beginPath(); ctx.ellipse(0, y + d * 0.63, w * 0.42, d * 0.36, 0, 0, 7); ctx.fill(); ctx.stroke(); break;
    case 'lavamanos': rr(x, y, w, d, 0.04 * s); ctx.beginPath(); ctx.ellipse(0, y + d * 0.55, w * 0.33, d * 0.28, 0, 0, 7); ctx.stroke(); break;
    case 'ducha': rr(x, y, w, d, 0.01 * s); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + d); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 0.04 * s, 0, 7); ctx.stroke(); break;
    case 'cocina': rr(x, y, w, d, 0.01 * s); [[.2, .3], [.2, .7], [.45, .3], [.45, .7]].forEach(p => { ctx.beginPath(); ctx.arc(x + w * p[0] + w * 0.12, y + d * p[1], d * 0.16, 0, 7); ctx.stroke(); }); break;
    case 'refri': rr(x, y, w, d, 0.03 * s); ctx.beginPath(); ctx.moveTo(x, y + d * 0.35); ctx.lineTo(x + w, y + d * 0.35); ctx.stroke(); break;
    case 'lavadora': rr(x, y, w, d, 0.03 * s); ctx.beginPath(); ctx.arc(0, d * 0.05, w * 0.3, 0, 7); ctx.stroke(); break;
    case 'pila': rr(x, y, w, d, 0.02 * s); rr(x + w * 0.1, y + d * 0.15, w * 0.8, d * 0.7, 0.02 * s); break;
    case 'escritorio': rr(x, y, w, d, 0.02 * s); break;
    case 'librero': rr(x, y, w, d, 0.01 * s); for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + w * i / 4, y); ctx.lineTo(x + w * i / 4, y + d); ctx.stroke(); } break;
    case 'mecedora': rr(x, y, w, d, 0.12 * s); break;
    case 'auto': rr(x, y, w, d, 0.3 * s); ctx.beginPath(); ctx.roundRect(x + w * 0.12, y + d * 0.2, w * 0.76, d * 0.15, 0.05 * s); ctx.stroke(); ctx.beginPath(); ctx.roundRect(x + w * 0.12, y + d * 0.68, w * 0.76, d * 0.1, 0.05 * s); ctx.stroke(); break;
    default: rr(x, y, w, d, 0.03 * s);
  }
};

/* ---------- aperturas en planta ---------- */
Draw.openingPlan = function (ctx, m, w, op, V, fs, sel) {
  const e = G.wdir(w), s = V.s, T = G.wt(w), hw = T / 2;
  const c = [w.a[0] + e.ux * op.t, w.a[1] + e.uy * op.t];
  const P = (u, v) => [V.ox + (c[0] + e.ux * u + e.nx * v) * s, V.oy + (c[1] + e.uy * u + e.ny * v) * s];
  const h = op.w / 2;
  // hueco
  ctx.fillStyle = PAPER; Draw.poly(ctx, [P(-h, -hw - 0.005), P(h, -hw - 0.005), P(h, hw + 0.005), P(-h, hw + 0.005)]); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, fs / 10);
  const L = (a, b) => { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); };
  L(P(-h, -hw), P(-h, hw)); L(P(h, -hw), P(h, hw));
  if (op.type === 'win') {
    L(P(-h, -hw), P(h, -hw)); L(P(-h, hw), P(h, hw));
    const lv = G.winLeaves(op); ctx.lineWidth = Math.max(0.8, fs / 14);
    lv.forEach((l, i) => {
      const off = (i % 2 ? 0.03 : -0.03), u0 = -h + l.u0, u1 = -h + l.u1;
      L(P(u0, off - 0.012), P(u1, off - 0.012)); L(P(u0, off + 0.012), P(u1, off + 0.012));
      L(P(u0, off - 0.012), P(u0, off + 0.012)); L(P(u1, off - 0.012), P(u1, off + 0.012));
    });
  } else {
    const spec = G.doorSpec(op), sd = op.swingIn ? 1 : -1;
    spec.forEach(l => {
      const u0 = -h + l.u0, u1 = -h + l.u1;
      if (l.k === 'fixed') { ctx.lineWidth = Math.max(0.8, fs / 14); L(P(u0, -0.02), P(u1, -0.02)); L(P(u0, 0.02), P(u1, 0.02)); return; }
      if (l.k === 'slide') { const i = Math.round(l.u0 / (op.w / spec.length)); const off = (i % 2 ? 0.035 : -0.035); ctx.lineWidth = Math.max(1, fs / 12); ctx.fillStyle = '#cfe6f2'; Draw.poly(ctx, [P(u0, off - 0.02), P(u1, off - 0.02), P(u1, off + 0.02), P(u0, off + 0.02)]); ctx.fill(); ctx.stroke(); return; }
      const hu = l.hinge === 'L' ? u0 : u1, ou = l.hinge === 'L' ? u1 : u0, lw = Math.abs(u1 - u0);
      const Hp = P(hu, 0), Cl = P(ou, 0), Op = P(hu, sd * lw);
      // hoja abierta (grosor)
      ctx.lineWidth = Math.max(1.2, fs / 8);
      ctx.strokeStyle = op.mat === 'madera' ? '#6b4a2f' : '#3b7ea6'; L(Hp, Op);
      ctx.lineWidth = Math.max(0.8, fs / 14); ctx.strokeStyle = INK;
      // arco
      const a0 = Math.atan2(Cl[1] - Hp[1], Cl[0] - Hp[0]), a1 = Math.atan2(Op[1] - Hp[1], Op[0] - Hp[0]);
      let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      ctx.setLineDash([fs * 0.35, fs * 0.25]); ctx.beginPath(); ctx.arc(Hp[0], Hp[1], lw * s, a0, a0 + da, da < 0); ctx.stroke(); ctx.setLineDash([]);
      // flecha de abatimiento en el arco (hacia la hoja abierta)
      const am = a0 + da * 0.55, r = lw * s, px = Hp[0] + Math.cos(am) * r, py = Hp[1] + Math.sin(am) * r, tg = am + (da > 0 ? Math.PI / 2 : -Math.PI / 2), q = fs * 0.55;
      ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(px + Math.cos(tg) * q, py + Math.sin(tg) * q);
      ctx.lineTo(px + Math.cos(tg + 2.6) * q * 0.9, py + Math.sin(tg + 2.6) * q * 0.9); ctx.lineTo(px + Math.cos(tg - 2.6) * q * 0.9, py + Math.sin(tg - 2.6) * q * 0.9); ctx.closePath(); ctx.fill();
    });
    // umbral / marco
    ctx.lineWidth = Math.max(0.8, fs / 14); L(P(-h, 0), P(h, 0));
  }
  return { c, e };
};

/* ---------- PLANTA ---------- */
Draw.plan = function (ctx, m, d, V, o) {
  o = o || {}; const fs = o.fs || 12, s = V.s, Ly = o.hideDims ? Object.assign({}, m.layers, { cotas: false }) : m.layers, T = G.T;
  const X = x => V.ox + x * s, Y = y => V.oy + y * s;
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // terreno
  if (Ly.terreno) {
    const tb = G.terrainBounds(m);
    const SR = G.streetRects(m);
    ctx.fillStyle = '#8f949b'; SR.calles.forEach(c => ctx.fillRect(X(c.x0), Y(c.y0), (c.x1 - c.x0) * s, (c.y1 - c.y0) * s));
    ctx.fillStyle = '#d6d8d4'; SR.aceras.forEach(c => ctx.fillRect(X(c.x0), Y(c.y0), (c.x1 - c.x0) * s, (c.y1 - c.y0) * s));
    ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, s * 0.12); ctx.setLineDash([s * 1.5, s * 1.2]);
    SR.calles.forEach(c => { const h = c.side === 'S' || c.side === 'N'; ctx.beginPath(); if (h) { const y = (c.y0 + c.y1) / 2; ctx.moveTo(X(c.x0), Y(y)); ctx.lineTo(X(c.x1), Y(y)); } else { const x = (c.x0 + c.x1) / 2; ctx.moveTo(X(x), Y(c.y0)); ctx.lineTo(X(x), Y(c.y1)); } ctx.stroke(); }); ctx.setLineDash([]);
    ctx.fillStyle = '#dfe9d2'; Draw.poly(ctx, m.terrain.pts.map(p => [X(p[0]), Y(p[1])])); ctx.fill();
    ctx.strokeStyle = '#3d5a2c'; ctx.lineWidth = Math.max(1.3, fs / 8); ctx.setLineDash([s * 1.2, s * 0.35, s * 0.2, s * 0.35]); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#5b626b'; ctx.font = `600 ${fs * 0.9}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    SR.calles.forEach(c => { const cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2, h = c.side === 'S' || c.side === 'N'; ctx.save(); ctx.translate(X(cx), Y(cy)); if (!h) ctx.rotate(-Math.PI / 2); ctx.translate(0, -s * 1.3 * (h ? 1 : -1)); ctx.fillText('CALLE', 0, 0); ctx.restore(); });
  }
  // pisos
  if (Ly.nivel) {
    const groups = {}; m.floors.forEach(f => (groups[f.mat] = groups[f.mat] || []).push(f));
    Object.keys(groups).forEach(k => {
      const col = Draw.FLOORS[k] ? Draw.FLOORS[k][1] : '#ddd', gs = groups[k];
      ctx.strokeStyle = '#8a8f96'; ctx.lineWidth = 2.4; gs.forEach(f => ctx.strokeRect(X(f.x), Y(f.y), f.w * s, f.h * s));
      ctx.fillStyle = col; gs.forEach(f => ctx.fillRect(X(f.x), Y(f.y), f.w * s, f.h * s));
      ctx.save(); ctx.beginPath(); gs.forEach(f => ctx.rect(X(f.x), Y(f.y), f.w * s, f.h * s)); ctx.clip();
      ctx.strokeStyle = 'rgba(80,70,50,.22)'; ctx.lineWidth = 0.7; ctx.beginPath();
      if (k === 'ceramica' || k === 'porcelanato') { const step = (k === 'ceramica' ? 0.4 : 0.6) * s; if (step > 7) gs.forEach(f => { for (let x = f.x; x < f.x + f.w; x += step / s) { ctx.moveTo(X(x), Y(f.y)); ctx.lineTo(X(x), Y(f.y + f.h)); } for (let y = f.y; y < f.y + f.h; y += step / s) { ctx.moveTo(X(f.x), Y(y)); ctx.lineTo(X(f.x + f.w), Y(y)); } }); }
      if (k === 'adoquin') { const bw = 0.2, bh = 0.1; if (bw * s > 5) gs.forEach(f => { let r = 0; for (let y = f.y; y < f.y + f.h; y += bh, r++) { ctx.moveTo(X(f.x), Y(y)); ctx.lineTo(X(f.x + f.w), Y(y)); for (let x = f.x + (r % 2) * bw / 2; x < f.x + f.w; x += bw) { ctx.moveTo(X(x), Y(y)); ctx.lineTo(X(x), Y(y + bh)); } } }); }
      if (k === 'madera') { gs.forEach(f => { for (let y = f.y; y < f.y + f.h; y += 0.14) { ctx.moveTo(X(f.x), Y(y)); ctx.lineTo(X(f.x + f.w), Y(y)); } }); }
      ctx.stroke(); ctx.restore();
    });
  }
  // ambientes: etiqueta
  const rooms = G.roomInfo(m, d);
  if (o.roomTint) { rooms.forEach(ri => { if (!ri.comp) return; const c = ri.comp; ctx.fillStyle = 'rgba(70,130,220,.10)'; ctx.fillRect(X(c.bx0), Y(c.by0), (c.bx1 - c.bx0) * s, (c.by1 - c.by0) * s); }); }
  // muebles
  if (Ly.muebles) {
    G.furnitureAll(m, d).forEach(f => { ctx.save(); ctx.translate(X(f.x), Y(f.y)); ctx.rotate(f.rot * Math.PI / 2); Draw.furnSym(ctx, f.t, f.w * s, f.d * s, s); ctx.restore(); });
  }
  // muros (unión sin juntas)
  if (Ly.paredes) {
    const ws = m.walls;
    ctx.lineCap = 'square';
    ctx.strokeStyle = INK; ws.forEach(w => { ctx.lineWidth = G.wt(w) * s + 2.4; ctx.beginPath(); ctx.moveTo(X(w.a[0]), Y(w.a[1])); ctx.lineTo(X(w.b[0]), Y(w.b[1])); ctx.stroke(); });
    ctx.strokeStyle = '#4a4f57'; ws.forEach(w => { ctx.lineWidth = G.wt(w) * s - 0.2; ctx.beginPath(); ctx.moveTo(X(w.a[0]), Y(w.a[1])); ctx.lineTo(X(w.b[0]), Y(w.b[1])); ctx.stroke(); });
    ctx.lineCap = 'round';
  }
  // aperturas
  m.ops.forEach(op => { if (!(op.type === 'win' ? Ly.ventanas : Ly.puertas)) return; const w = G.wallById(m, op.wall); if (w) Draw.openingPlan(ctx, m, w, op, V, fs, o.sel && o.sel.id === op.id); });
  // columnas + vigas (línea punteada)
  if (Ly.paredes) {
    if (m.colLintel !== 'ninguno') { ctx.strokeStyle = '#6b7078'; ctx.lineWidth = 1; ctx.setLineDash([s * 0.18, s * 0.1]); ctx.beginPath(); G.colBeams(m).forEach(([a, b]) => { ctx.moveTo(X(a.x), Y(a.y)); ctx.lineTo(X(b.x), Y(b.y)); }); ctx.stroke(); ctx.setLineDash([]); }
    m.cols.forEach(c => { ctx.fillStyle = '#4a4f57'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.fillRect(X(c.x - c.s / 2), Y(c.y - c.s / 2), c.s * s, c.s * s); ctx.strokeRect(X(c.x - c.s / 2), Y(c.y - c.s / 2), c.s * s, c.s * s); });
  }
  // plantas
  if (Ly.terreno) m.plants.forEach(p => {
    const r = (p.k === 'arbol' ? Math.min(2.2, p.h * 0.32) : 0.45) * s;
    ctx.fillStyle = p.k === 'arbol' ? 'rgba(86,140,72,.55)' : 'rgba(96,160,80,.6)'; ctx.strokeStyle = '#3b6a30'; ctx.lineWidth = 1;
    ctx.beginPath(); for (let a = 0; a < 14; a++) { const an = a / 14 * 6.2832, rr = r * (0.88 + 0.12 * Math.sin(a * 2.7 + p.x)); ctx[a ? 'lineTo' : 'moveTo'](X(p.x) + Math.cos(an) * rr, Y(p.y) + Math.sin(an) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke();
    if (p.k === 'arbol') { ctx.fillStyle = '#6a4a30'; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), Math.max(2, 0.12 * s), 0, 7); ctx.fill(); }
  });
  // perímetro
  if (m.perim.on && Ly.terreno) {
    const ps = m.terrain.pts, g = m.perim.gate; ctx.strokeStyle = '#8a8f96'; ctx.lineWidth = Math.max(1.5, 0.15 * s);
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i], b = ps[(i + 1) % ps.length];
      if (G.isGateEdge(m, a, b)) {
        const vt = G.gateVert(m), ua = vt ? Math.min(a[1], b[1]) : Math.min(a[0], b[0]), ub = vt ? Math.max(a[1], b[1]) : Math.max(a[0], b[0]), g0 = g.x - g.w / 2, g1 = g.x + g.w / 2;
        const L = (u0, u1, c) => { const p = G.gatePt(m, a, u0), q = G.gatePt(m, a, u1); ctx.moveTo(X(p[0]), Y(p[1])); ctx.lineTo(X(q[0]), Y(q[1])); };
        ctx.beginPath(); L(ua, Math.max(ua, g0)); L(Math.min(ub, g1), ub); ctx.stroke();
        ctx.strokeStyle = '#2a2e35'; ctx.lineWidth = Math.max(1, 0.05 * s); ctx.beginPath(); L(g0, g1); ctx.stroke(); ctx.strokeStyle = '#8a8f96'; ctx.lineWidth = Math.max(1.5, 0.15 * s);
      } else { ctx.beginPath(); ctx.moveTo(X(a[0]), Y(a[1])); ctx.lineTo(X(b[0]), Y(b[1])); ctx.stroke(); }
    }
  }
  // techo (contorno punteado + aguas)
  if (Ly.techo && o.roof) {
    const rd = o.roof; ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.2; ctx.setLineDash([s * 0.5, s * 0.2, s * 0.08, s * 0.2]);
    ctx.beginPath(); G.roofEdges(rd).forEach(e => { ctx.moveTo(X(e[0]), Y(e[1])); ctx.lineTo(X(e[2]), Y(e[3])); }); ctx.stroke(); ctx.setLineDash([]);
    const faces = o.roofLite ? [] : G.roofFaces(rd), seen = {};
    if (!o.roofLite) Draw.ridges(ctx, rd, X, Y, '#b45309', 0.9);
    faces.forEach(f => { if (f.st < 0) return; const gk = Math.round(f.g[0] * 100) + ',' + Math.round(f.g[1] * 100); const ar = Math.abs(f.p[2][0] - f.p[0][0]) * Math.abs(f.p[2][2] - f.p[0][2]); (seen[gk] = seen[gk] || { a: 0, x: 0, y: 0, g: f.g, n: 0 }); const q = seen[gk]; q.a += ar; q.x += (f.p[0][0] + f.p[2][0]) / 2 * (ar + 1e-9); q.y += (f.p[0][2] + f.p[2][2]) / 2 * (ar + 1e-9); q.w = (q.w || 0) + ar + 1e-9; });
    Object.values(seen).sort((a, b) => b.a - a.a).slice(0, 4).forEach(q => {
      if (q.a < 3) return; const cx = q.x / q.w, cy = q.y / q.w, gl = Math.hypot(q.g[0], q.g[1]); if (gl < 1e-3) return;
      const dx = -q.g[0] / gl, dy = -q.g[1] / gl, L = Math.min(1.6, Math.sqrt(q.a) * 0.4) * s, px = X(cx), py = Y(cy);
      ctx.strokeStyle = '#b45309'; ctx.fillStyle = '#b45309'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(px - dx * L / 2, py - dy * L / 2); ctx.lineTo(px + dx * L / 2, py + dy * L / 2); ctx.stroke();
      const hx = px + dx * L / 2, hy = py + dy * L / 2, hh = fs * 0.6; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - dx * hh + dy * hh * 0.5, hy - dy * hh - dx * hh * 0.5); ctx.lineTo(hx - dx * hh - dy * hh * 0.5, hy - dy * hh + dx * hh * 0.5); ctx.closePath(); ctx.fill();
      ctx.font = `600 ${fs * 0.85}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(Math.round(m.roof.slope * 100) + '%', px, py - 3);
    });
  }
  // niveles y nombres de ambiente
  if (Ly.nivel) {
    rooms.forEach(ri => {
      if (!ri.comp) return; const c = ri.comp, cx = X(c.cx), cy = Y(c.cy);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK; ctx.font = `600 ${fs * 1.05}px ${FONT}`;
      const lines = [ri.r.name, Draw.fmt(c.area) + ' m²'];
      if (ri.r.showFurn) { /* conserva etiqueta */ }
      ctx.fillStyle = 'rgba(255,255,255,.75)'; const tw = Math.max(ctx.measureText(lines[0]).width, 40) + 8; ctx.fillRect(cx - tw / 2, cy - fs * 1.05, tw, fs * 2.3);
      ctx.fillStyle = INK; ctx.fillText(lines[0], cx, cy - fs * 0.3); ctx.font = `${fs * 0.95}px ${FONT}`; ctx.fillStyle = '#374151'; ctx.fillText(lines[1], cx, cy + fs * 0.75);
      const f = m.floors.find(f => G.rectIn ? (c.cx >= f.x && c.cx <= f.x + f.w && c.cy >= f.y && c.cy <= f.y + f.h) : false);
      ctx.font = `${fs * 0.8}px ${FONT}`; ctx.fillStyle = '#6b7280'; ctx.fillText('NPT +' + G.NPT_IN.toFixed(2), cx, cy + fs * 1.75);
    });
    m.floors.filter(f => !G.floorIsInterior(d, f)).forEach(f => { ctx.font = `${fs * 0.8}px ${FONT}`; ctx.fillStyle = '#6b7280'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if (f.w * s > 60 && f.h * s > 30) ctx.fillText('N +' + G.NPT_EX.toFixed(2), X(f.x + f.w / 2), Y(f.y + f.h / 2)); });
  }
  // ejes
  const B = G.bounds(m), hasB = B.x0 <= B.x1;
  if (hasB && Ly.ejes) {
    const A = G.axes(m), r = fs * 0.95;
    const yTop = Y(B.y0) - (Ly.cotas ? 3 * fs * 2.1 : 0) - r - fs, xLeft = X(B.x0) - (Ly.cotas ? 3 * fs * 2.1 : 0) - r - fs;
    ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 0.9; ctx.setLineDash([s * 0.6, s * 0.12, s * 0.06, s * 0.12]);
    A.xs.forEach((x, i) => { ctx.beginPath(); ctx.moveTo(X(x), yTop + r); ctx.lineTo(X(x), Y(B.y1) + fs * 1.2); ctx.stroke(); });
    A.ys.forEach((y, i) => { ctx.beginPath(); ctx.moveTo(xLeft + r, Y(y)); ctx.lineTo(X(B.x1) + fs * 1.2, Y(y)); ctx.stroke(); });
    ctx.setLineDash([]);
    A.xs.forEach((x, i) => Draw.bubble(ctx, X(x), yTop, r, String(i + 1), fs * 0.95));
    A.ys.forEach((y, i) => Draw.bubble(ctx, xLeft, Y(y), r, G.axisName(i), fs * 0.95));
  }
  // cotas
  if (hasB && Ly.cotas) Draw.planDims(ctx, m, V, fs);
  if (false && Ly.cotas && Ly.terreno) { // lados del terreno (redundante con cotas)
    const ps = m.terrain.pts; ctx.fillStyle = '#3d5a2c'; ctx.font = `${fs * 0.9}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < ps.length; i++) { const a = ps[i], b = ps[(i + 1) % ps.length], L = G.dist(a, b); if (L < 0.5) continue; const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L; ctx.save(); ctx.translate(X(mx) - nx * 0 , Y(my)); let th = Math.atan2(b[1] - a[1], b[0] - a[0]); if (th > Math.PI / 2) th -= Math.PI; if (th < -Math.PI / 2) th += Math.PI; ctx.rotate(th); ctx.fillStyle = 'rgba(223,233,210,.85)'; const tw = ctx.measureText(Draw.fmt(L)).width + 6; ctx.fillRect(-tw / 2, -fs * 0.6, tw, fs * 1.2); ctx.fillStyle = '#3d5a2c'; ctx.fillText(Draw.fmt(L) + ' m', 0, 0); ctx.restore(); }
  }
  ctx.restore();
};
Draw.ridges = function (ctx, rd, X, Y, col, lw) {
  const { vx, vy, H, cs, ox, oy } = rd; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
  const isR = (i, j) => { if (i < 1 || j < 1 || i >= vx - 1 || j >= vy - 1) return false; const h = H[j * vx + i]; if (h < 0.03) return false; const e = 1e-4;
    return (H[j * vx + i - 1] + H[j * vx + i + 1] - 2 * h < -e) || (H[(j - 1) * vx + i] + H[(j + 1) * vx + i] - 2 * h < -e) || (H[(j - 1) * vx + i - 1] + H[(j + 1) * vx + i + 1] - 2 * h < -e * 1.4) || (H[(j - 1) * vx + i + 1] + H[(j + 1) * vx + i - 1] - 2 * h < -e * 1.4); };
  const R = new Uint8Array(vx * vy); for (let j = 1; j < vy - 1; j++) for (let i = 1; i < vx - 1; i++) R[j * vx + i] = isR(i, j) ? 1 : 0;
  rd.R = R;
  for (let j = 1; j < vy - 1; j++) for (let i = 1; i < vx - 1; i++) if (R[j * vx + i]) {
    [[1, 0], [0, 1], [1, 1], [-1, 1]].forEach(([a, b]) => { if (R[(j + b) * vx + i + a]) { ctx.moveTo(X(ox + i * cs), Y(oy + j * cs)); ctx.lineTo(X(ox + (i + a) * cs), Y(oy + (j + b) * cs)); } });
  }
  ctx.stroke();
};

Draw.planDims = function (ctx, m, V, fs) {
  const s = V.s, X = x => V.ox + x * s, Y = y => V.oy + y * s, hw = G.T / 2, k = fs * 2.1;
  let wx0 = 1e9, wy0 = 1e9, wx1 = -1e9, wy1 = -1e9; m.walls.forEach(w => { [w.a, w.b].forEach(p => { wx0 = Math.min(wx0, p[0]); wy0 = Math.min(wy0, p[1]); wx1 = Math.max(wx1, p[0]); wy1 = Math.max(wy1, p[1]); }); });
  const B = G.bounds(m), A = G.axes(m), hasW = m.walls.length > 0;
  const fx0 = hasW ? wx0 - hw : B.x0, fx1 = hasW ? wx1 + hw : B.x1, fy0 = hasW ? wy0 - hw : B.y0, fy1 = hasW ? wy1 + hw : B.y1;   // caras exteriores de muros
  const ex0 = Math.min(fx0, B.x0), ex1 = Math.max(fx1, B.x1), ey0 = Math.min(fy0, B.y0), ey1 = Math.max(fy1, B.y1);   // incluye columnas
  // chain: valores a lo largo del eje, lado, nivel, borde base de la línea, borde donde están los elementos
  const chain = (vals, side, lvl, base, feat) => {
    vals = G.uniq(vals, 0.004); if (vals.length < 2) return;
    const dir = (side === 'top' || side === 'left') ? -1 : 1;
    const extra = Math.abs((side === 'top' || side === 'bot') ? Y(base) - Y(feat) : X(base) - X(feat));
    for (let i = 0; i + 1 < vals.length; i++) {
      const a = vals[i], b = vals[i + 1]; if (b - a < 0.02) continue;
      if (side === 'top' || side === 'bot') Draw.dim(ctx, [X(a), Y(feat)], [X(b), Y(feat)], [0, dir * (k * lvl + extra)], Draw.fmt(b - a), fs);
      else Draw.dim(ctx, [X(feat), Y(a)], [X(feat), Y(b)], [dir * (k * lvl + extra), 0], Draw.fmt(b - a), fs);
    }
  };
  const horiz = yl => m.walls.filter(w => Math.abs(w.a[1] - w.b[1]) < 1e-3 && Math.abs(w.a[1] - yl) < 0.02);
  const vert = xl => m.walls.filter(w => Math.abs(w.a[0] - w.b[0]) < 1e-3 && Math.abs(w.a[0] - xl) < 0.02);
  const edH = ws => { const v = []; ws.forEach(w => { const e = G.wdir(w); m.ops.filter(o => o.wall === w.id).forEach(o => { const c = w.a[0] + e.ux * o.t; v.push(c - o.w / 2, c + o.w / 2); }); }); return v; };
  const edV = ws => { const v = []; ws.forEach(w => { const e = G.wdir(w); m.ops.filter(o => o.wall === w.id).forEach(o => { const c = w.a[1] + e.uy * o.t; v.push(c - o.w / 2, c + o.w / 2); }); }); return v; };
  if (hasW) {
    const top = edH(horiz(wy0)), bot = edH(horiz(wy1)), lef = edV(vert(wx0)), rig = edV(vert(wx1));
    if (top.length) chain([fx0, ...top, fx1], 'top', 1, ey0, fy0);
    if (bot.length) chain([fx0, ...bot, fx1], 'bot', 1, ey1, fy1);
    if (lef.length) chain([fy0, ...lef, fy1], 'left', 1, ex0, fx0);
    if (rig.length) chain([fy0, ...rig, fy1], 'right', 1, ex1, fx1);
  }
  const l1 = hasW ? 2 : 1;
  const hasAX = A.xs.length >= 2, hasAY = A.ys.length >= 2;
  if (hasAX) { chain(A.xs, 'top', l1, ey0, ey0); chain(A.xs, 'bot', l1, ey1, ey1); }
  if (hasAY) { chain(A.ys, 'left', l1, ex0, ex0); chain(A.ys, 'right', l1, ex1, ex1); }
  const lt = l1 + 1;
  chain([ex0, ex1], 'top', hasAX ? lt : l1, ey0, ey0); chain([ex0, ex1], 'bot', hasAX ? lt : l1, ey1, ey1);
  chain([ey0, ey1], 'left', hasAY ? lt : l1, ex0, ex0); chain([ey0, ey1], 'right', hasAY ? lt : l1, ex1, ex1);
};
