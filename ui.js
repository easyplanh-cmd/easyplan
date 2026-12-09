'use strict';
/* ===== Interfaz: barras, paneles, menús ===== */
const IC = {
  mas: '<circle cx="6" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18" cy="12" r="1.7"/>',
  mult: '<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 2"/><path d="M9 12l2 2 4-4"/>',
  sel: '<path d="M6 3l12 8-5.5 1.5L10 18z"/>', terreno: '<path d="M3 16l4-9 10-2 4 10z"/>', muro: '<path d="M3 7h18v10H3zM3 12h18M9 7v5M15 12v5"/>', puerta: '<path d="M7 21V4h10v17M4 21h16M14 12.5v.01"/><path d="M7 4l-3 2v13" opacity=".5"/>',
  ventana: '<path d="M4 4h16v16H4zM12 4v16M4 12h16"/>', piso: '<path d="M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18"/>', col: '<path d="M7 3h10M8 3v18M16 3v18M6 21h12"/>', techo: '<path d="M2 12l10-8 10 8M5 10v10h14V10"/>', amb: '<path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h5" opacity=".6"/>', capas: '<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5" opacity=".9"/>'
};
const GROUPS = [['sel', 'Vista', ['sel', 'mult']], ['dib', 'Dibujar', ['muro', 'piso', 'amb', 'col']], ['abr', 'Aberturas', ['puerta', 'ventana']], ['techo', 'Techo', ['techo']], ['mas', 'Más', ['arbol', 'capas']]];
const TNAME = { sel: 'Ver', mult: 'Seleccionar', muro: 'Muros', piso: 'Piso', amb: 'Ambiente', puerta: 'Puerta', ventana: 'Ventana', techo: 'Techo', col: 'Columna', arbol: 'Árboles', capas: 'Capas' };
const GICON = { sel: 'sel', dib: 'muro', abr: 'puerta', techo: 'techo', mas: 'mas' };
const HINTS = { muro: 'Toca un punto y luego otro. Toca la medida ✎ para escribirla.', piso: 'Toca un ambiente para cubrirlo, o arrastra un área.', puerta: 'Toca un muro para colocar una puerta.', ventana: 'Toca un muro para colocar una ventana.', col: 'Toca fuera de la casa; luego toca las medidas ✎ para ubicarla justo.', mult: 'Toca o arrastra un recuadro para elegir varios.', arbol: 'Toca el terreno para plantar.' };
const grpOf = t => GROUPS.find(g => g[2].includes(t));
function buildTools() { $('#tools').innerHTML = GROUPS.map(([g, n, ts]) => `<button data-g="${g}" class="${ts.includes(S.tool) ? 'on' : ''} ${ts.length > 1 ? 'multi' : ''}"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IC[GICON[g]]}</svg>${n}</button>`).join(''); }
function setTool(t) { if (S.focus) exitFocus(true); S.sel = null; S.multi = []; S.mbox = null; S.lastW = null; S.tool = t; S.draft = null; { const g = grpOf(t); if (g) { S.lastT = S.lastT || {}; S.lastT[g[0]] = t; } } buildTools(); renderPanel(); renderPlan(); }

/* helpers de controles */
const H = {
  seg(k, opts, val, dis) { return `<div class="seg">${opts.map(([v, l]) => `<button data-a="set" data-k="${k}" data-v="${v}" class="${String(v) === String(val) ? 'on' : ''}" ${dis ? 'disabled' : ''}>${l}</button>`).join('')}</div>`; },
  step(k, val, min, max, step, unit, sc) { sc = sc || 1; const v = Math.round(val * sc * 1000) / 1000; return `<div class="step"><button data-a="step" data-k="${k}" data-d="${-step}" data-min="${min}" data-max="${max}" data-sc="${sc}">−</button><input class="num" inputmode="decimal" data-a="in" data-k="${k}" data-min="${min}" data-max="${max}" data-sc="${sc}" value="${(+v).toFixed(step < 0.1 && sc === 1 ? 2 : step < 1 && sc === 1 ? 2 : sc > 1 ? 0 : 2)}"><button data-a="step" data-k="${k}" data-d="${step}" data-min="${min}" data-max="${max}" data-sc="${sc}">+</button><span class="u">${unit || ''}</span></div>`; },
  tog(k, val) { return `<button class="sw2 ${val ? 'on' : ''}" data-a="tog" data-k="${k}" aria-label="activar"></button>`; },
  row(label, inner) { return `<div class="row"><label>${label}</label><div class="grow">${inner}</div></div>`; },
  btn(a, t, cls, extra) { return `<button class="btn ${cls || ''}" data-a="${a}" ${extra || ''}>${t}</button>`; }
};
const ARROWS = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
const glyph = (vx, vy) => ARROWS[((Math.round(Math.atan2(vy, vx) / (Math.PI / 4)) % 8) + 8) % 8];

function pathObj(k) {
  const parts = k.split('.'); let o = parts[0] === 'sel' ? getSel() : parts[0] === 'm' ? S.m : parts[0] === 'defs' ? S.defs : parts[0] === 'impT' ? S.impT : null; if (!o) return null;
  for (let i = 1; i < parts.length - 1; i++) { if (o[parts[i]] === undefined) return null; o = o[parts[i]]; } return [o, parts[parts.length - 1], parts[0]];
}
function setPath(k, v, noAct) {
  const r = pathObj(k); if (!r) return; const [o, key, root] = r;
  const apply = () => { o[key] = v; if (root === 'sel') postEdit(); if (k === 'm.roof.kind' || k === 'm.wallH') { /* recalcula */ } };
  if (root === 'defs' || root === 'impT') { apply(); S.dirty3 = true; renderPanel(); if (S.view === '3d') sched3(); return; }
  act(apply);
}
function postEdit() {
  const s = getSel(), t = S.sel && S.sel.type; if (!s) return;
  if (t === 'op') { const old = Object.assign({}, s); if (!G.fitOp(S.m, s)) { toast('No cabe en el muro'); } if (s.type === 'win') { s.h = G.clamp(s.h, 0.3, s.head); } }
  if (t === 'floor') { s.w = Math.max(0.3, s.w); s.h = Math.max(0.3, s.h); }
}
function parseV(v) { if (v === 'true') return true; if (v === 'false') return false; if (v !== '' && !isNaN(+v)) return +v; return v; }

