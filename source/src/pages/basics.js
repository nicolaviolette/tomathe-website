import { h, tex, T, fmt, fmtT, num, parseList, form, kv, big, note, err, stepList, theory, table, btn, C, PAL, alpha, round } from '../lib/ui.js';
import { parse, compile, toTeX, poly, polyTeX, niceTeX, vars, numTeX, ParseError } from '../lib/parse.js';
import { Frac, fgcd, flcm } from '../lib/frac.js';
import { Plot } from '../lib/plot.js';
import { svg, txt, rect, line, circle, path, poly as spoly, arrowDefs, fracBar, fracPie, wrapSvg } from '../lib/draw.js';
import { median } from '../lib/stats.js';

/* ================= Taschenrechner ================= */
const OPSYM = { '+': '+', '-': '−', '*': '·', '/': ':', '^': '^' };
const FNSYM = { sqrt: '√', cbrt: '∛', abs: '| |', fact: '!', lg: 'log', ln: 'ln', exp: 'exp', sin: 'sin', cos: 'cos', tan: 'tan', asin: 'sin⁻¹', acos: 'cos⁻¹', atan: 'tan⁻¹' };
function treeSvg(ast, deg) {
  // Layout
  let leafX = 0; const nodes = [], edges = [];
  function lay(n, depth) {
    const kids = n.t === 'op' ? [n.a, n.b] : (n.t === 'neg' || n.t === 'fn') ? [n.a] : [];
    let x;
    const node = { n, depth };
    if (!kids.length) { x = leafX++; }
    else { const xs = kids.map(k => lay(k, depth + 1)); x = xs.reduce((a, b) => a + b.x, 0) / xs.length; xs.forEach(k => edges.push([node, k])); }
    node.x = x; nodes.push(node);
    try { node.val = compile(n, deg)({}); } catch { node.val = NaN; }
    return node;
  }
  lay(ast, 0);
  const maxD = Math.max(...nodes.map(n => n.depth));
  const W = Math.max(320, leafX * 70 + 40), H = (maxD + 1) * 82 + 30;
  const X = x => 20 + (leafX <= 1 ? W / 2 - 20 : (x + 0.5) * (W - 40) / leafX), Y = d => 36 + d * 82;
  const g = svg(W, H);
  for (const [a, b] of edges) g.append(line(X(a.x), Y(a.depth), X(b.x), Y(b.depth), { color: '#c9cfc0', sw: 2 }));
  // Rechenreihenfolge: post-order
  let order = 0; const ord = new Map();
  (function po(nd) { const ch = nodes.filter(k => edges.some(([p, c]) => p === nd && c === k)); ch.sort((a, b) => a.x - b.x).forEach(po); if (ch.length) ord.set(nd, ++order); })(nodes.find(n => n.depth === 0));
  for (const nd of nodes) {
    const x = X(nd.x), y = Y(nd.depth); const n = nd.n;
    if (n.t === 'num' || n.t === 'const') {
      const label = n.t === 'const' ? (n.n === 'pi' ? 'π' : 'e') : fmt(n.v, 6);
      const w = Math.max(38, label.length * 9 + 16);
      g.append(rect(x - w / 2, y - 17, w, 34, { fill: '#fff', stroke: C.blue, sw: 1.8, rx: 9 }), txt(x, y + 1, label, { color: C.blue, size: 15 }));
    } else if (n.t === 'var') {
      g.append(rect(x - 19, y - 17, 38, 34, { fill: '#fff', stroke: C.gray, rx: 9 }), txt(x, y + 1, n.n, { italic: true }));
    } else {
      const lab = n.t === 'op' ? OPSYM[n.op] : n.t === 'neg' ? '−' : FNSYM[n.f] || n.f;
      const col = n.t === 'op' && (n.op === '+' || n.op === '-') ? C.green : n.t === 'op' && n.op === '^' ? C.purple : n.t === 'fn' ? C.amber : C.red;
      g.append(circle(x, y, 21, { fill: '#fff' }), circle(x, y, 21, { fill: alpha(col, 0.12), stroke: col, sw: 2 }), txt(x, y + 1, lab, { color: col, size: lab.length > 2 ? 12 : lab === '·' ? 30 : 19 }));
      g.append(txt(x, y + 33, '= ' + fmt(nd.val, 4), { size: 12, color: '#4b5546', weight: 500 }));
      if (ord.has(nd)) { g.append(circle(x + 19, y - 18, 10, { fill: col }), txt(x + 19, y - 17, String(ord.get(nd)), { color: '#fff', size: 11 })); }
    }
  }
  return { el: g, nodes, ord };
}
const calculator = {
  path: '/calculator', title: 'Taschenrechner', sym: '±', desc: 'Rechnen mit Rechenbaum: sieh, in welcher Reihenfolge gerechnet wird.',
  intro: 'Tippe eine Rechnung ein. Der <b>Rechenbaum</b> zeigt dir, in welcher Reihenfolge der Ausdruck ausgewertet wird – Klammern zuerst, dann Potenzen, dann Punkt- vor Strichrechnung.',
  render(F) {
    const display = h('input', { class: 'calc-in', type: 'text', value: '2 + 3 · (4 − 1)^2', spellcheck: 'false', autocomplete: 'off', 'aria-label': 'Rechnung' });
    const mode = h('div', { class: 'seg' });
    let deg = true;
    const mb = [['DEG', true], ['RAD', false]].map(([l, v]) => h('button', { type: 'button', class: v ? 'on' : '', onclick: e => { deg = v; mb.forEach(b => b.classList.toggle('on', b === e.currentTarget)); upd(); } }, l));
    mode.append(...mb);
    const hist = h('div', { class: 'hist' });
    const ins = s => { const a = display.selectionStart ?? display.value.length, b = display.selectionEnd ?? a; display.value = display.value.slice(0, a) + s + display.value.slice(b); display.focus(); const p = a + s.length - (s.endsWith('()') ? 1 : 0); display.setSelectionRange(p, p); upd(); };
    const keys = [['7'], ['8'], ['9'], [':', '/'], ['(', '('], [')', ')'],
      ['4'], ['5'], ['6'], ['·', '*'], ['x²', '^2'], ['√', 'sqrt()'],
      ['1'], ['2'], ['3'], ['−', '-'], ['xʸ', '^'], ['π', 'π'],
      ['0'], [',', ','], ['⌫', 'BS'], ['+', '+'], ['n!', '!'], ['e', 'e'],
      ['sin', 'sin()'], ['cos', 'cos()'], ['tan', 'tan()'], ['ln', 'ln()'], ['log', 'log()'], ['C', 'CLR']];
    const pad = h('div', { class: 'keypad' }, keys.map(([l, v = l]) => h('button', {
      type: 'button', class: /[0-9,]/.test(l) && l.length === 1 ? 'k-num' : l === 'C' ? 'k-clr' : '', onclick: () => {
        if (v === 'BS') { const a = display.selectionStart; if (a > 0) { display.value = display.value.slice(0, a - 1) + display.value.slice(a); display.setSelectionRange(a - 1, a - 1); } upd(); }
        else if (v === 'CLR') { display.value = ''; upd(); } else ins(v);
      }
    }, l)));
    const eqb = btn('= Merken', () => { const v = upd(); if (v !== null) hist.prepend(h('button', { type: 'button', class: 'hist-i', onclick: e => { display.value = e.currentTarget.dataset.e; upd(); } , 'data-e': display.value }, h('span', { html: tex(toTeX(parse(display.value)) + '=' + fmtT(v, 8)) }))); }, 'primary');
    F.inp.body.append(display, h('div', { class: 'calc-row' }, mode, eqb), pad, h('div', { class: 'form-heading' }, 'Verlauf'), hist);
    display.addEventListener('input', upd);
    display.addEventListener('keydown', e => { if (e.key === 'Enter') eqb.click(); });
    const tree = h('div', { class: 'svgwrap' });
    F.viz.body.append(h('p', { class: 'muted' }, 'Rechenbaum: Jeder Kreis ist eine Rechenoperation. Die Nummern zeigen die Reihenfolge, die Werte das Zwischenergebnis.'), tree);
    function upd() {
      const src = display.value;
      if (!src.trim()) { F.res.set(note('Gib eine Rechnung ein.')); tree.innerHTML = ''; F.steps.hide(); return null; }
      try {
        const ast = parse(src);
        const vs = [...vars(ast)]; if (vs.length) throw new ParseError(`Variable „${vs[0]}“ – im Taschenrechner bitte nur Zahlen`);
        const v = compile(ast, deg)({});
        F.res.set(big(`${toTeX(ast)} ${Math.abs(round(v, 10) - v) > 1e-12 ? '\\approx' : '='} ${fmtT(v, 10)}`),
          Number.isFinite(v) && !Number.isInteger(round(v, 10)) && numTeX(v).includes('frac') ? note('Als Bruch: ' + tex(numTeX(v))) : null);
        const tr = treeSvg(ast, deg); tree.innerHTML = ''; tree.append(tr.el);
        const st = [...tr.ord.entries()].sort((a, b) => a[1] - b[1]).map(([nd]) => ({ m: `${toTeX(nd.n)} = ${fmtT(nd.val, 6)}` }));
        st.length ? F.steps.set(stepList(st)) : F.steps.hide();
        return v;
      } catch (e) { F.res.set(err(e.message || 'Ungültige Eingabe')); tree.innerHTML = ''; F.steps.hide(); return null; }
    }
    upd();
    F.info.set(theory([
      { title: 'Reihenfolge (KlaPoPuStri)', text: '<b>Kla</b>mmern → <b>Po</b>tenzen → <b>Pu</b>nktrechnung (·, :) → <b>Stri</b>chrechnung (+, −). Gleichrangiges wird von links nach rechts gerechnet.' },
      { title: 'Eingabe-Tipps', text: 'Komma oder Punkt als Dezimaltrennzeichen. <code>^</code> für Potenzen, <code>sqrt(…)</code> für Wurzeln, <code>log</code> = Zehnerlogarithmus, <code>ln</code> = natürlicher Logarithmus. Mal-Zeichen darf man weglassen: <code>2π</code>, <code>3(4+1)</code>.' },
      { title: 'Achtung Minus!', f: ['-2^2 = -(2^2) = -4', '(-2)^2 = 4'], text: 'Die Potenz bindet stärker als das Vorzeichen.' },
    ]));
  },
};

