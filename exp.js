'use strict';
/* ===== Exportar / importar ===== */
async function saveFile(name, data, mime) {
  try { if (window.claude && window.claude.use) { const dl = await window.claude.use('downloads'); if (dl) { await dl.save({ filename: name, data }); toast('Guardado: ' + name); return; } } } catch (e) { if (e && e.code === 'declined') return; }
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'application/octet-stream' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); toast('Descargado: ' + name);
}
async function shareProject() {
  const name = fname('proyecto.easyplan.json'), json = JSON.stringify(S.m);
  try { const f = new File([json], name, { type: 'application/json' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: S.m.info.name || 'Easy Plan', text: 'Proyecto de Easy Plan: ábrelo en la app con Importar.' }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  await saveFile(name, json, 'application/json'); toast('Archivo guardado: envíalo por WhatsApp');
}
const toBlob = (cv, type, q) => new Promise(r => cv.toBlob(r, type || 'image/png', q));
const fname = (s) => (S.m.info.name || 'casa').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().replace(/\s+/g, ' ') + ' - ' + s;

/* ---------- PDF mínimo con JPEG ---------- */
function makePDF(pages, pw, ph) {
  const chunks = [], enc = new TextEncoder(); let off = 0; const offs = [];
  const put = d => { const b = typeof d === 'string' ? enc.encode(d) : d; chunks.push(b); off += b.length; };
  put('%PDF-1.4\n'); const n = pages.length, obj = (id, body) => { offs[id] = off; put(id + ' 0 obj\n'); put(body); put('\nendobj\n'); };
  obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Kids[${pages.map((_, i) => (3 + i * 3) + ' 0 R').join(' ')}]/Count ${n}>>`);
  pages.forEach((p, i) => {
    const pg = 3 + i * 3, im = pg + 1, ct = pg + 2; obj(pg, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${pw} ${ph}]/Resources<</XObject<</Im0 ${im} 0 R>>>>/Contents ${ct} 0 R>>`);
    offs[im] = off; put(`${im} 0 obj\n<</Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.jpeg.length}>>\nstream\n`); put(p.jpeg); put('\nendstream\nendobj\n');
    const c = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`; obj(ct, `<</Length ${c.length}>>\nstream\n${c}\nendstream`);
  });
  const xr = off; const tot = 3 + n * 3; put(`xref\n0 ${tot}\n0000000000 65535 f \n`); for (let i = 1; i < tot; i++) put(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
  put(`trailer\n<</Size ${tot}/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`);
  return new Blob(chunks, { type: 'application/pdf' });
}

/* ---------- láminas ---------- */
const PX_MM = 150 / 25.4, SW = Math.round(420 * PX_MM), SH = Math.round(297 * PX_MM);
function niceScale(sMax) { const dens = [20, 25, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000]; for (const d of dens) { const s = (1000 / d) * PX_MM; if (s <= sMax) return { den: d, s }; } return { den: 1000, s: PX_MM }; }
function newSheet() { const cv = document.createElement('canvas'); cv.width = SW; cv.height = SH; const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, SW, SH); return [cv, c]; }
function titleBlock(c, no, tot, title, scaleTxt) {
  const m = S.m, i = m.info, M = Math.round(10 * PX_MM), bw = Math.round(78 * PX_MM), x = SW - M - bw, y = M, h = SH - 2 * M, FS = 22;
  c.strokeStyle = '#111'; c.lineWidth = 3; c.strokeRect(M, M, SW - 2 * M, SH - 2 * M); c.lineWidth = 2; c.strokeRect(x, y, bw, h);
  let yy = y; const cell = (label, val, hh, big) => { c.lineWidth = 1.2; c.strokeRect(x, yy, bw, hh); c.fillStyle = '#6b7280'; c.font = `${FS * 0.62}px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(label.toUpperCase(), x + 12, yy + 8); c.fillStyle = '#111'; c.font = `${big ? '700 ' + FS * 1.35 : FS}px ${FONT}`; c.textBaseline = 'middle'; const lines = String(val || '—'); c.fillText(lines, x + 12, yy + hh / 2 + 10, bw - 24); yy += hh; };
  // marca
  c.fillStyle = '#1f2a37'; c.fillRect(x, yy, bw, 118); c.fillStyle = '#7fb2ff'; c.font = `700 ${FS * 2}px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText('⌂', x + 18, yy + 60); c.fillStyle = '#fff'; c.font = `700 ${FS * 1.3}px ${FONT}`; c.fillText('Easy Plan', x + 70, yy + 46); c.font = `${FS * 0.7}px ${FONT}`; c.fillStyle = '#cbd5e1'; c.fillText('Anteproyecto de vivienda unifamiliar', x + 70, yy + 80); yy += 118;
  cell('Proyecto', i.name, 100, true); cell('Cliente', i.client, 78); cell('Arquitecto', i.arch, 78); cell('Ubicación', i.city, 78);
  // áreas
  const d = D(), info = G.roomInfo(m, d); const tot2 = d.comps.reduce((a, cc, k) => a + (k ? cc.area : 0), 0), land = G.polyArea(m.terrain.pts);
  const ah = 52 + (info.length + 3) * 30; c.lineWidth = 1.2; c.strokeRect(x, yy, bw, ah); c.fillStyle = '#6b7280'; c.font = `${FS * 0.62}px ${FONT}`; c.textBaseline = 'top'; c.fillText('CUADRO DE ÁREAS', x + 12, yy + 8); let ly = yy + 38; c.fillStyle = '#111'; c.font = `${FS * 0.85}px ${FONT}`;
  const row = (a, b, bold) => { c.font = `${bold ? '700 ' : ''}${FS * 0.85}px ${FONT}`; c.textAlign = 'left'; c.fillText(a, x + 14, ly); c.textAlign = 'right'; c.fillText(b, x + bw - 14, ly); ly += 30; };
  info.forEach(ri => row(ri.r.name, ri.comp ? ri.comp.area.toFixed(2) + ' m²' : '—')); row('Área interior', tot2.toFixed(2) + ' m²', true); row('Terreno', land.toFixed(2) + ' m²', true); row('Ocupación', land ? Math.round((tot2 + 0) / land * 100) + ' %' : '—');
  yy += ah;
  // norte
  const nh = 150; c.lineWidth = 1.2; c.strokeRect(x, yy, bw, nh); const cx = x + bw / 2, cy = yy + nh / 2 + 6; c.strokeStyle = '#111'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, 46, 0, 7); c.stroke(); c.fillStyle = '#111'; c.beginPath(); c.moveTo(cx, cy - 44); c.lineTo(cx + 14, cy + 14); c.lineTo(cx, cy + 4); c.lineTo(cx - 14, cy + 14); c.closePath(); c.fill(); c.font = `700 ${FS}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText('N', cx, cy - 48); yy += nh;
  // pie
  const rest = y + h - yy; const hs = [Math.max(80, rest - 3 * 74 - 118)]; void hs;
  cell('Lámina', title, 100, true); cell('Escala', scaleTxt, 70); cell('Fecha', i.date, 70);
  const fh = y + h - yy; c.lineWidth = 1.2; c.strokeRect(x, yy, bw, fh); c.fillStyle = '#111'; c.font = `700 ${FS * 2.2}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(no + ' / ' + tot, x + bw / 2, yy + fh / 2);
  return { x: M + 12, y: M + 12, w: x - M - 24, h: h - 24 };
}
async function buildSheets() {
  const m = S.m, d = D(), rd = RD(), FS = 22, out = [];
  // 1 planta
  { const [cv, c] = newSheet(); const E = G.extent(m), B = G.bounds(m);
    const area0 = { w: SW - 2 * Math.round(10 * PX_MM) - Math.round(78 * PX_MM) - 24, h: SH - 2 * Math.round(10 * PX_MM) - 24 };
    const SB = G.siteBox(m), x0 = SB.x0, x1 = SB.x1, y0 = SB.y0, y1 = SB.y1; const mx = FS * 9, mt = FS * 11, mb = FS * 8;
    const sMax = Math.min((area0.w - 2 * mx) / (x1 - x0), (area0.h - mt - mb) / (y1 - y0)); const { den, s } = niceScale(sMax);
    const area = titleBlock(c, 1, 3, 'PLANTA ARQUITECTÓNICA', '1 : ' + den);
    const ox = area.x + (area.w - (x1 - x0) * s) / 2 - x0 * s, oy = area.y + mt + (area.h - mt - mb - (y1 - y0) * s) / 2 - y0 * s;
    c.save(); c.beginPath(); c.rect(area.x, area.y, area.w, area.h); c.clip(); Draw.plan(c, m, d, { ox, oy, s }, { fs: FS, roof: m.layers.techo ? rd : null, roofLite: true, exp: true }); c.restore();
    out.push(cv); }
  // 2 elevaciones
  { const [cv, c] = newSheet(); const area0 = { w: SW - 2 * Math.round(10 * PX_MM) - Math.round(78 * PX_MM) - 24, h: SH - 2 * Math.round(10 * PX_MM) - 24 }; const cw = area0.w / 2, ch = area0.h / 2;
    const sides = ['S', 'N', 'E', 'W']; const exs = sides.map(sd => Draw.elevExtent(m, rd, sd)); let sMax = 1e9;
    exs.forEach(ex => { const w = ex.u1 - ex.u0 + 4, h = ex.zt + 2.6; sMax = Math.min(sMax, (cw - FS * 14) / w, (ch - FS * 9) / h); }); const { den, s } = niceScale(sMax);
    const area = titleBlock(c, 2, 3, 'ELEVACIONES', '1 : ' + den);
    sides.forEach((sd, k) => { const gx = area.x + (k % 2) * cw, gy = area.y + Math.floor(k / 2) * ch, ex = exs[k]; c.save(); c.beginPath(); c.rect(gx, gy, cw, ch); c.clip();
      const V = { ox: gx + cw / 2 - (ex.u0 + ex.u1) / 2 * s - FS * 1.5, oy: gy + ch - FS * 7 - 0.6 * s, s }; Draw.elev(c, m, d, rd, sd, V, { fs: FS, fence: false }); c.fillStyle = '#111'; c.font = `700 ${FS * 1.1}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(Draw.SIDES[sd].toUpperCase() + '   ·   1:' + den, gx + cw / 2, gy + ch - 8); c.restore(); });
    out.push(cv); }
  // 3 vistas 3D
  { const [cv, c] = newSheet(); const area = titleBlock(c, 3, 3, 'VISTAS 3D', 'Sin escala'); const cw = area.w / 2 - 8, ch = area.h / 2 - 8; const names = [['calle', 'VISTA DESDE LA CALLE'], ['aerea', 'VISTA AÉREA'], ['planta', 'PLANTA SIN TECHO'], ['interior', 'INTERIOR']];
    for (let k = 0; k < 4; k++) { const img = await photoCanvas(names[k][0], Math.round(cw), Math.round(ch - 36)); const gx = area.x + (k % 2) * (cw + 16), gy = area.y + Math.floor(k / 2) * (ch + 16); c.drawImage(img, gx, gy); c.strokeStyle = '#111'; c.lineWidth = 2; c.strokeRect(gx, gy, cw, ch - 36); c.fillStyle = '#111'; c.font = `700 ${FS}px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(names[k][1], gx, gy + ch - 16); }
    out.push(cv); }
  return out;
}
async function photoCanvas(name, W, H) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const v = new V3.View(cv); v.model = S.m; ensureScene(); v.setScene(view3.scene); v.model = S.m;
  v.preset(name, S.m); if (name === 'interior') { placeInterior(S.roomIdx, v); } v.hour = S.m.sun === 'auto' || S.m.sun == null ? V3.autoHour(v.camAzimuth()) : S.m.sun; v.render(false); return cv;
}

/* ---------- DXF ---------- */
function exportDXF() {
  const m = S.m, d = D(), out = []; const w = (c, v) => out.push(c + '\n' + v);
  const Y = y => G.r2(-y), X = x => G.r2(x); const layers = { TERRENO: 3, MUROS: 7, VENTANAS: 5, PUERTAS: 30, COLUMNAS: 1, PISOS: 8, TECHO: 6, TEXTO: 2, EJES: 1 };
  const LINE = (l, a, b) => { w(0, 'LINE'); w(8, l); w(10, X(a[0])); w(20, Y(a[1])); w(30, 0); w(11, X(b[0])); w(21, Y(b[1])); w(31, 0); };
  const TEXT = (l, p, h, t) => { w(0, 'TEXT'); w(8, l); w(10, X(p[0])); w(20, Y(p[1])); w(30, 0); w(40, h); w(1, t); };
  const ARC = (l, c, r, a0, a1) => { w(0, 'ARC'); w(8, l); w(10, X(c[0])); w(20, Y(c[1])); w(30, 0); w(40, r); w(50, a0); w(51, a1); };
  const poly = (l, pts) => pts.forEach((p, i) => LINE(l, p, pts[(i + 1) % pts.length]));
  poly('TERRENO', m.terrain.pts); const hw = G.T / 2;
  m.walls.forEach(wl => {
    const e = G.wdir(wl), ops = G.wallOps(m, wl.id), P = (u, v) => [wl.a[0] + e.ux * u + e.nx * v, wl.a[1] + e.uy * u + e.ny * v]; let cur = -hw;
    const seg = (u0, u1) => { if (u1 - u0 < 0.01) return; LINE('MUROS', P(u0, hw), P(u1, hw)); LINE('MUROS', P(u0, -hw), P(u1, -hw)); LINE('MUROS', P(u0, -hw), P(u0, hw)); LINE('MUROS', P(u1, -hw), P(u1, hw)); };
    ops.forEach(o => { seg(cur, o.t - o.w / 2); cur = o.t + o.w / 2; });
    seg(cur, e.L + hw);
    ops.forEach(o => { const u0 = o.t - o.w / 2, u1 = o.t + o.w / 2;
      if (o.type === 'win') { [-hw, 0, hw].forEach(v => LINE('VENTANAS', P(u0, v), P(u1, v))); }
      else { G.doorSpec(o).forEach(l => { if (l.k !== 'swing') { LINE('PUERTAS', P(u0 + l.u0, 0), P(u0 + l.u1, 0)); return; } const hu = l.hinge === 'L' ? u0 + l.u0 : u0 + l.u1, lw = l.u1 - l.u0, sd = o.swingIn ? 1 : -1, H0 = P(hu, 0), Op = P(hu, sd * lw); LINE('PUERTAS', H0, Op);
        const ang = v => Math.atan2(-(v[1] - H0[1]), v[0] - H0[0]) * 180 / Math.PI, far = P(l.hinge === 'L' ? u0 + l.u1 : u0 + l.u0, 0); let a0 = ang(far), a1 = ang(Op); const cw = ((a1 - a0 + 360) % 360) > 180; if (cw) { const t = a0; a0 = a1; a1 = t; } ARC('PUERTAS', H0, lw, (a0 + 360) % 360, (a1 + 360) % 360); }); } });
  });
  m.floors.forEach(f => poly('PISOS', [[f.x, f.y], [f.x + f.w, f.y], [f.x + f.w, f.y + f.h], [f.x, f.y + f.h]]));
  m.cols.forEach(c => poly('COLUMNAS', [[c.x - c.s / 2, c.y - c.s / 2], [c.x + c.s / 2, c.y - c.s / 2], [c.x + c.s / 2, c.y + c.s / 2], [c.x - c.s / 2, c.y + c.s / 2]]));
  const rd = RD(); if (rd) G.roofEdges(rd).forEach(e => LINE('TECHO', [e[0], e[1]], [e[2], e[3]]));
  G.roomInfo(m, d).forEach(ri => { if (ri.comp) { TEXT('TEXTO', [ri.comp.cx - 0.6, ri.comp.cy], 0.18, ri.r.name); TEXT('TEXTO', [ri.comp.cx - 0.6, ri.comp.cy + 0.3], 0.14, ri.comp.area.toFixed(2) + ' m2'); } });
  const A = G.axes(m), B = G.bounds(m); A.xs.forEach(x => LINE('EJES', [x, B.y0 - 1.5], [x, B.y1 + 1.5])); A.ys.forEach(y => LINE('EJES', [B.x0 - 1.5, y], [B.x1 + 1.5, y]));
  const head = ['0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$INSUNITS\n70\n6\n0\nENDSEC', '0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLAYER\n70\n' + Object.keys(layers).length + '\n' + Object.entries(layers).map(([n, c]) => `0\nLAYER\n2\n${n}\n70\n0\n62\n${c}\n6\nCONTINUOUS`).join('\n') + '\n0\nENDTAB\n0\nENDSEC', '0\nSECTION\n2\nENTITIES'].join('\n');
  return head + '\n' + out.join('\n') + '\n0\nENDSEC\n0\nEOF\n';
}
function parseDXF(txt) {
  const L = txt.split(/\r?\n/); const segs = []; let i = 0, inEnt = false, cur = null, poly = null;
  const flush = () => { if (!cur) return; const e = cur; cur = null;
    if (e.t === 'LINE' && e.x1 !== undefined && e.x2 !== undefined) segs.push([e.x1, e.y1, e.x2, e.y2]);
    else if (e.t === 'LWPOLYLINE' && e.v.length > 1) { for (let k = 0; k + 1 < e.v.length; k++) segs.push([...e.v[k], ...e.v[k + 1]]); if (e.closed) segs.push([...e.v[e.v.length - 1], ...e.v[0]]); }
    else if (e.t === 'CIRCLE' || e.t === 'ARC') { let a0 = e.t === 'ARC' ? e.a0 : 0, a1 = e.t === 'ARC' ? e.a1 : 360; if (a1 <= a0) a1 += 360; const n = Math.max(6, Math.round((a1 - a0) / 10)); for (let k = 0; k < n; k++) { const p = a0 + (a1 - a0) * k / n, q = a0 + (a1 - a0) * (k + 1) / n; segs.push([e.cx + e.r * Math.cos(p * Math.PI / 180), e.cy + e.r * Math.sin(p * Math.PI / 180), e.cx + e.r * Math.cos(q * Math.PI / 180), e.cy + e.r * Math.sin(q * Math.PI / 180)]); } } };
  while (i + 1 < L.length) { const code = +L[i].trim(), val = L[i + 1].trim(); i += 2;
    if (code === 0) { if (poly && val === 'VERTEX') { cur = { t: 'VERTEX' }; continue; } if (val === 'SEQEND' && poly) { for (let k = 0; k + 1 < poly.v.length; k++) segs.push([...poly.v[k], ...poly.v[k + 1]]); if (poly.closed) segs.push([...poly.v[poly.v.length - 1], ...poly.v[0]]); poly = null; } flush(); if (val === 'SECTION') inEnt = false; if (val === 'LINE' || val === 'LWPOLYLINE' || val === 'CIRCLE' || val === 'ARC') cur = { t: val, v: [] }; else if (val === 'POLYLINE') { poly = { v: [], closed: false }; cur = null; } else if (val !== 'VERTEX') cur = null; continue; }
    if (!cur) { if (poly && code === 70) poly.closed = (+val & 1) === 1; continue; }
    const f = +val;
    if (cur.t === 'LINE') { if (code === 10) cur.x1 = f; if (code === 20) cur.y1 = f; if (code === 11) cur.x2 = f; if (code === 21) cur.y2 = f; }
    else if (cur.t === 'LWPOLYLINE') { if (code === 70) cur.closed = (+val & 1) === 1; if (code === 10) cur.v.push([f, 0]); if (code === 20 && cur.v.length) cur.v[cur.v.length - 1][1] = f; }
    else if (cur.t === 'CIRCLE' || cur.t === 'ARC') { if (code === 10) cur.cx = f; if (code === 20) cur.cy = f; if (code === 40) cur.r = f; if (code === 50) cur.a0 = f; if (code === 51) cur.a1 = f; }
    else if (cur.t === 'VERTEX') { if (code === 10) cur.x = f; if (code === 20) { cur.y = f; if (poly) poly.v.push([cur.x, cur.y]); } }
  }
  flush(); return segs;
}
function importDXF(txt) {
  const segs = parseDXF(txt); if (!segs.length) { toast('No encontré líneas en ese DXF'); return; }
  let mx = 1e18, my = 1e18, Mx = -1e18, My = -1e18; segs.forEach(s => { mx = Math.min(mx, s[0], s[2]); Mx = Math.max(Mx, s[0], s[2]); my = Math.min(my, s[1], s[3]); My = Math.max(My, s[1], s[3]); });
  const span = Math.max(Mx - mx, My - my), guess = span > 3000 ? 0.001 : span > 300 ? 0.01 : 1;
  modal(`<h3>Importar DXF</h3><p style="color:#6b7280;margin:0 0 8px">${segs.length} líneas · tamaño ${span.toFixed(1)} unidades. ¿En qué unidad está el dibujo?</p><div class="grid2"><button class="btn ${guess === 1 ? '' : 'sec'}" data-u="1">Metros</button><button class="btn ${guess === 0.01 ? '' : 'sec'}" data-u="0.01">Centímetros</button><button class="btn ${guess === 0.001 ? '' : 'sec'}" data-u="0.001">Milímetros</button><button class="btn sec" id="cx">Cancelar</button></div>`, b => {
    $('#cx').onclick = closeModal; $$('[data-u]', b).forEach(x => x.onclick = () => { const k = +x.dataset.u; act(() => { S.m.underlay = segs.map(s => [G.r2((s[0] - mx) * k + 1), G.r2(-(s[1] - My) * k + 1), G.r2((s[2] - mx) * k + 1), G.r2(-(s[3] - My) * k + 1)]); S.m.layers.terreno = 1; }); closeModal(); setView('plan'); fitPlan(); renderPlan(); toast('DXF cargado como fondo. En Exportar puedes convertirlo en muros.'); }); });
}
function underlayToWalls() {
  const U = S.m.underlay; if (!U) return; act(() => { const key = new Set(), q = v => Math.round(v / 0.05) * 0.05; U.forEach(s => { const a = [G.r2(q(s[0])), G.r2(q(s[1]))], b = [G.r2(q(s[2])), G.r2(q(s[3]))]; if (G.dist(a, b) < 0.4) return; const k1 = a + '|' + b, k2 = b + '|' + a; if (key.has(k1) || key.has(k2)) return; key.add(k1); S.m.walls.push({ id: G.uid(), a, b }); }); S.m.underlay = null; }); toast('Líneas convertidas en muros'); }

/* ---------- OBJ / GLB ---------- */
function parseOBJ(txt) { const V = [], tris = []; txt.split(/\r?\n/).forEach(l => { if (l.startsWith('v ')) { const p = l.trim().split(/\s+/); V.push([+p[1], +p[2], +p[3]]); } else if (l.startsWith('f ')) { const ix = l.trim().split(/\s+/).slice(1).map(s => { let n = parseInt(s.split('/')[0]); return n < 0 ? V.length + n : n - 1; }); for (let k = 1; k + 1 < ix.length; k++) tris.push([V[ix[0]], V[ix[k]], V[ix[k + 1]], '#a9aeb5']); } }); return tris; }
function parseGLB(buf) {
  const dv = new DataView(buf); if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('No es GLB'); let off = 12, json = null, bin = null;
  while (off < buf.byteLength) { const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true); const data = buf.slice(off + 8, off + 8 + len); if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(data)); else if (type === 0x004E4942) bin = data; off += 8 + len; }
  const acc = (i) => { const a = json.accessors[i], bv = json.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType]; const stride = bv.byteStride || n * CT.BYTES_PER_ELEMENT, base = (bv.byteOffset || 0) + (a.byteOffset || 0); const out = []; const dvb = new DataView(bin); for (let k = 0; k < a.count; k++) { const row = []; for (let j = 0; j < n; j++) { const o = base + k * stride + j * CT.BYTES_PER_ELEMENT; row.push(CT === Float32Array ? dvb.getFloat32(o, true) : CT === Uint32Array ? dvb.getUint32(o, true) : CT === Uint16Array ? dvb.getUint16(o, true) : CT === Int16Array ? dvb.getInt16(o, true) : CT === Uint8Array ? dvb.getUint8(o) : dvb.getInt8(o)); } out.push(n === 1 ? row[0] : row); } return out; };
  const mul = (a, b) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
  const nodeM = n => { if (n.matrix) return n.matrix; const t = n.translation || [0, 0, 0], q = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1]; const [x, y, z, w] = q; return [(1 - 2 * (y * y + z * z)) * s[0], (2 * (x * y + z * w)) * s[0], (2 * (x * z - y * w)) * s[0], 0, (2 * (x * y - z * w)) * s[1], (1 - 2 * (x * x + z * z)) * s[1], (2 * (y * z + x * w)) * s[1], 0, (2 * (x * z + y * w)) * s[2], (2 * (y * z - x * w)) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]; };
  const tris = [], I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const walk = (ni, M) => { const n = json.nodes[ni], T = mul(M, nodeM(n)); if (n.mesh !== undefined) json.meshes[n.mesh].primitives.forEach(pr => { if (pr.mode !== undefined && pr.mode !== 4) return; const P = acc(pr.attributes.POSITION).map(p => [T[0] * p[0] + T[4] * p[1] + T[8] * p[2] + T[12], T[1] * p[0] + T[5] * p[1] + T[9] * p[2] + T[13], T[2] * p[0] + T[6] * p[1] + T[10] * p[2] + T[14]]); const ix = pr.indices !== undefined ? acc(pr.indices) : P.map((_, i) => i); let col = '#a9aeb5'; const mt = pr.material !== undefined ? json.materials[pr.material] : null; if (mt && mt.pbrMetallicRoughness && mt.pbrMetallicRoughness.baseColorFactor) { const c = mt.pbrMetallicRoughness.baseColorFactor; col = [c[0] * 255, c[1] * 255, c[2] * 255]; } for (let k = 0; k + 2 < ix.length; k += 3) tris.push([P[ix[k]], P[ix[k + 1]], P[ix[k + 2]], col]); }); (n.children || []).forEach(c => walk(c, T)); };
  const sc = json.scenes[json.scene || 0]; sc.nodes.forEach(n => walk(n, I)); return tris;
}
function setImported(tris, name) {
  if (tris.length > 30000) { const st = Math.ceil(tris.length / 30000); tris = tris.filter((_, i) => i % st === 0); }
  tris.forEach(t => { if (typeof t[3] === 'string') t[3] = V3.hex(t[3]); });
  let x0 = 1e18, z0 = 1e18, x1 = -1e18, z1 = -1e18, y0 = 1e18, y1 = -1e18; tris.forEach(t => t.slice(0, 3).forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }));
  S.imported = { name, tris, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, y0 }; const size = Math.max(x1 - x0, z1 - z0); const tb = G.terrainBounds(S.m); S.impT = { x: (tb.x0 + tb.x1) / 2, z: (tb.y0 + tb.y1) / 2, s: size > 2000 ? 0.001 : size > 200 ? 0.01 : 1, rot: 0 };
  S.dirty3 = true; toast('Modelo 3D cargado como referencia (' + tris.length + ' triángulos)'); renderExp();
}
const fileIn = $('#fileIn'); let fileMode = null;
fileIn.addEventListener('change', async () => { const f = fileIn.files[0]; fileIn.value = ''; if (!f) return; try {
  const ext = f.name.split('.').pop().toLowerCase();
  if (fileMode === 'dxf' || ext === 'dxf') importDXF(await f.text());
  else if (ext === 'obj') setImported(parseOBJ(await f.text()), f.name);
  else if (ext === 'glb') setImported(parseGLB(await f.arrayBuffer()), f.name);
  else if (ext === 'json') { const m = JSON.parse(await f.text()); if (!m.walls) throw 0; save(); S.m = G.migrate(m); S.pid = newId(); S.undo = []; S.redo = []; S.sel = null; S.focus = null; document.body.classList.remove('focus'); changed(); save(); fitPlan(); $('#projName').value = S.m.info.name; toast('Proyecto recibido y guardado en tu lista'); hideHome(); }
  else if (ext === 'skp') toast('El .skp es cerrado: en SketchUp usa Archivo > Exportar y elige OBJ, glTF/GLB o DXF');
  else toast('Formato no compatible: usa DXF, OBJ, GLB o JSON');
} catch (e) { toast('No pude leer el archivo'); } });
function pickFile(mode, accept) { fileMode = mode; fileIn.accept = accept; fileIn.click(); }

/* ---------- pantalla Exportar ---------- */
function renderExp() {
  const m = S.m, I = S.imported;
  $('#expBody').innerHTML = `
  <div class="card"><h3>📤 Compartir proyecto</h3><p>Envía tu proyecto por WhatsApp. Quien lo reciba lo abre en su Easy Plan con Importar.</p><div class="grid2"><button class="btn" data-x="share">Compartir por WhatsApp</button></div></div>
  <div class="card"><h3>📐 Láminas con cajetín</h3><p>3 láminas A3: planta con cotas y ejes, 4 elevaciones y vistas 3D, con cuadro de áreas y norte.</p>
    <div class="grid2"><button class="btn" data-x="pdf">Descargar PDF</button><button class="btn sec" data-x="sh1">Planta (imagen)</button><button class="btn sec" data-x="sh2">Elevaciones (imagen)</button><button class="btn sec" data-x="sh3">Vistas 3D (imagen)</button></div></div>
  <div class="card"><h3>📷 Fotos del 3D</h3><p>Imágenes grandes para enviar al cliente (se usa la hora de sol elegida).</p>
    <div class="grid2"><button class="btn sec" data-x="p-calle">Calle</button><button class="btn sec" data-x="p-aerea">Aérea</button><button class="btn sec" data-x="p-planta">Planta 3D sin techo</button><button class="btn sec" data-x="p-interior">Interior</button></div></div>
  <div class="card"><h3>🖼 Planos sueltos</h3><div class="grid2"><button class="btn sec" data-x="plan">Planta</button><button class="btn sec" data-x="e-S">Frente</button><button class="btn sec" data-x="e-N">Atrás</button><button class="btn sec" data-x="e-E">Lado der.</button><button class="btn sec" data-x="e-W">Lado izq.</button></div></div>
  <div class="card"><h3>📁 Archivos de trabajo</h3><p>DXF para AutoCAD/Revit/SketchUp (capas: muros, ventanas, puertas, columnas, pisos, techo, ejes). El JSON es la copia de seguridad de tu proyecto.</p>
    <div class="grid2"><button class="btn" data-x="dxf">Exportar DXF</button><button class="btn sec" data-x="json">Copia (.json)</button></div></div>
  <div class="card"><h3>⬇ Importar</h3><p>DXF (queda de fondo y se puede convertir en muros), OBJ/GLB de SketchUp para ver una referencia en 3D, o una copia .json. SketchUp: Archivo › Exportar › OBJ, glTF o DXF.</p>
    <div class="grid2"><button class="btn sec" data-x="idxf">Importar DXF</button><button class="btn sec" data-x="i3d">Importar OBJ / GLB</button><button class="btn sec" data-x="ijson">Abrir copia .json</button></div>
    ${m.underlay ? `<div class="row" style="margin-top:8px"><span class="pill">Fondo DXF: ${m.underlay.length} líneas</span><button class="btn" data-x="u2w">Convertir en muros</button><button class="btn dang" data-x="udel">Quitar</button></div>` : ''}
    ${I ? `<div style="margin-top:10px"><span class="pill">${esc(I.name)}</span> <button class="btn dang" data-x="idel" style="height:32px">Quitar</button>
      ${H.row('Escala', H.step('impT.s', S.impT.s, 0.0001, 100, S.impT.s < 0.01 ? 0.0005 : S.impT.s < 1 ? 0.01 : 0.1, '×'))}${H.row('Posición X', H.step('impT.x', S.impT.x, -100, 200, 0.5, 'm'))}${H.row('Posición Y', H.step('impT.z', S.impT.z, -100, 200, 0.5, 'm'))}${H.row('Giro', H.step('impT.rot', S.impT.rot, 0, 360, 15, '°'))}</div>` : ''}</div>
  <div class="card"><h3>📲 Instalar en el teléfono</h3><p>En Chrome: menú ⋮ › <b>Instalar aplicación</b> (o “Agregar a pantalla de inicio”). Luego se abre como app, sin internet, y todo lo que dibujes queda guardado en tu teléfono. Haz copias .json de vez en cuando.</p></div>`;
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-x]'); if (!b) return; const x = b.dataset.x; const busy = t => toast(t || 'Generando…');
  try {
    if (x === 'pdf' || x.startsWith('sh')) { busy('Generando láminas…'); await new Promise(r => setTimeout(r, 30)); const sheets = await buildSheets();
      if (x === 'pdf') { const pages = []; for (const cv of sheets) { const bl = await toBlob(cv, 'image/jpeg', 0.92); pages.push({ jpeg: new Uint8Array(await bl.arrayBuffer()), w: cv.width, h: cv.height }); } await saveFile(fname('Láminas.pdf'), makePDF(pages, 1190.55, 841.89), 'application/pdf'); }
      else { const i = +x.slice(2) - 1; await saveFile(fname(['Planta', 'Elevaciones', 'Vistas 3D'][i] + '.png'), await toBlob(sheets[i])); } }
    else if (x.startsWith('p-')) { busy(); await new Promise(r => setTimeout(r, 30)); const cv = await photoCanvas(x.slice(2), 1800, 1200); await saveFile(fname('3D ' + x.slice(2) + '.png'), await toBlob(cv)); }
    else if (x === 'plan' || x.startsWith('e-')) { busy(); const cv = document.createElement('canvas'), W = 2200, Hh = 1500; cv.width = W; cv.height = Hh; const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, W, Hh); const m = S.m, d = D(), rd = RD(), FS = 22;
      if (x === 'plan') { const SB = G.siteBox(m), x0 = SB.x0, x1 = SB.x1, y0 = SB.y0, y1 = SB.y1, s = Math.min((W - FS * 18) / (x1 - x0), (Hh - FS * 19) / (y1 - y0)); Draw.plan(c, m, d, { ox: (W - (x1 - x0) * s) / 2 - x0 * s, oy: FS * 11 + (Hh - FS * 19 - (y1 - y0) * s) / 2 - y0 * s, s }, { fs: FS, roof: m.layers.techo ? rd : null, roofLite: true, exp: true }); }
      else { const sd = x.slice(2), ex = Draw.elevExtent(m, rd, sd), s = Math.min((W - FS * 16) / (ex.u1 - ex.u0 + 4), (Hh - FS * 12) / (ex.zt + 2.6)); Draw.elev(c, m, d, rd, sd, { ox: W / 2 - (ex.u1 + ex.u0) / 2 * s - FS, oy: Hh - FS * 7 - 0.6 * s, s }, { fs: FS, fence: false }); c.fillStyle = '#111'; c.font = `700 ${FS * 1.2}px ${FONT}`; c.textAlign = 'left'; c.fillText(Draw.SIDES[sd].toUpperCase(), 30, Hh - 24); }
      await saveFile(fname((x === 'plan' ? 'Planta' : Draw.SIDES[x.slice(2)]) + '.png'), await toBlob(cv)); }
    else if (x === 'dxf') await saveFile(fname('plano.dxf'), exportDXF(), 'application/dxf');
    else if (x === 'share') await shareProject();
    else if (x === 'json') await saveFile(fname('proyecto.json'), JSON.stringify(S.m), 'application/json');
    else if (x === 'idxf') pickFile('dxf', '.dxf'); else if (x === 'i3d') pickFile('3d', '.obj,.glb'); else if (x === 'ijson') pickFile('json', '.json,application/json');
    else if (x === 'u2w') { underlayToWalls(); renderExp(); } else if (x === 'udel') { act(() => { S.m.underlay = null; }); renderExp(); } else if (x === 'idel') { S.imported = null; S.dirty3 = true; renderExp(); }
  } catch (err) { console.error(err); toast('No se pudo generar: ' + (err && err.message || err)); }
});
document.addEventListener('click', e => { const t = e.target.closest('#v-exp [data-a="step"],#v-exp [data-a="set"],#v-exp [data-a="tog"]'); if (t) setTimeout(renderExp, 0); });