function selOfType(...ts) { const s = getSel(); return s && ts.includes(S.sel.type) ? s : null; }
function nudgeRow(op) {
  const w = G.wallById(S.m, op.wall); if (!w) return ''; const e = G.wdir(w), L = e.L; const left = op.t - op.w / 2 - 0.075, right = L - op.t - op.w / 2 - 0.075;
  return H.row('Mover', `<div class="arrows"><button data-a="nudge" data-d="-0.01" aria-label="1 cm">${glyph(-e.ux, -e.uy)}</button><button data-a="nudge" data-d="-0.05">${glyph(-e.ux, -e.uy)}${glyph(-e.ux, -e.uy)}</button><button data-a="nudge" data-d="0.05">${glyph(e.ux, e.uy)}${glyph(e.ux, e.uy)}</button><button data-a="nudge" data-d="0.01">${glyph(e.ux, e.uy)}</button></div>`);
}
function doorPanel() {
  const so = selOfType('op'); const isD = so && so.type === 'door'; const t = isD ? 'sel' : 'defs.door', o = isD ? so : S.defs.door, m = S.m;
  let h = `<h4>${isD ? 'Puerta seleccionada' : 'Nueva puerta'}</h4>`;
  h += H.row('Material', H.seg(t + '.mat', [['madera', 'Madera'], ['vidrio', 'Vidrio'], ['aluminio', 'Aluminio']], o.mat));
  h += H.row('Ancho', H.step(t + '.w', o.w, 0.6, 4, 0.05, 'm'));
  h += H.row('Altura', H.step(t + '.head', o.head, 2.1, G.headMax(m), 0.05, 'm'));
  const spec = G.doorSpec(o); h += `<div class="row"><span class="pill">${G.doorLabel(o)}</span></div>`;
  if (o.mat === 'madera') h += ``;
  if (isD) {
    const w = G.wallById(m, so.wall), e = G.wdir(w), single = spec.length === 1 && spec[0].k === 'swing', hasSwing = spec.some(l => l.k === 'swing');
    if (hasSwing) {
      h += H.row('Abre hacia', `<div class="arrows"><button class="${so.swingIn ? 'on' : ''}" data-a="set" data-k="sel.swingIn" data-v="true">${glyph(e.nx, e.ny)}</button><button class="${!so.swingIn ? 'on' : ''}" data-a="set" data-k="sel.swingIn" data-v="false">${glyph(-e.nx, -e.ny)}</button></div>`);
      if (single) h += H.row('Bisagra', `<div class="arrows"><button class="${so.hinge === 'L' ? 'on' : ''}" data-a="set" data-k="sel.hinge" data-v="L">${glyph(-e.ux, -e.uy)}</button><button class="${so.hinge === 'R' ? 'on' : ''}" data-a="set" data-k="sel.hinge" data-v="R">${glyph(e.ux, e.uy)}</button></div>`);
    }
    h += H.row('Dintel', H.seg('sel.arch', [[false, 'Recto'], [true, 'Arco']], !!so.arch));
    h += nudgeRow(so); h += `<div class="row">${H.btn('del', 'Eliminar', 'dang')}${H.btn('dup', 'Duplicar', 'sec')}</div>`;
  } else h += ``;
  return h;
}
function winPanel() {
  const so = selOfType('op'); const isW = so && so.type === 'win'; const t = isW ? 'sel' : 'defs.win', o = isW ? so : S.defs.win, m = S.m;
  const mx = G.maxDiv(o), nd = G.winDiv(o), sill = G.r2(o.head - o.h);
  let h = `<h4>${isW ? 'Ventana seleccionada' : 'Nueva ventana'} · corrediza aluminio y vidrio</h4>`;
  h += H.row('Ancho', H.step(t + '.w', o.w, 0.4, 5, 0.05, 'm'));
  h += H.row('Alto', H.step(t + '.h', o.h, 0.3, o.head, 0.05, 'm'));
  h += H.row('Dintel', H.step(t + '.head', o.head, 2.1, G.headMax(m), 0.05, 'm'));
  h += H.row('Divisiones', H.step(t + '.div', nd, 1, mx, 1, 'hojas'));
  h += `<div class="row"><span class="pill">Alféizar ${sill.toFixed(2)} m</span><span class="pill">Hojas de ${(o.w / nd).toFixed(2)} m</span></div>`;
  h += H.row('Forma', H.seg(t + '.arch', [[false, 'Recto'], [true, 'Arco']], !!o.arch));
  if (isW) { h += nudgeRow(so); h += `<div class="row">${H.btn('del', 'Eliminar', 'dang')}${H.btn('dup', 'Duplicar', 'sec')}</div>`; } else h += ``;
  return h;
}
function panelFor(tool) {
  const m = S.m, d = D(), sel = getSel(), st = S.sel && S.sel.type; let h = '';
  if ((tool === 'mult' || tool === 'sel') && S.focus && S.sel) tool = ({ wall: 'muro', op: (sel && sel.type === 'door') ? 'puerta' : 'ventana', floor: 'piso', col: 'col', plant: 'arbol' })[S.sel.type] || 'mult';
  if (tool === 'mult') { const ms = S.multi || [], n = ms.length, nw = ms.filter(q => q.type === 'wall').length; return `<h4>Seleccionar · ${n}</h4><div class="row">${H.btn('medit', 'Editar', 'sec', n === 1 ? '' : 'disabled')}${H.btn('mmove', 'Mover…', 'sec', n ? '' : 'disabled')}${H.btn('mdel', 'Eliminar', 'sec', n ? '' : 'disabled')}${H.btn('mclear', 'Limpiar', 'sec', n ? '' : 'disabled')}</div>` + (nw ? H.row('Tipo', H.seg('defs.wallType', [['ext', 'Ext 0.15'], ['int', 'Int 0.12'], ['los', 'Loseta']], '')) : ''); }
  if (tool === 'sel') return ' ';
  if (tool === 'arbol') return H.row('Tipo', H.seg('defs.plantKind', [['arbol', 'Árbol'], ['arbusto', 'Arbusto']], S.defs.plantKind || 'arbol')) + (st === 'plant' ? `<div class="row">${H.btn('del', 'Eliminar', 'dang')}</div>` : '');
  if (tool === 'terreno') {
    const pts = m.terrain.pts, tb = G.terrainBounds(m), rect = pts.length === 4 && pts.every(p => (Math.abs(p[0] - tb.x0) < 1e-6 || Math.abs(p[0] - tb.x1) < 1e-6) && (Math.abs(p[1] - tb.y0) < 1e-6 || Math.abs(p[1] - tb.y1) < 1e-6));
    h += `<h4>Terreno · ${G.polyArea(pts).toFixed(1)} m²</h4>`;
    h += H.row('Acción', H.seg('defs.terrMode', [[null, 'Medidas'], ['poly', 'Dibujar'], ['plant', 'Plantas']], S.defs.terrMode));
    if (S.defs.terrMode === 'poly') { h += `<div class="row">${H.btn('terrClose', 'Cerrar terreno', '', (S.draft && S.draft.pts && S.draft.pts.length >= 3) ? '' : 'disabled')}${H.btn('terrCancel', 'Cancelar', 'sec')}</div>`; }
    else if (S.defs.terrMode === 'plant') h += H.row('Tipo', H.seg('defs.plantKind', [['arbol', 'Árbol'], ['arbusto', 'Arbusto']], S.defs.plantKind));
    else { if (rect) { h += H.row('Ancho', H.step('tw', tb.x1 - tb.x0, 3, 80, 0.5, 'm')); h += H.row('Fondo', H.step('td', tb.y1 - tb.y0, 3, 120, 0.5, 'm')); }
      const sts = m.streets || [], nm = { S: 'Sur', N: 'Norte', E: 'Este', W: 'Oeste' };
      h += `<div class="row"><label>Calles</label><div class="chips">${G.SIDES4.map(s => `<button class="chip ${sts.includes(s) ? 'on' : ''}" data-a="street" data-v="${s}">${nm[s]}</button>`).join('')}</div></div>`;
      h += `<div class="row"><label>Cerco auto</label>${H.tog('m.perim.on', m.perim.on)}</div>`;
      if (m.perim.on) { h += H.row('Portón en', `<div class="chips">${G.SIDES4.map(s => `<button class="chip ${m.perim.gateSide === s ? 'on' : ''}" data-a="gside" data-v="${s}">${nm[s]}</button>`).join('')}</div>`); h += H.row('Portón', H.step('m.perim.gate.w', m.perim.gate.w, 0.9, 5, 0.1, 'm')); h += H.row('Posición', `<div class="arrows"><button data-a="gate" data-d="-0.25">←</button><button data-a="gate" data-d="0.25">→</button></div>`); }
      h += `<div class="row"><label>Entorno</label>${H.tog('m.env', m.env)}</div>`; }
    return h;
  }
  if (tool === 'muro') {
    h += `<h4>Muros</h4>` + H.row('Tipo', H.seg('defs.wallType', [['ext', 'Ext 0.15'], ['int', 'Int 0.12'], ['los', 'Loseta']], (selOfType('wall') ? wtype(selOfType('wall')) : (S.defs.wallType || 'ext')))) + H.row('Modo', H.seg('defs.wallMode', [['line', 'Línea'], ['rect', 'Cuarto']], S.defs.wallMode));
    h += H.row('Altura', H.seg('m.wallH', [[2.4, '2.40'], [2.7, '2.70'], [3.0, '3.00']], m.wallH));
    h += S.draft && S.defs.wallMode === 'line' ? `<div class="row">${H.btn('endChain', 'Terminar muro', 'sec', '')}</div>` : ``;
    return h;
  }
  if (tool === 'puerta') return doorPanel();
  if (tool === 'ventana') return winPanel();
  if (tool === 'piso') {
    h += `<h4>Piso · interior +0.15 · exterior +0.10</h4><div class="chips" style="margin-bottom:8px">${Object.entries(Draw.FLOORS).map(([k, [n, c]]) => `<button class="sw ${((sel && st === 'floor') ? sel.mat : S.defs.floorMat) === k ? 'on' : ''}" style="background:${c}" data-a="floorMat" data-v="${k}">${n}</button>`).join('')}</div>`;
    if (st !== 'floor') h += H.row('Medida', H.step('defs.fw', S.defs.fw || 3, 0.5, 30, 0.1, 'm') + H.step('defs.fh', S.defs.fh || 3, 0.5, 30, 0.1, 'm'));
    if (st === 'floor') h += floorPanel(sel, true); else h += ``;
    return h;
  }
  if (tool === 'col') { h += (st === 'col' ? '' : `<h4>Columnas · solo en exterior</h4>` + H.row('Sección', H.seg('defs.colSize', [[0.15, '15 cm'], [0.25, '25 cm'], [0.30, '30 cm']], S.defs.colSize))); h += H.row('Dintel', H.seg('m.colLintel', [['recto', 'Recto'], ['arco', 'Arco'], ['ninguno', 'Ninguno']], m.colLintel)); h += ``; if (st === 'col') h += colPanel(sel, true); return h; }
  if (tool === 'techo') {
    h += `<h4>Techo · lámina troquelada</h4>` + H.row('Tipo', H.seg('m.roof.kind', [['dos', 'Dos aguas'], ['varias', 'Varias aguas']], m.roof.kind));
    if (m.roof.kind === 'dos') h += H.row('Cumbrera', H.seg('m.roof.ridge', [['auto', 'Auto'], ['x', '↔ X'], ['y', '↕ Y']], m.roof.ridge));
    const rd = RD(); h += `<div class="row"><span class="pill">${rd ? 'Cumbrera +' + (G.NPT_IN + m.wallH + G.roofMax(rd)).toFixed(2) + ' m' : 'Sin techo: cierra un cuarto'}</span></div>`; return h;
  }
  if (tool === 'amb') {
    if (st !== 'room') h += `<p class="tip" style="margin:0 0 6px">Toca un cuarto cerrado para nombrarlo, o crea uno con medidas.</p>`; else h += `<h4>Ambientes</h4>`; if (st === 'room') h += roomPanel(sel, true); else h += ``;
    const info = G.roomInfo(m, d); if (info.length) h += `<div class="chips">${info.map(ri => `<button class="chip ${S.sel && S.sel.id === ri.r.id ? 'on' : ''}" data-a="selRoom" data-v="${ri.r.id}">${ri.r.name} ${ri.comp ? ri.comp.area.toFixed(1) + ' m²' : '—'}</button>`).join('')}</div>`; return h;
  }
  if (tool === 'capas') {
    const names = { terreno: 'Terreno', nivel: 'Niveles y pisos', paredes: 'Paredes y columnas', ventanas: 'Ventanas', puertas: 'Puertas', muebles: 'Muebles', techo: 'Techo', cotas: 'Cotas', ejes: 'Ejes' };
    return `<h4>Capas (plano, elevación y 3D)</h4>` + Object.entries(names).map(([k, n]) => `<div class="layer"><span>${n}</span>${H.tog('m.layers.' + k, m.layers[k])}</div>`).join('');
  }
  return h;
}
function floorPanel(f, inner) {
  const d = D(), isIn = G.floorIsInterior(d, f); let h = inner ? '' : `<h4>Piso seleccionado</h4><div class="chips" style="margin-bottom:8px">${Object.entries(Draw.FLOORS).map(([k, [n, c]]) => `<button class="sw ${f.mat === k ? 'on' : ''}" style="background:${c}" data-a="floorMat" data-v="${k}">${n}</button>`).join('')}</div>`;
  h += `<div class="row"><span class="pill">${isIn ? 'Interior · nivel +0.15' : 'Exterior · nivel +0.10'}</span><span class="pill">${(f.w * f.h).toFixed(2)} m²</span></div>` + H.row('Ancho', H.step('sel.w', f.w, 0.3, 60, 0.05, 'm')) + H.row('Largo', H.step('sel.h', f.h, 0.3, 60, 0.05, 'm'));
  if (!isIn) h += `<div class="row"><label>Con techo</label>${H.tog('sel.roofed', f.roofed)}</div>`; h += `<div class="row">${H.btn('del', 'Eliminar', 'dang')}</div>`; return h;
}
function colPanel(c, inner) { return (inner ? '' : '<h4>Columna</h4>') + H.row('Sección', H.seg('sel.s', [[0.15, '15 cm'], [0.25, '25 cm'], [0.30, '30 cm']], c.s)) + `<div class="row">${H.btn('del', 'Eliminar', 'dang')}</div>`; }
function roomPanel(r, inner) {
  const d = D(), c = d.comps[d.at(r.seed[0], r.seed[1])]; const sets = G.FURN[r.name]; let h = inner ? '' : '<h4>Ambiente</h4>';
  h += `<div class="chips" style="margin-bottom:8px">${G.ROOMNAMES.map(n => `<button class="chip ${r.name === n ? 'on' : ''}" data-a="roomName" data-v="${n}">${n}</button>`).join('')}</div>`;
  h += `<div class="row"><input type="text" id="roomCustom" placeholder="Otro nombre…" value="${G.ROOMNAMES.includes(r.name) ? '' : r.name}" style="flex:1"><button class="btn sec" data-a="roomCustom">Poner</button></div>`;
  h += `<div class="row"><span class="pill">Área ${c ? c.area.toFixed(2) : '—'} m²</span><span class="pill">NPT +${G.NPT_IN.toFixed(2)}</span></div>`;
  if (sets) h += H.row('Muebles', `<div class="seg">${sets.map((_, i) => `<button class="${r.showFurn && r.fv === i ? 'on' : ''}" data-a="furn" data-v="${i}">Opción ${i + 1}</button>`).join('')}<button class="${!r.showFurn ? 'on' : ''}" data-a="furn" data-v="-1">Sin</button></div>`);
  else h += ``;
  h += `<div class="row">${H.btn('del', 'Quitar ambiente', 'dang')}${H.btn('furnAll', 'Muebles a todos', 'sec')}</div>`; return h;
}
function renderPanel() {
  const sh = $('#sheet'); if (S.view !== 'plan') { sh.classList.remove('on'); return; } sh.classList.add('on');
  const keep = $('#sheet').scrollTop; let ph = panelFor(S.tool); if (ph && !S.focus) { const g = grpOf(S.tool); if (g && g[2].length > 1) ph = `<div class="chips sub">${g[2].map(t => `<button class="chip ${t === S.tool ? 'on' : ''}" data-a="tool" data-v="${t}">${TNAME[t]}</button>`).join('')}</div>` + ph; if (HINTS[S.tool] && !HSEEN[S.tool]) ph += `<p class="tip">${HINTS[S.tool]}</p>`; } if (!ph) sh.classList.remove('on'); $('#panel').innerHTML = ph; $('#sheet').scrollTop = keep; renderFloat();
}