/* ================= Einheitenumrechner ================= */
const UNITS = {
  'Länge': { chain: ['mm', 'cm', 'dm', 'm', 'km'], f: [10, 10, 10, 1000] },
  'Fläche': { chain: ['mm²', 'cm²', 'dm²', 'm²', 'a', 'ha', 'km²'], f: [100, 100, 100, 100, 100, 100] },
  'Volumen': { chain: ['mm³', 'cm³', 'dm³', 'm³'], f: [1000, 1000, 1000], alias: { 'cm³': 'ml', 'dm³': 'l' } },
  'Hohlmaße': { chain: ['ml', 'cl', 'dl', 'l', 'hl'], f: [10, 10, 10, 100] },
  'Masse': { chain: ['mg', 'g', 'kg', 't'], f: [1000, 1000, 1000] },
  'Zeit': { chain: ['ms', 's', 'min', 'h', 'd'], f: [1000, 60, 60, 24] },
  'Geschwindigkeit': { chain: ['km/h', 'm/s'], f: [3.6] },
  'Temperatur': { temp: true, chain: ['°C', 'K', '°F'] },
};
const unitConverter = {
  path: '/unit-converter', title: 'Einheitenumrechner', sym: 'm', desc: 'Längen, Flächen, Volumen, Massen, Zeit … mit Umrechnungstreppe.',
  intro: 'Wähle eine Größe und rechne zwischen Einheiten um. Die <b>Umrechnungstreppe</b> zeigt, mit welcher Zahl du bei jedem Schritt malnimmst oder teilst.',
  render(F) {
    const cats = Object.keys(UNITS);
    const fm = form(F.inp.body, [
      { k: 'cat', label: 'Größe', type: 'select', options: cats, value: 'Länge' },
      { k: 'v', label: 'Wert', value: '2,5' },
      { k: 'from', label: 'von', type: 'select', options: UNITS['Länge'].chain, value: 'm' },
      { k: 'to', label: 'nach', type: 'select', options: UNITS['Länge'].chain, value: 'cm' },
    ], upd);
    let lastCat = 'Länge';
    const swap = btn('⇅ Einheiten tauschen', () => { const a = fm.raw('from'); fm.set('from', fm.raw('to')); fm.set('to', a); upd(); });
    F.inp.body.append(swap);
    function upd() {
      const v = fm.get(); const U = UNITS[v.cat];
      if (v.cat !== lastCat) {
        for (const k of ['from', 'to']) { const el = fm.els[k]; el.innerHTML = ''; U.chain.forEach(u => el.append(h('option', { value: u }, u))); }
        fm.set('from', U.chain[U.temp ? 0 : Math.min(1, U.chain.length - 1)]); fm.set('to', U.chain[U.temp ? 1 : 0]); lastCat = v.cat; return upd();
      }
      if (Number.isNaN(v.v)) { F.res.set(err('Bitte eine Zahl eingeben.')); return; }
      if (U.temp) {
        const toC = { '°C': x => x, 'K': x => x - 273.15, '°F': x => (x - 32) * 5 / 9 }[v.from](v.v);
        const r = { '°C': c => c, 'K': c => c + 273.15, '°F': c => c * 9 / 5 + 32 }[v.to](toC);
        F.res.set(big(`${fmtT(v.v)}\\,\\text{${v.from}} = ${fmtT(r)}\\,\\text{${v.to}}`));
        F.steps.set(stepList([
          { t: 'Formeln', m: ['T_K = T_{°C} + 273{,}15', 'T_{°F} = T_{°C}\\cdot 1{,}8 + 32'] },
          { t: 'In °C', m: `${fmtT(toC)}\\,°\\text{C}` },
        ]));
        // Thermometer
        const lo = -40, hi = 120; const g = svg(560, 220, arrowDefs());
        const sc = c => 30 + (c - lo) / (hi - lo) * 500;
        [['°C', c => c, 50], ['K', c => c + 273.15, 110], ['°F', c => c * 1.8 + 32, 170]].forEach(([u, f, y]) => {
          g.append(line(30, y, 530, y, { color: '#9aa392', sw: 2 }), txt(15, y, u, { anchor: 'end', size: 13 }));
          for (let c = lo; c <= hi; c += 20) g.append(line(sc(c), y - 5, sc(c), y + 5, { color: '#9aa392', sw: 1.5 }), txt(sc(c), y + 18, fmt(round(f(c), 2)), { size: 11, weight: 400, color: '#5c6657' }));
        });
        const xc = sc(Math.max(lo, Math.min(hi, toC)));
        g.append(line(xc, 30, xc, 185, { color: C.red, sw: 2.5, dash: '5 4' }), circle(xc, 50, 6, { fill: C.red }), circle(xc, 110, 6, { fill: C.red }), circle(xc, 170, 6, { fill: C.red }));
        g.append(txt(xc, 18, `${fmt(toC, 2)} °C = ${fmt(toC + 273.15, 2)} K = ${fmt(toC * 1.8 + 32, 2)} °F`, { size: 13, color: C.red }));
        F.viz.set(wrapSvg(g), h('p', { class: 'muted' }, 'Alle drei Skalen am gleichen Thermometer.'));
        F.info.set(theory([{ title: 'Temperaturskalen', text: '0 °C = 273,15 K (Gefrierpunkt von Wasser), 100 °C = 373,15 K. Ein Kelvin-Schritt ist genauso groß wie ein Grad Celsius.' }]));
        return;
      }
      const i = U.chain.indexOf(v.from), j = U.chain.indexOf(v.to);
      let factor = 1; const st = [];
      if (i < j) for (let k = i; k < j; k++) { factor /= U.f[k]; st.push(`: ${fmt(U.f[k])}`); }
      else for (let k = i - 1; k >= j; k--) { factor *= U.f[k]; st.push(`· ${fmt(U.f[k])}`); }
      const r = v.v * factor;
      const al = u => U.alias?.[u] ? `\\text{${u}} = \\text{${U.alias[u]}}` : `\\text{${u}}`;
      F.res.set(big(`${fmtT(v.v)}\\,\\text{${v.from}} = ${fmtT(r, 8)}\\,\\text{${v.to}}`),
        U.alias && (U.alias[v.to] || U.alias[v.from]) ? note(`Hinweis: ${tex(al('cm³'))} und ${tex(al('dm³'))}`) : null);
      F.steps.set(stepList([
        { t: i < j ? 'Zur <b>größeren</b> Einheit: Die Maßzahl wird <b>kleiner</b> – also teilen.' : i > j ? 'Zur <b>kleineren</b> Einheit: Die Maßzahl wird <b>größer</b> – also malnehmen.' : 'Gleiche Einheit.' },
        st.length ? { t: 'Schritte entlang der Treppe', m: `${fmtT(v.v)} \\;${st.map(x => x.replace(':', '\\,:\\,').replace('·', '\\cdot')).join('\\;')} = ${fmtT(r, 8)}` } : null,
        { t: 'Umrechnungszahl', m: `1\\,\\text{${v.from}} = ${fmtT(factor, 10)}\\,\\text{${v.to}}` },
      ]));
      // Treppe
      const n = U.chain.length; const W = Math.max(520, n * 96), H = 70 + n * 34 + 40;
      const g = svg(W, H, arrowDefs());
      const bx = k => 20 + k * ((W - 120) / (n - 1)), by = k => H - 50 - k * 34;
      const lo = Math.min(i, j), hi = Math.max(i, j);
      for (let k = 0; k < n; k++) {
        const on = k >= lo && k <= hi; const isEnd = k === i || k === j;
        g.append(rect(bx(k), by(k) - 16, 80, 32, { rx: 8, fill: isEnd ? (k === i ? C.red : C.green) : on ? alpha(C.amber, 0.18) : '#fff', stroke: isEnd ? 'none' : on ? C.amber : '#c9cfc0', sw: 1.5 }));
        g.append(txt(bx(k) + 40, by(k), U.chain[k] + (U.alias?.[U.chain[k]] ? ` (${U.alias[U.chain[k]]})` : ''), { color: isEnd ? '#fff' : C.ink, size: 14 }));
        if (k < n - 1) {
          const x1 = bx(k) + 80, y1 = by(k), x2 = bx(k + 1), y2 = by(k + 1);
          const between = k >= lo && k < hi;
          g.append(path(`M${x1 + 2},${y1} C${x1 + 20},${y1} ${x2 - 20},${y2} ${x2 - 3},${y2}`, { stroke: between ? C.amber : '#c9cfc0', sw: between ? 2.5 : 1.5 }));
          const lt = (between ? (i < j ? ': ' : '· ') : '') + fmt(U.f[k]); const lw = lt.length * 7.5 + 12;
          g.append(rect((x1 + x2) / 2 - lw / 2, (y1 + y2) / 2 - 11, lw, 22, { rx: 11, fill: between ? C.amber : '#f0f2ea' }), txt((x1 + x2) / 2, (y1 + y2) / 2, lt, { size: 12, color: between ? '#fff' : '#7a8075' }));
        }
      }
      g.append(txt(20, 18, 'kleine Einheit → große Einheit: teilen', { anchor: 'start', size: 12, weight: 500, color: '#5c6657' }));
      g.append(txt(20, 36, 'große Einheit → kleine Einheit: malnehmen', { anchor: 'start', size: 12, weight: 500, color: '#5c6657' }));
      F.viz.set(wrapSvg(g));
      F.info.set(theory([
        { title: 'Umrechnungszahlen', text: 'Länge: 10 (mm–cm–dm–m), 1000 (m–km). Fläche: 100, weil 1 cm² = 10 mm · 10 mm. Volumen: 1000, weil 1 cm³ = 10 · 10 · 10 mm³.' },
        { title: 'Merkhilfe', f: ['1\\,\\text{l} = 1\\,\\text{dm}^3', '1\\,\\text{ml} = 1\\,\\text{cm}^3', '1\\,\\tfrac{\\text{m}}{\\text{s}} = 3{,}6\\,\\tfrac{\\text{km}}{\\text{h}}'] },
      ]));
    }
    upd();
  },
};

