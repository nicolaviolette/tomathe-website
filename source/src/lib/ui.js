import katex from 'katex';
import { parse, compile, ParseError } from './parse.js';

/* ---------- DOM ---------- */
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) sk.startsWith('--') ? el.style.setProperty(sk, sv) : (el.style[sk] = sv); }
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
export const svgNS = 'http://www.w3.org/2000/svg';
export function s(tag, attrs, ...kids) {
  const el = document.createElementNS(svgNS, tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) { if (v != null) el.setAttribute(k, v); }
  for (const c of kids.flat(Infinity)) { if (c == null) continue; el.append(c instanceof Node ? c : document.createTextNode(String(c))); }
  return el;
}

/* ---------- TeX ---------- */
export function tex(src, display = false) {
  try { return katex.renderToString(String(src), { throwOnError: false, displayMode: display, strict: false }); }
  catch { return src; }
}
export const T = (src, display = false) => h('span', { class: display ? 'tex-d' : 'tex', html: tex(src, display) });

/* ---------- Zahlen ---------- */
export function round(x, d = 10) { if (!isFinite(x)) return x; const f = 10 ** d; return Math.round(x * f) / f; }
export function fmt(x, d = 4) {
  if (x === undefined || x === null || Number.isNaN(x)) return '–';
  if (x === Infinity) return '∞'; if (x === -Infinity) return '−∞';
  if (Math.abs(x) < 1e-12) return '0';
  const ax = Math.abs(x);
  if (ax >= 1e12 || ax < 1e-6) {
    const e = Math.floor(Math.log10(ax)); const m = round(x / 10 ** e, d);
    return `${String(m).replace('.', ',')}·10^${e}`;
  }
  let r = round(x, d);
  if (Object.is(r, -0)) r = 0;
  let str = String(r);
  if (str.includes('e')) str = r.toFixed(d).replace(/0+$/, '').replace(/\.$/, '');
  return str.replace('-', '−').replace('.', ',');
}
// for TeX
export function fmtT(x, d = 4) {
  if (x === Infinity) return '\\infty'; if (x === -Infinity) return '-\\infty';
  if (Number.isNaN(x) || x == null) return '\\text{–}';
  const ax = Math.abs(x);
  if (ax !== 0 && (ax >= 1e12 || ax < 1e-6) && ax > 1e-12) {
    const e = Math.floor(Math.log10(ax)); const m = round(x / 10 ** e, d);
    return `${String(m).replace('.', '{,}')}\\cdot 10^{${e}}`;
  }
  return fmt(x, d).replace('−', '-').replace(',', '{,}');
}
// signed term for TeX sums: "+ 3" / "- 3"
export const sgn = (x, d = 4) => (x < 0 ? '-' : '+') + fmtT(Math.abs(x), d);
// "(-3)" when negative
export const par = (x, d = 4) => (x < 0 ? `(${fmtT(x, d)})` : fmtT(x, d));
export const approx = (x, d = 4) => (Math.abs(round(x, d) - x) > 1e-12 ? '\\approx' : '=');

export function num(str) {
  if (str == null) return NaN;
  str = String(str).trim();
  if (!str) return NaN;
  try { const v = compile(parse(str))({}); return typeof v === 'number' ? v : NaN; }
  catch { return NaN; }
}

export function parseList(str) {
  return String(str).split(/[;\s]+|,(?=\s)|,(?!\d)/).map(t => t.trim()).filter(Boolean).map(num).filter(v => !Number.isNaN(v));
}

/* ---------- Seitengerüst ---------- */
export function frame(root, { title, intro, cat, color }) {
  root.innerHTML = '';
  const out = {};
  const head = h('header', { class: 'tool-head', style: color ? { '--cat': color } : null },
    h('a', { href: '#/', class: 'back' }, '← Alle Rechner'),
    h('div', { class: 'crumb' }, cat || ''),
    h('h1', null, title),
    intro ? h('p', { class: 'lead', html: intro }) : null);
  out.left = h('div', { class: 'col-left' });
  out.right = h('div', { class: 'col-right' });
  out.inp = panel('Eingabe', 'inp');
  out.res = panel('Ergebnis', 'res');
  out.viz = panel('Veranschaulichung', 'viz');
  out.steps = panel('Rechenweg', 'steps');
  out.info = panel('Wissen', 'info');
  out.left.append(out.inp, out.res);
  out.right.append(out.viz);
  const grid = h('div', { class: 'tool-grid' }, out.left, out.right);
  root.append(head, grid, out.steps, out.info);
  return out;
}
export function panel(title, cls) {
  const body = h('div', { class: 'panel-body' });
  const p = h('section', { class: `panel ${cls || ''}` }, h('h2', null, title), body);
  p.body = body;
  p.set = (...c) => { body.innerHTML = ''; body.append(...c.flat().filter(Boolean)); p.hidden = false; };
  p.hide = () => { p.hidden = true; };
  return p;
}