/* eventos del panel */
function numIn(el) { let v = parseFloat(String(el.value).replace(',', '.')); if (isNaN(v)) return null; const sc = +el.dataset.sc || 1; v = v / sc; return G.clamp(v, +el.dataset.min, +el.dataset.max); }
function centerGate(m) { const [r0, r1] = G.gateRange(m); m.perim.gate.x = (r0 + r1) / 2; }
function applyKey(k, v) {
  if (k === 'wlen') { const w = getSel(); if (!w) return; act(() => { const e = G.wdir(w), old = w.b.slice(); const nb = [G.r2(w.a[0] + e.ux * v), G.r2(w.a[1] + e.uy * v)]; moveEndpoint(old, nb); }); return; }
  if (k === 'tw' || k === 'td') { act(() => { const tb = G.terrainBounds(S.m); const w = k === 'tw' ? v : tb.x1 - tb.x0, hh = k === 'td' ? v : tb.y1 - tb.y0; S.m.terrain.pts = [[tb.x0, tb.y0], [tb.x0 + w, tb.y0], [tb.x0 + w, tb.y0 + hh], [tb.x0, tb.y0 + hh]]; centerGate(S.m); }); fitPlan(); renderPlan(); return; }
  if (k === 'sel.div') { const o = getSel() || S.defs.win; v = G.clamp(Math.round(v), 1, G.maxDiv(o)); }
  if (k === 'sel.h' && S.sel && S.sel.type === 'op') { const o = getSel(); v = G.clamp(v, 0.3, o.head); }
  if (k === 'defs.win.div') v = G.clamp(Math.round(v), 1, G.maxDiv(S.defs.win));
  setPath(k, v);
  if (k === 'sel.w' || k === 'sel.head' || k === 'defs.win.w') { const o = getSel(); if (o && S.sel.type === 'op' && o.type === 'win' && o.div) o.div = G.clamp(o.div, 1, G.maxDiv(o)); }
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-a]'); if (!t || t.tagName === 'INPUT') return; const a = t.dataset.a, k = t.dataset.k;
  switch (a) {
    case 'set': applyKey(k, parseV(t.dataset.v)); if (k === 'defs.wallType') applyWType(); if (k === 'm.wallH') { S.m.ops.forEach(o => G.fitOp(S.m, o)); changed(); } break;
    case 'tog': { const r = pathObj(k); if (r) applyKey(k, !r[0][r[1]]); break; }
    case 'step': { const r = pathObj(k === 'wlen' ? 'm.walls' : k); let cur; if (k === 'wlen') { const w = getSel(); cur = G.dist(w.a, w.b); } else if (k === 'tw' || k === 'td') { const tb = G.terrainBounds(S.m); cur = k === 'tw' ? tb.x1 - tb.x0 : tb.y1 - tb.y0; } else if (r) cur = r[0][r[1]]; else break;
      if (k === 'sel.div' || k === 'defs.win.div') { const o = k === 'sel.div' ? getSel() : S.defs.win; cur = G.winDiv(o); } const v = G.clamp(Math.round((cur + +t.dataset.d) * 1000) / 1000, +t.dataset.min, +t.dataset.max); applyKey(k, v); break; }
    case 'del': deleteSel(); break;
    case 'dup': { const o = getSel(); if (!o || S.sel.type !== 'op') break; act(() => { const c = JSON.parse(JSON.stringify(o)); c.id = G.uid(); c.t = o.t + o.w + 0.2; if (!G.fitOp(S.m, c)) { c.t = o.t - o.w - 0.2; if (!G.fitOp(S.m, c)) { toast('No hay espacio'); S.undo.pop(); return; } } S.m.ops.push(c); S.sel = { type: 'op', id: c.id }; }); break; }
    case 'nudge': { const o = getSel(); if (o && S.sel.type === 'op') nudgeOp(o, +t.dataset.d); break; }
    case 'gate': act(() => { const [r0, r1] = G.gateRange(S.m), g = S.m.perim.gate; g.x = G.clamp(g.x + +t.dataset.d, r0 + g.w / 2 + 0.3, r1 - g.w / 2 - 0.3); }); break;
    case 'street': act(() => { const s = t.dataset.v, l = S.m.streets || (S.m.streets = []), i = l.indexOf(s); if (i >= 0) l.splice(i, 1); else l.push(s); if (l.length && !l.includes(S.m.perim.gateSide)) { S.m.perim.gateSide = l[0]; centerGate(S.m); } }); fitPlan(); renderPlan(); break;
    case 'gside': act(() => { S.m.perim.gateSide = t.dataset.v; centerGate(S.m); }); break;
    case 'floorMat': { const f = getSel(); if (f && S.sel.type === 'floor') act(() => { f.mat = t.dataset.v; }); else { S.defs.floorMat = t.dataset.v; renderPanel(); } break; }
    case 'endChain': endChain(); renderPanel(); break;
    case 'mkroom': mkRoom(); break;
    case 'fclose': setTool('sel'); break;
    case 'tool': setTool(t.dataset.v); break;
    case 'tpl': { const [w, h, n] = t.dataset.v.split(','); S.defs.rw = +w; S.defs.rh = +h; S.defs.rname = n; renderPanel(); break; }
    case 'mdel': mDel(); break;
    case 'mmove': mMove(); break;
    case 'medit': if (S.multi.length === 1) enterFocus(S.multi[0]); break;
    case 'mclear': S.multi = []; renderPanel(); renderPlan(); break;
    case 'terrClose': { const dr = S.draft; if (dr && dr.pts && dr.pts.length >= 3) act(() => { S.m.terrain.pts = dr.pts; S.draft = null; S.defs.terrMode = null; }); fitPlan(); renderPlan(); break; }
    case 'terrCancel': S.draft = null; S.defs.terrMode = null; renderPanel(); renderPlan(); break;
    case 'roomName': { const r = getSel(); if (r) act(() => { r.name = t.dataset.v; }); break; }
    case 'roomCustom': { const r = getSel(), v = ($('#roomCustom').value || '').trim(); if (r && v) act(() => { r.name = v.slice(0, 24); }); break; }
    case 'furn': { const r = getSel(), i = +t.dataset.v; if (r) act(() => { if (i < 0) { r.showFurn = false; } else { r.showFurn = true; r.fv = i; } }); break; }
    case 'furnAll': act(() => { S.m.rooms.forEach(r => { if (G.FURN[r.name]) { r.showFurn = true; r.fv = r.fv >= 0 ? r.fv : 0; } }); }); break;
    case 'selRoom': select('room', t.dataset.v); break;
    case 'roomPrev': placeInterior(S.roomIdx - 1); renderV3Extra(); render3D(false); break;
    case 'roomNext': placeInterior(S.roomIdx + 1); renderV3Extra(); render3D(false); break;
    case 'stepF': case 'stepB': { const c = view3.cam, yr = c.yaw * Math.PI / 180, sg = a === 'stepF' ? 1 : -1, d = D(); const nx = c.ex + Math.sin(yr) * 0.6 * sg, nz = c.ez - Math.cos(yr) * 0.6 * sg; if (d.at(nx, nz) || d.cellAt(nx, nz) === -2) { c.ex = nx; c.ez = nz; render3D(false); } else toast('Hay un muro'); break; }
    case 'roofTog': view3.roofOn = !view3.roofOn; renderV3Extra(); render3D(false); break;
    default: if (window.extraAct) window.extraAct(a, t, k);
  }
});
document.addEventListener('change', e => { const t = e.target; if (t.dataset && t.dataset.a === 'in') { const v = numIn(t); if (v === null) { renderPanel(); return; } let vv = v; applyKey(t.dataset.k, vv); } });
document.addEventListener('keydown', e => { if (e.target.dataset && e.target.dataset.a === 'in' && e.key === 'Enter') e.target.blur(); });

