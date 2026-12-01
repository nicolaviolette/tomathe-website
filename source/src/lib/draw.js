// SVG-Bausteine für Veranschaulichungen
import { s, h, C, alpha, fmt } from './ui.js';

export function svg(w, hh, ...kids) {
  return s('svg', { viewBox: `0 0 ${w} ${hh}`, class: 'svgviz', role: 'img', style: `max-width:${Math.round(w * 1.15)}px` }, ...kids);
}
export const txt = (x, y, str, o = {}) => s('text', { x, y, 'text-anchor': o.anchor || 'middle', 'dominant-baseline': o.base || 'middle', fill: o.color || C.ink, 'font-size': o.size || 15, 'font-weight': o.weight || 600, 'font-style': o.italic ? 'italic' : null, class: o.cls }, str);
export const rect = (x, y, w, hh, o = {}) => s('rect', { x, y, width: Math.max(0, w), height: Math.max(0, hh), rx: o.rx ?? 0, fill: o.fill || 'none', stroke: o.stroke || 'none', 'stroke-width': o.sw ?? 1.5, 'stroke-dasharray': o.dash, opacity: o.opacity });
export const line = (x1, y1, x2, y2, o = {}) => s('line', { x1, y1, x2, y2, stroke: o.color || C.ink, 'stroke-width': o.sw ?? 2, 'stroke-dasharray': o.dash, 'stroke-linecap': 'round', 'marker-end': o.arrow ? `url(#arr-${(o.color || C.ink).slice(1)})` : null });
export const circle = (cx, cy, r, o = {}) => s('circle', { cx, cy, r, fill: o.fill || 'none', stroke: o.stroke || 'none', 'stroke-width': o.sw ?? 1.5, 'stroke-dasharray': o.dash });
export const path = (d, o = {}) => s('path', { d, fill: o.fill || 'none', stroke: o.stroke || 'none', 'stroke-width': o.sw ?? 2, 'stroke-dasharray': o.dash, 'stroke-linejoin': 'round', 'marker-end': o.arrow ? `url(#arr-${(o.stroke || C.ink).slice(1)})` : null });
export const poly = (pts, o = {}) => s('polygon', { points: pts.map(p => p.join(',')).join(' '), fill: o.fill || 'none', stroke: o.stroke || 'none', 'stroke-width': o.sw ?? 2, 'stroke-linejoin': 'round', 'stroke-dasharray': o.dash });
export function arrowDefs(colors = [C.ink, C.red, C.blue, C.green, C.purple, C.amber, C.teal, C.gray]) {
  return s('defs', null, colors.map(c => s('marker', { id: `arr-${c.slice(1)}`, viewBox: '0 0 10 10', refX: 8.5, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' },
    s('path', { d: 'M0,0 L10,5 L0,10 z', fill: c }))));
}
// Bruchbalken: Anteil n/d in einem Balken
export function fracBar(x, y, w, hh, n, d, color, o = {}) {
  const g = s('g');
  const whole = Math.max(1, Math.ceil(n / d - 1e-9));
  const bw = w;
  for (let k = 0; k < whole; k++) {
    const yy = y + k * (hh + 8);
    g.append(rect(x, yy, bw, hh, { fill: '#fff', stroke: C.ink, sw: 1.5, rx: 4 }));
    const filled = Math.max(0, Math.min(d, n - k * d));
    const cw = bw / d;
    for (let i = 0; i < d; i++) {
      if (i < filled) g.append(rect(x + i * cw, yy, cw, hh, { fill: alpha(color, 0.75), stroke: 'none' }));
      if (i > 0 && d <= 60) g.append(line(x + i * cw, yy, x + i * cw, yy + hh, { color: alpha(C.ink, 0.45), sw: 1 }));
    }
    g.append(rect(x, yy, bw, hh, { stroke: C.ink, sw: 1.6, rx: 4 }));
  }
  if (o.label) g.append(txt(x - 12, y + hh / 2, o.label, { anchor: 'end', size: 16, color }));
  g.height = whole * (hh + 8) - 8;
  return g;
}
// Tortendiagramm-Bruch
export function fracPie(cx, cy, r, n, d, color) {
  const g = s('g');
  const whole = Math.max(1, Math.ceil(n / d - 1e-9));
  for (let k = 0; k < whole; k++) {
    const x = cx + k * (2 * r + 14);
    g.append(circle(x, cy, r, { fill: '#fff', stroke: C.ink, sw: 1.5 }));
    const filled = Math.max(0, Math.min(d, n - k * d));
    for (let i = 0; i < d; i++) {
      const a0 = -Math.PI / 2 + i / d * 2 * Math.PI, a1 = -Math.PI / 2 + (i + 1) / d * 2 * Math.PI;
      const p0 = [x + r * Math.cos(a0), cy + r * Math.sin(a0)], p1 = [x + r * Math.cos(a1), cy + r * Math.sin(a1)];
      const large = a1 - a0 > Math.PI ? 1 : 0;
      const dd = d === 1 ? `M${x - r},${cy} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0` : `M${x},${cy} L${p0} A${r},${r} 0 ${large} 1 ${p1} Z`;
      g.append(path(dd, { fill: i < filled ? alpha(color, 0.75) : 'none', stroke: d <= 48 ? alpha(C.ink, 0.5) : 'none', sw: 1 }));
    }
    g.append(circle(x, cy, r, { stroke: C.ink, sw: 1.6 }));
  }
  return g;
}
export function wrapSvg(el) { return h('div', { class: 'svgwrap' }, el); }
export { fmt, C, alpha };