/* ================= Durchschnitt ================= */
const average = {
  path: '/average', title: 'Durchschnitt', sym: 'x̄', desc: 'Mittelwert, Median, Modalwert und Streuung einer Datenreihe.',
  intro: 'Gib Zahlen ein (getrennt durch Leerzeichen oder Semikolon). Der Mittelwert ist der <b>Schwerpunkt</b>: Hier würde die Zahlengerade im Gleichgewicht liegen.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'data', label: 'Werte', type: 'area', value: '2; 3; 3; 5; 7; 8; 3; 10', rows: 3, wide: true, hint: 'z. B. Noten, Messwerte, Punkte' }], upd);
    const P = new Plot(F.viz.body, { height: 300, ylabel: '', yTicks: false, pan: false });
    const P2 = new Plot(F.viz.body, { height: 200, ylabel: 'Abw.', pan: false });
    F.viz.body.insertBefore(h('p', { class: 'muted' }, 'Punktdiagramm mit Mittelwert (Dreieck = Schwerpunkt) und Median'), P.wrap);
    F.viz.body.insertBefore(h('p', { class: 'muted' }, 'Abweichungen vom Mittelwert – sie heben sich genau auf'), P2.wrap);
    function upd() {
      const xs = parseList(fm.get().data);
      if (!xs.length) { F.res.set(err('Bitte mindestens eine Zahl eingeben.')); return; }
      const n = xs.length, sum = xs.reduce((a, b) => a + b, 0), m = sum / n, so = [...xs].sort((a, b) => a - b), md = median(so);
      const cnt = new Map(); xs.forEach(x => cnt.set(x, (cnt.get(x) || 0) + 1)); const mx = Math.max(...cnt.values());
      const modes = mx > 1 ? [...cnt].filter(([, c]) => c === mx).map(([x]) => x).sort((a, b) => a - b) : [];
      const vari = xs.reduce((s, x) => s + (x - m) ** 2, 0) / n, sd = Math.sqrt(vari);
      const pos = xs.every(x => x > 0);
      const geo = pos ? Math.exp(xs.reduce((s, x) => s + Math.log(x), 0) / n) : NaN, har = pos ? n / xs.reduce((s, x) => s + 1 / x, 0) : NaN;
      F.res.set(big(`\\bar{x} = ${fmtT(m)}`, 'Arithmetisches Mittel'), kv([
        { l: 'Anzahl n', tex: String(n) }, { l: 'Summe', tex: fmtT(sum) },
        { l: 'Median', tex: fmtT(md), hi: true }, { l: 'Modalwert', tex: modes.length ? modes.map(x => fmtT(x)).join(';\\ ') : '\\text{keiner}' },
        { l: 'Minimum / Maximum', tex: `${fmtT(so[0])}\\ /\\ ${fmtT(so[n - 1])}` }, { l: 'Spannweite', tex: fmtT(so[n - 1] - so[0]) },
        { l: 'Varianz', tex: `\\sigma^2 = ${fmtT(vari)}` }, { l: 'Standardabweichung', tex: `\\sigma = ${fmtT(sd)}` },
        pos ? { l: 'Geometrisches Mittel', tex: fmtT(geo) } : null, pos ? { l: 'Harmonisches Mittel', tex: fmtT(har) } : null,
      ]));
      F.steps.set(stepList([
        { t: 'Mittelwert = Summe aller Werte geteilt durch ihre Anzahl', m: `\\bar{x} = \\frac{${n <= 12 ? xs.map(x => fmtT(x)).join('+') : fmtT(sum)}}{${n}} = \\frac{${fmtT(sum)}}{${n}} ${Math.abs(round(m, 4) - m) > 1e-12 ? '\\approx' : '='} ${fmtT(m)}` },
        { t: 'Median: Werte sortieren und die Mitte ablesen' + (n % 2 ? '' : ' (bei gerader Anzahl: Mittel der beiden mittleren Werte)'), m: n <= 30 ? so.map((x, i) => (n % 2 ? i === (n - 1) / 2 : (i === n / 2 - 1 || i === n / 2)) ? `\\boxed{${fmtT(x)}}` : fmtT(x)).join(';\\ ') + ` \\;\\Rightarrow\\; \\tilde{x}=${fmtT(md)}` : `\\tilde{x} = ${fmtT(md)}` },
        { t: 'Varianz: mittlere quadratische Abweichung', m: `\\sigma^2 = \\frac{1}{n}\\sum (x_i-\\bar{x})^2 = ${fmtT(vari)},\\quad \\sigma=\\sqrt{\\sigma^2} = ${fmtT(sd)}` },
      ]));
      // Punktdiagramm
      const lo = so[0], hi = so[n - 1], pad = Math.max(1, (hi - lo) * 0.12);
      const stack = new Map(); const pts = xs.map(x => { const k = (stack.get(x) || 0) + 1; stack.set(x, k); return { x, k }; });
      const maxK = Math.max(...stack.values());
      P.setView({ xmin: lo - pad, xmax: hi + pad, ymin: -1.2, ymax: Math.max(4, maxK + 1.5) });
      P.set([
        ...pts.map(p => ({ type: 'point', x: p.x, y: p.k * 0.9 - 0.3, color: C.blue, r: 7 })),
        { type: 'vline', x: md, color: C.green, dash: true, label: 'Median ' + fmt(md), labelBottom: true },
        { type: 'seg', x1: m, y1: -0.05, x2: m, y2: maxK + 0.6, color: C.red, width: 2.5 },
        { type: 'poly', pts: [[m, 0], [m - pad * 0.18, -0.9], [m + pad * 0.18, -0.9]], fill: C.red, stroke: C.red },
        { type: 'text', x: m, y: maxK + 1, text: 'x̄ = ' + fmt(m), color: C.red, tag: true },
      ]);
      P2.setView({ xmin: 0, xmax: n + 1, ymin: Math.min(-1, ...xs.map(x => x - m)) * 1.25, ymax: Math.max(1, ...xs.map(x => x - m)) * 1.25 });
      P2.o.xlabel = 'i';
      P2.set([{ type: 'bars', data: xs.map((x, i) => ({ x: i + 1, h: x - m, color: x - m >= 0 ? alpha(C.green, 0.7) : alpha(C.red, 0.7) })), width: 0.7 }]);
      F.info.set(theory([
        { title: 'Mittelwert oder Median?', text: 'Der Median ist robust gegen Ausreißer: Ein einzelner sehr großer Wert verschiebt den Mittelwert stark, den Median kaum.' },
        { title: 'Formeln', f: ['\\bar{x}=\\frac{x_1+x_2+\\dots+x_n}{n}', '\\sigma=\\sqrt{\\frac{1}{n}\\sum_{i=1}^n (x_i-\\bar{x})^2}'] },
        { title: 'Gewichteter Mittelwert', text: 'Kommt ein Wert mehrfach vor, zählt er mehrfach – wie bei Klassenarbeiten, die doppelt gewichtet werden.', f: ['\\bar{x}=\\frac{g_1x_1+\\dots+g_nx_n}{g_1+\\dots+g_n}'] },
      ]));
    }
    upd();
  },
};