/* barra de herramientas y vistas */
$('#tools').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; const g = GROUPS.find(q => q[0] === b.dataset.g); if (g[2].includes(S.tool)) { setTool('sel'); return; } S.lastT = S.lastT || {}; setTool(S.lastT[g[0]] || g[2][0]); });
function setView(v) {
  if (S.focus) exitFocus(true);
  S.view = v; $$('#views button').forEach(b => b.classList.toggle('on', b.dataset.view === v)); $$('.view').forEach(x => x.classList.toggle('on', x.id === 'v-' + v));
  $('#tools').style.display = v === 'plan' ? '' : 'none'; renderPanel();
  requestAnimationFrame(() => { if (v === 'plan') { if (S.fitPending) { fitPlan(); S.fitPending = false; } renderPlan(); } if (v === 'elev') { S.elevV.fit = true; renderElev(); } if (v === '3d') { if (!view3.name) { set3Preset(S.v3name); } else { renderV3Extra(); render3D(false); } } if (v === 'exp') renderExp(); });
}
$('#views').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) setView(b.dataset.view); });
$('#bUndo').onclick = undo; $('#bRedo').onclick = redo;
$('#fDone').onclick = () => exitFocus(); $('#fIn').onclick = () => zoomBy(1.3); $('#fOut').onclick = () => zoomBy(1 / 1.3); $('#fFit').onclick = () => { if (S.focus) return; fitPlan(); renderPlan(); };
$('#fHand').onclick = () => { S.hand = !S.hand; $('#fHand').classList.toggle('on', S.hand);  };
$('#projName').addEventListener('change', e => { S.m.info.name = e.target.value.slice(0, 40); save(); });
// elevación
$('#elevSides').innerHTML = Object.entries(Draw.SIDES).map(([k, n]) => `<button data-side="${k}" class="${k === 'S' ? 'on' : ''}">${{ S: 'Frente', N: 'Atrás', E: 'Der.', W: 'Izq.' }[k]}</button>`).join('');
$('#elevSides').addEventListener('click', e => { const b = e.target.closest('[data-side]'); if (!b) return; S.elevSide = b.dataset.side; $$('#elevSides button').forEach(x => x.classList.toggle('on', x === b)); S.elevV.fit = true; renderElev(); });
S.elevFence = false; $('#elevFence').addEventListener('change', e => { S.elevFence = e.target.checked; renderElev(); });
// 3D
$('#v3presets').innerHTML = [['calle', 'Calle'], ['aerea', 'Aérea'], ['planta', 'Planta 3D'], ['interior', 'Interior']].map(([k, n]) => `<button data-p="${k}" class="${k === 'calle' ? 'on' : ''}">${n}</button>`).join('');
$('#v3presets').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; $$('#v3presets button').forEach(x => x.classList.toggle('on', x === b)); set3Preset(b.dataset.p); });
$('#sunRange').addEventListener('input', e => { S.m.sun = +e.target.value; render3D(true); clearTimeout(r3t); r3t = setTimeout(() => render3D(false), 150); });
$('#sunAuto').onclick = () => { S.m.sun = 'auto'; render3D(false); };

