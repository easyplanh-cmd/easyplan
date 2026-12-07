'use strict';
/* ===== Renderizador del motor 3D ===== */
V3.sunDir = function (hour, north) {
  const az = (90 + (hour - 6) * 15) * Math.PI / 180, el = (12 + 62 * Math.sin(Math.PI * (hour - 6) / 12)) * Math.PI / 180;
  return [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
};
V3.autoHour = function (camAz) { // camAz: acimut (grados desde norte) de la dirección horizontal hacia la cámara
  let best = 10, bs = 1e9;
  for (let h = 7; h <= 16.01; h += 0.5) {
    const az = 90 + (h - 6) * 15, el = 12 + 62 * Math.sin(Math.PI * (h - 6) / 12); if (el < 30) continue;
    let df = Math.abs(((az - camAz + 540) % 360) - 180); // diferencia angular 0..180
    const sc = Math.abs(df - 42) + (h > 13 ? 6 : 0); if (sc < bs) { bs = sc; best = h; }
  }
  return best;
};

V3.View = class {
  constructor(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.scene = null; this.hour = 10; this.roofOn = true;
    this.cam = { tx: 6, ty: 1.2, tz: 8, yaw: 200, pitch: 12, dist: 24, fov: 46, mode: 'orbit', ex: 0, ey: 1.7, ez: 0 };
    this.shadowCv = document.createElement('canvas'); this.sky = null;
  }
  setScene(sc) { this.scene = sc; }
  preset(name, m) {
    const tb = G.terrainBounds(m), B = G.bounds(m), has = B.x0 <= B.x1, cx = has ? (B.x0 + B.x1) / 2 : (tb.x0 + tb.x1) / 2, cz = has ? (B.y0 + B.y1) / 2 : (tb.y0 + tb.y1) / 2;
    const c = this.cam; c.mode = 'orbit'; c.tx = cx; c.tz = cz; c.ty = 1.3; this.roofOn = true;
    const span = has ? Math.max(B.x1 - B.x0, B.y1 - B.y0) : 12;
    if (name === 'calle') { const gs = m.perim.gateSide || 'S', yw = { S: 200, N: 20, E: 110, W: 290 }[gs], edge = gs === 'S' ? tb.y1 - cz : gs === 'N' ? cz - tb.y0 : gs === 'E' ? tb.x1 - cx : cx - tb.x0, camD = edge + m.perim.acera + 3.2; c.yaw = yw; c.pitch = 10; c.fov = 56; c.dist = Math.max(10, camD / (Math.cos(20 * Math.PI / 180) * Math.cos(10 * Math.PI / 180))); c.ty = 1.4; }
    else if (name === 'aerea') { c.yaw = 215; c.pitch = 36; c.dist = span * 2.1 + 10; c.fov = 40; }
    else if (name === 'planta') { c.yaw = 200; c.pitch = 63; c.dist = span * 1.9 + 8; c.fov = 38; this.roofOn = false; }
    else if (name === 'interior') { c.mode = 'fp'; }
    this.name = name;
  }
  basis() {
    const c = this.cam, yaw = c.yaw * Math.PI / 180, pit = c.pitch * Math.PI / 180;
    let pos, fw;
    if (c.mode === 'fp') { pos = [c.ex, c.ey, c.ez]; fw = [Math.sin(yaw) * Math.cos(pit), -Math.sin(pit) * -1 * -1, -Math.cos(yaw) * Math.cos(pit)]; fw[1] = Math.sin(pit); fw = [Math.sin(yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)]; }
    else { // yaw: acimut desde el norte donde se sitúa la cámara
      const hx = Math.sin(yaw) * Math.cos(pit), hz = -Math.cos(yaw) * Math.cos(pit), hy = Math.sin(pit);
      pos = [c.tx + hx * c.dist, c.ty + hy * c.dist, c.tz + hz * c.dist]; fw = [-hx, -hy, -hz]; }
    const up0 = [0, 1, 0]; const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let r = cr(fw, up0); const rl = Math.hypot(...r) || 1; r = r.map(v => v / rl); const u = cr(r, fw);
    return { pos, fw, r, u };
  }
  camAzimuth() { const c = this.cam; return ((c.mode === 'fp' ? c.yaw + 180 : c.yaw) % 360 + 360) % 360; }
  render(fast, opts) {
    opts = opts || {};
    const cv = this.cv, ctx = this.ctx, W = cv.width, Hh = cv.height; if (!W) return;
    const m = this.model, sc = this.scene; const B = this.basis(), c = this.cam;
    const f = (W / 2) / Math.tan(c.fov * Math.PI / 360), cx = W / 2, cy = Hh / 2, near = 0.15;
    const L = V3.sunDir(this.hour); this.L = L;
    // cielo
    const g = ctx.createLinearGradient(0, 0, 0, Hh); g.addColorStop(0, '#6fa8dc'); g.addColorStop(0.55, '#bcd9ee'); g.addColorStop(1, '#e9f1f4'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, Hh);
    // sol
    { const sx = B.fw[0] * L[0] + B.fw[1] * L[1] + B.fw[2] * L[2]; const sr = [B.r[0] * L[0] + B.r[1] * L[1] + B.r[2] * L[2], B.u[0] * L[0] + B.u[1] * L[1] + B.u[2] * L[2]];
      if (sx > 0.05) { const px = cx + f * sr[0] / sx, py = cy - f * sr[1] / sx; const rg = ctx.createRadialGradient(px, py, 0, px, py, W * 0.12); rg.addColorStop(0, 'rgba(255,250,220,.95)'); rg.addColorStop(0.15, 'rgba(255,244,200,.55)'); rg.addColorStop(1, 'rgba(255,244,200,0)'); ctx.fillStyle = rg; ctx.fillRect(px - W * 0.12, py - W * 0.12, W * 0.24, W * 0.24); } }
    // nubes simples
    if (!fast) { ctx.fillStyle = 'rgba(255,255,255,.55)'; [[0.15, 0.12, 0.12], [0.55, 0.07, 0.15], [0.82, 0.18, 0.1]].forEach(([a, b, r]) => { ctx.beginPath(); ctx.ellipse(a * W, b * Hh, r * W, r * W * 0.17, 0, 0, 7); ctx.ellipse(a * W + r * W * 0.5, b * Hh - r * W * 0.04, r * W * 0.55, r * W * 0.15, 0, 0, 7); ctx.fill(); }); }
    if (!sc) return;
    const vis = (fc) => m.layers[fc.tag] !== 0 && !(fc.tag === 'techo' && !this.roofOn);
    // proyección
    const items = [], gitems = [], pos = B.pos;
    const proj = (fc) => {
      const p = fc.p, n = fc.k, out = []; let cs = [];
      for (let i = 0; i < n; i++) { const dx = p[i * 3] - pos[0], dy = p[i * 3 + 1] - pos[1], dz = p[i * 3 + 2] - pos[2]; cs.push([dx * B.r[0] + dy * B.r[1] + dz * B.r[2], dx * B.u[0] + dy * B.u[1] + dz * B.u[2], dx * B.fw[0] + dy * B.fw[1] + dz * B.fw[2]]); }
      // recorte plano cercano
      const cl = []; for (let i = 0; i < n; i++) { const a = cs[i], b = cs[(i + 1) % n]; const ia = a[2] >= near, ib = b[2] >= near; if (ia) cl.push(a); if (ia !== ib) { const t = (near - a[2]) / (b[2] - a[2]); cl.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, near]); } }
      if (cl.length < 3) return null; let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
      cl.forEach(q => { const x = cx + f * q[0] / q[2], y = cy - f * q[1] / q[2]; out.push(x, y); if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; });
      if (maxx < 0 || minx > W || maxy < 0 || miny > Hh) return null; if ((maxx - minx) * (maxy - miny) < 0.3) return null;
      return out;
    };
    const sp = this.scene.S;
    sc.F.forEach(fc => {
      if (!vis(fc)) return; if (fc.one && (pos[0] - fc.cen[0]) * fc.n[0] + (pos[1] - fc.cen[1]) * fc.n[1] + (pos[2] - fc.cen[2]) * fc.n[2] < 0) return; const o = proj(fc); if (!o) return;
      const dx = fc.cen[0] - pos[0], dy = fc.cen[1] - pos[1], dz = fc.cen[2] - pos[2]; let dist = Math.hypot(dx, dy, dz);
      if (fc.tag === 'techo' && fc.k >= 3) { let mn = 1e9; for (let i = 0; i < fc.k; i++) mn = Math.min(mn, Math.hypot(fc.p[i * 3] - pos[0], fc.p[i * 3 + 1] - pos[1], fc.p[i * 3 + 2] - pos[2])); dist = Math.min(dist, mn + 0.2); }
      if (fc.g === 0) gitems.push({ fc, o, dist }); else items.push({ fc, o, dist });
    });
    sp.forEach(s => { const dx = s.x - pos[0], dy = (s.h || 0) * 0.3 - pos[1], dz = s.z - pos[2]; const dist = Math.hypot(dx, dy, dz), zc = dx * B.fw[0] + dy * B.fw[1] + dz * B.fw[2] + 0; if (zc < 0.5) return; if (m.layers.terreno === 0) return; items.push({ spr: s, dist: dist - (s.k === 'tree' ? 0.8 : 0), zc }); });
    items.sort((a, b) => b.dist - a.dist);
    const amb = 0.44, dif = 0.56;
    const shadeF = (fc) => { let nx = fc.n[0], ny = fc.n[1], nz = fc.n[2]; const vx = pos[0] - fc.cen[0], vy = pos[1] - fc.cen[1], vz = pos[2] - fc.cen[2]; if (nx * vx + ny * vy + nz * vz < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const l = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]); const sky = 0.5 + 0.5 * ny; const k = amb * (0.78 + 0.22 * sky) + dif * l; return k; };
    const haze = (dist, col) => { const t = 1 - Math.exp(-dist / 160) ; return [col[0] + (225 - col[0]) * t * 0.55, col[1] + (235 - col[1]) * t * 0.55, col[2] + (240 - col[2]) * t * 0.55]; };
    const drawFace = (it) => { const fc = it.fc, o = it.o; let k = fc.flat ? 0.88 : shadeF(fc); let c = fc.c; if (fc.st && !fast) { const px = o.length / 2; } const col = haze(it.dist, c.map(v => Math.min(255, v * k)));
      ctx.beginPath(); ctx.moveTo(o[0], o[1]); for (let i = 2; i < o.length; i += 2) ctx.lineTo(o[i], o[i + 1]); ctx.closePath();
      const css = `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`; if (fc.a < 1) { ctx.fillStyle = `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${fc.a})`; ctx.fill(); } else { ctx.fillStyle = css; ctx.strokeStyle = css; ctx.lineWidth = 0.7; ctx.fill(); ctx.stroke(); } };
    // suelo
    gitems.forEach(drawFace);
    // sombras proyectadas
    if (!fast && L[1] > 0.12 && opts.shadows !== false) {
      const sh = this.shadowCv; if (sh.width !== W || sh.height !== Hh) { sh.width = W; sh.height = Hh; } const sx = sh.getContext('2d'); sx.clearRect(0, 0, W, Hh); sx.fillStyle = '#000'; sx.strokeStyle = '#000'; sx.lineWidth = 0.6;
      const gy = 0.12; sc.F.forEach(fc => { if (!fc.cast || !vis(fc)) return; const cs = []; let ok = true; for (let i = 0; i < fc.k; i++) { const y = fc.p[i * 3 + 1]; const t = (y - gy) / L[1]; const x = fc.p[i * 3] - L[0] * t, z = fc.p[i * 3 + 2] - L[2] * t; const dx = x - pos[0], dy = gy - pos[1], dz = z - pos[2]; const zc = dx * B.fw[0] + dy * B.fw[1] + dz * B.fw[2]; if (zc < near) { ok = false; break; } cs.push([cx + f * (dx * B.r[0] + dy * B.r[1] + dz * B.r[2]) / zc, cy - f * (dx * B.u[0] + dy * B.u[1] + dz * B.u[2]) / zc]); }
        if (!ok) return; sx.beginPath(); cs.forEach((q, i) => i ? sx.lineTo(q[0], q[1]) : sx.moveTo(q[0], q[1])); sx.closePath(); sx.fill(); sx.stroke(); });
      // sombras de árboles
      sp.forEach(s => { if (s.k !== 'tree') return; const R = Math.min(2.4, s.h * 0.34), cxh = s.x + -L[0] / L[1] * s.h * 0.7, czh = s.z + -L[2] / L[1] * s.h * 0.7; const dx = cxh - pos[0], dy = gy - pos[1], dz = czh - pos[2], zc = dx * B.fw[0] + dy * B.fw[1] + dz * B.fw[2]; if (zc < near) return; const px = cx + f * (dx * B.r[0] + dy * B.r[1] + dz * B.r[2]) / zc, py = cy - f * (dx * B.u[0] + dy * B.u[1] + dz * B.u[2]) / zc; const rr = f * R / zc; sx.beginPath(); sx.ellipse(px, py, rr, rr * Math.max(0.15, Math.abs(B.fw[1]) * 1.1 + 0.18), 0, 0, 7); sx.fill(); });
      ctx.globalAlpha = 0.30; ctx.drawImage(sh, 0, 0); ctx.globalAlpha = 1;
    }
    // resto
    const pxm = (zc) => f / zc;
    items.forEach(it => { if (it.fc) drawFace(it); else this.drawSprite(ctx, it.spr, B, f, cx, cy, fast, L); });
  }
  drawSprite(ctx, s, B, f, cx, cy, fast, L) {
    const pos = B.pos, dx = s.x - pos[0], dy = 0 - pos[1], dz = s.z - pos[2], zc = dx * B.fw[0] + dy * B.fw[1] + dz * B.fw[2]; if (zc < 0.4) return;
    const px = cx + f * (dx * B.r[0] + dy * B.r[1] + dz * B.r[2]) / zc, py = cy - f * (dx * B.u[0] + dy * B.u[1] + dz * B.u[2]) / zc, sc = f / zc; if (px < -200 || px > ctx.canvas.width + 200) return;
    const lightK = 0.78 + 0.28 * Math.max(0, Math.min(1, (L[1]))); const hz = 1 - Math.exp(-Math.hypot(dx, dz) / 160) * 0; void hz;
    if (s.k === 'tree') {
      const h = s.h, R = Math.min(2.4, h * 0.34), rnd = V3.rng(s.s + 11), crownY = h * 0.62;
      // tronco
      ctx.strokeStyle = '#6a4a30'; ctx.lineWidth = Math.max(1.5, 0.22 * sc); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + (rnd() - 0.5) * 0.15 * sc, py - crownY * 0.9 * sc); ctx.stroke();
      ctx.lineWidth = Math.max(1, 0.08 * sc); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(px, py - crownY * 0.55 * sc); ctx.lineTo(px + (rnd() - 0.5) * R * 1.4 * sc, py - (crownY + R * (0.2 + rnd() * 0.6)) * sc); ctx.stroke(); }
      const blobs = []; const nb = fast ? 14 : 30; for (let i = 0; i < nb; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * R * 0.78, yy = (rnd() - 0.35) * R * 1.15; blobs.push({ x: Math.cos(a) * r, y: yy + (1 - Math.pow(r / (R * 0.8), 2)) * R * 0.25, z: Math.sin(a) * r, r: R * (0.3 + rnd() * 0.22) }); }
      blobs.sort((a, b) => a.y * 0 + (b.z - a.z)); // fondo primero (aprox.)
      blobs.forEach(b => { const k = Math.max(0.55, Math.min(1.25, 0.82 + b.y / R * 0.5 + (L[0] * b.x + L[2] * b.z) / R * 0.18)) * lightK;
        const col = [60 * k, 118 * k, 52 * k]; ctx.fillStyle = `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`; ctx.beginPath(); ctx.arc(px + b.x * sc, py - (crownY + b.y) * sc, b.r * sc, 0, 7); ctx.fill();
        if (!fast) { ctx.fillStyle = `rgba(${Math.min(255, col[0] * 1.35) | 0},${Math.min(255, col[1] * 1.3) | 0},${Math.min(255, col[2] * 1.2) | 0},.75)`; for (let q = 0; q < 6; q++) { const aa = rnd() * 6.283, rr = rnd() * b.r * 0.85; ctx.beginPath(); ctx.arc(px + (b.x + Math.cos(aa) * rr * 0.9) * sc, py - (crownY + b.y + Math.sin(aa) * rr * 0.9 + b.r * 0.15) * sc, b.r * 0.2 * sc, 0, 7); ctx.fill(); } } });
    } else if (s.k === 'shrub') {
      const R = Math.max(0.35, s.h * 0.55), rnd = V3.rng(s.s + 5);
      for (let i = 0; i < 12; i++) { const a = rnd() * 6.283, r = rnd() * R * 0.7, k = (0.75 + rnd() * 0.45) * lightK; ctx.fillStyle = `rgb(${70 * k | 0},${135 * k | 0},${60 * k | 0})`; ctx.beginPath(); ctx.arc(px + Math.cos(a) * r * sc, py - (s.h * 0.45 + Math.sin(a) * r * 0.4) * sc, R * (0.3 + rnd() * 0.2) * sc, 0, 7); ctx.fill(); }
    } else if (s.k === 'person') {
      const h = s.h, k = lightK, cols = [['#d98c5f', '#2f3a52'], ['#e9e7e0', '#4a5f7d'], ['#f0b429', '#3b4a5e'], ['#7d9a8c', '#e8e2d6']][s.v % 4], skin = ['#c58f6e', '#b47a58', '#c99272', '#d0a080'][s.v % 4];
      const S = sc * h / 1.72; const X = px, Y = py; const sh = (c) => { const v = V3.hex(c); return `rgb(${v[0] * k | 0},${v[1] * k | 0},${v[2] * k | 0})`; };
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // piernas
      ctx.strokeStyle = sh(cols[1]); ctx.lineWidth = 0.1 * S; [-1, 1].forEach(sg => { ctx.beginPath(); ctx.moveTo(X + sg * 0.05 * S, Y - 0.9 * S); ctx.lineTo(X + sg * 0.07 * S, Y - 0.06 * S); ctx.stroke(); });
      ctx.strokeStyle = '#2a2a2d'; ctx.lineWidth = 0.075 * S; [-1, 1].forEach(sg => { ctx.beginPath(); ctx.moveTo(X + sg * 0.07 * S, Y - 0.03 * S); ctx.lineTo(X + sg * 0.1 * S, Y - 0.03 * S); ctx.stroke(); });
      // torso
      ctx.fillStyle = sh(cols[0]); ctx.beginPath(); ctx.roundRect(X - 0.17 * S, Y - 1.43 * S, 0.34 * S, 0.58 * S, 0.1 * S); ctx.fill();
      // brazos
      ctx.strokeStyle = sh(skin); ctx.lineWidth = 0.075 * S; [-1, 1].forEach(sg => { ctx.beginPath(); ctx.moveTo(X + sg * 0.19 * S, Y - 1.36 * S); ctx.lineTo(X + sg * 0.23 * S, Y - 0.9 * S); ctx.stroke(); });
      ctx.strokeStyle = sh(cols[0]); ctx.lineWidth = 0.1 * S; [-1, 1].forEach(sg => { ctx.beginPath(); ctx.moveTo(X + sg * 0.19 * S, Y - 1.37 * S); ctx.lineTo(X + sg * 0.21 * S, Y - 1.2 * S); ctx.stroke(); });
      // cuello y cabeza
      ctx.strokeStyle = sh(skin); ctx.lineWidth = 0.07 * S; ctx.beginPath(); ctx.moveTo(X, Y - 1.42 * S); ctx.lineTo(X, Y - 1.5 * S); ctx.stroke();
      ctx.fillStyle = sh(skin); ctx.beginPath(); ctx.ellipse(X, Y - 1.61 * S, 0.085 * S, 0.11 * S, 0, 0, 7); ctx.fill();
      ctx.fillStyle = sh(['#2b1d16', '#1d1511', '#3b2a1d', '#4a2b1a'][s.v % 4]); ctx.beginPath(); ctx.ellipse(X, Y - 1.66 * S, 0.092 * S, 0.075 * S, 0, Math.PI, 0); ctx.fill();
    }
  }
};