/* ---------- Formulare ---------- */
let uid = 0;
export function form(parent, defs, onChange) {
  const els = {}, rows = {}, api = {};
  const box = h('div', { class: 'form' });
  const fire = () => onChange && onChange(api.get());
  for (const d of defs) {
    if (d.type === 'heading') { box.append(h('div', { class: 'form-heading' }, d.label)); continue; }
    if (d.type === 'note') { box.append(h('div', { class: 'form-note', html: d.label })); continue; }
    const id = 'f' + (++uid);
    let el;
    const lab = d.label != null ? h('label', { for: id, class: 'lbl', html: d.tex ? tex(d.label) : d.label }) : null;
    if (d.type === 'select') {
      el = h('select', { id }, d.options.map(o => h('option', { value: o.v ?? o }, o.l ?? o)));
      el.value = d.value ?? (d.options[0].v ?? d.options[0]);
      el.addEventListener('change', fire);
    } else if (d.type === 'seg') {
      el = h('div', { class: 'seg', role: 'radiogroup' });
      el.value = d.value ?? d.options[0].v;
      const btns = d.options.map(o => h('button', {
        type: 'button', class: o.v === el.value ? 'on' : '', html: o.tex ? tex(o.l) : o.l,
        onclick: e => { el.value = o.v; btns.forEach(b => b.classList.toggle('on', b === e.currentTarget)); fire(); }
      }));
      el.append(...btns);
      el.setValue = v => { el.value = v; btns.forEach((b, i) => b.classList.toggle('on', d.options[i].v === v)); };
    } else if (d.type === 'range') {
      el = h('input', { id, type: 'range', min: d.min, max: d.max, step: d.step ?? 1, value: d.value });
      const show = h('output', { class: 'range-val' }, fmt(+d.value));
      el.addEventListener('input', () => { show.textContent = fmt(+el.value); fire(); });
      el._show = show;
    } else if (d.type === 'check') {
      el = h('input', { id, type: 'checkbox' }); el.checked = !!d.value;
      el.addEventListener('change', fire);
    } else if (d.type === 'area') {
      el = h('textarea', { id, rows: d.rows || 4, spellcheck: 'false' }); el.value = d.value ?? '';
      el.addEventListener('input', fire);
    } else {
      el = h('input', { id, type: 'text', autocomplete: 'off', spellcheck: 'false', placeholder: d.ph || '', inputmode: d.type === 'text' ? null : 'text' });
      el.value = d.value ?? '';
      el.addEventListener('input', fire);
      if (d.width) el.style.maxWidth = d.width;
    }
    els[d.k] = el;
    const ctl = h('div', { class: 'ctl' }, el, d.type === 'range' ? el._show : null, d.unit ? h('span', { class: 'unit', html: d.unitTex ? tex(d.unit) : d.unit }) : null);
    const row = h('div', { class: `row ${d.type === 'check' ? 'row-check' : ''} ${d.wide || d.type === 'seg' || d.type === 'area' ? 'wide' : ''}` }, lab, ctl, d.hint ? h('div', { class: 'hint', html: d.hint }) : null);
    rows[d.k] = row;
    box.append(row);
  }
  parent.append(box);
  api.els = els; api.rows = rows;
  api.get = () => {
    const v = {};
    for (const d of defs) {
      if (!d.k) continue;
      const el = els[d.k];
      if (d.type === 'select' || d.type === 'seg' || d.type === 'text' || d.type === 'area') v[d.k] = el.value;
      else if (d.type === 'check') v[d.k] = el.checked;
      else if (d.type === 'range') v[d.k] = +el.value;
      else {
        const x = num(el.value); v[d.k] = x;
        el.classList.toggle('bad', el.value.trim() !== '' && Number.isNaN(x));
      }
    }
    return v;
  };
  api.raw = k => els[k].value;
  api.set = (k, val) => { const el = els[k]; if (el.setValue) el.setValue(val); else if (el.type === 'checkbox') el.checked = val; else { el.value = val; if (el._show) el._show.textContent = fmt(+val); } };
  api.show = (k, on) => { if (rows[k]) rows[k].hidden = !on; };
  api.fire = fire;
  api.box = box;
  return api;
}

/* ---------- Ausgabe-Bausteine ---------- */
export function kv(items) {
  return h('dl', { class: 'kv' }, items.filter(Boolean).map(it => [
    h('dt', { html: it.ltex ? tex(it.l) : it.l }),
    h('dd', { class: it.hi ? 'hi' : '', html: it.tex != null ? tex(it.tex) : (it.html ?? '') }, it.v != null ? String(it.v) : null),
  ]));
}
export function big(src, label) {
  return h('div', { class: 'big' }, label ? h('div', { class: 'big-l' }, label) : null, h('div', { class: 'big-v', html: tex(src, true) }));
}
export function note(text, kind = '') { return h('div', { class: `note ${kind}`, html: text }); }
export function err(text) { return note(text, 'err'); }
export function stepList(items) {
  return h('ol', { class: 'stepl' }, items.filter(Boolean).map(it => h('li', null,
    it.t ? h('div', { class: 'st-t', html: it.t }) : null,
    ...(Array.isArray(it.m) ? it.m : it.m ? [it.m] : []).map(m => h('div', { class: 'st-m', html: tex(m, true) })))));
}
export function theory(cards) {
  return h('div', { class: 'cards' }, cards.map(c => h('div', { class: 'tcard' },
    h('h3', null, c.title),
    c.text ? h('p', { html: c.text }) : null,
    ...(c.f || []).map(m => h('div', { class: 'st-m', html: tex(m, true) })),
    c.after ? h('p', { html: c.after }) : null)));
}
export function table(head, rows, cls = '') {
  return h('div', { class: 'tablewrap' }, h('table', { class: `tbl ${cls}` },
    head ? h('thead', null, h('tr', null, head.map(c => h('th', { html: c })))) : null,
    h('tbody', null, rows.map(r => h('tr', null, r.map(c => h('td', { html: c })))))));
}
export const t = tex; // alias
export function btn(label, onclick, cls = '') { return h('button', { type: 'button', class: `btn ${cls}`, onclick }, label); }

/* ---------- Farben ---------- */
export const C = {
  red: '#d9462b', green: '#3f7d2c', blue: '#2f6fb3', purple: '#8a4fbf', amber: '#d18b12', teal: '#14857a', pink: '#c2417f', gray: '#7a8075', ink: '#1f2a1c',
};
export const PAL = [C.red, C.blue, C.green, C.purple, C.amber, C.teal, C.pink];
export function alpha(hex, a) {
  const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

export { ParseError };