/* menú */
function modal(html, bind) { const m = $('#modal'), b = $('#modalBox'); b.innerHTML = html; m.hidden = false; m.onclick = e => { if (e.target === m) closeModal(); }; if (bind) bind(b); }
function closeModal() { $('#modal').hidden = true; }
$('#bMenu').onclick = () => {
  const i = S.m.info;
  modal(`<h3>Proyecto</h3>
  <div class="row"><label>Cliente</label><input type="text" class="grow" id="iCli" value="${esc(i.client)}"></div>
  <div class="row"><label>Arquitecto</label><input type="text" class="grow" id="iArq" value="${esc(i.arch)}"></div>
  <div class="row"><label>Ubicación</label><input type="text" class="grow" id="iCity" value="${esc(i.city)}"></div>
  <div class="row"><label>Fecha</label><input type="text" class="grow" id="iDate" value="${esc(i.date)}"></div>
  <div class="grid2" style="margin-top:8px"><button class="btn" id="mSave">Guardar datos</button><button class="btn sec" id="mEx">Cargar casa ejemplo</button><button class="btn sec" id="mNew">Proyecto nuevo</button><button class="btn sec" id="mHelp">Ayuda</button><button class="btn" id="mShare">Compartir proyecto</button><button class="btn sec" id="mTer">Terreno y calles</button><button class="btn sec" id="mProj">Mis proyectos</button></div>`, b => {
    $('#mSave').onclick = () => { act(() => { i.client = $('#iCli').value; i.arch = $('#iArq').value; i.city = $('#iCity').value; i.date = $('#iDate').value; }); closeModal();  };
    $('#mEx').onclick = () => { snap(); S.m = G.example(); S.sel = null; S.fitPending = true; changed(); fitPlan(); renderPlan(); $('#projName').value = S.m.info.name; closeModal(); };
    $('#mNew').onclick = () => setupModal('new');
    $('#mShare').onclick = () => { closeModal(); shareProject(); };
    $('#mTer').onclick = () => setupModal('edit');
    $('#mProj').onclick = () => { closeModal(); showHome(); };
    $('#mHelp').onclick = helpModal;
  });
};

