// Drehbare 3D-Ansicht für Vektoren, Geraden, Ebenen, Kugeln und Körper
import { h, alpha, fmt } from './ui.js';
import { arrowHead, roundRect } from './plot.js';
import { tc, tcol, onTheme } from './theme.js';

export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  zero: a => Math.hypot(a[0], a[1], a[2]) < 1e-12,
};

export class View3D {
  constructor(parent, opt = {}) {
    this.o = Object.assign({ height: 440, range: 5, az: 0.42, el: 0.38, grid: true }, opt);
    this.az = this.o.az; this.el = this.o.el; this.scaleMul = 1;
    this.canvas = h('canvas', { class: 'plot-canvas v3d' });
    const zb = (txt, title, f) => h('button', { type: 'button', title, 'aria-label': title, onclick: f }, txt);
    this.bar = h('div', { class: 'plot-bar' },
      zb('+', 'Hineinzoomen', () => { this.scaleMul *= 1.25; this.draw(); }),
      zb('−', 'Herauszoomen', () => { this.scaleMul /= 1.25; this.draw(); }),
      zb('⟲', 'Ansicht zurücksetzen', () => { this.az = this.o.az; this.el = this.o.el; this.scaleMul = 1; this.draw(); }));
    this.hint = h('div', { class: 'plot-tip v3d-hint' }, 'Ziehen zum Drehen');
    this.wrap = h('div', { class: 'plot' }, this.canvas, this.bar, this.hint);
    parent.append(this.wrap);
    this.ctx = this.canvas.getContext('2d');
    this.items = [];
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this.wrap);
    onTheme(this.wrap, () => this.draw());
    let drag = null;
    this.canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, this.az, this.el]; this.canvas.setPointerCapture(e.pointerId); this.hint.hidden = true; });
    this.canvas.addEventListener('pointermove', e => {
      if (!drag) return;
      this.az = drag[2] - (e.clientX - drag[0]) * 0.008;
      this.el = Math.max(-1.45, Math.min(1.45, drag[3] + (e.clientY - drag[1]) * 0.008));
      this.draw();
    });
    const end = () => { drag = null; };
    this.canvas.addEventListener('pointerup', end); this.canvas.addEventListener('pointercancel', end);
    this.canvas.addEventListener('wheel', e => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); this.scaleMul *= e.deltaY > 0 ? 0.9 : 1.1; this.draw(); }, { passive: false });
    this.resize();
  }
  resize() {
    const W = this.wrap.clientWidth; if (!W) return;
    const H = Math.min(this.o.height, Math.max(280, W * 0.9));
    if (W === this.W && H === this.H) return;
    this.W = W; this.H = H; const dpr = window.devicePixelRatio || 1;
    this.canvas.width = W * dpr; this.canvas.height = H * dpr; this.canvas.style.height = H + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0); this.draw();
  }
  setRange(r) { this.o.range = r; }
  set(items, range) { this.items = items.filter(Boolean); if (range) this.o.range = range; this.draw(); }
  _basis() {
    const c = [Math.cos(this.el) * Math.cos(this.az), Math.cos(this.el) * Math.sin(this.az), Math.sin(this.el)];
    const F = V.mul(c, -1);
    let R = V.cross(F, [0, 0, 1]); R = V.norm(R);
    const U = V.cross(R, F);
    return { c, R, U };
  }
  P(p) { // -> [sx, sy, depth]
    const b = this.B; const x = V.dot(p, b.R), y = V.dot(p, b.U), d = V.dot(p, b.c);
    const D = this.o.range * 5.5; const k = D / (D - d) * this.scale;
    return [this.W / 2 + x * k, this.H / 2 - y * k, d];
  }
  draw() {
    if (!this.W) return;
    const { ctx, W, H } = this; const L = this.o.range;
    this.B = this._basis(); this.scale = Math.min(W, H) / (2 * L * 1.35) * this.scaleMul;
    const T = tc(); ctx.clearRect(0, 0, W, H); ctx.fillStyle = T.bg; ctx.fillRect(0, 0, W, H);
    const prims = [];
    // Gitter x1x2-Ebene
    if (this.o.grid) {
      const g = Math.ceil(L);
      for (let i = -g; i <= g; i++) {
        prims.push({ k: 'seg', a: [i, -g, 0], b: [i, g, 0], col: T.grid3, w: 1 });
        prims.push({ k: 'seg', a: [-g, i, 0], b: [g, i, 0], col: T.grid3, w: 1 });
      }
    }
    // Achsen
    const ax = [['x₁', [1, 0, 0]], ['x₂', [0, 1, 0]], ['x₃', [0, 0, 1]]];
    for (const [name, e] of ax) {
      prims.push({ k: 'seg', a: V.mul(e, -L), b: V.mul(e, 0), col: T.dash, w: 1.2, dash: [4, 4] });
      prims.push({ k: 'arrow', a: [0, 0, 0], b: V.mul(e, L * 1.08), col: T.axis, w: 1.4, head: 10 });
      prims.push({ k: 'label', p: V.mul(e, L * 1.17), text: name, col: T.axis, axis: true });
      for (let t = 1; t <= Math.floor(L); t++) {
        if (L > 8 && t % 2) continue;
        prims.push({ k: 'tick', p: V.mul(e, t), text: String(t) });
      }
    }
    for (const it of this.items) this._expand(it, prims);
    for (const p of prims) {
      if (p.k === 'poly') p.d = p.pts.reduce((s, q) => s + this.P(q)[2], 0) / p.pts.length;
      else if (p.k === 'seg' || p.k === 'arrow') p.d = (this.P(p.a)[2] + this.P(p.b)[2]) / 2;
      else if (p.k === 'sphere') p.d = this.P(p.c)[2] - p.r * 0.5;
      else p.d = this.P(p.p)[2];
      if (p.k === 'label' || p.k === 'tick') p.d += 1e3; // Beschriftungen immer oben
      if (p.k === 'pt') p.d += 0.05;
    }
    prims.sort((a, b) => a.d - b.d);
    for (const p of prims) this._draw(p);
  }
  _expand(it, out) {
    const col = tcol(it.color || '#d9462b');
    switch (it.type) {
      case 'point': out.push({ k: 'pt', p: it.p, col, label: it.label, r: it.r }); break;
      case 'vector': out.push({ k: 'arrow', a: it.from || [0, 0, 0], b: V.add(it.from || [0, 0, 0], it.v), col, w: it.width || 2.6, label: it.label, dash: it.dash }); break;
      case 'seg': out.push({ k: 'seg', a: it.a, b: it.b, col, w: it.width || 2, dash: it.dash, label: it.label }); break;
      case 'line': {
        const seg = clipLine(it.p, it.d, this.o.range * 1.0);
        if (seg) out.push({ k: 'seg', a: seg[0], b: seg[1], col, w: it.width || 2.4, dash: it.dash, label: it.label, labelAt: 0.85 });
        break;
      }
      case 'plane': {
        const poly = clipPlane(it.n, it.d, this.o.range);
        if (poly.length >= 3) out.push({ k: 'poly', pts: poly, fill: alpha(col, it.alpha ?? 0.22), stroke: alpha(col, 0.75), label: it.label });
        break;
      }
      case 'poly': out.push({ k: 'poly', pts: it.pts, fill: it.fill ?? alpha(col, it.alpha ?? 0.25), stroke: it.stroke ?? col, w: it.width, label: it.label }); break;
      case 'mesh': {
        const light = V.norm([0.4, 0.3, 1]);
        for (const f of it.faces) {
          let n = V.norm(V.cross(V.sub(f[1], f[0]), V.sub(f[2], f[0])));
          const sh = 0.72 + 0.38 * Math.abs(V.dot(n, light));
          out.push({ k: 'poly', pts: f, fill: shade(col, sh, it.alpha ?? 0.85), stroke: it.edges === false ? null : alpha(tc().ink, 0.22), w: 0.8 });
        }
        break;
      }
      case 'sphere': out.push({ k: 'sphere', c: it.c, r: it.r, col }); break;
      case 'circle3': { // Kreis im Raum: Mittelpunkt, Normale, Radius
        const n = V.norm(it.n); let u = Math.abs(n[0]) < 0.9 ? V.norm(V.cross(n, [1, 0, 0])) : V.norm(V.cross(n, [0, 1, 0])); const w = V.cross(n, u);
        const pts = []; for (let i = 0; i < 64; i++) { const t = i / 64 * 2 * Math.PI; pts.push(V.add(it.c, V.add(V.mul(u, it.r * Math.cos(t)), V.mul(w, it.r * Math.sin(t))))); }
        out.push({ k: 'poly', pts, fill: it.fill ? alpha(col, 0.2) : null, stroke: col, w: 2.2 });
        break;
      }
      case 'label': out.push({ k: 'label', p: it.p, text: it.text, col }); break;
    }
  }
  _draw(p) {
    const { ctx } = this; ctx.save();
    switch (p.k) {
      case 'seg': case 'arrow': {
        const [x1, y1] = this.P(p.a), [x2, y2] = this.P(p.b);
        ctx.strokeStyle = p.col; ctx.lineWidth = p.w || 2; ctx.lineCap = 'round'; ctx.setLineDash(p.dash || []);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        if (p.k === 'arrow' && Math.hypot(x2 - x1, y2 - y1) > 4) { ctx.setLineDash([]); arrowHead(ctx, x1, y1, x2, y2, p.col, p.head || 13); }
        if (p.label) { const t = p.labelAt ?? 0.55; this._tag(p.label, x1 + (x2 - x1) * t + 8, y1 + (y2 - y1) * t - 12, p.col); }
        break;
      }
      case 'pt': {
        const [x, y] = this.P(p.p);
        ctx.beginPath(); ctx.arc(x, y, p.r || 5, 0, 7); ctx.fillStyle = p.col; ctx.fill(); ctx.strokeStyle = tc().bg; ctx.lineWidth = 2; ctx.stroke();
        if (p.label) this._tag(p.label, x + 9, y - 14, p.col);
        break;
      }
      case 'poly': {
        ctx.beginPath(); p.pts.forEach((q, i) => { const [x, y] = this.P(q); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath();
        if (p.fill) { ctx.fillStyle = p.fill; ctx.fill(); }
        if (p.stroke) { ctx.strokeStyle = p.stroke; ctx.lineWidth = p.w || 1.5; ctx.stroke(); }
        if (p.label) { const c = p.pts.reduce((s, q) => V.add(s, q), [0, 0, 0]).map(v => v / p.pts.length); const [x, y] = this.P(c); this._tag(p.label, x, y, p.stroke && p.stroke.startsWith('#') ? p.stroke : '#2f6fb3'); }
        break;
      }
      case 'sphere': {
        const [x, y] = this.P(p.c); const [x2, y2] = this.P(V.add(p.c, V.mul(this.B.R, p.r))); const rr = Math.hypot(x2 - x, y2 - y);
        const g = ctx.createRadialGradient(x - rr * 0.35, y - rr * 0.4, rr * 0.1, x, y, rr);
        g.addColorStop(0, alpha(p.col, 0.12)); g.addColorStop(1, alpha(p.col, 0.42));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill();
        ctx.strokeStyle = alpha(p.col, 0.8); ctx.lineWidth = 1.5; ctx.stroke();
        // Äquator + Meridian
        ctx.lineWidth = 1; ctx.strokeStyle = alpha(p.col, 0.45);
        for (const [n] of [[[0, 0, 1]], [[1, 0, 0]], [[0, 1, 0]]]) {
          const u = Math.abs(n[0]) < 0.9 ? V.norm(V.cross(n, [1, 0, 0])) : V.norm(V.cross(n, [0, 1, 0])); const w = V.cross(n, u);
          ctx.beginPath(); for (let i = 0; i <= 64; i++) { const t = i / 64 * 2 * Math.PI; const [a, b] = this.P(V.add(p.c, V.add(V.mul(u, p.r * Math.cos(t)), V.mul(w, p.r * Math.sin(t))))); i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); } ctx.stroke();
        }
        break;
      }
      case 'label': {
        const [x, y] = this.P(p.p);
        ctx.font = p.axis ? 'italic 600 15px "Cambria Math", Georgia, serif' : '600 13px system-ui, sans-serif';
        ctx.fillStyle = p.col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.text, x, y);
        break;
      }
      case 'tick': {
        const [x, y] = this.P(p.p);
        ctx.fillStyle = tc().axis; ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 7); ctx.fill();
        ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = tc().muted; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(p.text, x + 3, y + 2);
        break;
      }
    }
    ctx.restore();
  }
  _tag(txt, x, y, color) {
    const { ctx } = this; ctx.save(); ctx.font = '600 13px system-ui, sans-serif'; const w = ctx.measureText(txt).width;
    const bx = Math.max(2, Math.min(this.W - w - 12, x)), by = Math.max(2, Math.min(this.H - 22, y - 10));
    ctx.fillStyle = tc().tag; ctx.strokeStyle = color; ctx.lineWidth = 1; roundRect(ctx, bx, by, w + 10, 20, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.fillText(txt, bx + 5, by + 10.5); ctx.restore();
  }
}
function shade(hex, k, a) { const n = parseInt(hex.slice(1), 16); const r = Math.round((n >> 16) * k), g = Math.round(((n >> 8) & 255) * k), b = Math.round((n & 255) * k); return `rgba(${r},${g},${b},${a})`; }