/* ================= Grundrechenregeln ================= */
const arithmeticRules = {
  path: '/basic-arithmetic-rules', title: 'Grundrechenregeln', sym: 'a·b', desc: 'Kommutativ-, Assoziativ- und Distributivgesetz anschaulich.',
  intro: 'Setze Zahlen für a, b und c ein und sieh, warum die Rechengesetze immer gelten.',
  render(F) {
    const fm = form(F.inp.body, [
      { k: 'law', type: 'seg', label: 'Gesetz', options: [{ v: 'k', l: 'Kommutativ' }, { v: 'a', l: 'Assoziativ' }, { v: 'd', l: 'Distributiv' }], value: 'd' },
      { k: 'a', label: 'a', tex: true, value: '3' }, { k: 'b', label: 'b', tex: true, value: '4' }, { k: 'c', label: 'c', tex: true, value: '2' },
    ], upd);
    function upd() {
      const { law, a, b, c } = fm.get();
      fm.show('c', law !== 'k');
      if ([a, b, c].some(Number.isNaN)) { F.res.set(err('Bitte Zahlen eingeben.')); return; }
      const A = fmtT(a), B = fmtT(b), Cc = fmtT(c), pb = x => (x < 0 ? `(${fmtT(x)})` : fmtT(x));
      if (law === 'k') {
        F.res.set(big(`${A}+${pb(b)} = ${pb(b)}+${pb(a)} = ${fmtT(a + b)}`, 'Addition'), big(`${A}\\cdot ${pb(b)} = ${pb(b)}\\cdot ${pb(a)} = ${fmtT(a * b)}`, 'Multiplikation'));
        const ai = Math.round(Math.abs(a)), bi = Math.round(Math.abs(b));
        if (ai >= 1 && bi >= 1 && ai <= 12 && bi <= 12) {
          const g = svg(560, 300); const cs = Math.min(22, 240 / Math.max(ai, bi));
          const grid = (ox, oy, r, cc, col) => { for (let i = 0; i < r; i++) for (let j = 0; j < cc; j++) g.append(circle(ox + j * cs + cs / 2, oy + i * cs + cs / 2, cs * 0.36, { fill: col })); };
          grid(20, 40, ai, bi, C.red); grid(300, 40, bi, ai, C.blue);
          g.append(txt(20 + bi * cs / 2, 22, `${ai} Reihen à ${bi}`, { size: 13 }), txt(300 + ai * cs / 2, 22, `${bi} Reihen à ${ai}`, { size: 13 }));
          g.append(txt(280, 280, `Beide Male ${ai * bi} Punkte – nur gedreht!`, { size: 14, color: C.green }));
          F.viz.set(wrapSvg(g));
        } else F.viz.set(note('Für die Punktbilder ganze Zahlen von 1 bis 12 eingeben.'));
      } else if (law === 'a') {
        F.res.set(big(`(${A}+${pb(b)})+${pb(c)} = ${A}+(${pb(b)}+${pb(c)}) = ${fmtT(a + b + c)}`, 'Addition'), big(`(${A}\\cdot ${pb(b)})\\cdot ${pb(c)} = ${A}\\cdot(${pb(b)}\\cdot ${pb(c)}) = ${fmtT(a * b * c)}`, 'Multiplikation'));
        // Zahlenstrahl-Sprünge
        const vals = [a, b, c]; const tot = a + b + c; const lo = Math.min(0, a, a + b, tot), hi = Math.max(0, a, a + b, tot);
        const W = 560, sx = x => 30 + (x - lo) / ((hi - lo) || 1) * (W - 60);
        const g = svg(W, 230, arrowDefs());
        const jump = (x0, x1, y, col, lab) => { const mx = (sx(x0) + sx(x1)) / 2; g.append(path(`M${sx(x0)},${y} Q${mx},${y - 46} ${sx(x1)},${y}`, { stroke: col, sw: 2.5, arrow: true }), txt(mx, y - 34, lab, { color: col, size: 13 })); };
        for (const y of [90, 200]) { g.append(line(20, y, W - 15, y, { color: '#9aa392' })); for (let k = Math.ceil(lo); k <= hi; k++) if (hi - lo <= 40 || k % 5 === 0) g.append(line(sx(k), y - 4, sx(k), y + 4, { color: '#9aa392', sw: 1 }), txt(sx(k), y + 16, String(k), { size: 10, weight: 400 })); }
        jump(0, a + b, 90, C.red, `(a+b) = ${fmt(a + b)}`); jump(a + b, tot, 90, C.blue, `+c`);
        jump(0, a, 200, C.red, `a`); jump(a, tot, 200, C.blue, `(b+c) = ${fmt(b + c)}`);
        g.append(txt(W / 2, 22, `Beide Wege enden bei ${fmt(tot)}`, { color: C.green, size: 14 }));
        void vals;
        F.viz.set(wrapSvg(g));
      } else {
        F.res.set(big(`${A}\\cdot(${B}+${pb(c)}) = ${A}\\cdot ${pb(b)} + ${A}\\cdot ${pb(c)}`, 'Ausmultiplizieren'), big(`${fmtT(a)}\\cdot ${pb(b + c)} = ${fmtT(a * b)} + ${pb(a * c)} = ${fmtT(a * (b + c))}`));
        if (a > 0 && b > 0 && c > 0) {
          const W = 560, Hh = 300, sc = Math.min((W - 80) / (b + c), (Hh - 80) / a);
          const g = svg(W, Hh); const x0 = 40, y0 = 40;
          g.append(rect(x0, y0, b * sc, a * sc, { fill: alpha(C.red, 0.25), stroke: C.red, sw: 2 }), rect(x0 + b * sc, y0, c * sc, a * sc, { fill: alpha(C.blue, 0.25), stroke: C.blue, sw: 2 }));
          g.append(txt(x0 + b * sc / 2, y0 + a * sc / 2, `a·b = ${fmt(a * b)}`, { color: C.red }), txt(x0 + b * sc + c * sc / 2, y0 + a * sc / 2, `a·c = ${fmt(a * c)}`, { color: C.blue, size: c * sc < 90 ? 12 : 15 }));
          g.append(txt(x0 + b * sc / 2, y0 - 14, `b = ${fmt(b)}`, { color: C.red }), txt(x0 + b * sc + c * sc / 2, y0 - 14, `c = ${fmt(c)}`, { color: C.blue }), txt(x0 - 12, y0 + a * sc / 2, `a = ${fmt(a)}`, { anchor: 'end' }));
          g.append(txt(x0 + (b + c) * sc / 2, y0 + a * sc + 24, `Gesamtfläche a·(b+c) = ${fmt(a * (b + c))}`, { color: C.green }));
          F.viz.set(wrapSvg(g), h('p', { class: 'muted' }, 'Flächenmodell: Ein Rechteck mit Breite (b + c) besteht aus zwei Teilrechtecken.'));
        } else F.viz.set(note('Das Flächenmodell funktioniert für positive Zahlen – das Gesetz gilt aber für alle Zahlen.'));
      }
      F.steps.hide();
      F.info.set(theory([
        { title: 'Kommutativgesetz (Vertauschungsgesetz)', f: ['a+b=b+a', 'a\\cdot b=b\\cdot a'], text: 'Gilt <b>nicht</b> für Minus und Geteilt: 5 − 3 ≠ 3 − 5.' },
        { title: 'Assoziativgesetz (Verbindungsgesetz)', f: ['(a+b)+c=a+(b+c)', '(a\\cdot b)\\cdot c=a\\cdot(b\\cdot c)'] },
        { title: 'Distributivgesetz (Verteilungsgesetz)', f: ['a\\cdot(b+c)=a\\cdot b+a\\cdot c', 'a\\cdot(b-c)=a\\cdot b-a\\cdot c'], text: 'Von links nach rechts: ausmultiplizieren. Von rechts nach links: ausklammern.' },
      ]));
    }
    upd();
  },
};

/* ================= Bruchrechnung ================= */
const fractions = {
  path: '/fraction-calculator', title: 'Bruchrechnung', sym: '½', desc: 'Kürzen, Erweitern und die vier Grundrechenarten mit Brüchen.',
  intro: 'Gib Brüche wie <code>3/4</code>, gemischte Zahlen wie <code>1 1/2</code> oder Dezimalzahlen ein. Balken- und Kreismodelle zeigen, was beim Rechnen passiert.',
  render(F) {
    const fm = form(F.inp.body, [
      { k: 'op', type: 'seg', label: 'Rechnung', options: [{ v: '+', l: '+' }, { v: '-', l: '−' }, { v: '*', l: '·' }, { v: '/', l: ':' }, { v: 'k', l: 'Kürzen' }, { v: 'e', l: 'Erweitern' }], value: '+' },
      { k: 'a', label: 'Bruch 1', type: 'text', value: '2/3' },
      { k: 'b', label: 'Bruch 2', type: 'text', value: '1/4' },
      { k: 'k', label: 'Erweitern mit', value: '3' },
      { k: 'model', type: 'seg', label: 'Modell', options: [{ v: 'bar', l: 'Balken' }, { v: 'pie', l: 'Kreis' }], value: 'bar' },
    ], upd);
    const raw = (str) => { // ungekürzt einlesen
      const m = String(str).trim().match(/^(-?\d+)\s*\/\s*(\d+)$/);
      if (m && +m[2] !== 0) return { n: BigInt(m[1]), d: BigInt(m[2]) };
      const f = Frac.parse(str); return f ? { n: f.n, d: f.d } : null;
    };
    function draw(items, op) {
      const model = fm.get().model; const W = 560; const rows = [];
      let y = 20; const g = svg(W, 10);
      for (const it of items) {
        if (!it) continue;
        const n = Number(it.n < 0n ? -it.n : it.n), d = Number(it.d);
        if (d > 60 || n / d > 4) { g.append(txt(W / 2, y + 20, `${it.label}: zu groß zum Zeichnen`, { size: 13, weight: 400 })); y += 50; continue; }
        g.append(txt(14, y + 14, it.label, { anchor: 'start', size: 14, color: it.color }));
        if (model === 'pie') { const r = 46; g.append(fracPie(90 + r, y + 34 + r, r, n, d, it.color)); y += 2 * r + 60; }
        else { const bar = fracBar(40, y + 28, W - 70, 38, n, d, it.color); g.append(bar); y += 28 + bar.height + 26; }
        rows.push(it);
      }
      g.setAttribute('viewBox', `0 0 ${W} ${y}`);
      return wrapSvg(g);
    }
    function upd() {
      const v = fm.get(); const op = v.op;
      fm.show('b', '+-*/'.includes(op)); fm.show('k', op === 'e');
      const A = raw(fm.raw('a')), B = raw(fm.raw('b'));
      if (!A) { F.res.set(err('Bruch 1 ist ungültig (z. B. 3/4).')); return; }
      const fa = new Frac(A.n, A.d); const rt = (n, d) => `\\frac{${n}}{${d}}`;
      const ta = A.n < 0n ? `-${rt(-A.n, A.d)}` : rt(A.n, A.d);
      const res = [];
      if (op === 'k') {
        const g = fgcd(A.n, A.d);
        res.push(big(`${ta} = ${fa.tex()}`, 'Vollständig gekürzt'));
        F.steps.set(stepList([
          { t: `Größter gemeinsamer Teiler von ${A.n} und ${A.d}`, m: `\\operatorname{ggT}(${A.n < 0n ? -A.n : A.n};\\,${A.d}) = ${g}` },
          { t: 'Zähler und Nenner durch den ggT teilen', m: `${ta} = \\frac{${A.n < 0n ? -A.n : A.n} : ${g}}{${A.d} : ${g}} = ${fa.tex()}` },
          g === 1n ? { t: 'Der Bruch ist bereits vollständig gekürzt.' } : null,
        ]));
        F.viz.set(draw([{ ...A, label: 'vorher', color: C.red }, { n: fa.n, d: fa.d, label: 'gekürzt', color: C.green }]), h('p', { class: 'muted' }, 'Der gefärbte Anteil bleibt gleich – es gibt nur weniger, dafür größere Stücke.'));
      } else if (op === 'e') {
        const k = BigInt(Math.round(v.k || 1));
        if (k < 1n) { F.res.set(err('Erweitern mit einer natürlichen Zahl ≥ 1.')); return; }
        res.push(big(`${ta} = \\frac{${A.n}\\cdot ${k}}{${A.d}\\cdot ${k}} = ${rt(A.n * k, A.d * k)}`, 'Erweitert'));
        F.steps.set(stepList([{ t: `Zähler und Nenner mit ${k} multiplizieren. Der Wert des Bruchs ändert sich nicht.` }]));
        F.viz.set(draw([{ ...A, label: 'vorher', color: C.red }, { n: A.n * k, d: A.d * k, label: 'erweitert', color: C.blue }]), h('p', { class: 'muted' }, 'Jedes Stück wird in ' + k + ' kleinere Stücke zerteilt.'));
      } else {
        if (!B) { F.res.set(err('Bruch 2 ist ungültig.')); return; }
        const fb = new Frac(B.n, B.d); const tb = B.n < 0n ? `\\left(-${rt(-B.n, B.d)}\\right)` : rt(B.n, B.d);
        if (op === '/' && fb.isZero()) { F.res.set(err('Durch 0 kann man nicht teilen.')); return; }
        const r = op === '+' ? fa.add(fb) : op === '-' ? fa.sub(fb) : op === '*' ? fa.mul(fb) : fa.div(fb);
        const sym = { '+': '+', '-': '-', '*': '\\cdot', '/': ':' }[op];
        const mixed = r.isInt() || (r.n < 0n ? -r.n : r.n) < r.d ? '' : (() => { const s = r.n < 0n ? -1n : 1n; const an = r.n * s; return `= ${s < 0n ? '-' : ''}${an / r.d}\\tfrac{${an % r.d}}{${r.d}}`; })();
        res.push(big(`${ta} ${sym} ${tb} = ${r.tex()} ${mixed}`), note(`Dezimal: ${tex(fmtT(r.toNumber(), 6))} &nbsp;·&nbsp; Prozent: ${tex(fmtT(r.toNumber() * 100, 4) + '\\,\\%')}`));
        const st = [];
        if (op === '+' || op === '-') {
          const L = flcm(A.d, B.d); const ka = L / A.d, kb = L / B.d;
          st.push({ t: `Hauptnenner bestimmen (kgV der Nenner)`, m: `\\operatorname{kgV}(${A.d};\\,${B.d}) = ${L}` });
          st.push({ t: 'Beide Brüche auf den Hauptnenner erweitern', m: `${ta} = ${rt(A.n * ka, L)},\\qquad ${rt(B.n, B.d)} = ${rt(B.n * kb, L)}` });
          st.push({ t: 'Zähler ' + (op === '+' ? 'addieren' : 'subtrahieren') + ', Nenner beibehalten', m: `\\frac{${A.n * ka} ${op === '+' ? '+' : '-'} ${B.n * kb < 0n ? `(${B.n * kb})` : B.n * kb}}{${L}} = ${rt(op === '+' ? A.n * ka + B.n * kb : A.n * ka - B.n * kb, L)}` });
          st.push({ t: 'Kürzen', m: `= ${r.tex()}` });
          F.viz.set(draw([{ n: A.n * ka, d: L, label: 'Bruch 1', color: C.red }, { n: B.n * kb, d: L, label: 'Bruch 2', color: C.blue }, { n: r.n, d: r.d, label: op === '+' ? 'Summe' : 'Differenz', color: C.green }]), h('p', { class: 'muted' }, 'Erst wenn alle Stücke gleich groß sind (gleicher Nenner), kann man sie zusammenzählen.'));
        } else if (op === '*') {
          st.push({ t: 'Zähler mal Zähler, Nenner mal Nenner', m: `\\frac{${A.n}\\cdot ${B.n}}{${A.d}\\cdot ${B.d}} = ${rt(A.n * B.n, A.d * B.d)}` });
          st.push({ t: 'Kürzen', m: `= ${r.tex()}` });
          // Flächenmodell
          const an = Number(A.n), ad = Number(A.d), bn = Number(B.n), bd = Number(B.d);
          if (an > 0 && bn > 0 && an <= ad && bn <= bd && ad <= 20 && bd <= 20) {
            const S = 300, g = svg(560, 360), x0 = 130, y0 = 30;
            for (let i = 0; i < ad; i++) for (let j = 0; j < bd; j++) {
              const inA = i < an, inB = j < bn;
              g.append(rect(x0 + i * S / ad, y0 + j * S / bd, S / ad, S / bd, { fill: inA && inB ? alpha(C.purple, 0.7) : inA ? alpha(C.red, 0.25) : inB ? alpha(C.blue, 0.25) : '#fff', stroke: '#c9cfc0', sw: 1 }));
            }
            g.append(rect(x0, y0, S, S, { stroke: C.ink, sw: 2 }));
            g.append(txt(x0 + an * S / ad / 2, y0 + S + 20, `${an}/${ad}`, { color: C.red }), txt(x0 - 14, y0 + bn * S / bd / 2, `${bn}/${bd}`, { color: C.blue, anchor: 'end' }));
            g.append(txt(280, 352, `Überlappung: ${an * bn} von ${ad * bd} Kästchen`, { color: C.purple, size: 14 }));
            F.viz.set(wrapSvg(g), h('p', { class: 'muted' }, 'Flächenmodell: „von“ bedeutet mal. Der violette Bereich ist ' + `${an}/${ad} von ${bn}/${bd}` + '.'));
          } else F.viz.set(draw([{ ...A, label: 'Bruch 1', color: C.red }, { ...B, label: 'Bruch 2', color: C.blue }, { n: r.n, d: r.d, label: 'Produkt', color: C.purple }]));
        } else {
          st.push({ t: 'Durch einen Bruch teilen = mit dem Kehrwert malnehmen', m: `${ta} : ${tb} = ${ta}\\cdot ${fb.isZero() ? '' : (B.n < 0n ? `\\left(-${rt(B.d, -B.n)}\\right)` : rt(B.d, B.n))}` });
          st.push({ t: 'Multiplizieren und kürzen', m: `= ${r.tex()}` });
          F.viz.set(draw([{ ...A, label: 'Bruch 1', color: C.red }, { ...B, label: 'Bruch 2', color: C.blue }, { n: r.n, d: r.d, label: 'Ergebnis', color: C.green }]), h('p', { class: 'muted' }, `Frage beim Teilen: Wie oft passt Bruch 2 in Bruch 1? Antwort: ${fmt(r.toNumber(), 4)}-mal.`));
        }
        F.steps.set(stepList(st));
      }
      F.res.set(...res);
      F.info.set(theory([
        { title: 'Addieren & Subtrahieren', f: ['\\frac{a}{b}\\pm\\frac{c}{d}=\\frac{a\\cdot d\\pm c\\cdot b}{b\\cdot d}'], text: 'Gleichnamig machen, dann Zähler verrechnen.' },
        { title: 'Multiplizieren', f: ['\\frac{a}{b}\\cdot\\frac{c}{d}=\\frac{a\\cdot c}{b\\cdot d}'] },
        { title: 'Dividieren', f: ['\\frac{a}{b}:\\frac{c}{d}=\\frac{a}{b}\\cdot\\frac{d}{c}'], text: 'Mit dem Kehrwert multiplizieren.' },
        { title: 'Kürzen & Erweitern', text: 'Zähler und Nenner durch dieselbe Zahl teilen bzw. mit derselben Zahl multiplizieren – der Wert bleibt gleich.' },
      ]));
    }
    upd();
  },
};