function setupModal(mode) {
  const edit = mode === 'edit', tb = G.terrainBounds(S.m), sg = (s, d) => edit && S.m.sgap && S.m.sgap[s] != null ? S.m.sgap[s] : (edit ? S.m.perim.acera : d), sts = new Set(edit ? (S.m.streets || []) : ['S', 'E']);
  const st = { sw: edit ? +(tb.x1 - tb.x0).toFixed(2) : 19.98, sd: edit ? +(tb.y1 - tb.y0).toFixed(2) : 25.01, gS: sg('S', 2), gE: sg('E', 2), gN: sg('N', 2), gW: sg('W', 2) }; let name = 'Mi casa';
  const nm = { S: 'Sur', N: 'Norte', E: 'Este', W: 'Oeste' }, lim = { sw: [4, 80], sd: [4, 120], gS: [1, 10], gE: [1, 10], gN: [1, 10], gW: [1, 10] };
  const draw = () => modal(`<h3>${edit ? 'Terreno y calles' : 'Proyecto nuevo'}</h3>
  ${edit ? '' : `<div class="row"><label>Nombre</label><input type="text" class="grow" id="sname" value="${esc(name)}"></div>`}
  <div class="row"><label>Ancho terreno</label>${H.step('sw', st.sw, 4, 80, 0.5, 'm')}</div>
  <div class="row"><label>Fondo terreno</label>${H.step('sd', st.sd, 4, 120, 0.5, 'm')}</div>
  <div class="row"><label>Calles</label><div class="chips">${G.SIDES4.map(s => `<button class="chip ${sts.has(s) ? 'on' : ''}" data-s="${s}">${nm[s]}</button>`).join('')}</div></div>
  ${G.SIDES4.filter(s => sts.has(s)).map(s => `<div class="row"><label>Separación ${nm[s]}</label>${H.step('g' + s, st['g' + s], 0, 10, 0.5, 'm')}</div>`).join('')}
  <div class="grid2" style="margin-top:8px"><button class="btn" id="sgo">${edit ? 'Aplicar' : 'Empezar'}</button><button class="btn sec" id="sno">Cancelar</button></div>`, bx => {
    const sn = () => { const e = $('#sname'); if (e) name = e.value; }, setK = (k, v) => { st[k] = +G.clamp(v, lim[k][0], lim[k][1]).toFixed(2); };
    bx.querySelectorAll('[data-s]').forEach(c => c.onclick = () => { sn(); const s = c.dataset.s; sts.has(s) ? sts.delete(s) : sts.add(s); draw(); });
    bx.querySelectorAll('[data-a="step"]').forEach(btn => btn.onclick = ev => { ev.stopPropagation(); sn(); setK(btn.dataset.k, st[btn.dataset.k] + +btn.dataset.d); draw(); });
    bx.querySelectorAll('input[data-k]').forEach(inp => inp.onchange = () => { sn(); const v = parseFloat(String(inp.value).replace(',', '.')); if (!isNaN(v)) setK(inp.dataset.k, v); draw(); });
    const go = $('#sgo'); if (go) go.onclick = () => {
      sn(); const W = st.sw, Dp = st.sd, gaps = {}; G.SIDES4.forEach(s => { if (sts.has(s)) gaps[s] = st['g' + s]; });
      if (edit) { act(() => { const m = S.m; m.terrain.pts = [[tb.x0, tb.y0], [tb.x0 + W, tb.y0], [tb.x0 + W, tb.y0 + Dp], [tb.x0, tb.y0 + Dp]]; m.streets = G.SIDES4.filter(s => sts.has(s)); m.sgap = gaps; if (!m.streets.includes(m.perim.gateSide)) m.perim.gateSide = m.streets[0] || 'S'; centerGate(m); }); closeModal(); fitPlan(); renderPlan(); return; }
      const n = G.empty(); n.info.name = (name || 'Mi casa').slice(0, 40); n.terrain.pts = [[0, 0], [W, 0], [W, Dp], [0, Dp]]; n.streets = G.SIDES4.filter(s => sts.has(s)); n.sgap = gaps; n.perim.gateSide = n.streets[0] || 'S'; centerGate(n);
      S.m = n; S.pid = newId(); S.undo = []; S.redo = []; S.sel = null; S.focus = null; document.body.classList.remove('focus'); $('#projName').value = n.info.name; closeModal(); hideHome(); setView('plan'); setTool('muro'); fitPlan(); renderPlan(); changed(); save();
    };
    const no = $('#sno'); if (no) no.onclick = closeModal;
  });
  draw();
}
/* ---- inicio: mis proyectos ---- */
function hideHome() { const h = $('#home'); if (h) h.hidden = true; }
function openProject(id) { const m = loadP(id); if (!m) return; S.m = m; S.pid = id; S.undo = []; S.redo = []; S.sel = null; S.focus = null; document.body.classList.remove('focus'); $('#projName').value = m.info.name; hideHome(); setView('plan'); setTool('sel'); fitPlan(); renderAll(); updateUndoBtns(); }
function showHome() {
  save(); let h = $('#home'); if (!h) { h = document.createElement('div'); h.id = 'home'; document.body.appendChild(h); h.addEventListener('click', ev => { const t = ev.target.closest('[data-h]'); if (!t) return; const a = t.dataset.h, id = t.dataset.id;
    if (a === 'new') setupModal('new');
    else if (a === 'imp') pickFile('json', '.json,application/json');
    else if (a === 'open') openProject(id);
    else if (a === 'ex') { S.m = G.example(); S.pid = newId(); S.undo = []; S.redo = []; $('#projName').value = S.m.info.name; save(); openProject(S.pid); }
    else if (a === 'del') { ev.stopPropagation(); if (!t.dataset.arm) { t.dataset.arm = 1; t.textContent = '¿Eliminar?'; t.classList.add('arm'); return; } try { localStorage.removeItem(LSP + id); localStorage.setItem(LSI, JSON.stringify(idxGet().filter(q => q.id !== id))); } catch (e) { } if (S.pid === id) S.pid = null; showHome(); }
  }); }
  const ix = idxGet();
  h.innerHTML = `<div class="hbox"><div class="hhead"><span class="logo">${LOGO}</span><h2>Easy Plan</h2></div><button class="btn big" data-h="new">+ Nuevo proyecto</button><h4 style="margin:14px 0 6px">Mis proyectos</h4><div class="hlist">${ix.length ? ix.map(p => `<div class="hcard" data-h="open" data-id="${p.id}"><div><b>${esc(p.name)}</b><small>${p.a} m² · ${new Date(p.t).toLocaleDateString('es')}</small></div><button class="hdel" data-h="del" data-id="${p.id}" aria-label="Eliminar">🗑</button></div>`).join('') : '<p class="tip">Aún no tienes proyectos.</p>'}</div><div class="grid2" style="margin-top:12px"><button class="btn sec" data-h="imp">Abrir proyecto recibido</button><button class="btn sec" data-h="ex">Ver casa ejemplo</button></div></div>`;
  h.hidden = false;
}
const LOGO = '<svg viewBox="0 0 100 100"><path fill="#fff" d="M50 16l32 18-32 18-32-18z"/><path fill="#fff" fill-opacity=".62" d="M18 40l32 18v26L18 66z"/><path fill="#fff" fill-opacity=".38" d="M82 40L50 58v26l32-18z"/></svg>';
document.querySelectorAll('.logo').forEach(l => { l.innerHTML = LOGO; });
$('.logo').onclick = showHome; $('.logo').style.cursor = 'pointer';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function helpModal() {
  modal(`<h3>Cómo se usa</h3><button class="btn" id="ok" style="width:100%">Entendido</button>`, () => { $('#ok').onclick = closeModal; });
}

