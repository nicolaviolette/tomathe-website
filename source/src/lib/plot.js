// Interaktiver 2D-Funktionsplotter (Canvas)
import { h, fmt, alpha } from './ui.js';
import { tc, tcol, onTheme } from './theme.js';

export function niceStep(raw) {
  const p = 10 ** Math.floor(Math.log10(raw)); const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}

export class Plot {
  constructor(parent, opt = {}) {
    this.o = Object.assign({ height: 400, xmin: -6, xmax: 6, ymin: -4, ymax: 4, equal: false, xlabel: 'x', ylabel: 'y', grid: true, axes: true, xTicks: true, yTicks: true, piTicks: false, pan: true }, opt);
    this.canvas = h('canvas', { class: 'plot-canvas' });
    this.tip = h('div', { class: 'plot-tip' });
    const zb = (txt, title, f) => h('button', { type: 'button', title, 'aria-label': title, onclick: f }, txt);
    this.bar = h('div', { class: 'plot-bar' },
      zb('+', 'Hineinzoomen', () => this.zoom(0.7)), zb('−', 'Herauszoomen', () => this.zoom(1 / 0.7)), zb('⟲', 'Ansicht zurücksetzen', () => this.reset()));
    this.wrap = h('div', { class: 'plot' }, this.canvas, this.tip, this.o.pan ? this.bar : null);
    parent.append(this.wrap);
    this.layers = [];
    this.setView(this.o, true);
    this.ctx = this.canvas.getContext('2d');
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this.wrap);
    onTheme(this.wrap, () => this.draw());
    this._events();
    this.resize();
  }
  setView({ xmin, xmax, ymin, ymax }, home = true) {
    this.v = { xmin, xmax, ymin, ymax };
    if (home) this.home = { ...this.v };
    this._fixAspect(); if (this.W) this.draw();
  }
  reset() { this.v = { ...this.home }; this._fixAspect(); this.draw(); }
  zoom(f, cx, cy) {
    const v = this.v; cx ??= (v.xmin + v.xmax) / 2; cy ??= (v.ymin + v.ymax) / 2;
    this.v = { xmin: cx + (v.xmin - cx) * f, xmax: cx + (v.xmax - cx) * f, ymin: cy + (v.ymin - cy) * f, ymax: cy + (v.ymax - cy) * f };
    this.draw();
  }
  _fixAspect() {
    if (!this.o.equal || !this.W) return;
    const v = this.v; const xr = v.xmax - v.xmin, yr = v.ymax - v.ymin;
    const want = xr * this.H / this.W;
    if (want >= yr) { const c = (v.ymin + v.ymax) / 2; v.ymin = c - want / 2; v.ymax = c + want / 2; }
    else { const wx = yr * this.W / this.H; const c = (v.xmin + v.xmax) / 2; v.xmin = c - wx / 2; v.xmax = c + wx / 2; }
  }
  resize() {
    const W = this.wrap.clientWidth; if (!W) return;
    const H = Math.min(this.o.height, Math.max(260, W * 0.85));
    if (W === this.W && H === this.H) return;
    this.W = W; this.H = H; const dpr = window.devicePixelRatio || 1;
    this.canvas.width = W * dpr; this.canvas.height = H * dpr;
    this.canvas.style.height = H + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._fixAspect(); this.draw();
  }
  X(x) { return (x - this.v.xmin) / (this.v.xmax - this.v.xmin) * this.W; }
  Y(y) { return this.H - (y - this.v.ymin) / (this.v.ymax - this.v.ymin) * this.H; }
  ix(px) { return this.v.xmin + px / this.W * (this.v.xmax - this.v.xmin); }
  iy(py) { return this.v.ymin + (this.H - py) / this.H * (this.v.ymax - this.v.ymin); }
  set(layers) { this.layers = layers.filter(Boolean); this.draw(); }

  _events() {
    const c = this.canvas; let drag = null;
    const pos = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    c.addEventListener('pointerdown', e => {
      const [px, py] = pos(e);
      const hit = [...this.layers].reverse().find(l => l.type === 'point' && l.drag && Math.hypot(this.X(l.x) - px, this.Y(l.y) - py) < 16);
      if (hit) drag = { kind: 'pt', l: hit };
      else if (this.o.pan) drag = { kind: 'pan', px, py, v: { ...this.v } };
      else return;
      c.setPointerCapture(e.pointerId); c.classList.add('grab');
    });
    c.addEventListener('pointermove', e => {
      const [px, py] = pos(e);
      if (drag?.kind === 'pt') { drag.l.drag(this.ix(px), this.iy(py)); return; }
      if (drag?.kind === 'pan') {
        const dx = (px - drag.px) / this.W * (drag.v.xmax - drag.v.xmin), dy = (py - drag.py) / this.H * (drag.v.ymax - drag.v.ymin);
        this.v = { xmin: drag.v.xmin - dx, xmax: drag.v.xmax - dx, ymin: drag.v.ymin + dy, ymax: drag.v.ymax + dy };
        this.draw(); return;
      }
      const overPt = this.layers.some(l => l.type === 'point' && l.drag && Math.hypot(this.X(l.x) - px, this.Y(l.y) - py) < 16);
      c.style.cursor = overPt ? 'grab' : this.o.pan ? 'move' : 'default';
      this.hover = [px, py]; this.draw();
    });
    const end = () => { drag = null; c.classList.remove('grab'); };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    c.addEventListener('pointerleave', () => { if (!drag) { this.hover = null; this.draw(); } });
    c.addEventListener('dblclick', () => this.reset());
    c.addEventListener('wheel', e => {
      if (!this.o.pan || !(e.ctrlKey || e.metaKey)) return;
      e.preventDefault(); const [px, py] = pos(e);
      this.zoom(e.deltaY > 0 ? 1.12 : 1 / 1.12, this.ix(px), this.iy(py));
    }, { passive: false });
  }

  draw() {
    if (!this.W) return;
    const { ctx, W, H } = this; const v = this.v;
    ctx.clearRect(0, 0, W, H);
    const T = tc(); ctx.fillStyle = T.bg; ctx.fillRect(0, 0, W, H);
    const sx = niceStep((v.xmax - v.xmin) / Math.max(4, W / 80));
    const sy = niceStep((v.ymax - v.ymin) / Math.max(3, H / 60));
    const stepX = this.o.piTicks ? Math.PI / 2 * Math.max(1, Math.round(sx / (Math.PI / 2))) : sx;
    if (this.o.grid) {
      ctx.lineWidth = 1;
      // fein
      ctx.strokeStyle = T.g1;
      for (let x = Math.ceil(v.xmin / (stepX / 5)) * stepX / 5; x <= v.xmax; x += stepX / 5) { const X = Math.round(this.X(x)) + 0.5; ctx.beginPath(); ctx.moveTo(X, 0); ctx.lineTo(X, H); ctx.stroke(); }
      for (let y = Math.ceil(v.ymin / (sy / 5)) * sy / 5; y <= v.ymax; y += sy / 5) { const Y = Math.round(this.Y(y)) + 0.5; ctx.beginPath(); ctx.moveTo(0, Y); ctx.lineTo(W, Y); ctx.stroke(); }
      ctx.strokeStyle = T.g2;
      for (let x = Math.ceil(v.xmin / stepX) * stepX; x <= v.xmax; x += stepX) { const X = Math.round(this.X(x)) + 0.5; ctx.beginPath(); ctx.moveTo(X, 0); ctx.lineTo(X, H); ctx.stroke(); }
      for (let y = Math.ceil(v.ymin / sy) * sy; y <= v.ymax; y += sy) { const Y = Math.round(this.Y(y)) + 0.5; ctx.beginPath(); ctx.moveTo(0, Y); ctx.lineTo(W, Y); ctx.stroke(); }
    }
    // Ebenen unter den Achsen
    for (const l of this.layers) if (l.under) this._layer(l);
    if (this.o.axes) this._axes(stepX, sy);
    for (const l of this.layers) if (!l.under) this._layer(l);
    this._hover();
  }
  _axes(sx, sy) {
    const { ctx, W, H } = this;
    const X0 = Math.min(W - 1, Math.max(0, this.X(0))), Y0 = Math.min(H - 1, Math.max(0, this.Y(0)));
    const T = tc(); ctx.strokeStyle = T.axis; ctx.fillStyle = T.axis; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(0, Y0); ctx.lineTo(W - 2, Y0); ctx.moveTo(X0, H); ctx.lineTo(X0, 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W - 1, Y0); ctx.lineTo(W - 10, Y0 - 4.5); ctx.lineTo(W - 10, Y0 + 4.5); ctx.fill();
    ctx.beginPath(); ctx.moveTo(X0, 1); ctx.lineTo(X0 - 4.5, 10); ctx.lineTo(X0 + 4.5, 10); ctx.fill();
    ctx.font = 'italic 600 14px "Cambria Math", Georgia, serif';
    ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText(this.o.xlabel, W - 6, Y0 + 7 > H - 18 ? Y0 - 22 : Y0 + 7);
    ctx.textAlign = 'left'; ctx.fillText(this.o.ylabel, X0 + 8 > W - 30 ? X0 - 28 : X0 + 8, 4);
    ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = T.tick; ctx.lineWidth = 1;
    const v = this.v;
    if (this.o.xTicks) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      const below = Y0 + 20 < H;
      for (let x = Math.ceil(v.xmin / sx) * sx; x <= v.xmax; x += sx) {
        if (Math.abs(x) < sx / 2) continue; const X = this.X(x); if (X > W - 22) continue;
        ctx.beginPath(); ctx.moveTo(X, Y0 - 3); ctx.lineTo(X, Y0 + 3); ctx.stroke();
        const lab = this.o.piTicks ? piLabel(x) : this.o.xFmt ? this.o.xFmt(x) : fmt(x, 6);
        this._label(lab, X, below ? Y0 + 5 : Y0 - 18);
      }
    }
    if (this.o.yTicks) {
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      const left = X0 - 30 > 0;
      for (let y = Math.ceil(v.ymin / sy) * sy; y <= v.ymax; y += sy) {
        if (Math.abs(y) < sy / 2) continue; const Y = this.Y(y); if (Y < 16) continue;
        ctx.beginPath(); ctx.moveTo(X0 - 3, Y); ctx.lineTo(X0 + 3, Y); ctx.stroke();
        ctx.textAlign = left ? 'right' : 'left';
        this._label(this.o.yFmt ? this.o.yFmt(y) : fmt(y, 6), left ? X0 - 6 : X0 + 6, Y);
      }
    }
  }
  _label(txt, x, y) {
    const { ctx } = this; const w = ctx.measureText(txt).width;
    const ox = ctx.textAlign === 'center' ? -w / 2 : ctx.textAlign === 'right' ? -w : 0;
    const oy = ctx.textBaseline === 'middle' ? -7 : 0;
    ctx.save(); ctx.fillStyle = tc().lab; ctx.fillRect(x + ox - 2, y + oy - 1, w + 4, 15); ctx.restore();
    ctx.fillText(txt, x, y);
  }
  _tag(txt, x, y, color, align = 'left') {
    const { ctx } = this; ctx.save();
    ctx.font = '600 13px system-ui, sans-serif'; const w = ctx.measureText(txt).width;
    let bx = align === 'right' ? x - w - 10 : align === 'center' ? x - w / 2 - 5 : x;
    bx = Math.max(2, Math.min(this.W - w - 12, bx)); const by = Math.max(2, Math.min(this.H - 22, y - 10));
    ctx.fillStyle = tc().tag; ctx.strokeStyle = color; ctx.lineWidth = 1;
    roundRect(ctx, bx, by, w + 10, 20, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt, bx + 5, by + 10.5);
    ctx.restore();
  }
  _fnPath(f, a, b) {
    const { ctx, H } = this; const lo = Math.max(this.v.xmin, a ?? -Infinity), hi = Math.min(this.v.xmax, b ?? Infinity);
    if (lo >= hi) return;
    const n = Math.ceil((this.X(hi) - this.X(lo)) * 1.5) + 2; let pen = false, lastY = null;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const x = lo + (hi - lo) * i / n; const y = f(x); const Y = this.Y(y);
      if (!isFinite(y) || Math.abs(Y) > H * 20) { pen = false; lastY = null; continue; }
      if (pen && lastY !== null && Math.abs(Y - lastY) > H * 1.2) pen = false;
      if (pen) ctx.lineTo(this.X(x), Y); else { ctx.moveTo(this.X(x), Y); pen = true; }
      lastY = Y;
    }
    ctx.stroke();
  }
  _layer(l) {
    const { ctx } = this; const col = tcol(l.color || '#d9462b');
    ctx.save();
    ctx.setLineDash(l.dash ? (Array.isArray(l.dash) ? l.dash : [6, 5]) : []);
    switch (l.type) {
      case 'fn': {
        ctx.strokeStyle = col; ctx.lineWidth = l.width || 2.6; ctx.lineJoin = 'round';
        this._fnPath(l.f, l.a, l.b);
        if (l.label) {
          const xs = l.labelX ?? (this.v.xmin + (this.v.xmax - this.v.xmin) * (l.labelPos ?? 0.82));
          const y = l.f(xs);
          if (isFinite(y)) this._tag(l.label, this.X(xs) + 8, this.Y(y) - 16, col);
        }
        break;
      }
      case 'area': {
        const g = l.g || (() => 0);
        const a = Math.max(l.a, this.v.xmin), b = Math.min(l.b, this.v.xmax); if (a >= b) break;
        const pa = this.X(a), pb = this.X(b);
        for (let px = pa; px < pb; px += 1) {
          const x = this.ix(px + 0.5); const y1 = l.f(x), y0 = g(x); if (!isFinite(y1) || !isFinite(y0)) continue;
          const pos = y1 >= y0;
          ctx.fillStyle = alpha(l.negColor && !pos ? tcol(l.negColor) : col, l.alpha ?? 0.28);
          const Y1 = this.Y(y1), Y0 = this.Y(y0); ctx.fillRect(px, Math.min(Y0, Y1), Math.min(1.2, pb - px), Math.abs(Y1 - Y0));
        }
        break;
      }
      case 'point': {
        const X = this.X(l.x), Y = this.Y(l.y); if (!isFinite(X) || !isFinite(Y)) break;
        const r = l.r || (l.drag ? 7 : 5);
        if (l.drag) { ctx.fillStyle = alpha(col, 0.18); ctx.beginPath(); ctx.arc(X, Y, r + 7, 0, 7); ctx.fill(); }
        ctx.beginPath(); ctx.arc(X, Y, r, 0, 7);
        ctx.fillStyle = l.hollow ? tc().bg : col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = l.hollow ? col : tc().bg; ctx.stroke();
        if (l.label) this._tag(l.label, X + (l.labelLeft ? -10 : 10), Y - (l.labelBelow ? -18 : 16), col, l.labelLeft ? 'right' : 'left');
        break;
      }
      case 'seg': case 'line': case 'arrow': {
        let { x1, y1, x2, y2 } = l;
        if (l.type === 'line') { const dx = x2 - x1, dy = y2 - y1; const L = 1e4 * (Math.abs(this.v.xmax - this.v.xmin) + Math.abs(this.v.ymax - this.v.ymin)) / Math.hypot(dx, dy || 1e-9); x1 -= dx * L; y1 -= dy * L; x2 += dx * L; y2 += dy * L; }
        ctx.strokeStyle = col; ctx.lineWidth = l.width || 2; ctx.lineCap = 'round';
        const X1 = this.X(x1), Y1 = this.Y(y1), X2 = this.X(x2), Y2 = this.Y(y2);
        ctx.beginPath(); ctx.moveTo(X1, Y1); ctx.lineTo(X2, Y2); ctx.stroke();
        if (l.type === 'arrow' || l.arrow) { ctx.setLineDash([]); arrowHead(ctx, X1, Y1, X2, Y2, col, l.head || 11); }
        if (l.label) this._tag(l.label, (X1 + X2) / 2 + (l.lx || 6), (Y1 + Y2) / 2 + (l.ly || -14), col);
        break;
      }
      case 'vline': case 'hline': {
        ctx.strokeStyle = col; ctx.lineWidth = l.width || 1.5;
        ctx.beginPath();
        if (l.type === 'vline') { const X = this.X(l.x); ctx.moveTo(X, 0); ctx.lineTo(X, this.H); }
        else { const Y = this.Y(l.y); ctx.moveTo(0, Y); ctx.lineTo(this.W, Y); }
        ctx.stroke();
        if (l.label) l.type === 'vline' ? this._tag(l.label, this.X(l.x) + 6, l.labelBottom ? this.H - 30 : 18, col) : this._tag(l.label, 8, this.Y(l.y) - 14, col);
        break;
      }
      case 'poly': {
        if (!l.pts.length) break;
        ctx.beginPath(); l.pts.forEach(([x, y], i) => (i ? ctx.lineTo(this.X(x), this.Y(y)) : ctx.moveTo(this.X(x), this.Y(y))));
        if (l.closed !== false) ctx.closePath();
        if (l.fill) { ctx.fillStyle = l.fill; ctx.fill(); }
        if (l.stroke !== false) { ctx.strokeStyle = tcol(l.stroke) || col; ctx.lineWidth = l.width || 1.5; ctx.stroke(); }
        break;
      }
      case 'rect': {
        const X = this.X(l.x), Y = this.Y(l.y + l.h), w = this.X(l.x + l.w) - X, hh = this.Y(l.y) - Y;
        if (l.fill) { ctx.fillStyle = l.fill; ctx.fillRect(X, Y, w, hh); }
        if (l.stroke) { ctx.strokeStyle = tcol(l.stroke); ctx.lineWidth = l.width || 1; ctx.strokeRect(X, Y, w, hh); }
        break;
      }
      case 'bars': {
        for (const b of l.data) {
          const w = b.w ?? l.width ?? 0.8; const X = this.X(b.x - w / 2), X2 = this.X(b.x + w / 2), Y = this.Y(Math.max(0, b.h)), Y0 = this.Y(Math.min(0, b.h));
          ctx.fillStyle = tcol(b.color) || col; ctx.fillRect(X, Y, Math.max(1, X2 - X - (l.gap ?? 1)), Y0 - Y);
          if (l.stroke) { ctx.strokeStyle = tcol(l.stroke); ctx.lineWidth = 1; ctx.strokeRect(X + .5, Y + .5, X2 - X - 1, Y0 - Y); }
        }
        break;
      }
      case 'text': {
        ctx.font = l.font || '600 13px system-ui, sans-serif'; ctx.fillStyle = col; ctx.textAlign = l.align || 'center'; ctx.textBaseline = l.baseline || 'middle';
        if (l.tag) this._tag(l.text, this.X(l.x), this.Y(l.y), col, l.align || 'center');
        else ctx.fillText(l.text, this.X(l.x) + (l.dx || 0), this.Y(l.y) + (l.dy || 0));
        break;
      }
      case 'custom': l.draw(ctx, this); break;
    }
    ctx.restore();
  }
  _hover() {
    if (!this.hover) { this.tip.hidden = true; return; }
    const [px, py] = this.hover; const x = this.ix(px);
    const tr = this.layers.filter(l => l.type === 'fn' && l.trace);
    const { ctx } = this;
    let txt = `x = ${fmt(x, 3)}`;
    if (tr.length) {
      ctx.save(); ctx.strokeStyle = tc().hover; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, this.H); ctx.stroke(); ctx.restore();
      for (const l of tr) {
        const y = l.f(x); if (!isFinite(y)) continue;
        ctx.beginPath(); ctx.arc(px, this.Y(y), 4.5, 0, 7); ctx.fillStyle = tcol(l.color || '#d9462b'); ctx.fill(); ctx.strokeStyle = tc().bg; ctx.lineWidth = 2; ctx.stroke();
        txt += `   ${l.name || 'y'} = ${fmt(y, 3)}`;
      }
    } else txt += `   y = ${fmt(this.iy(py), 3)}`;
    this.tip.textContent = txt; this.tip.hidden = false;
  }
}
function piLabel(x) {
  const k = Math.round(x / (Math.PI / 2));
  if (k === 0) return '0';
  if (k % 2 === 0) { const m = k / 2; return (m === 1 ? '' : m === -1 ? '−' : fmt(m)) + 'π'; }
  return (k < 0 ? '−' : '') + (Math.abs(k) === 1 ? '' : Math.abs(k)) + 'π/2';
}
export function roundRect(ctx, x, y, w, hh, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + hh, r); ctx.arcTo(x + w, y + hh, x, y + hh, r); ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export function arrowHead(ctx, x1, y1, x2, y2, col, s = 11) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - s * Math.cos(a - 0.38), y2 - s * Math.sin(a - 0.38)); ctx.lineTo(x2 - s * Math.cos(a + 0.38), y2 - s * Math.sin(a + 0.38)); ctx.closePath(); ctx.fill();
}
// sinnvollen Bildausschnitt für Funktionen bestimmen
export function autoView(fs, xmin = -6, xmax = 6, pts = []) {
  let ys = [];
  for (const f of fs) for (let i = 0; i <= 300; i++) { const y = f(xmin + (xmax - xmin) * i / 300); if (isFinite(y)) ys.push(y); }
  ys.sort((a, b) => a - b);
  let lo, hi;
  if (pts.length) {
    lo = Math.min(...pts.map(p => p[1])); hi = Math.max(...pts.map(p => p[1]));
    const span = Math.max(hi - lo, 2); lo -= span * 0.7; hi += span * 0.7;
  } else if (ys.length) {
    lo = ys[Math.floor(ys.length * 0.08)]; hi = ys[Math.ceil(ys.length * 0.92) - 1];
    const span = Math.max(hi - lo, 1e-6); lo -= span * 0.2; hi += span * 0.2;
  } else return { xmin, xmax, ymin: -5, ymax: 5 };
  lo = Math.min(lo, 0); hi = Math.max(hi, 0);
  if (hi - lo < 1e-6) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.06;
  return { xmin, xmax, ymin: lo - pad, ymax: hi + pad };
}