/* ================= Dreisatz ================= */
const ruleOfThree = {
  path: '/rule-of-three', title: 'Dreisatz', sym: '≙', desc: 'Proportionale und antiproportionale Zuordnungen.',
  intro: 'Trage drei Werte ein und lasse <b>ein Feld leer</b> – das wird berechnet. Beispiel: 3 Hefte kosten 4,50 €. Was kosten 7 Hefte?',
  render(F) {
    const fm = form(F.inp.body, [
      { k: 'kind', type: 'seg', label: 'Zuordnung', options: [{ v: 'p', l: 'proportional' }, { v: 'a', l: 'antiproportional' }], value: 'p' },
      { k: 'u1', label: 'Größe 1', type: 'text', value: 'Hefte' }, { k: 'u2', label: 'Größe 2', type: 'text', value: '€' },
      { k: 'a', label: 'Wert 1 (oben)', value: '3' }, { k: 'b', label: '≙ Wert 2 (oben)', value: '4,50' },
      { k: 'c', label: 'Wert 1 (unten)', value: '7' }, { k: 'd', label: '≙ Wert 2 (unten)', value: '' },
    ], upd);
    F.inp.body.append(btn('Alle Felder leeren', () => { ['a', 'b', 'c', 'd'].forEach(k => fm.set(k, '')); upd(); }));
    const P = new Plot(F.viz.body, { height: 340, pan: true });
    function upd() {
      const v = fm.get(); let { a, b, c, d } = v; const prop = v.kind === 'p';
      P.o.xlabel = v.u1 || 'x'; P.o.ylabel = v.u2 || 'y';
      const empty = ['a', 'b', 'c', 'd'].filter(k => Number.isNaN(v[k]));
      if (empty.length !== 1) { F.res.set(note('Bitte genau <b>drei</b> Felder ausfüllen und eines leer lassen.')); F.steps.hide(); return; }
      const miss = empty[0];
      // Normalform: gegeben a↔b, gesucht y zu x
      let x1, y1, x2, solveFor;
      if (miss === 'd') { x1 = a; y1 = b; x2 = c; solveFor = 'y'; }
      else if (miss === 'c') { x1 = b; y1 = a; x2 = d; solveFor = 'x'; }
      else if (miss === 'b') { x1 = c; y1 = d; x2 = a; solveFor = 'y'; }
      else { x1 = d; y1 = c; x2 = b; solveFor = 'x'; }
      if (x1 === 0 || (!prop && x2 === 0)) { F.res.set(err('Mit 0 lässt sich hier nicht rechnen.')); return; }
      const one = prop ? y1 / x1 : y1 * x1; const y2 = prop ? one * x2 : one / x2;
      const vals = { a, b, c, d }; vals[miss] = y2;
      const U1 = v.u1 ? `\\text{ ${v.u1}}` : '', U2 = v.u2 ? `\\text{ ${v.u2}}` : '';
      const [uX, uY] = solveFor === 'y' ? [U1, U2] : [U2, U1];
      F.res.set(big(`${fmtT(vals.c)}${U1} \\;\\widehat{=}\\; ${fmtT(vals.d)}${U2}`), note(`Gesucht war das Feld „${{ a: 'Wert 1 oben', b: 'Wert 2 oben', c: 'Wert 1 unten', d: 'Wert 2 unten' }[miss]}“.`));
      const arrows = (l, r) => `\\begin{array}{r|rcl|l} ${l[0]} & ${fmtT(x1)}${uX} & \\widehat{=} & ${fmtT(y1)}${uY} & ${r[0]}\\\\ ${l[1]} & 1${uX} & \\widehat{=} & ${fmtT(one, 6)}${uY} & ${r[1]}\\\\ & ${fmtT(x2)}${uX} & \\widehat{=} & ${fmtT(y2, 6)}${uY} & \\end{array}`;
      F.steps.set(stepList([
        { t: prop ? '<b>Je mehr, desto mehr:</b> Beide Seiten werden mit derselben Zahl geteilt bzw. multipliziert.' : '<b>Je mehr, desto weniger:</b> Wird die eine Seite geteilt, wird die andere multipliziert.' },
        { t: 'Dreisatz-Tabelle', m: prop ? arrows([`:${par1(x1)}`, `\\cdot ${par1(x2)}`], [`:${par1(x1)}`, `\\cdot ${par1(x2)}`]) : arrows([`:${par1(x1)}`, `\\cdot ${par1(x2)}`], [`\\cdot ${par1(x1)}`, `:${par1(x2)}`]) },
        { t: 'Kurz', m: prop ? `${fmtT(x2)}\\cdot\\frac{${fmtT(y1)}}{${fmtT(x1)}} = ${fmtT(y2, 6)}` : `\\frac{${fmtT(x1)}\\cdot ${fmtT(y1)}}{${fmtT(x2)}} = ${fmtT(y2, 6)}` },
      ]));
      // Graph in Originalrichtung: x = Größe 1
      const X1 = vals.a, Y1 = vals.b, X2 = vals.c, Y2 = vals.d;
      const k = prop ? Y1 / X1 : X1 * Y1;
      const xmax = Math.max(X1, X2, 1) * 1.3, ymax = Math.max(Y1, Y2, prop ? k : k / Math.max(X1, X2) * 3) * 1.3;
      P.setView({ xmin: -xmax * 0.08, xmax, ymin: -ymax * 0.1, ymax });
      P.set([
        { type: 'fn', f: prop ? x => k * x : x => (x > 0 ? k / x : NaN), color: C.blue, label: prop ? `y = ${fmt(k)}·x` : `y = ${fmt(k)} / x`, labelPos: 0.55, trace: true, name: 'y' },
        prop ? { type: 'point', x: 1, y: k, color: C.amber, label: `1 ≙ ${fmt(k)}` } : null,
        { type: 'seg', x1: X1, y1: 0, x2: X1, y2: Y1, color: C.gray, dash: true }, { type: 'seg', x1: 0, y1: Y1, x2: X1, y2: Y1, color: C.gray, dash: true },
        { type: 'seg', x1: X2, y1: 0, x2: X2, y2: Y2, color: C.red, dash: true }, { type: 'seg', x1: 0, y1: Y2, x2: X2, y2: Y2, color: C.red, dash: true },
        { type: 'point', x: X1, y: Y1, color: C.green, label: `(${fmt(X1)} | ${fmt(Y1)})` },
        { type: 'point', x: X2, y: Y2, color: C.red, label: `(${fmt(X2)} | ${fmt(Y2)})` },
      ]);
      F.info.set(theory([
        { title: 'Proportional', text: 'Quotient bleibt gleich: y / x = k. Der Graph ist eine Ursprungsgerade.', f: ['y = k\\cdot x'] },
        { title: 'Antiproportional', text: 'Produkt bleibt gleich: x · y = k. Der Graph ist eine Hyperbel.', f: ['y = \\frac{k}{x}'] },
      ]));
    }
    const par1 = x => (x < 0 ? `(${fmtT(x)})` : fmtT(x));
    upd();
  },
};