function renderFloat() {
  let f = $('#float'); if (!f) { f = document.createElement('div'); f.id = 'float'; $('#v-plan').appendChild(f); }
  if (S.tool !== 'amb' || S.view !== 'plan' || S.focus) { f.hidden = true; return; }
  f.hidden = false;
  f.innerHTML = `<div class="fhead"><b>Nuevo ambiente</b><button class="ib2" data-a="fclose" aria-label="Cerrar">✕</button></div>
  <div class="chips" style="margin-bottom:6px">${[['Dormitorio', 3, 3.5], ['Baño', 1.6, 2.4], ['Cocina', 3, 3], ['Sala', 4, 4], ['Garaje', 3, 5.5]].map(([n, w, hh]) => `<button class="chip ${S.defs.rname === n ? 'on' : ''}" data-a="tpl" data-v="${w},${hh},${n}">${n}</button>`).join('')}</div>
  ${H.row('Ancho', H.step('defs.rw', S.defs.rw || 3, 1, 15, 0.1, 'm'))}${H.row('Largo', H.step('defs.rh', S.defs.rh || 3, 1, 15, 0.1, 'm'))}${H.row('Muro', H.seg('defs.wallType', [['ext', 'Ext 0.15'], ['int', 'Int 0.12']], S.defs.wallType === 'int' ? 'int' : 'ext'))}
  <div class="row" style="margin:0">${H.btn('mkroom', 'Crear ambiente', '', 'style="flex:1"')}</div>`;
}