// Gerade p + t d auf Würfel [-L,L]^3 zuschneiden
export function clipLine(p, d, L) {
  let t0 = -Infinity, t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-12) { if (Math.abs(p[i]) > L) return null; continue; }
    let a = (-L - p[i]) / d[i], b = (L - p[i]) / d[i]; if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
  }
  if (t0 > t1) return null;
  return [V.add(p, V.mul(d, t0)), V.add(p, V.mul(d, t1))];
}
// Ebene n·x = d mit Würfel schneiden -> Polygon
export function clipPlane(n, d, L) {
  const pts = [];
  const corners = []; for (const x of [-L, L]) for (const y of [-L, L]) for (const z of [-L, L]) corners.push([x, y, z]);
  const edges = [];
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) { const a = corners[i], b = corners[j]; let diff = 0; for (let k = 0; k < 3; k++) if (a[k] !== b[k]) diff++; if (diff === 1) edges.push([a, b]); }
  for (const [a, b] of edges) {
    const fa = V.dot(n, a) - d, fb = V.dot(n, b) - d;
    if (Math.abs(fa) < 1e-12) pts.push(a);
    if (fa * fb < 0) { const t = fa / (fa - fb); pts.push(V.add(a, V.mul(V.sub(b, a), t))); }
  }
  if (pts.length < 3) return [];
  const c = pts.reduce((s, q) => V.add(s, q), [0, 0, 0]).map(v => v / pts.length);
  const nn = V.norm(n); const u = V.norm(V.sub(pts[0], c)); const w = V.cross(nn, u);
  const uniq = []; for (const q of pts) if (!uniq.some(r => V.len(V.sub(r, q)) < 1e-9)) uniq.push(q);
  return uniq.sort((A, B) => { const a = V.sub(A, c), b = V.sub(B, c); return Math.atan2(V.dot(a, w), V.dot(a, u)) - Math.atan2(V.dot(b, w), V.dot(b, u)); });
}
export const vfmt = (v, d = 3) => `(${v.map(x => fmt(x, d)).join(' | ')})`;