/* ================= Binomische Formeln ================= */
const binomial = {
  path: '/binomial-formulas', title: 'Binomische Formeln', sym: '(a+b)²', desc: 'Ausmultiplizieren mit Flächenbeweis.',
  intro: 'Setze Terme für a und b ein, z. B. <code>2x</code> und <code>3</code>. Die Zeichnung zeigt, warum die Formel stimmt.',
  render(F) {
    const fm = form(F.inp.body, [
      { k: 'f', type: 'seg', label: 'Formel', options: [{ v: '1', l: '1. (a+b)²', tex: false }, { v: '2', l: '2. (a−b)²' }, { v: '3', l: '3. (a+b)(a−b)' }], value: '1' },
      { k: 'a', label: 'a', tex: true, type: 'text', value: '2x' }, { k: 'b', label: 'b', tex: true, type: 'text', value: '3' },
    ], upd);
    function upd() {
      const v = fm.get(); let A, B;
      try { A = parse(v.a); B = parse(v.b); } catch (e) { F.res.set(err(e.message)); return; }
      const vs = [...new Set([...vars(A), ...vars(B)])]; const X = vs[0] || 'x';
      if (vs.length > 1) { F.res.set(err('Bitte höchstens eine Variable verwenden.')); return; }
      const ta = toTeX(A), tb = toTeX(B), pa = /[+\-]/.test(ta.slice(1)) || ta.startsWith('-') ? `(${ta})` : ta, pb = /[+\-]/.test(tb.slice(1)) || tb.startsWith('-') ? `(${tb})` : tb;
      const sq = (t, p) => (/^[a-z0-9]$/i.test(t) ? `${t}^2` : `${p.startsWith('(') ? p : `(${p})`}^2`);
      const f = v.f;
      const lhs = f === '1' ? `(${ta}+${tb})^2` : f === '2' ? `(${ta}-${tb})^2` : `(${ta}+${tb})(${ta}-${tb})`;
      const mid = f === '1' ? `${sq(ta, pa)} + 2\\cdot ${pa}\\cdot ${pb} + ${sq(tb, pb)}` : f === '2' ? `${sq(ta, pa)} - 2\\cdot ${pa}\\cdot ${pb} + ${sq(tb, pb)}` : `${sq(ta, pa)} - ${sq(tb, pb)}`;
      const sym = { t: 'op', op: f === '3' ? '*' : '^', a: { t: 'op', op: f === '2' ? '-' : '+', a: A, b: B }, b: f === '3' ? { t: 'op', op: '-', a: A, b: B } : { t: 'num', v: 2 } };
      const pl = poly(sym, X);
      const result = pl ? polyTeX(pl, X) : niceTeX(sym, X);
      F.res.set(big(`${lhs} = ${result}`));
      F.steps.set(stepList([
        { t: 'Formel', m: f === '1' ? '(a+b)^2 = a^2+2ab+b^2' : f === '2' ? '(a-b)^2 = a^2-2ab+b^2' : '(a+b)(a-b)=a^2-b^2' },
        { t: `Einsetzen: a = ${tex(ta)}, b = ${tex(tb)}`, m: `${lhs} = ${mid}` },
        { t: 'Ausrechnen', m: `= ${result}` },
      ]));
      // Geometrie: Werte für Zeichnung
      let av = numAt(A, X), bv = numAt(B, X);
      if (!(av > 0 && bv > 0)) { av = 3; bv = 1.6; }
      if (f !== '1' && bv >= av) { const t2 = av; av = Math.max(av, bv) * 1.0 + 0.0001; bv = Math.min(t2, bv) * 0.6; }
      const W = 560, Hh = 380; const g = svg(W, Hh);
      const la = `a`, lb = `b`;
      if (f === '1') {
        const sc = 300 / (av + bv), x0 = 130, y0 = 40, a = av * sc, b = bv * sc;
        g.append(rect(x0, y0, a, a, { fill: alpha(C.red, 0.3), stroke: C.red, sw: 2 }), rect(x0 + a, y0, b, a, { fill: alpha(C.amber, 0.3), stroke: C.amber, sw: 2 }),
          rect(x0, y0 + a, a, b, { fill: alpha(C.amber, 0.3), stroke: C.amber, sw: 2 }), rect(x0 + a, y0 + a, b, b, { fill: alpha(C.blue, 0.3), stroke: C.blue, sw: 2 }));
        g.append(txt(x0 + a / 2, y0 + a / 2, 'a²', { size: 24, color: C.red }), txt(x0 + a + b / 2, y0 + a / 2, 'ab', { color: C.amber }), txt(x0 + a / 2, y0 + a + b / 2, 'ab', { color: C.amber }), txt(x0 + a + b / 2, y0 + a + b / 2, 'b²', { color: C.blue, size: 13 }));
        g.append(txt(x0 + a / 2, y0 - 14, la), txt(x0 + a + b / 2, y0 - 14, lb), txt(x0 - 14, y0 + a / 2, la), txt(x0 - 14, y0 + a + b / 2, lb));
        g.append(txt(W / 2, Hh - 12, 'Großes Quadrat (a+b)² = a² + ab + ab + b²', { size: 14, color: C.green }));
      } else if (f === '2') {
        const sc = 300 / av, x0 = 130, y0 = 30, a = av * sc, b = bv * sc;
        g.append(rect(x0, y0, a, a, { fill: '#fff', stroke: C.ink, sw: 2 }));
        g.append(rect(x0, y0 + b, a - b, a - b, { fill: alpha(C.green, 0.35), stroke: C.green, sw: 2 }));
        g.append(rect(x0 + a - b, y0, b, a, { fill: alpha(C.red, 0.18), stroke: C.red, sw: 1.5, dash: '5 4' }), rect(x0, y0, a, b, { fill: alpha(C.blue, 0.18), stroke: C.blue, sw: 1.5, dash: '5 4' }));
        g.append(txt(x0 + (a - b) / 2, y0 + b + (a - b) / 2, '(a−b)²', { size: 20, color: C.green }), txt(x0 + a - b / 2, y0 + a / 2 + 20, 'ab', { color: C.red, size: 13 }), txt(x0 + a / 2 - 20, y0 + b / 2, 'ab', { color: C.blue, size: 13 }), txt(x0 + a - b / 2, y0 + b / 2, 'b²', { size: 12 }));
        g.append(txt(x0 + a / 2, y0 + a + 18, 'a'), txt(x0 + a + 14, y0 + b / 2, 'b'));
        g.append(txt(W / 2, Hh - 10, 'a² − ab − ab + b² (b² wurde doppelt abgezogen)', { size: 14, color: C.green }));
      } else {
        const sc = 230 / av, x0 = 40, y0 = 40, a = av * sc, b = bv * sc;
        g.append(path(`M${x0},${y0} h${a} v${a - b} h${-b} v${b} h${-(a - b)} Z`, { fill: alpha(C.purple, 0.3), stroke: C.purple, sw: 2 }));
        g.append(rect(x0 + a - b, y0 + a - b, b, b, { stroke: C.gray, sw: 1.5, dash: '5 4' }), txt(x0 + a - b / 2, y0 + a - b / 2, 'b²', { size: 13, color: C.gray }));
        g.append(line(x0 + a - b, y0, x0 + a - b, y0 + a - b, { color: C.purple, sw: 1.5, dash: '4 3' }));
        g.append(txt(x0 + a / 2, y0 - 14, 'a'), txt(x0 + (a - b) / 2, y0 + a / 2, 'a² − b²', { color: C.purple }));
        const x1 = x0 + a + 40;
        g.append(rect(x1, y0, Math.min(a + b, W - x1 - 10), a - b, { fill: alpha(C.purple, 0.3), stroke: C.purple, sw: 2 }));
        g.append(line(x1 + a - b, y0, x1 + a - b, y0 + a - b, { color: C.purple, sw: 1.5, dash: '4 3' }));
        g.append(txt(x1 + (a + b) / 2, y0 - 14, 'a + b'), txt(x1 + a + b + 4, y0 + (a - b) / 2, 'a − b', { anchor: 'start', size: 13 }));
        g.append(txt(W / 2, Hh - 30, 'Den rechten Streifen abschneiden und unten anlegen:', { size: 13, weight: 500 }), txt(W / 2, Hh - 10, 'a² − b² = (a + b)(a − b)', { size: 15, color: C.purple }));
      }
      F.viz.set(wrapSvg(g));
      F.info.set(theory([
        { title: '1. Binomische Formel', f: ['(a+b)^2=a^2+2ab+b^2'] },
        { title: '2. Binomische Formel', f: ['(a-b)^2=a^2-2ab+b^2'] },
        { title: '3. Binomische Formel', f: ['(a+b)(a-b)=a^2-b^2'] },
        { title: 'Typischer Fehler', f: ['(a+b)^2 \\neq a^2+b^2'], text: 'Das gemischte Glied 2ab nicht vergessen!' },
      ]));
    }
    const numAt = (ast, X) => { try { return compile(ast)({ [X]: 1 }); } catch { return NaN; } };
    upd();
  },
};

/* ================= Potenzgesetze ================= */
const powerLaws = {
  path: '/power-laws', title: 'Potenzgesetze', sym: 'aⁿ', desc: 'Potenzen berechnen und Potenzgesetze mit Zahlen prüfen.',
  intro: 'Wähle Basis a und Exponenten n, m. Die Plättchen zeigen, dass Potenzen nur abgekürzte Multiplikationen sind.',
  render(F) {
    const fm = form(F.inp.body, [
      { k: 'law', type: 'select', label: 'Gesetz', options: [{ v: 'mul', l: 'aⁿ · aᵐ = aⁿ⁺ᵐ' }, { v: 'div', l: 'aⁿ : aᵐ = aⁿ⁻ᵐ' }, { v: 'pow', l: '(aⁿ)ᵐ = aⁿ·ᵐ' }, { v: 'base', l: 'aⁿ · bⁿ = (a·b)ⁿ' }, { v: 'neg', l: 'a⁻ⁿ = 1/aⁿ' }], value: 'mul' },
      { k: 'a', label: 'Basis a', tex: false, value: '2' }, { k: 'b', label: 'Basis b', value: '5' }, { k: 'n', label: 'Exponent n', value: '3' }, { k: 'm', label: 'Exponent m', value: '2' },
    ], upd);
    function chips(groups) {
      const box = h('div', { class: 'chips' });
      groups.forEach((gr, gi) => {
        if (gr.op) { box.append(h('span', { class: 'chip-op' }, gr.op)); return; }
        const row = h('span', { class: 'chip-group' + (gr.br ? ' br' : '') });
        for (let i = 0; i < gr.n; i++) row.append(h('span', { class: 'chip' + (gr.x && i >= gr.n - gr.x ? ' x' : ''), style: { background: gr.color } }, gr.label));
        box.append(row);
        void gi;
      });
      return box;
    }
    function upd() {
      const { law, a, b, n, m } = fm.get();
      fm.show('b', law === 'base'); fm.show('m', law !== 'neg' && law !== 'base');
      if ([a, n].some(Number.isNaN) || (law !== 'neg' && law !== 'base' && Number.isNaN(m))) { F.res.set(err('Bitte Zahlen eingeben.')); return; }
      const A = a < 0 ? `(${fmtT(a)})` : fmtT(a), pw = (x, e) => Math.pow(x, e);
      const E = x => (x < 0 ? `{${fmtT(x)}}` : `{${fmtT(x)}}`);
      let lhs, rhs, val, viz = null;
      const small = (k) => Number.isInteger(k) && k >= 0 && k <= 10;
      const lab = fmt(a);
      if (law === 'mul') {
        lhs = `${A}^${E(n)}\\cdot ${A}^${E(m)}`; rhs = `${A}^{${fmtT(n)}+${fmtT(m)}} = ${A}^${E(n + m)}`; val = pw(a, n + m);
        if (small(n) && small(m)) viz = [chips([{ n, color: C.red, label: lab }, { op: '·' }, { n: m, color: C.blue, label: lab }, { op: '=' }, { n: n + m, color: C.purple, label: lab }]), h('p', { class: 'muted' }, `${n} Faktoren und ${m} Faktoren ergeben zusammen ${n + m} Faktoren.`)];
      } else if (law === 'div') {
        lhs = `\\frac{${A}^${E(n)}}{${A}^${E(m)}}`; rhs = `${A}^{${fmtT(n)}-${fmtT(m)}} = ${A}^${E(n - m)}`; val = pw(a, n - m);
        if (small(n) && small(m) && n >= m) viz = [chips([{ n, x: m, color: C.red, label: lab }, { op: ':' }, { n: m, color: C.blue, label: lab }, { op: '=' }, { n: n - m, color: C.purple, label: lab }]), h('p', { class: 'muted' }, `Beim Kürzen fallen ${m} Faktoren weg (durchgestrichen).`)];
      } else if (law === 'pow') {
        lhs = `\\left(${A}^${E(n)}\\right)^${E(m)}`; rhs = `${A}^{${fmtT(n)}\\cdot ${fmtT(m)}} = ${A}^${E(n * m)}`; val = pw(a, n * m);
        if (small(n) && small(m) && n * m <= 40) viz = [chips(Array.from({ length: m }, (_, i) => ({ n, color: PAL[i % PAL.length], label: lab, br: true }))), h('p', { class: 'muted' }, `${m} Gruppen mit je ${n} Faktoren = ${n * m} Faktoren.`)];
      } else if (law === 'base') {
        const B = b < 0 ? `(${fmtT(b)})` : fmtT(b);
        lhs = `${A}^${E(n)}\\cdot ${B}^${E(n)}`; rhs = `(${fmtT(a)}\\cdot ${fmtT(b)})^${E(n)} = ${par(a * b)}^${E(n)}`; val = pw(a * b, n);
        if (small(n)) viz = [chips(Array.from({ length: n }, () => ({ n: 2, color: C.teal, label: '', br: true }))), h('p', { class: 'muted' }, `Je ein a und ein b bilden ein Paar (a·b) – das geht ${n}-mal.`)];
      } else {
        lhs = `${A}^{-${fmtT(n)}}`; rhs = `\\frac{1}{${A}^${E(n)}}`; val = pw(a, -n);
      }
      F.res.set(big(`${lhs} = ${rhs} ${Math.abs(val) < 1e15 ? (Number.isInteger(round(val, 9)) ? '=' : '\\approx') + fmtT(val, 6) : ''}`));
      F.viz.set(viz || note('Für die Plättchen-Darstellung natürliche Exponenten von 0 bis 10 wählen.'));
      F.steps.set(stepList([{ t: 'Probe durch direktes Ausrechnen', m: law === 'mul' ? `${fmtT(pw(a, n), 6)}\\cdot ${fmtT(pw(a, m), 6)} = ${fmtT(val, 6)}` : law === 'div' ? `${fmtT(pw(a, n), 6)} : ${fmtT(pw(a, m), 6)} = ${fmtT(val, 6)}` : law === 'pow' ? `${fmtT(pw(a, n), 6)}^{${fmtT(m)}} = ${fmtT(val, 6)}` : law === 'base' ? `${fmtT(pw(a, n), 6)}\\cdot ${fmtT(pw(b, n), 6)} = ${fmtT(val, 6)}` : `\\frac{1}{${fmtT(pw(a, n), 6)}} = ${fmtT(val, 6)}` }]));
      F.info.set(theory([
        { title: 'Gleiche Basis', f: ['a^n\\cdot a^m=a^{n+m}', '\\frac{a^n}{a^m}=a^{n-m}'] },
        { title: 'Gleicher Exponent', f: ['a^n\\cdot b^n=(a\\cdot b)^n', '\\frac{a^n}{b^n}=\\left(\\frac{a}{b}\\right)^n'] },
        { title: 'Potenz einer Potenz', f: ['(a^n)^m=a^{n\\cdot m}'] },
        { title: 'Besondere Exponenten', f: ['a^0=1', 'a^{-n}=\\frac{1}{a^n}', 'a^{\\frac{m}{n}}=\\sqrt[n]{a^m}'] },
      ]));
    }
    const par = x => (x < 0 ? `(${fmtT(x)})` : fmtT(x));
    upd();
  },
};

/* ================= Wurzeln ================= */
function extractRoot(a, n) { // a ganzzahlig > 0: a = k^n * r
  let k = 1, r = a;
  for (let p = 2; p ** n <= r; p++) while (r % (p ** n) === 0) { r /= p ** n; k *= p; }
  return [k, r];
}
const roots = {
  path: '/roots', title: 'Wurzeln', sym: '√', desc: 'Quadrat- und n-te Wurzeln, teilweise Wurzelziehen.',
  intro: 'Die Quadratwurzel aus a ist die Seitenlänge eines Quadrats mit Flächeninhalt a. Die dritte Wurzel ist die Kantenlänge eines Würfels mit Volumen a.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'a', label: 'Radikand a', value: '72' }, { k: 'n', label: 'Wurzelexponent n', value: '2' }], upd);
    function upd() {
      const { a, n } = fm.get();
      if (Number.isNaN(a) || Number.isNaN(n) || n < 2 || !Number.isInteger(n)) { F.res.set(err('a: Zahl, n: natürliche Zahl ≥ 2.')); return; }
      if (a < 0 && n % 2 === 0) { F.res.set(err('Gerade Wurzeln aus negativen Zahlen sind in ℝ nicht definiert.')); F.viz.set(note('Es gibt keine reelle Zahl, deren Quadrat negativ ist.')); return; }
      const r = Math.sign(a) * Math.abs(a) ** (1 / n);
      const R = n === 2 ? `\\sqrt{${fmtT(a)}}` : `\\sqrt[${n}]{${fmtT(a)}}`;
      const out = [big(`${R} ${Number.isInteger(round(r, 9)) ? '=' : '\\approx'} ${fmtT(r, 8)}`)];
      const st = [];
      if (Number.isInteger(a) && a > 1 && a < 1e9) {
        const [k, rest] = extractRoot(a, n);
        if (k > 1 && rest > 1) {
          const rr = n === 2 ? `\\sqrt{${rest}}` : `\\sqrt[${n}]{${rest}}`;
          out.push(big(`${R} = ${k}${rr}`, 'Teilweise Wurzelziehen'));
          st.push({ t: `Zerlege a in eine ${n === 2 ? 'Quadratzahl' : n === 3 ? 'Kubikzahl' : `${n}-te Potenz`} mal Rest`, m: `${a} = ${k ** n}\\cdot ${rest} = ${k}^{${n}}\\cdot ${rest}` });
          st.push({ t: 'Wurzel aus dem Produkt = Produkt der Wurzeln', m: `${R} = ${n === 2 ? `\\sqrt{${k ** n}}` : `\\sqrt[${n}]{${k ** n}}`}\\cdot ${rr} = ${k}${rr}` });
        } else if (rest === 1) st.push({ t: `${a} ist eine ${n === 2 ? 'Quadratzahl' : `${n}-te Potenz`}`, m: `${k}^{${n}} = ${a}` });
      }
      st.push({ t: 'Als Potenz', m: `${R} = ${a < 0 ? `-${fmtT(-a)}` : fmtT(a)}^{\\frac{1}{${n}}}` });
      st.push({ t: 'Probe', m: `${par(round(r, 8))}^{${n}} \\approx ${fmtT(r ** n, 6)}` });
      F.res.set(...out); F.steps.set(stepList(st));
      // Zeichnung
      const g = svg(560, 360);
      if (n === 2 && a > 0) {
        const s = Math.min(280, 280 * Math.sqrt(a) / Math.ceil(Math.sqrt(a))); const x0 = 140, y0 = 30; const gridN = Math.ceil(Math.sqrt(a));
        const unit = 280 / gridN;
        g.append(rect(x0, y0, s, s, { fill: alpha(C.green, 0.22), stroke: C.green, sw: 2.5 }));
        if (gridN <= 20) for (let i = 1; i < gridN; i++) { g.append(line(x0 + i * unit, y0, x0 + i * unit, y0 + Math.min(s, 280), { color: alpha(C.green, 0.25), sw: 1 }), line(x0, y0 + i * unit, x0 + Math.min(s, 280), y0 + i * unit, { color: alpha(C.green, 0.25), sw: 1 })); }
        g.append(txt(x0 + s / 2, y0 + s / 2, `A = ${fmt(a)}`, { size: 20, color: C.green }));
        g.append(txt(x0 + s / 2, y0 + s + 22, `Seite = √${fmt(a)} ≈ ${fmt(r, 3)}`, { color: C.red }));
        F.viz.set(wrapSvg(g), h('p', { class: 'muted' }, gridN <= 20 ? `Jedes Kästchen hat die Fläche ${fmt((Math.ceil(Math.sqrt(a)) ** 2) / gridN ** 2)}.` : ''));
      } else if (n === 3 && a > 0) {
        const s = 170, ox = 170, oy = 110, d = s * 0.45;
        g.append(spoly([[ox, oy + s], [ox + s, oy + s], [ox + s, oy], [ox, oy]], { fill: alpha(C.blue, 0.28), stroke: C.blue }));
        g.append(spoly([[ox, oy], [ox + s, oy], [ox + s + d, oy - d], [ox + d, oy - d]], { fill: alpha(C.blue, 0.16), stroke: C.blue }));
        g.append(spoly([[ox + s, oy], [ox + s + d, oy - d], [ox + s + d, oy + s - d], [ox + s, oy + s]], { fill: alpha(C.blue, 0.4), stroke: C.blue }));
        g.append(txt(ox + s / 2, oy + s / 2, `V = ${fmt(a)}`, { size: 20, color: C.blue }), txt(ox + s / 2, oy + s + 22, `Kante = ∛${fmt(a)} ≈ ${fmt(r, 3)}`, { color: C.red }));
        F.viz.set(wrapSvg(g));
      } else {
        const P = h('div'); F.viz.set(P);
        const pl = new Plot(P, { height: 320 }); const xm = Math.max(Math.abs(a), 2) * 1.2;
        pl.setView({ xmin: n % 2 ? -xm : -xm * 0.1, xmax: xm, ymin: -Math.abs(r) * 1.6 - 1, ymax: Math.abs(r) * 1.6 + 1 });
        pl.set([{ type: 'fn', f: x => (x < 0 && n % 2 === 0 ? NaN : Math.sign(x) * Math.abs(x) ** (1 / n)), color: C.blue, label: `y = ${n}. Wurzel aus x`, trace: true }, { type: 'point', x: a, y: r, color: C.red, label: `(${fmt(a)} | ${fmt(r, 3)})` }]);
      }
      F.info.set(theory([
        { title: 'Definition', f: ['\\sqrt[n]{a}=b \\iff b^n=a\\quad (b\\ge 0)'] },
        { title: 'Rechenregeln', f: ['\\sqrt{a}\\cdot\\sqrt{b}=\\sqrt{a\\cdot b}', '\\frac{\\sqrt{a}}{\\sqrt{b}}=\\sqrt{\\frac{a}{b}}', '\\sqrt[n]{a^m}=a^{\\frac{m}{n}}'] },
        { title: 'Achtung', f: ['\\sqrt{a+b}\\neq\\sqrt{a}+\\sqrt{b}', '\\sqrt{x^2}=|x|'] },
      ]));
    }
    const par = x => (x < 0 ? `(${fmtT(x)})` : fmtT(x));
    upd();
  },
};

/* ================= Logarithmus ================= */
const logarithm = {
  path: '/logarithm', title: 'Logarithmus', sym: 'log', desc: 'Logarithmen zu jeder Basis – als Umkehrung der Potenz.',
  intro: 'Der Logarithmus beantwortet die Frage: <b>Mit welcher Zahl muss ich die Basis potenzieren, um x zu erhalten?</b>',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'b', label: 'Basis b', value: '2' }, { k: 'x', label: 'Zahl x', value: '32' }], upd);
    const quick = h('div', { class: 'btnrow' }, [['10', 'log'], ['e', 'ln'], ['2', 'log₂']].map(([b, l]) => btn(l, () => { fm.set('b', b); upd(); })));
    F.inp.body.append(quick);
    const P = new Plot(F.viz.body, { height: 400, equal: true });
    function upd() {
      const { b, x } = fm.get();
      if (Number.isNaN(b) || Number.isNaN(x)) { F.res.set(err('Bitte Zahlen eingeben.')); return; }
      if (b <= 0 || b === 1) { F.res.set(err('Die Basis muss positiv und ≠ 1 sein.')); return; }
      if (x <= 0) { F.res.set(err('Logarithmen gibt es nur von positiven Zahlen.')); return; }
      const y = Math.log(x) / Math.log(b);
      const bT = Math.abs(b - Math.E) < 1e-12 ? 'e' : fmtT(b);
      const L = Math.abs(b - Math.E) < 1e-12 ? `\\ln(${fmtT(x)})` : b === 10 ? `\\lg(${fmtT(x)})` : `\\log_{${bT}}(${fmtT(x)})`;
      const yi = Number.isInteger(round(y, 9));
      F.res.set(big(`${L} ${yi ? '=' : '\\approx'} ${fmtT(y, 6)}`), note(`denn ${tex(`${bT}^{${fmtT(y, 6)}} ${yi ? '=' : '\\approx'} ${fmtT(x)}`)}`));
      const st = [{ t: 'Frage umformulieren', m: `${bT}^{\\,?} = ${fmtT(x)}` }];
      if (yi && Math.abs(y) <= 12 && Number.isInteger(b)) st.push({ t: 'Ausprobieren', m: Math.abs(round(y)) === 0 ? `${bT}^0 = 1` : y > 0 ? `${Array(round(y)).fill(bT).join('\\cdot ')} = ${fmtT(x)}` : `${bT}^{${round(y)}} = \\frac{1}{${fmtT(b ** -y)}}` });
      st.push({ t: 'Mit dem Taschenrechner (Basiswechsel)', m: `${L} = \\frac{\\ln(${fmtT(x)})}{\\ln(${bT})} = \\frac{${fmtT(Math.log(x), 6)}}{${fmtT(Math.log(b), 6)}} ${yi ? '=' : '\\approx'} ${fmtT(y, 6)}` });
      F.steps.set(stepList(st));
      const R = Math.max(4, Math.abs(y) + 2, Math.min(x, 30) + 1);
      P.setView({ xmin: -R * 0.6, xmax: R, ymin: -R * 0.6, ymax: R });
      P.set([
        { type: 'line', x1: 0, y1: 0, x2: 1, y2: 1, color: '#b9c0b0', dash: true },
        { type: 'fn', f: t => b ** t, color: C.blue, label: `y = ${fmt(b, 3)}^x`, labelPos: 0.15, trace: true, name: 'bˣ' },
        { type: 'fn', f: t => (t > 0 ? Math.log(t) / Math.log(b) : NaN), color: C.red, label: `y = log(x)`, labelPos: 0.9, trace: true, name: 'log' },
        { type: 'seg', x1: y, y1: x, x2: x, y2: y, color: C.purple, dash: true },
        { type: 'point', x: y, y: x, color: C.blue, label: `(${fmt(y, 3)} | ${fmt(x, 3)})` },
        { type: 'point', x, y, color: C.red, label: `(${fmt(x, 3)} | ${fmt(y, 3)})`, labelBelow: true },
      ]);
      F.info.set(theory([
        { title: 'Definition', f: ['\\log_b(x)=y \\iff b^y=x'], text: 'Exponentialfunktion und Logarithmus sind Umkehrfunktionen: Ihre Graphen sind an der Geraden y = x gespiegelt.' },
        { title: 'Rechenregeln', f: ['\\log_b(u\\cdot v)=\\log_b u+\\log_b v', '\\log_b\\left(\\frac{u}{v}\\right)=\\log_b u-\\log_b v', '\\log_b(u^r)=r\\cdot\\log_b u'] },
        { title: 'Basiswechsel', f: ['\\log_b(x)=\\frac{\\ln x}{\\ln b}=\\frac{\\lg x}{\\lg b}'], text: '<b>lg</b> = Zehnerlogarithmus (Basis 10), <b>ln</b> = natürlicher Logarithmus (Basis e ≈ 2,718).' },
        { title: 'Gleichungen lösen', f: ['3^x = 20 \\;\\Rightarrow\\; x=\\log_3 20 \\approx 2{,}727'] },
      ]));
    }
    upd();
  },
};

export default [calculator, unitConverter, average, arithmeticRules, fractions, ruleOfThree, binomial, powerLaws, roots, logarithm];
