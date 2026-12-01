import { h, tex, fmt, fmtT, num, form, kv, big, note, err, stepList, theory, table, btn, C, PAL, alpha, round, sgn } from '../lib/ui.js';
import { parse, fn, toTeX, niceTeX, nice, factorOut, derive, integrate, poly, polyTeX, polyAst, pder, peval, roots, simpson, numDeriv, compile, RULES, simplify, numTeX } from '../lib/parse.js';
import { Frac } from '../lib/frac.js';
import { Plot, autoView } from '../lib/plot.js';
import { View3D } from '../lib/view3d.js';

const pt = (x, y, d = 3) => `(${fmtT(x, d)}\\,|\\,${fmtT(y, d)})`;
const ptS = (x, y, d = 2) => `(${fmt(x, d)} | ${fmt(y, d)})`;
function tryFn(src, F, name = 'f') {
  try { return fn(src); } catch (e) { F.res.set(err(`${name}(x): ${e.message}`)); F.steps.hide(); return null; }
}
// Ableitungen symbolisch (mit Rückfall auf numerisch)
function derivs(ast) {
  try {
    const fo = a => factorOut(nice(a)); const d1 = fo(derive(ast)), d2 = fo(derive(d1)), d3 = fo(derive(d2));
    const c = a => { const k = compile(a); return x => { try { return k({ x }); } catch { return NaN; } }; };
    return { d1, d2, d3, f1: c(d1), f2: c(d2), f3: c(d3), sym: true };
  } catch { return null; }
}
function rangeFor(f, xs, def = [-6, 6]) {
  if (!xs.length) return def;
  let lo = Math.min(...xs), hi = Math.max(...xs); const w = Math.max(2, hi - lo);
  return [Math.min(def[0], lo - w * 0.35), Math.max(def[1], hi + w * 0.35)].map(v => (Math.abs(v) > 40 ? Math.sign(v) * 40 : v));
}
function keyPts(f, ast, a, b) {
  const out = []; const dd = derivs(ast);
  for (const x of roots(f, a, b, 1500)) out.push([x, 0]);
  if (dd) for (const x of roots(dd.f1, a, b, 1500)) { const y = f(x); if (isFinite(y)) out.push([x, y]); }
  if (a <= 0 && b >= 0 && isFinite(f(0))) out.push([0, f(0)]);
  return out;
}
const interval = F => form(F.inp.body, [{ type: 'heading', label: 'Suchbereich' }, { k: 'xa', label: 'von x =', value: '-10' }, { k: 'xb', label: 'bis x =', value: '10' }], () => F._upd());

/* ================= Wertetabelle & Plotter ================= */
const plotter = {
  path: '/plotter', title: 'Wertetabelle und Graphenplotter', sym: 'f(x)', desc: 'Bis zu vier Funktionen zeichnen mit Wertetabelle.', keys: 'graph zeichnen funktion',
  intro: 'Gib Funktionsterme ein, z. B. <code>x^2-3</code>, <code>2sin(x)</code>, <code>e^(-x)</code> oder <code>sqrt(x)</code>. Fahre mit der Maus über den Graphen, um Werte abzulesen.',
  render(F) {
    const fm = form(F.inp.body, [
      { k: 'f', label: 'f(x) =', type: 'text', value: '0,5x^2-2' }, { k: 'g', label: 'g(x) =', type: 'text', value: '2sin(x)' },
      { k: 'h', label: 'h(x) =', type: 'text', value: '' }, { k: 'k', label: 'k(x) =', type: 'text', value: '' },
      { type: 'heading', label: 'Wertetabelle' },
      { k: 'x0', label: 'von x =', value: '-3' }, { k: 'x1', label: 'bis x =', value: '3' }, { k: 'dx', label: 'Schrittweite', value: '0,5' },
    ], upd);
    const P = new Plot(F.viz.body, { height: 460 });
    const legend = h('div', { class: 'legend' }); F.viz.body.append(legend);
    function upd() {
      const v = fm.get(); const fs = [];
      for (const [i, k] of ['f', 'g', 'h', 'k'].entries()) {
        const src = fm.raw(k).trim(); if (!src) continue;
        try { const r = fn(src); fs.push({ name: k, ...r, color: PAL[i] }); } catch (e) { F.res.set(err(`${k}(x): ${e.message}`)); return; }
      }
      if (!fs.length) { F.res.set(note('Gib mindestens eine Funktion ein.')); return; }
      F.res.set(kv(fs.map(q => ({ l: `${q.name}(x)`, ltex: false, tex: `${q.name}(x) = ${toTeX(q.ast)}` }))));
      const key = fs.map(q => q.src).join('|'); if (P._k !== key) { const kp = fs.flatMap(q => keyPts(q.f, q.ast, -6, 6)); P.setView(autoView(fs.map(q => q.f), -6, 6, kp.length > 1 ? kp : [])); P._k = key; }
      P.set(fs.map(q => ({ type: 'fn', f: q.f, color: q.color, label: `${q.name}(x)`, trace: true, name: q.name })));
      legend.innerHTML = ''; fs.forEach(q => legend.append(h('span', null, h('i', { style: { background: q.color } }), `${q.name}(x) = ${q.src}`)));
      let { x0, x1, dx } = v;
      if ([x0, x1, dx].some(Number.isNaN) || dx <= 0 || x1 < x0) { F.steps.set(err('Bitte gültigen Bereich und positive Schrittweite angeben.')); return; }
      const xs = []; for (let x = x0, i = 0; x <= x1 + 1e-9 && i < 400; x += dx, i++) xs.push(round(x, 10));
      F.steps.set(h('div', { class: 'scrollbox' }, table(['x', ...fs.map(q => `${q.name}(x)`)], xs.map(x => [fmt(x), ...fs.map(q => fmt(q.f(x), 4))]))));
      F.steps.querySelector('h2').textContent = 'Wertetabelle';
    }
    upd();
    F.info.set(theory([
      { title: 'Eingabe', text: 'Erlaubt sind + − · : ^, Klammern, <code>sqrt</code>, <code>sin cos tan</code> (Bogenmaß), <code>ln</code>, <code>log</code>, <code>e</code>, <code>pi</code>, <code>abs</code>. Mal-Zeichen kann man weglassen: <code>3x</code>, <code>2(x+1)</code>.' },
      { title: 'Bedienung', text: 'Graph ziehen = verschieben, Strg + Mausrad oder +/− = zoomen, Doppelklick = zurücksetzen.' },
    ]));
  },
};

/* ================= Lineare & exponentielle Funktionen ================= */
const linExp = {
  path: '/linear-exponential', title: 'Lineare und exponentielle Funktionen', sym: 'mx+b', desc: 'Funktionsgleichung aus zwei Punkten – linear und exponentiell im Vergleich.', keys: 'steigung wachstum zerfall',
  intro: 'Zwei Punkte legen eine Gerade fest – und genauso eine Exponentialfunktion. Linear heißt: <b>gleicher Summand</b> pro Schritt. Exponentiell heißt: <b>gleicher Faktor</b> pro Schritt.',
  render(F) {
    const fm = form(F.inp.body, [
      { k: 'show', type: 'seg', label: 'Anzeigen', options: [{ v: 'both', l: 'beide' }, { v: 'lin', l: 'linear' }, { v: 'exp', l: 'exponentiell' }], value: 'both' },
      { type: 'heading', label: 'Punkt P₁ (ziehbar)' }, { k: 'x1', label: 'x₁', value: '0' }, { k: 'y1', label: 'y₁', value: '1' },
      { type: 'heading', label: 'Punkt P₂ (ziehbar)' }, { k: 'x2', label: 'x₂', value: '3' }, { k: 'y2', label: 'y₂', value: '8' },
    ], upd);
    const P = new Plot(F.viz.body, { height: 440, xmin: -2, xmax: 6, ymin: -2, ymax: 12 });
    function upd() {
      const v = fm.get(); const { x1, y1, x2, y2 } = v;
      if ([x1, y1, x2, y2].some(Number.isNaN)) { F.res.set(err('Bitte alle Koordinaten eingeben.')); return; }
      if (x1 === x2) { F.res.set(err('Die Punkte brauchen verschiedene x-Werte.')); return; }
      const m = (y2 - y1) / (x2 - x1), b = y1 - m * x1;
      const expOk = y1 * y2 > 0; const B = expOk ? (y2 / y1) ** (1 / (x2 - x1)) : NaN; const a = expOk ? y1 / B ** x1 : NaN;
      const show = v.show; const res = [];
      if (show !== 'exp') res.push(big(`f(x) = ${polyTeX([round(b, 10), round(m, 10)])}`, 'Linear'));
      if (show !== 'lin') res.push(expOk ? big(`g(x) = ${fmtT(a)}\\cdot ${fmtT(B)}^{x}`, 'Exponentiell') : note('Exponentiell nur möglich, wenn beide y-Werte dasselbe Vorzeichen haben (und ≠ 0 sind).'));
      if (show !== 'lin' && expOk) res.push(kv([{ l: 'Wachstumsfaktor', tex: `b = ${fmtT(B)}` }, { l: B > 1 ? 'Zunahme pro Schritt' : 'Abnahme pro Schritt', tex: `${fmtT(Math.abs(B - 1) * 100, 2)}\\,\\%` }, { l: B > 1 ? 'Verdopplungszeit' : 'Halbwertszeit', tex: B === 1 ? '\\text{–}' : fmtT(Math.log(2) / Math.abs(Math.log(B))) }]));
      F.res.set(...res);
      const st = [];
      if (show !== 'exp') st.push({ t: '<b>Linear:</b> Steigung = Höhenunterschied durch Seitenunterschied', m: [`m = \\frac{y_2-y_1}{x_2-x_1} = \\frac{${fmtT(y2)}-${fmtT(y1, 4).replace(/^-/, '(-') + (y1 < 0 ? ')' : '')}}{${fmtT(x2)}-${x1 < 0 ? `(${fmtT(x1)})` : fmtT(x1)}} = ${fmtT(m)}`, `b = y_1 - m\\cdot x_1 = ${fmtT(y1)} - ${fmtT(m)}\\cdot ${x1 < 0 ? `(${fmtT(x1)})` : fmtT(x1)} = ${fmtT(b)}`] });
      if (show !== 'lin' && expOk) st.push({ t: '<b>Exponentiell:</b> Quotient der y-Werte, dann die passende Wurzel', m: [`b^{${fmtT(x2 - x1)}} = \\frac{${fmtT(y2)}}{${fmtT(y1)}} \\;\\Rightarrow\\; b = \\left(\\frac{${fmtT(y2)}}{${fmtT(y1)}}\\right)^{\\frac{1}{${fmtT(x2 - x1)}}} = ${fmtT(B)}`, `a = \\frac{y_1}{b^{x_1}} = ${fmtT(a)}`] });
      // Vergleichstabelle
      const xs = Array.from({ length: 6 }, (_, i) => round(x1 + i, 6));
      st.push({ t: 'Vergleich pro Schritt um 1', m: [] });
      F.steps.set(stepList(st), table(['x', ...(show !== 'exp' ? ['f(x) linear', 'Änderung'] : []), ...(show !== 'lin' && expOk ? ['g(x) exponentiell', 'Faktor'] : [])],
        xs.map((x, i) => [fmt(x), ...(show !== 'exp' ? [fmt(m * x + b), i ? '+ ' + fmt(m) : ''] : []), ...(show !== 'lin' && expOk ? [fmt(a * B ** x), i ? '· ' + fmt(B) : ''] : [])])));
      const L = [];
      if (show !== 'exp') {
        L.push({ type: 'fn', f: x => m * x + b, color: C.blue, label: 'f linear', trace: true, name: 'f' });
        L.push({ type: 'seg', x1, y1, x2: x1 + 1, y2: y1, color: C.blue, dash: true }, { type: 'seg', x1: x1 + 1, y1, x2: x1 + 1, y2: y1 + m, color: C.blue, dash: true }, { type: 'text', x: x1 + 1, y: y1 + m / 2, text: `m = ${fmt(m)}`, color: C.blue, tag: true, align: 'left' });
      }
      if (show !== 'lin' && expOk) {
        L.push({ type: 'fn', f: x => a * B ** x, color: C.red, label: 'g exponentiell', trace: true, name: 'g', labelPos: 0.65 });
        for (let i = 0; i < 4; i++) { const xa = x1 + i, ya = a * B ** xa; L.push({ type: 'point', x: xa + 1, y: a * B ** (xa + 1), color: C.red, r: 3.5 }); if (i < 3) L.push({ type: 'text', x: xa + 0.5, y: (ya + a * B ** (xa + 1)) / 2, text: `·${fmt(B, 2)}`, color: C.red, dy: -10 }); }
      }
      L.push({ type: 'point', x: x1, y: y1, color: C.ink, label: 'P₁', drag: (x, y) => { fm.set('x1', fmt(round(x, 1))); fm.set('y1', fmt(round(y, 1))); upd(); } });
      L.push({ type: 'point', x: x2, y: y2, color: C.ink, label: 'P₂', drag: (x, y) => { fm.set('x2', fmt(round(x, 1))); fm.set('y2', fmt(round(y, 1))); upd(); } });
      P.set(L);
    }
    upd();
    F.info.set(theory([
      { title: 'Lineare Funktion', f: ['f(x)=m\\cdot x+b'], text: 'm: Steigung (pro x-Schritt kommt m dazu), b: y-Achsenabschnitt.' },
      { title: 'Exponentialfunktion', f: ['g(x)=a\\cdot b^x'], text: 'a: Anfangswert, b: Wachstumsfaktor (b > 1 Wachstum, 0 < b < 1 Zerfall). Prozentuale Änderung p: b = 1 + p/100.' },
      { title: 'Verdopplungs-/Halbwertszeit', f: ['T=\\frac{\\ln 2}{|\\ln b|}'] },
    ]));
  },
};

/* ================= Parabeln ================= */
const parabola = {
  path: '/parabola', title: 'Parabelformen und quadratische Ergänzung', sym: 'x²', desc: 'Normalform, Scheitelpunktform, Nullstellenform – mit ziehbarem Scheitel.', keys: 'quadratische funktion scheitelpunkt pq-formel mitternachtsformel',
  intro: 'Gib die Parabel in einer beliebigen Form ein. Alle anderen Formen werden berechnet. Den <b>Scheitelpunkt kannst du im Graphen ziehen</b>.',
  render(F) {
    const fm = form(F.inp.body, [
      { k: 'form', type: 'seg', label: 'Eingabe als', options: [{ v: 'n', l: 'Normalform' }, { v: 's', l: 'Scheitelform' }, { v: 'z', l: 'Nullstellenform' }], value: 'n' },
      { type: 'note', label: '' },
      { k: 'a', label: 'a', tex: true, value: '0,5' },
      { k: 'b', label: 'b', tex: true, value: '-2' }, { k: 'c', label: 'c', tex: true, value: '-1' },
      { k: 'd', label: 'd (Scheitel-x)', value: '2' }, { k: 'e', label: 'e (Scheitel-y)', value: '-3' },
      { k: 'x1', label: 'x₁', value: '-1' }, { k: 'x2', label: 'x₂', value: '3' },
    ], upd);
    const hint = fm.box.querySelector('.form-note');
    const P = new Plot(F.viz.body, { height: 440 });
    let lastForm = 'n';
    function upd() {
      const v = fm.get(); const f = v.form;
      fm.show('b', f === 'n'); fm.show('c', f === 'n'); fm.show('d', f === 's'); fm.show('e', f === 's'); fm.show('x1', f === 'z'); fm.show('x2', f === 'z');
      hint.innerHTML = tex(f === 'n' ? 'f(x)=ax^2+bx+c' : f === 's' ? 'f(x)=a(x-d)^2+e' : 'f(x)=a(x-x_1)(x-x_2)');
      let { a, b, c } = v;
      if (Number.isNaN(a) || a === 0) { F.res.set(err('a muss eine Zahl ≠ 0 sein.')); return; }
      if (f === 's') { if (Number.isNaN(v.d) || Number.isNaN(v.e)) return; b = -2 * a * v.d; c = a * v.d * v.d + v.e; }
      else if (f === 'z') { if (Number.isNaN(v.x1) || Number.isNaN(v.x2)) return; b = -a * (v.x1 + v.x2); c = a * v.x1 * v.x2; }
      else if (Number.isNaN(b) || Number.isNaN(c)) { F.res.set(err('Bitte a, b, c eingeben.')); return; }
      lastForm = f;
      const d = -b / (2 * a), e = c - b * b / (4 * a), D = b * b - 4 * a * c;
      const rts = D > 1e-12 ? [(-b - Math.sqrt(D)) / (2 * a), (-b + Math.sqrt(D)) / (2 * a)].sort((p, q) => p - q) : Math.abs(D) <= 1e-12 ? [d] : [];
      const A = fmtT(a), pa = Math.abs(a) === 1 ? (a < 0 ? '-' : '') : A;
      const sf = `f(x) = ${pa}${Math.abs(d) < 1e-12 ? 'x^2' : `\\left(x ${sgn(-d)}\\right)^2`} ${Math.abs(e) < 1e-12 ? '' : sgn(e)}`;
      const zf = rts.length === 2 ? `f(x) = ${pa}(x ${sgn(-rts[0])})(x ${sgn(-rts[1])})` : rts.length === 1 ? `f(x) = ${pa}(x ${sgn(-rts[0])})^2` : null;
      F.res.set(
        big(`f(x) = ${polyTeX([round(c, 10), round(b, 10), round(a, 10)])}`, 'Normalform'),
        big(sf, 'Scheitelpunktform'),
        zf ? big(zf.replace(/\(x \+0\)/g, 'x').replace(/\(x -0\)/g, 'x'), 'Nullstellenform') : note('Keine Nullstellenform: Die Parabel hat keine Nullstellen.'),
        kv([{ l: 'Scheitelpunkt', tex: `S${pt(d, e)}`, hi: true }, { l: 'Öffnung', v: (a > 0 ? 'nach oben' : 'nach unten') + (Math.abs(a) > 1 ? ', gestreckt' : Math.abs(a) < 1 ? ', gestaucht' : '') }, { l: 'Nullstellen', tex: rts.length ? rts.map((r, i) => `x_{${i + 1}} = ${fmtT(r)}`).join(',\\; ') : '\\text{keine}' }, { l: 'y-Achsenabschnitt', tex: `(0\\,|\\,${fmtT(c)})` }, { l: 'Diskriminante', tex: `D = b^2-4ac = ${fmtT(D)}` }]));
      // quadratische Ergänzung
      const q = b / a, r = c / a;
      F.steps.set(stepList([
        { t: '<b>Quadratische Ergänzung</b> – a ausklammern', m: `f(x) = ${A}\\left(x^2 ${sgn(q)}x ${sgn(r)}\\right)` },
        { t: `Die Hälfte von ${tex(fmtT(q))} ist ${tex(fmtT(q / 2))}. Ihr Quadrat ergänzen und gleich wieder abziehen`, m: `f(x) = ${A}\\left(x^2 ${sgn(q)}x + ${fmtT((q / 2) ** 2)} - ${fmtT((q / 2) ** 2)} ${sgn(r)}\\right)` },
        { t: 'Die ersten drei Glieder sind eine binomische Formel', m: `f(x) = ${A}\\left(\\left(x ${sgn(q / 2)}\\right)^2 ${sgn(r - (q / 2) ** 2)}\\right)` },
        { t: 'Ausmultiplizieren', m: `${sf} \\quad\\Rightarrow\\quad S${pt(d, e)}` },
        { t: '<b>Nullstellen</b> mit der Mitternachtsformel (abc-Formel)', m: `x_{1,2} = \\frac{-b\\pm\\sqrt{b^2-4ac}}{2a} = \\frac{${fmtT(-b)}\\pm\\sqrt{${fmtT(D)}}}{${fmtT(2 * a)}}${D < -1e-12 ? '\\quad (D<0:\\text{ keine Lösung})' : ` \\;\\Rightarrow\\; ${rts.map((x, i) => `x_{${i + 1}} = ${fmtT(x)}`).join(',\\;')}`}` },
        { t: 'Oder mit der pq-Formel (Normalform durch a teilen)', m: `x_{1,2} = -\\frac{p}{2}\\pm\\sqrt{\\left(\\frac{p}{2}\\right)^2-q},\\quad p=${fmtT(q)},\\; q=${fmtT(r)}` },
      ]));
      const xr = rangeFor(null, [d, ...rts], [d - 5, d + 5]);
      const fv = x => a * x * x + b * x + c;
      if (!P._init) { P.setView(autoView([fv], xr[0], xr[1], [[d, e], [0, c]])); P._init = true; }
      P.set([
        { type: 'vline', x: d, color: C.gray, dash: true },
        { type: 'fn', f: fv, color: C.green, label: 'f', trace: true, name: 'f' },
        { type: 'fn', f: x => x * x, color: '#c9cfc0', width: 1.5, dash: [4, 4], label: 'Normalparabel', labelPos: 0.6 },
        ...rts.map((x, i) => ({ type: 'point', x, y: 0, color: C.red, label: `x${rts.length > 1 ? i + 1 : ''} = ${fmt(x, 2)}`, labelBelow: true })),
        { type: 'point', x: 0, y: c, color: C.blue, r: 4 },
        { type: 'point', x: d, y: e, color: C.green, label: `S${ptS(d, e)}`, drag: (x, y) => { fm.set('form', 's'); fm.set('d', fmt(round(x, 1))); fm.set('e', fmt(round(y, 1))); upd(); } },
      ]);
      void lastForm;
    }
    upd();
    F.info.set(theory([
      { title: 'Die drei Formen', f: ['f(x)=ax^2+bx+c', 'f(x)=a(x-d)^2+e', 'f(x)=a(x-x_1)(x-x_2)'], text: 'Scheitelpunkt S(d | e), Nullstellen x₁, x₂.' },
      { title: 'Scheitelpunkt direkt', f: ['d=-\\frac{b}{2a},\\quad e=f(d)'] },
      { title: 'Diskriminante', text: 'D = b² − 4ac. D &gt; 0: zwei Nullstellen, D = 0: eine (doppelte), D &lt; 0: keine.' },
    ]));
  },
};

/* ================= Interpolation / Steckbrief ================= */
function gaussFrac(M) { // M: Array von Zeilen (Frac), erweitert; gibt Lösung oder null
  const n = M.length, m = M[0].length - 1; M = M.map(r => r.map(x => Frac.of(x)));
  let row = 0; const piv = [];
  for (let col = 0; col < m && row < n; col++) {
    let p = row; while (p < n && M[p][col].isZero()) p++;
    if (p === n) continue;
    [M[row], M[p]] = [M[p], M[row]];
    const inv = M[row][col].inv(); M[row] = M[row].map(x => x.mul(inv));
    for (let r = 0; r < n; r++) if (r !== row && !M[r][col].isZero()) { const f = M[r][col]; M[r] = M[r].map((x, j) => x.sub(M[row][j].mul(f))); }
    piv.push(col); row++;
  }
  for (let r = row; r < n; r++) if (!M[r][m].isZero()) return { none: true };
  if (piv.length < m) return { many: true, M, piv };
  const sol = Array(m); piv.forEach((c, i) => { sol[c] = M[i][m]; }); return { sol };
}
const interpolation = {
  path: '/interpolation', title: 'ganzrationale Funktionen interpolieren', sym: 'Σaₖxᵏ', desc: 'Steckbriefaufgaben: Polynom aus Punkten und Bedingungen.', keys: 'steckbrief rekonstruktion polynom',
  intro: 'Schreibe pro Zeile eine Bedingung: <code>f(1)=2</code>, <code>f\'(0)=0</code> (Extremstelle), <code>f\'\'(2)=0</code> (Wendestelle). Der Grad ergibt sich aus der Anzahl der Bedingungen.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'c', label: 'Bedingungen', type: 'area', rows: 6, value: "f(0)=0\nf(2)=4\nf'(2)=0\nf(-1)=-5" },
      { k: 'deg', label: 'Grad', type: 'select', options: [{ v: 'auto', l: 'automatisch (Anzahl − 1)' }, ...[1, 2, 3, 4, 5, 6].map(d => ({ v: String(d), l: String(d) }))], value: 'auto' }], upd);
    const ex = h('div', { class: 'btnrow' }, [['Punkte', 'f(-2)=3\nf(0)=-1\nf(1)=0\nf(3)=8'], ['Hochpunkt + Ursprung', "f(0)=0\nf(2)=4\nf'(2)=0"], ['Sattelpunkt', "f(0)=1\nf'(0)=0\nf''(0)=0\nf(1)=2"], ['Achsensymmetrisch', "f(0)=2\nf(2)=0\nf'(0)=0\nf'(2)=0\nf(-2)=0"]].map(([l, t]) => btn(l, () => { fm.set('c', t); upd(); })));
    F.inp.body.append(ex);
    const P = new Plot(F.viz.body, { height: 440 });
    function upd() {
      const lines = fm.get().c.split(/\n|;/).map(s => s.trim()).filter(Boolean);
      const conds = [];
      for (const l of lines) {
        const m = l.replace(/\s/g, '').replace(/[’´`]/g, "'").match(/^f('{0,3})\(([^)]+)\)=(.+)$/);
        if (!m) { F.res.set(err(`Zeile „${l}“ nicht verstanden. Form: f(x)=y, f'(x)=y oder f''(x)=y`)); F.steps.hide(); return; }
        const x = Frac.parse(m[2]) || Frac.of(num(m[2])), y = Frac.parse(m[3]) || Frac.of(num(m[3]));
        if (!x || !y || Number.isNaN(x.toNumber()) || Number.isNaN(y.toNumber())) { F.res.set(err(`Zahl in „${l}“ ungültig.`)); return; }
        conds.push({ k: m[1].length, x, y, src: l });
      }
      if (!conds.length) { F.res.set(note('Gib Bedingungen ein.')); return; }
      const dg = fm.get().deg === 'auto' ? conds.length - 1 : +fm.get().deg;
      const nC = dg + 1;
      const fall = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r *= n - i; return r; };
      const rows = conds.map(c => { const r = []; for (let j = dg; j >= 0; j--) { const co = fall(j, c.k); r.push(co === 0 ? Frac.of(0) : Frac.of(co).mul(powF(c.x, j - c.k))); } r.push(c.y); return r; });
      const names = Array.from({ length: nC }, (_, i) => String.fromCharCode(97 + i));
      const genF = names.map((n, i) => { const p = dg - i; return n + (p === 0 ? '' : p === 1 ? 'x' : `x^{${p}}`); }).join('+');
      const R = gaussFrac(rows);
      const lgs = `\\begin{aligned}${rows.map(r => r.slice(0, -1).map((c, i) => (c.isZero() ? '' : `${c.sign() < 0 ? '-' : '+'}${c.eq(1) || c.eq(-1) ? '' : (c.sign() < 0 ? c.neg() : c).tex()}${names[i]}`)).join('').replace(/^\+/, '') + ` &= ${r[r.length - 1].tex()}`).join('\\\\')}\\end{aligned}`;
      const st = [
        { t: `Ansatz: Polynom vom Grad ${dg} mit ${nC} Unbekannten`, m: `f(x) = ${genF}` },
        dg >= 1 ? { t: 'Ableitungen', m: [`f'(x) = ${names.slice(0, dg).map((n, i) => { const p = dg - i; return `${p === 1 ? '' : p}${n}${p - 1 === 0 ? '' : p - 1 === 1 ? 'x' : `x^{${p - 1}}`}`; }).join('+')}`] } : null,
        { t: 'Bedingungen einsetzen ergibt ein lineares Gleichungssystem', m: lgs },
      ];
      if (conds.length < nC) st.push({ t: `Achtung: ${nC} Unbekannte, aber nur ${conds.length} Bedingungen.` });
      if (R.none) { F.res.set(err('Das Gleichungssystem hat keine Lösung – die Bedingungen widersprechen sich.')); F.steps.set(stepList(st)); P.set([]); return; }
      if (R.many) { F.res.set(err('Die Bedingungen reichen nicht für eine eindeutige Funktion. Füge Bedingungen hinzu oder senke den Grad.')); F.steps.set(stepList(st)); return; }
      const coef = R.sol.map(x => x.toNumber()).reverse(); // aufsteigend
      st.push({ t: 'Lösen (Gauß-Verfahren)', m: R.sol.map((x, i) => `${names[i]} = ${x.tex()}`).join(',\\quad ') });
      const exact = R.sol.map(x => x);
      const tx = exact.map((c, i) => ({ c, p: dg - i })).filter(o => !o.c.isZero()).map((o, i) => { const s = o.c.sign() < 0 ? '-' : i ? '+' : ''; const a = o.c.sign() < 0 ? o.c.neg() : o.c; const cs = a.eq(1) && o.p ? '' : a.tex(); return s + cs + (o.p === 0 ? '' : o.p === 1 ? 'x' : `x^{${o.p}}`); }).join('') || '0';
      F.res.set(big(`f(x) = ${tx}`), kv(conds.map(c => ({ l: c.src, tex: `${"f" + "'".repeat(c.k)}(${c.x.tex()}) = ${fmtT(peval(derivN(coef, c.k), c.x.toNumber()))}\\;\\checkmark` }))));
      F.steps.set(stepList(st));
      const f = x => peval(coef, x);
      const px = conds.map(c => c.x.toNumber());
      const xr = rangeFor(f, px, [Math.min(...px) - 1, Math.max(...px) + 1]);
      P.setView(autoView([f], xr[0], xr[1], conds.filter(c => c.k === 0).map(c => [c.x.toNumber(), c.y.toNumber()])));
      P.set([{ type: 'fn', f, color: C.green, label: 'f', trace: true, name: 'f' },
        ...conds.filter(c => c.k === 0).map(c => ({ type: 'point', x: c.x.toNumber(), y: c.y.toNumber(), color: C.red, label: ptS(c.x.toNumber(), c.y.toNumber()) })),
        ...conds.filter(c => c.k === 1).map(c => { const x0 = c.x.toNumber(), y0 = f(x0), m = c.y.toNumber(); return { type: 'seg', x1: x0 - 1, y1: y0 - m, x2: x0 + 1, y2: y0 + m, color: C.blue, width: 3, label: `f'=${fmt(m)}` }; }),
        ...conds.filter(c => c.k === 2).map(c => ({ type: 'point', x: c.x.toNumber(), y: f(c.x.toNumber()), color: C.purple, hollow: true, label: "f''=" + fmt(c.y.toNumber()) }))]);
    }
    const powF = (x, k) => { let r = Frac.of(1); for (let i = 0; i < k; i++) r = r.mul(x); return r; };
    const derivN = (c, k) => { for (let i = 0; i < k; i++) c = pder(c); return c; };
    upd();
    F.info.set(theory([
      { title: 'Typische Übersetzungen', text: '„geht durch P(1|2)“ → f(1) = 2 · „Extremum bei x = 3“ → f′(3) = 0 · „Wendepunkt bei x = 0“ → f″(0) = 0 · „Steigung 2 bei x = 1“ → f′(1) = 2 · „berührt die x-Achse bei 4“ → f(4) = 0 und f′(4) = 0' },
      { title: 'Symmetrie nutzen', text: 'Achsensymmetrisch zur y-Achse: nur gerade Exponenten. Punktsymmetrisch zum Ursprung: nur ungerade Exponenten. Das spart Unbekannte.' },
    ]));
  },
};

/* ================= e-Funktionen ================= */
const efunc = {
  path: '/e-function', title: 'e-Funktionen', sym: 'eˣ', desc: 'f(x) = a·e^(bx+c) + d mit Reglern: Asymptote, Ableitung, Wachstum.', keys: 'exponentialfunktion natürliche',
  intro: 'Verändere die Parameter mit den Reglern und beobachte, wie sich der Graph von f(x) = a·e<sup>bx+c</sup> + d verschiebt, streckt und spiegelt.',
  render(F) {
    const fm = form(F.inp.body, [
      { k: 'a', label: 'a (Streckung)', type: 'range', min: -4, max: 4, step: 0.1, value: 1 },
      { k: 'b', label: 'b (Wachstum)', type: 'range', min: -3, max: 3, step: 0.1, value: 1 },
      { k: 'c', label: 'c (Verschiebung im Exponent)', type: 'range', min: -4, max: 4, step: 0.1, value: 0 },
      { k: 'd', label: 'd (Verschiebung y)', type: 'range', min: -5, max: 5, step: 0.1, value: 0 },
      { k: 'deriv', label: 'Ableitung zeigen', type: 'check', value: false },
    ], upd);
    const P = new Plot(F.viz.body, { height: 440, xmin: -5, xmax: 5, ymin: -5, ymax: 8 });
    function upd() {
      const { a, b, c, d, deriv } = fm.get();
      const ex = `e^{${b === 0 ? '' : (b === 1 ? '' : b === -1 ? '-' : fmtT(b)) + 'x'}${c === 0 ? '' : (b === 0 ? fmtT(c) : sgn(c))}}`.replace('e^{}', 'e^{0}');
      const fT = `${a === 1 ? '' : a === -1 ? '-' : fmtT(a) + '\\cdot '}${ex}${d === 0 ? '' : sgn(d)}`;
      const f = x => a * Math.exp(b * x + c) + d, f1 = x => a * b * Math.exp(b * x + c);
      const zero = a !== 0 && b !== 0 && -d / a > 0 ? (Math.log(-d / a) - c) / b : null;
      const mono = a === 0 || b === 0 ? 'konstant' : a * b > 0 ? 'streng monoton steigend' : 'streng monoton fallend';
      F.res.set(big(`f(x) = ${fT}`), kv([
        { l: 'Asymptote', tex: b === 0 ? '\\text{keine (konstant)}' : `y = ${fmtT(d)}\\;\\text{für } x\\to${b > 0 ? '-' : '+'}\\infty` },
        { l: 'y-Achsenabschnitt', tex: `f(0) = ${fmtT(f(0))}` },
        { l: 'Nullstelle', tex: zero === null ? '\\text{keine}' : `x = \\frac{\\ln\\left(${fmtT(-d / a)}\\right) ${sgn(-c)}}{${fmtT(b)}} \\approx ${fmtT(zero)}` },
        { l: 'Monotonie', v: mono },
        { l: 'Wertebereich', tex: a === 0 || b === 0 ? `\\{${fmtT(f(0))}\\}` : a > 0 ? `]${fmtT(d)};\\,\\infty[` : `]-\\infty;\\,${fmtT(d)}[` },
        { l: 'Ableitung', tex: `f'(x) = ${a * b === 0 ? '0' : `${fmtT(a * b)}\\cdot ${ex}`}` },
        { l: 'Stammfunktion', tex: b === 0 ? `F(x) = ${fmtT(a * Math.exp(c) + d)}x` : `F(x) = ${fmtT(a / b)}\\cdot ${ex}${d === 0 ? '' : sgn(d) + 'x'}` },
        b !== 0 ? { l: b > 0 ? 'Verdopplungszeit' : 'Halbwertszeit', tex: `\\frac{\\ln 2}{${fmtT(Math.abs(b))}} \\approx ${fmtT(Math.log(2) / Math.abs(b))}` } : null,
      ]));
      F.steps.set(stepList([
        { t: 'Die e-Funktion ist ihre eigene Ableitung. Mit der Kettenregel kommt der innere Faktor b dazu', m: `f'(x) = a\\cdot b\\cdot e^{bx+c} = ${fmtT(a)}\\cdot ${fmtT(b)}\\cdot ${ex}` },
        zero !== null ? { t: 'Nullstelle: f(x) = 0 nach x auflösen, dazu ln anwenden', m: [`${fmtT(a)}\\cdot e^{bx+c} = ${fmtT(-d)}`, `e^{bx+c} = ${fmtT(-d / a)} \\;\\Rightarrow\\; bx+c = \\ln(${fmtT(-d / a)}) \\;\\Rightarrow\\; x \\approx ${fmtT(zero)}`] } : { t: 'Keine Nullstelle, weil e<sup>…</sup> immer positiv ist und a·e<sup>…</sup> den Wert −d nie erreicht.' },
      ]));
      P.set([
        { type: 'fn', f: x => Math.exp(x), color: '#c9cfc0', width: 1.5, dash: [4, 4], label: 'eˣ', labelPos: 0.7 },
        b !== 0 ? { type: 'hline', y: d, color: C.gray, dash: true, label: `y = ${fmt(d)}` } : null,
        deriv ? { type: 'fn', f: f1, color: C.purple, label: "f'", trace: true, name: "f'", width: 2 } : null,
        { type: 'fn', f, color: C.red, label: 'f', trace: true, name: 'f', labelPos: 0.35 },
        zero !== null ? { type: 'point', x: zero, y: 0, color: C.red, label: `N(${fmt(zero, 2)} | 0)`, labelBelow: true } : null,
        { type: 'point', x: 0, y: f(0), color: C.blue, label: `(0 | ${fmt(f(0), 2)})` },
      ]);
    }
    upd();
    F.info.set(theory([
      { title: 'Die Zahl e', f: ['e=\\lim_{n\\to\\infty}\\left(1+\\tfrac1n\\right)^n\\approx 2{,}71828'], text: 'Die natürliche Exponentialfunktion eˣ hat an jeder Stelle die Steigung, die ihrem Funktionswert entspricht.' },
      { title: 'Ableiten', f: ['(e^x)\'=e^x', '(e^{bx+c})\'=b\\cdot e^{bx+c}'] },
      { title: 'Gleichungen lösen', f: ['e^x=k\\iff x=\\ln k\\quad(k>0)'] },
    ]));
  },
};

/* ================= Nullstellen ================= */
const zeros = {
  path: '/zeros', title: 'Nullstellen', sym: 'f(x)=0', desc: 'Nullstellen berechnen – pq-Formel, Polynomdivision, Newton-Verfahren.', keys: 'lösen gleichung newton polynomdivision',
  intro: 'Gib eine Funktion ein. Für quadratische Funktionen siehst du die Formel, für Polynome höheren Grades die Polynomdivision, und für alles andere das <b>Newton-Verfahren</b> mit Tangenten.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'f', label: 'f(x) =', type: 'text', value: 'x^3-2x^2-5x+6' }, { k: 'x0', label: 'Newton-Startwert x₀', value: '4' }], upd);
    const iv = interval(F); F._upd = upd;
    const P = new Plot(F.viz.body, { height: 440 });
    function upd() {
      const r = tryFn(fm.raw('f'), F); if (!r) return;
      const { xa, xb } = iv.get(); const { x0 } = fm.get();
      const rs = roots(r.f, xa, xb);
      const pl = poly(r.ast); const deg = pl ? pl.length - 1 : null;
      F.res.set(big(rs.length ? rs.map((x, i) => `x_{${i + 1}} ${Math.abs(round(x, 4) - x) > 1e-9 ? '\\approx' : '='} ${fmtT(x)}`).join(',\\quad ') : '\\text{keine Nullstellen in } [' + fmtT(xa) + ';\\,' + fmtT(xb) + ']', 'Nullstellen'),
        deg ? note(`Polynom vom Grad ${deg} – es hat höchstens ${deg} Nullstellen.`) : null);
      const st = [];
      if (pl && deg === 1) st.push({ t: 'Lineare Gleichung umstellen', m: `${polyTeX(pl)} = 0 \\;\\Rightarrow\\; x = ${fmtT(-pl[0] / pl[1])}` });
      if (pl && deg === 2) {
        const [c, b, a] = pl, p = b / a, q = c / a, D = (p / 2) ** 2 - q;
        st.push({ t: a !== 1 ? 'Durch a teilen (Normalform)' : 'Normalform ablesen', m: `x^2 ${sgn(p)}x ${sgn(q)} = 0 \\quad\\Rightarrow\\quad p = ${fmtT(p)},\\; q = ${fmtT(q)}` });
        st.push({ t: 'pq-Formel', m: `x_{1,2} = -\\frac{p}{2}\\pm\\sqrt{\\left(\\frac{p}{2}\\right)^2-q} = ${fmtT(-p / 2)}\\pm\\sqrt{${fmtT((p / 2) ** 2)} ${sgn(-q)}} = ${fmtT(-p / 2)}\\pm\\sqrt{${fmtT(D)}}` });
        st.push({ t: D < 0 ? 'Unter der Wurzel steht etwas Negatives: keine Lösung.' : D === 0 ? 'Die Wurzel ist 0: genau eine (doppelte) Nullstelle.' : 'Zwei Lösungen.' });
      }
      if (pl && deg >= 3) {
        if (pl[0] === 0) { let k = 0; while (pl[k] === 0) k++; st.push({ t: 'x ausklammern', m: `f(x) = x^{${k}}\\left(${polyTeX(pl.slice(k))}\\right) \\;\\Rightarrow\\; x = 0 \\text{ ist Nullstelle}` }); }
        const intRoot = pl[0] !== 0 && rs.find(x => Number.isInteger(round(x, 9)));
        if (intRoot !== undefined && intRoot !== false) {
          const x1 = round(intRoot, 9);
          // Horner
          const desc = [...pl].reverse(); const out = [desc[0]]; for (let i = 1; i < desc.length; i++) out.push(desc[i] + out[i - 1] * x1);
          const quot = out.slice(0, -1).reverse();
          st.push({ t: `Eine Nullstelle raten (Teiler von ${fmt(pl[0] / pl[pl.length - 1])} ausprobieren)`, m: `f(${x1}) = 0 \\;\\checkmark` });
          st.push({ t: `Polynomdivision durch ${tex(`(x ${sgn(-x1)})`)} (Horner-Schema)`, m: [`\\begin{array}{c|${'c'.repeat(desc.length)}} & ${desc.map(c => fmtT(c)).join(' & ')}\\\\ ${x1} & & ${out.slice(0, -1).map(c => fmtT(c * x1)).join(' & ')}\\\\ \\hline & ${out.map(c => fmtT(c)).join(' & ')}\\end{array}`, `f(x) = (x ${sgn(-x1)})\\left(${polyTeX(quot)}\\right)`] });
          if (quot.length === 3) st.push({ t: 'Den quadratischen Rest mit der pq-Formel lösen (siehe oben).', m: rs.length ? `\\Rightarrow\\; ${rs.map(x => fmtT(x)).join(';\\ ')}` : '' });
        }
      }
      // Newton
      const it = []; let x = Number.isNaN(x0) ? 1 : x0; const dd = derivs(r.ast);
      const df = dd ? dd.f1 : t => numDeriv(r.f, t);
      for (let i = 0; i < 8; i++) { const y = r.f(x), m = df(x); if (!isFinite(y) || !isFinite(m) || m === 0) break; const xn = x - y / m; it.push({ x, y, m, xn }); if (Math.abs(xn - x) < 1e-12) break; x = xn; }
      st.push({ t: '<b>Newton-Verfahren</b>: Tangente anlegen, ihre Nullstelle ist die nächste Näherung', m: dd ? `x_{n+1} = x_n - \\frac{f(x_n)}{f'(x_n)},\\quad f'(x) = ${toTeX(dd.d1)}` : 'x_{n+1} = x_n - \\frac{f(x_n)}{f\'(x_n)}' });
      F.steps.set(stepList(st), table(['n', 'xₙ', 'f(xₙ)', "f′(xₙ)", 'xₙ₊₁'], it.map((o, i) => [String(i), fmt(o.x, 8), fmt(o.y, 6), fmt(o.m, 6), fmt(o.xn, 8)])));
      const xr = rangeFor(r.f, [...rs, ...(Number.isNaN(x0) ? [] : [x0])], [-5, 5]);
      if (!P._last || P._last !== fm.raw('f')) { P.setView(autoView([r.f], xr[0], xr[1], keyPts(r.f, r.ast, xr[0], xr[1]))); P._last = fm.raw('f'); }
      P.set([
        { type: 'fn', f: r.f, color: C.green, label: 'f', trace: true, name: 'f' },
        ...it.slice(0, 4).flatMap((o, i) => [
          { type: 'seg', x1: o.x, y1: 0, x2: o.x, y2: o.y, color: C.amber, dash: [3, 3], width: 1.2 },
          { type: 'seg', x1: o.x, y1: o.y, x2: o.xn, y2: 0, color: C.amber, width: 1.6 },
          { type: 'point', x: o.x, y: o.y, color: C.amber, r: 3.5, label: i === 0 ? 'x₀' : null },
        ]),
        ...rs.map((x, i) => ({ type: 'point', x, y: 0, color: C.red, label: `x${i + 1} = ${fmt(x, 3)}`, labelBelow: i % 2 === 1 })),
        !Number.isNaN(x0) ? { type: 'point', x: x0, y: 0, color: C.amber, hollow: true, drag: (xx) => { fm.set('x0', fmt(round(xx, 2))); upd(); } } : null,
      ]);
    }
    upd();
    F.info.set(theory([
      { title: 'Vorgehen', text: '1. Ausklammern, wenn kein Absolutglied da ist. 2. Quadratisch? pq- oder abc-Formel. 3. Biquadratisch (x⁴, x², Zahl)? Substitution z = x². 4. Sonst: eine Nullstelle raten und Polynomdivision.' },
      { title: 'Satz vom Nullprodukt', f: ['a\\cdot b = 0 \\iff a=0 \\text{ oder } b=0'] },
      { title: 'Newton-Verfahren', text: 'Das orangefarbene Dreieck ist eine Tangente: Sie wird bis zur x-Achse verlängert. Der Startwert x₀ (hohler Punkt) lässt sich auf der x-Achse ziehen.' },
    ]));
  },
};

/* ================= Schnittpunkte ================= */
const intersections = {
  path: '/intersections', title: 'Schnittpunkte', sym: 'f∩g', desc: 'Schnittpunkte zweier Funktionsgraphen durch Gleichsetzen.',
  intro: 'Wo schneiden sich zwei Graphen? Dort, wo beide denselben y-Wert haben – also <b>f(x) = g(x)</b>.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'f', label: 'f(x) =', type: 'text', value: 'x^2-1' }, { k: 'g', label: 'g(x) =', type: 'text', value: '0,5x+2' }], upd);
    const iv = interval(F); F._upd = upd;
    const P = new Plot(F.viz.body, { height: 440 });
    const P2 = new Plot(F.viz.body, { height: 200, ylabel: 'd' });
    F.viz.body.insertBefore(h('p', { class: 'muted' }, 'Differenzfunktion d(x) = f(x) − g(x): Ihre Nullstellen sind die Schnittstellen.'), P2.wrap);
    function upd() {
      const a = tryFn(fm.raw('f'), F, 'f'); if (!a) return; const b = tryFn(fm.raw('g'), F, 'g'); if (!b) return;
      const { xa, xb } = iv.get();
      const d = x => a.f(x) - b.f(x);
      const rs = roots(d, xa, xb);
      F.res.set(rs.length ? kv(rs.map((x, i) => ({ l: `S${i + 1}`, tex: `S_{${i + 1}}${pt(x, a.f(x))}`, hi: true }))) : note('Keine Schnittpunkte im Suchbereich.'));
      const dAst = { t: 'op', op: '-', a: a.ast, b: b.ast };
      const dp = poly(dAst);
      const st = [{ t: 'Gleichsetzen', m: `${toTeX(a.ast)} = ${toTeX(b.ast)}` }, { t: 'Alles auf eine Seite bringen', m: `${niceTeX(dAst)} = 0` }];
      if (dp && dp.length === 3) { const [c, bb, aa] = dp; const p = bb / aa, q = c / aa; st.push({ t: 'pq-Formel', m: `x_{1,2} = ${fmtT(-p / 2)}\\pm\\sqrt{${fmtT((p / 2) ** 2 - q)}}` }); }
      st.push({ t: 'Lösungen in f (oder g) einsetzen, um die y-Koordinaten zu erhalten', m: rs.length ? rs.map(x => `f(${fmtT(x)}) = ${fmtT(a.f(x))}`).join(',\\quad ') : '\\text{–}' });
      F.steps.set(stepList(st));
      const xr = rangeFor(a.f, rs, [-5, 5]);
      const key = fm.raw('f') + fm.raw('g'); if (P._k !== key) { P.setView(autoView([a.f, b.f], xr[0], xr[1], [...rs.map(x => [x, a.f(x)]), ...keyPts(a.f, a.ast, xr[0], xr[1]), ...keyPts(b.f, b.ast, xr[0], xr[1])])); P2.setView(autoView([d], xr[0], xr[1], rs.map(x => [x, 0]))); P._k = key; }
      P.set([{ type: 'fn', f: a.f, color: C.red, label: 'f', trace: true, name: 'f' }, { type: 'fn', f: b.f, color: C.blue, label: 'g', trace: true, name: 'g', labelPos: 0.15 },
        ...rs.flatMap((x, i) => [{ type: 'seg', x1: x, y1: 0, x2: x, y2: a.f(x), color: C.gray, dash: true, width: 1 }, { type: 'point', x, y: a.f(x), color: C.purple, label: `S${i + 1}${ptS(x, a.f(x))}` }])]);
      P2.set([{ type: 'fn', f: d, color: C.purple, label: 'd = f − g', trace: true, name: 'd' }, ...rs.map(x => ({ type: 'point', x, y: 0, color: C.purple }))]);
    }
    upd();
    F.info.set(theory([{ title: 'Vorgehen', text: '1. f(x) = g(x) setzen. 2. Nach x auflösen (alles auf eine Seite, dann Nullstellen bestimmen). 3. x-Werte in eine der Funktionen einsetzen.' }, { title: 'Berührpunkt', text: 'Hat f − g eine doppelte Nullstelle, berühren sich die Graphen nur (gleiche Steigung).' }]));
  },
};

/* ================= Sekanten & Tangenten ================= */
const secTan = {
  path: '/secant-tangent', title: 'Sekanten & Tangenten', sym: '∆y/∆x', desc: 'Vom Differenzenquotienten zur Tangentensteigung – mit h → 0.', keys: 'differenzenquotient differentialquotient änderungsrate normale',
  intro: 'Die Sekante durch zwei Punkte hat die <b>mittlere Änderungsrate</b> als Steigung. Schiebe h gegen 0 – die Sekante wird zur <b>Tangente</b>.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'f', label: 'f(x) =', type: 'text', value: '0,25x^3-x+1' }, { k: 'x0', label: 'Stelle x₀', value: '1' },
      { k: 'h', label: 'Abstand h', type: 'range', min: -3, max: 3, step: 0.01, value: 2 }, { k: 'nor', label: 'Normale zeigen', type: 'check', value: false }], upd);
    const play = btn('▶ h → 0 animieren', () => { let hh = +fm.get().h || 2; const sgnH = Math.sign(hh) || 1; const t = setInterval(() => { hh *= 0.93; if (Math.abs(hh) < 0.01) { hh = 0.01 * sgnH; clearInterval(t); } fm.set('h', String(round(hh, 3))); upd(); }, 40); }, 'primary');
    F.inp.body.append(play);
    const P = new Plot(F.viz.body, { height: 440 });
    function upd() {
      const r = tryFn(fm.raw('f'), F); if (!r) return;
      let { x0, h: hh, nor } = fm.get(); if (Number.isNaN(x0)) return; if (Math.abs(hh) < 1e-9) hh = 1e-9;
      const y0 = r.f(x0), x1 = x0 + hh, y1 = r.f(x1); const ms = (y1 - y0) / hh;
      const dd = derivs(r.ast); const mt = dd ? dd.f1(x0) : numDeriv(r.f, x0);
      const bt = y0 - mt * x0;
      F.res.set(kv([
        { l: 'Sekantensteigung', tex: `m_s = \\frac{f(x_0+h)-f(x_0)}{h} = \\frac{${fmtT(y1)} - ${fmtT(y0, 4).replace(/^-(.*)$/, '($&)')}}{${fmtT(hh)}} \\approx ${fmtT(ms)}` },
        { l: 'Tangentensteigung', tex: `f'(${fmtT(x0)}) = ${fmtT(mt)}`, hi: true },
        dd ? { l: 'Ableitung', tex: `f'(x) = ${toTeX(dd.d1)}` } : null,
        { l: 'Tangente', tex: `t(x) = ${polyTeX([round(bt, 8), round(mt, 8)])}`, hi: true },
        Math.abs(mt) > 1e-12 ? { l: 'Normale', tex: `n(x) = ${polyTeX([round(y0 + x0 / mt, 8), round(-1 / mt, 8)])}` } : { l: 'Normale', tex: `x = ${fmtT(x0)}` },
      ]));
      F.steps.set(stepList([
        { t: 'Berührpunkt', m: `P${pt(x0, y0)}` },
        { t: 'Steigung der Tangente = Ableitung an der Stelle x₀', m: `m = f'(${fmtT(x0)}) = ${fmtT(mt)}` },
        { t: 'In die Geradengleichung y = m·x + b einsetzen und b bestimmen', m: `${fmtT(y0)} = ${fmtT(mt)}\\cdot ${x0 < 0 ? `(${fmtT(x0)})` : fmtT(x0)} + b \\;\\Rightarrow\\; b = ${fmtT(bt)}` },
        { t: 'Normale: steht senkrecht auf der Tangente, also Steigung −1/m', m: Math.abs(mt) > 1e-12 ? `m_n = -\\frac{1}{${fmtT(mt)}} = ${fmtT(-1 / mt)}` : '\\text{Tangente waagrecht} \\Rightarrow \\text{Normale senkrecht}' },
      ]), table(['h', 'Sekantensteigung'], [2, 1, 0.5, 0.1, 0.01, 0.001].map(t => [fmt(t), fmt((r.f(x0 + t) - y0) / t, 6)])));
      if (!P._k || P._k !== fm.raw('f')) { P.setView(autoView([r.f], x0 - 4, x0 + 4, [[x0, y0], ...keyPts(r.f, r.ast, x0 - 4, x0 + 4)])); P._k = fm.raw('f'); }
      P.set([
        { type: 'fn', f: r.f, color: C.green, label: 'f', trace: true, name: 'f' },
        { type: 'line', x1: x0, y1: y0, x2: x1, y2: y1, color: C.blue, width: 2, label: null },
        { type: 'fn', f: x => mt * x + bt, color: C.red, width: 2, dash: [7, 5], label: 'Tangente', labelPos: 0.12 },
        nor ? (Math.abs(mt) > 1e-12 ? { type: 'fn', f: x => y0 - (x - x0) / mt, color: C.purple, width: 1.6, label: 'Normale', labelPos: 0.3 } : { type: 'vline', x: x0, color: C.purple }) : null,
        { type: 'seg', x1: x0, y1: y0, x2: x1, y2: y0, color: C.amber, width: 2, label: `h = ${fmt(hh, 2)}`, ly: 14 },
        { type: 'seg', x1: x1, y1: y0, x2: x1, y2: y1, color: C.amber, width: 2, label: `Δy = ${fmt(y1 - y0, 2)}`, lx: 8 },
        { type: 'point', x: x1, y: y1, color: C.blue, label: 'Q', drag: (x) => { fm.set('h', String(round(x - x0, 2))); upd(); } },
        { type: 'point', x: x0, y: y0, color: C.red, label: 'P', drag: (x) => { fm.set('x0', fmt(round(x, 2))); upd(); } },
      ]);
    }
    upd();
    F.info.set(theory([
      { title: 'Differenzenquotient', f: ['m_s=\\frac{f(x_0+h)-f(x_0)}{h}'], text: 'Mittlere Änderungsrate = Steigung der Sekante.' },
      { title: 'Differentialquotient', f: ["f'(x_0)=\\lim_{h\\to 0}\\frac{f(x_0+h)-f(x_0)}{h}"], text: 'Lokale (momentane) Änderungsrate = Steigung der Tangente.' },
      { title: 'Tangentengleichung', f: ["t(x)=f'(x_0)\\,(x-x_0)+f(x_0)"] },
    ]));
  },
};

/* ================= Ableitung ================= */
const derivative = {
  path: '/derivative', title: 'Ableitung', sym: "f′", desc: 'Ableitungen mit allen Regeln – und der Graph der Ableitung darunter.', keys: 'ableiten differenzieren kettenregel produktregel',
  intro: 'Gib eine Funktion ein. Du bekommst f′, f″ und f‴ und siehst, welche Ableitungsregeln verwendet wurden. Fahre über den Graphen: Wo f′ null ist, hat f eine waagrechte Tangente.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'f', label: 'f(x) =', type: 'text', value: 'x^2*e^(-x)' }, { k: 'show2', label: "f″ zeigen", type: 'check', value: false }], upd);
    const ex = h('div', { class: 'btnrow' }, ['x^4-3x^2+2', 'sin(2x)', 'x*ln(x)', '(x^2+1)/(x-1)', 'sqrt(4-x^2)', 'e^(-x^2)'].map(t => btn(t, () => { fm.set('f', t); upd(); })));
    F.inp.body.append(ex);
    const P = new Plot(F.viz.body, { height: 300 }); const P2 = new Plot(F.viz.body, { height: 240, ylabel: "f′" });
    F.viz.body.insertBefore(h('p', { class: 'muted' }, 'Graph von f'), P.wrap); F.viz.body.insertBefore(h('p', { class: 'muted' }, 'Graph von f′ (Steigung von f)'), P2.wrap);
    let hx = null;
    function upd() {
      const r = tryFn(fm.raw('f'), F); if (!r) return;
      const rules = new Set(); let d1;
      try { d1 = derive(r.ast, 'x', rules); } catch (e) { F.res.set(err(e.message)); return; }
      const dd = derivs(r.ast);
      F.res.set(big(`f'(x) = ${toTeX(dd.d1)}`), big(`f''(x) = ${toTeX(dd.d2)}`), big(`f'''(x) = ${toTeX(dd.d3)}`));
      F.steps.set(h('p', { class: 'muted' }, 'Verwendete Regeln:'), h('div', { class: 'cards' }, [...rules].map(k => h('div', { class: 'tcard' }, h('h3', null, RULES[k][0]), h('div', { class: 'st-m', html: tex(RULES[k][1], true) })))),
        stepList([{ t: 'Direkt nach Anwendung der Regeln', m: `f'(x) = ${toTeX(simplify(d1))}` }, { t: 'Vereinfacht', m: `f'(x) = ${toTeX(dd.d1)}` }]));
      if (P._k !== fm.raw('f')) { const kp = keyPts(r.f, r.ast, -8, 8); const xr = rangeFor(r.f, kp.map(q => q[0]), [-4, 4]); P.setView(autoView([r.f], xr[0], xr[1], keyPts(r.f, r.ast, xr[0], xr[1]))); P2.setView(autoView([dd.f1], xr[0], xr[1], keyPts(dd.f1, dd.d1, xr[0], xr[1]))); P._k = fm.raw('f'); }
      const ext = roots(dd.f1, P.v.xmin, P.v.xmax, 1500);
      const mk = () => [
        { type: 'fn', f: r.f, color: C.green, label: 'f', trace: true, name: 'f' },
        fm.get().show2 ? { type: 'fn', f: dd.f2, color: C.amber, label: "f″", width: 1.8, trace: true, name: "f″" } : null,
        ...ext.map(x => ({ type: 'point', x, y: r.f(x), color: C.red, r: 4.5 })),
        hx !== null ? { type: 'fn', f: x => dd.f1(hx) * (x - hx) + r.f(hx), color: C.red, width: 1.5, dash: [6, 4] } : null,
      ];
      P.set(mk());
      P2.set([{ type: 'fn', f: dd.f1, color: C.purple, label: "f′", trace: true, name: "f′" }, ...ext.map(x => ({ type: 'point', x, y: 0, color: C.red, r: 4.5 })), hx !== null ? { type: 'point', x: hx, y: dd.f1(hx), color: C.red, label: `m = ${fmt(dd.f1(hx), 2)}` } : null]);
      P.canvas.onpointermove = e => { const rc = P.canvas.getBoundingClientRect(); hx = P.ix(e.clientX - rc.left); P.layers = mk(); P2.set([{ type: 'fn', f: dd.f1, color: C.purple, label: "f′", trace: true, name: "f′" }, ...ext.map(x => ({ type: 'point', x, y: 0, color: C.red, r: 4.5 })), { type: 'point', x: hx, y: dd.f1(hx), color: C.red, label: `m = ${fmt(dd.f1(hx), 2)}` }]); };
      P.canvas.onpointerleave = () => { hx = null; P.set(mk()); };
    }
    upd();
    F.info.set(theory([
      { title: 'Grundregeln', f: ["(x^n)'=nx^{n-1}", "(c\\cdot f)'=c\\cdot f'", "(f+g)'=f'+g'"] },
      { title: 'Produkt- & Quotientenregel', f: ["(uv)'=u'v+uv'", "\\left(\\frac uv\\right)'=\\frac{u'v-uv'}{v^2}"] },
      { title: 'Kettenregel', f: ["f(g(x))'=f'(g(x))\\cdot g'(x)"], text: '„Äußere Ableitung mal innere Ableitung“.' },
      { title: 'Wichtige Funktionen', f: ["(e^x)'=e^x,\\;(\\ln x)'=\\tfrac1x", "(\\sin x)'=\\cos x,\\;(\\cos x)'=-\\sin x"] },
    ]));
  },
};

/* ================= Kurvendiskussion ================= */
const curveSketch = {
  path: '/curve-sketching', title: 'Kurvendiskussion', sym: 'f″', desc: 'Komplette Funktionsuntersuchung: Nullstellen, Extrema, Wendepunkte, Symmetrie.', keys: 'extrempunkte hochpunkt tiefpunkt wendepunkt monotonie krümmung',
  intro: 'Gib eine Funktion ein und erhalte eine vollständige Kurvendiskussion mit Rechenweg und beschriftetem Graphen.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'f', label: 'f(x) =', type: 'text', value: 'x^3-3x^2+4' }], upd);
    const iv = interval(F); F._upd = upd;
    const P = new Plot(F.viz.body, { height: 460 });
    function upd() {
      const r = tryFn(fm.raw('f'), F); if (!r) return;
      const { xa, xb } = iv.get(); const dd = derivs(r.ast); if (!dd) { F.res.set(err('Kann diese Funktion nicht ableiten.')); return; }
      const f = r.f;
      const zs = roots(f, xa, xb), cand = roots(dd.f1, xa, xb), wcand = roots(dd.f2, xa, xb);
      const ext = cand.map(x => { const s = dd.f2(x); let kind = s < -1e-9 ? 'H' : s > 1e-9 ? 'T' : null; if (!kind) { const l = dd.f1(x - 1e-4), rr = dd.f1(x + 1e-4); kind = l > 0 && rr < 0 ? 'H' : l < 0 && rr > 0 ? 'T' : 'S'; } return { x, y: f(x), kind, s }; });
      const wps = wcand.filter(x => { const l = dd.f2(x - 1e-4), rr = dd.f2(x + 1e-4); return l * rr < 0 || Math.abs(dd.f3(x)) > 1e-9; }).map(x => ({ x, y: f(x), m: dd.f1(x) }));
      const sym = (() => { let ev = true, od = true; for (let i = 1; i <= 25; i++) { const x = i * 0.37; const a = f(x), b = f(-x); if (!isFinite(a) || !isFinite(b)) continue; if (Math.abs(a - b) > 1e-8 * (1 + Math.abs(a))) ev = false; if (Math.abs(a + b) > 1e-8 * (1 + Math.abs(a))) od = false; } return ev ? 'achsensymmetrisch zur y-Achse' : od ? 'punktsymmetrisch zum Ursprung' : 'keine einfache Symmetrie'; })();
      const lim = s => { const v1 = f(s * 1e3), v2 = f(s * 1e5); if (!isFinite(v2)) return isFinite(v1) ? (Math.abs(v1) > 1e6 ? (v1 > 0 ? '\\infty' : '-\\infty') : fmtT(v1)) : '\\text{nicht definiert}'; if (Math.abs(v2) > 1e8) return v2 > 0 ? '\\infty' : '-\\infty'; return fmtT(round(v2, 4)); };
      const defGaps = []; for (let i = 0; i <= 400; i++) { const x = xa + (xb - xa) * i / 400; if (!isFinite(f(x))) defGaps.push(x); }
      const nm = { H: 'Hochpunkt', T: 'Tiefpunkt', S: 'Sattelpunkt' };
      F.res.set(kv([
        { l: 'Definitionsbereich', tex: defGaps.length ? '\\text{eingeschränkt (Lücken im Graphen)}' : '\\mathbb{R}' },
        { l: 'Symmetrie', v: sym },
        { l: 'y-Achsenabschnitt', tex: isFinite(f(0)) ? pt(0, f(0)) : '\\text{keiner}' },
        { l: 'Nullstellen', tex: zs.length ? zs.map(x => fmtT(x)).join(';\\ ') : '\\text{keine}' },
        { l: 'Extrempunkte', tex: ext.length ? ext.map(e => `${e.kind}${pt(e.x, e.y)}`).join(',\\ ') : '\\text{keine}', hi: true },
        { l: 'Wendepunkte', tex: wps.length ? wps.map(w => `W${pt(w.x, w.y)}`).join(',\\ ') : '\\text{keine}', hi: true },
        { l: 'Verhalten für x → ±∞', tex: `x\\to-\\infty: ${lim(-1)},\\quad x\\to+\\infty: ${lim(1)}` },
      ]));
      const st = [
        { t: 'Ableitungen', m: [`f'(x) = ${toTeX(dd.d1)}`, `f''(x) = ${toTeX(dd.d2)}`, `f'''(x) = ${toTeX(dd.d3)}`] },
        { t: '<b>Nullstellen:</b> f(x) = 0', m: zs.length ? zs.map((x, i) => `x_{${i + 1}} = ${fmtT(x)}`).join(',\\;') : '\\text{keine}' },
        { t: '<b>Notwendige Bedingung</b> für Extrema: f′(x) = 0', m: `${toTeX(dd.d1)} = 0 \\;\\Rightarrow\\; ${cand.length ? cand.map(x => `x = ${fmtT(x)}`).join(',\\;') : '\\text{keine Lösung}'}` },
        ext.length ? { t: '<b>Hinreichende Bedingung:</b> Vorzeichen von f″ prüfen (f″ &lt; 0: Hochpunkt, f″ &gt; 0: Tiefpunkt)', m: ext.map(e => `f''(${fmtT(e.x)}) = ${fmtT(e.s)} ${e.s < -1e-9 ? '< 0 \\Rightarrow H' : e.s > 1e-9 ? '> 0 \\Rightarrow T' : '= 0 \\Rightarrow \\text{VZW prüfen: }' + e.kind}${pt(e.x, e.y)}`) } : null,
        { t: '<b>Wendepunkte:</b> f″(x) = 0 und f‴(x) ≠ 0', m: wps.length ? wps.map(w => `f'''(${fmtT(w.x)}) = ${fmtT(dd.f3(w.x))} \\neq 0 \\Rightarrow W${pt(w.x, w.y)}`) : '\\text{keine}' },
        wps.length ? { t: 'Wendetangente(n)', m: wps.map(w => `t(x) = ${polyTeX([round(w.y - w.m * w.x, 8), round(w.m, 8)])}`) } : null,
      ];
      // Monotonie-Tabelle
      const pts = [xa, ...cand, xb];
      const mono = []; for (let i = 0; i < pts.length - 1; i++) { const m = (pts[i] + pts[i + 1]) / 2; mono.push([`]${fmt(pts[i], 2)}; ${fmt(pts[i + 1], 2)}[`, dd.f1(m) > 0 ? 'f′ &gt; 0' : 'f′ &lt; 0', dd.f1(m) > 0 ? '↗ steigend' : '↘ fallend', dd.f2(m) > 0 ? '∪ linksgekrümmt' : dd.f2(m) < 0 ? '∩ rechtsgekrümmt' : '–']); }
      F.steps.set(stepList(st), h('div', { class: 'form-heading' }, 'Monotonie (zwischen den Extremstellen)'), table(['Intervall', 'f′', 'Monotonie', 'Krümmung (Mitte)'], mono));
      const xr = rangeFor(f, [...zs, ...cand, ...wcand], [-4, 4]);
      if (P._k !== fm.raw('f')) { P.setView(autoView([f], xr[0], xr[1], [...ext.map(e => [e.x, e.y]), ...wps.map(w => [w.x, w.y]), ...zs.map(x => [x, 0])])); P._k = fm.raw('f'); }
      P.set([
        { type: 'fn', f, color: C.green, label: 'f', trace: true, name: 'f' },
        ...wps.map(w => ({ type: 'fn', f: x => w.m * (x - w.x) + w.y, color: C.purple, width: 1.4, dash: [6, 4] })),
        ...zs.map(x => ({ type: 'point', x, y: 0, color: C.gray, r: 4 })),
        ...ext.map(e => ({ type: 'point', x: e.x, y: e.y, color: e.kind === 'H' ? C.red : e.kind === 'T' ? C.blue : C.amber, label: `${e.kind}${ptS(e.x, e.y)}`, labelBelow: e.kind === 'T' })),
        ...wps.map(w => ({ type: 'point', x: w.x, y: w.y, color: C.purple, label: `W${ptS(w.x, w.y)}`, hollow: true, labelLeft: true })),
        isFinite(f(0)) ? { type: 'point', x: 0, y: f(0), color: C.ink, r: 3.5 } : null,
      ]);
    }
    upd();
    F.info.set(theory([
      { title: 'Extrempunkte', text: 'Notwendig: f′(x₀) = 0. Hinreichend: f″(x₀) &lt; 0 → Hochpunkt, f″(x₀) &gt; 0 → Tiefpunkt. Ist f″(x₀) = 0, das Vorzeichen von f′ links und rechts prüfen.' },
      { title: 'Wendepunkte', text: 'Notwendig: f″(x₀) = 0. Hinreichend: f‴(x₀) ≠ 0. Ein Wendepunkt mit waagrechter Tangente heißt Sattelpunkt.' },
      { title: 'Symmetrie', f: ['f(-x)=f(x)\\;\\Rightarrow\\;\\text{achsensymmetrisch}', 'f(-x)=-f(x)\\;\\Rightarrow\\;\\text{punktsymmetrisch}'] },
    ]));
  },
};

/* ================= Integration ================= */
const integration = {
  path: '/integration', title: 'Integration', sym: '∫', desc: 'Stammfunktionen und bestimmte Integrale – mit Riemann-Summen.', keys: 'stammfunktion integral riemann obersumme untersumme',
  intro: 'Das Integral ist der Grenzwert von Rechtecksummen. Erhöhe die Anzahl der Rechtecke und sieh zu, wie sich die Summe dem Integral nähert.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'f', label: 'f(x) =', type: 'text', value: '0,5x^2+1' }, { k: 'a', label: 'untere Grenze a', value: '0' }, { k: 'b', label: 'obere Grenze b', value: '3' },
      { k: 'n', label: 'Rechtecke n', type: 'range', min: 1, max: 100, step: 1, value: 6 },
      { k: 'kind', type: 'seg', label: 'Rechteckhöhe', options: [{ v: 'l', l: 'links' }, { v: 'm', l: 'Mitte' }, { v: 'r', l: 'rechts' }], value: 'l' }], upd);
    const P = new Plot(F.viz.body, { height: 440 });
    function upd() {
      const r = tryFn(fm.raw('f'), F); if (!r) return;
      const { a, b, n, kind } = fm.get(); if (Number.isNaN(a) || Number.isNaN(b)) return;
      const I = simpson(r.f, a, b, 4000);
      let Fx = null; try { Fx = integrate(r.ast); } catch { Fx = null; }
      const FA = Fx ? nice(Fx) : null; const Fc = FA ? (() => { const c = compile(FA); return x => c({ x }); })() : null;
      const w = (b - a) / n; let S = 0; const rects = [];
      for (let i = 0; i < n; i++) { const xi = a + i * w; const xs = kind === 'l' ? xi : kind === 'r' ? xi + w : xi + w / 2; const y = r.f(xs); S += y * w; rects.push({ x: xi, w, y }); }
      F.res.set(Fx ? big(`F(x) = ${toTeX(FA)} + C`, 'Stammfunktion') : note('Für diese Funktion kenne ich keine Stammfunktion in geschlossener Form – das bestimmte Integral wird numerisch berechnet.'),
        big(`\\int_{${fmtT(a)}}^{${fmtT(b)}} ${toTeX(r.ast)}\\,dx ${Fc ? '=' : '\\approx'} ${fmtT(Fc ? Fc(b) - Fc(a) : I, 6)}`, 'Bestimmtes Integral'),
        kv([{ l: `Riemann-Summe (n = ${n})`, tex: `S_{${n}} = ${fmtT(S, 6)}` }, { l: 'Abweichung', tex: fmtT(S - I, 6) }]));
      F.steps.set(stepList([
        Fx ? { t: 'Stammfunktion bilden (Potenzregel rückwärts: Exponent + 1, durch neuen Exponenten teilen)', m: `F(x) = ${toTeX(FA)}` } : null,
        Fc ? { t: 'Hauptsatz: obere minus untere Grenze einsetzen', m: `\\left[F(x)\\right]_{${fmtT(a)}}^{${fmtT(b)}} = F(${fmtT(b)}) - F(${fmtT(a)}) = ${fmtT(Fc(b), 6)} - ${Fc(a) < 0 ? `(${fmtT(Fc(a), 6)})` : fmtT(Fc(a), 6)} = ${fmtT(Fc(b) - Fc(a), 6)}` } : { t: 'Numerische Integration (Simpson-Regel)', m: `\\approx ${fmtT(I, 6)}` },
        { t: `Rechtecksumme mit n = ${n} Rechtecken der Breite Δx = ${fmt(w, 4)}`, m: `S_{${n}} = \\sum_{i=1}^{${n}} f(x_i)\\cdot\\Delta x = ${fmtT(S, 6)}` },
      ]), table(['n', 'Summe links', 'Summe Mitte', 'Summe rechts'], [4, 10, 50, 100, 1000].map(k => { const ww = (b - a) / k; let L = 0, M = 0, R = 0; for (let i = 0; i < k; i++) { const xi = a + i * ww; L += r.f(xi) * ww; M += r.f(xi + ww / 2) * ww; R += r.f(xi + ww) * ww; } return [String(k), fmt(L, 6), fmt(M, 6), fmt(R, 6)]; })));
      if (P._k !== fm.raw('f') + a + b) { P.setView(autoView([r.f], Math.min(a, b) - 1.5, Math.max(a, b) + 1.5)); P._k = fm.raw('f') + a + b; }
      P.set([
        ...rects.map(q => ({ type: 'rect', x: q.x, y: Math.min(0, q.y), w: q.w, h: Math.abs(q.y), fill: alpha(q.y >= 0 ? C.blue : C.red, 0.22), stroke: q.y >= 0 ? C.blue : C.red, under: true })),
        { type: 'fn', f: r.f, color: C.green, label: 'f', trace: true, name: 'f' },
        Fc ? { type: 'fn', f: Fc, color: C.purple, width: 1.6, dash: [6, 4], label: 'F', labelPos: 0.2 } : null,
        { type: 'vline', x: a, color: C.gray, dash: true, label: 'a' }, { type: 'vline', x: b, color: C.gray, dash: true, label: 'b' },
      ]);
    }
    upd();
    F.info.set(theory([
      { title: 'Hauptsatz', f: ['\\int_a^b f(x)\\,dx = F(b)-F(a)'], text: 'F ist eine Stammfunktion: F′ = f.' },
      { title: 'Wichtige Stammfunktionen', f: ['\\int x^n dx=\\frac{x^{n+1}}{n+1}+C', '\\int e^x dx=e^x+C', '\\int\\tfrac1x dx=\\ln|x|+C', '\\int \\sin x\\,dx=-\\cos x+C'] },
      { title: 'Vorzeichen', text: 'Flächen unterhalb der x-Achse zählen beim Integral <b>negativ</b> (rot). Für Flächeninhalte siehe „Integrale und Flächen“.' },
    ]));
  },
};

/* ================= Flächen ================= */
const area = {
  path: '/area', title: 'Integrale und Flächen', sym: 'A=∫', desc: 'Flächen zwischen Graph und x-Achse oder zwischen zwei Graphen.', keys: 'flächeninhalt zwischen zwei kurven',
  intro: 'Bei Flächen muss man an den <b>Nullstellen</b> (bzw. Schnittstellen) aufteilen, sonst heben sich Flächenstücke ober- und unterhalb gegenseitig auf.',
  render(F) {
    const fm = form(F.inp.body, [
      { k: 'mode', type: 'seg', label: 'Fläche', options: [{ v: 'x', l: 'f und x-Achse' }, { v: 'g', l: 'zwischen f und g' }], value: 'x' },
      { k: 'f', label: 'f(x) =', type: 'text', value: 'x^3-4x' }, { k: 'g', label: 'g(x) =', type: 'text', value: 'x' },
      { k: 'auto', label: 'Grenzen = äußere Null-/Schnittstellen', type: 'check', value: true },
      { k: 'a', label: 'von a =', value: '-2' }, { k: 'b', label: 'bis b =', value: '2' }], upd);
    const P = new Plot(F.viz.body, { height: 440 });
    function upd() {
      const v = fm.get(); const gm = v.mode === 'g';
      fm.show('g', gm); fm.show('a', !v.auto); fm.show('b', !v.auto);
      const r = tryFn(fm.raw('f'), F, 'f'); if (!r) return;
      const gg = gm ? tryFn(fm.raw('g'), F, 'g') : { f: () => 0, ast: { t: 'num', v: 0 } }; if (!gg) return;
      const d = x => r.f(x) - gg.f(x);
      let a = v.a, b = v.b; const all = roots(d, -50, 50);
      if (v.auto) { if (all.length < 2) { F.res.set(err('Es gibt keine zwei Null-/Schnittstellen. Schalte die automatischen Grenzen aus.')); return; } a = all[0]; b = all[all.length - 1]; }
      if (Number.isNaN(a) || Number.isNaN(b) || a >= b) { F.res.set(err('Bitte a < b eingeben.')); return; }
      const cuts = [a, ...all.filter(x => x > a + 1e-9 && x < b - 1e-9), b];
      const dAst = gm ? { t: 'op', op: '-', a: r.ast, b: gg.ast } : r.ast;
      let Dint = null; try { const I = integrate(dAst); if (I) { const c = compile(nice(I)); Dint = { ast: nice(I), f: x => c({ x }) }; } } catch { }
      const parts = cuts.slice(0, -1).map((x0, i) => { const x1 = cuts[i + 1]; const val = Dint ? Dint.f(x1) - Dint.f(x0) : simpson(d, x0, x1); return { x0, x1, val }; });
      const A = parts.reduce((s, p) => s + Math.abs(p.val), 0), I = parts.reduce((s, p) => s + p.val, 0);
      F.res.set(big(`A ${Dint ? '=' : '\\approx'} ${fmtT(A, 6)}`, 'Flächeninhalt'), kv([{ l: 'Integral (mit Vorzeichen)', tex: fmtT(I, 6) }, { l: 'Teilflächen', tex: parts.map(p => fmtT(Math.abs(p.val), 4)).join(' + ') }]));
      F.steps.set(stepList([
        { t: gm ? 'Schnittstellen: f(x) = g(x)' : 'Nullstellen von f', m: all.length ? all.map(x => fmtT(x)).join(';\\ ') : '\\text{keine}' },
        gm ? { t: 'Differenzfunktion', m: `d(x) = f(x)-g(x) = ${niceTeX(dAst)}` } : null,
        Dint ? { t: 'Stammfunktion', m: `${gm ? 'D' : 'F'}(x) = ${toTeX(Dint.ast)}` } : null,
        { t: 'Für jedes Teilstück einzeln integrieren und den Betrag nehmen', m: parts.map(p => `\\left|\\int_{${fmtT(p.x0, 3)}}^{${fmtT(p.x1, 3)}} ${gm ? 'd' : 'f'}(x)\\,dx\\right| = |${fmtT(p.val, 4)}| = ${fmtT(Math.abs(p.val), 4)}`) },
        { t: 'Addieren', m: `A = ${parts.map(p => fmtT(Math.abs(p.val), 4)).join(' + ')} = ${fmtT(A, 6)}` },
      ]));
      if (P._k !== fm.raw('f') + fm.raw('g') + v.mode) { const w = b - a; P.setView(autoView([r.f, gg.f], a - w * 0.3, b + w * 0.3)); P._k = fm.raw('f') + fm.raw('g') + v.mode; }
      P.set([
        { type: 'area', f: r.f, g: gg.f, a, b, color: C.blue, negColor: C.red, alpha: 0.3, under: true },
        { type: 'fn', f: r.f, color: C.green, label: 'f', trace: true, name: 'f' },
        gm ? { type: 'fn', f: gg.f, color: C.amber, label: 'g', trace: true, name: 'g', labelPos: 0.2 } : null,
        ...cuts.map(x => ({ type: 'point', x, y: gg.f(x), color: C.ink, r: 3.5 })),
        ...parts.map(p => { const xm = (p.x0 + p.x1) / 2; return { type: 'text', x: xm, y: (r.f(xm) + gg.f(xm)) / 2, text: fmt(Math.abs(p.val), 3), color: p.val >= 0 ? C.blue : C.red, tag: true }; }),
      ]);
    }
    upd();
    F.info.set(theory([
      { title: 'Fläche mit der x-Achse', f: ['A=\\left|\\int_{x_1}^{x_2} f\\,dx\\right|+\\left|\\int_{x_2}^{x_3} f\\,dx\\right|+\\dots'] },
      { title: 'Fläche zwischen zwei Graphen', f: ['A=\\int_a^b |f(x)-g(x)|\\,dx'], text: 'An den Schnittstellen aufteilen. Wer oben liegt, ist egal, wenn man Beträge nimmt.' },
    ]));
  },
};

/* ================= Volumina ================= */
const volume = {
  path: '/volume', title: 'Volumina', sym: 'πf²', desc: 'Rotationskörper: Volumen bei Drehung um die x-Achse – in 3D.', keys: 'rotationskörper rotationsvolumen',
  intro: 'Dreht man den Graphen von f zwischen a und b um die x-Achse, entsteht ein Rotationskörper. Du kannst ihn mit der Maus drehen.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'f', label: 'f(x) =', type: 'text', value: 'sqrt(x)' }, { k: 'a', label: 'von a =', value: '0' }, { k: 'b', label: 'bis b =', value: '4' }, { k: 'disc', label: 'Scheiben zeigen', type: 'check', value: false }], upd);
    const ex = h('div', { class: 'btnrow' }, [['Kegel', 'x/2', 0, 4], ['Kugel', 'sqrt(4-x^2)', -2, 2], ['Vase', '1+0,5sin(x)', 0, 6], ['Paraboloid', 'sqrt(x)', 0, 4]].map(([l, f, a, b]) => btn(l, () => { fm.set('f', f); fm.set('a', String(a)); fm.set('b', String(b)); upd(); })));
    F.inp.body.append(ex);
    const V3 = new View3D(F.viz.body, { height: 400, grid: false, az: -1.25, el: 0.3 });
    const P = new Plot(F.viz.body, { height: 240 });
    function upd() {
      const r = tryFn(fm.raw('f'), F); if (!r) return;
      const { a, b, disc } = fm.get(); if (Number.isNaN(a) || Number.isNaN(b) || a >= b) { F.res.set(err('Bitte a < b eingeben.')); return; }
      const sq = { t: 'op', op: '^', a: r.ast, b: { t: 'num', v: 2 } };
      let Fs = null; try { const I = integrate(nice(sq)); if (I) { const c = compile(nice(I)); Fs = { ast: nice(I), f: x => c({ x }) }; } } catch { }
      const vol = Math.PI * (Fs ? Fs.f(b) - Fs.f(a) : simpson(x => r.f(x) ** 2, a, b));
      F.res.set(big(`V = \\pi\\int_{${fmtT(a)}}^{${fmtT(b)}} \\left(${toTeX(r.ast)}\\right)^2 dx ${Fs ? '=' : '\\approx'} ${fmtT(vol, 6)}`, 'Volumen'));
      F.steps.set(stepList([
        { t: 'Der Körper besteht aus unendlich dünnen Kreisscheiben mit Radius f(x). Eine Scheibe hat das Volumen π·f(x)²·dx.' },
        { t: 'Quadrat der Funktion', m: `\\left(f(x)\\right)^2 = ${niceTeX(sq)}` },
        Fs ? { t: 'Stammfunktion', m: `\\int (f(x))^2dx = ${toTeX(Fs.ast)}` } : null,
        { t: 'Grenzen einsetzen und mit π multiplizieren', m: Fs ? `V = \\pi\\left(${fmtT(Fs.f(b), 5)} - ${Fs.f(a) < 0 ? `(${fmtT(Fs.f(a), 5)})` : fmtT(Fs.f(a), 5)}\\right) = ${fmtT(vol, 6)}` : `V\\approx ${fmtT(vol, 6)}` },
      ]));
      // Mesh: Rotation um x1-Achse
      const N = 48, M = 36, faces = []; let ext = Math.max(Math.abs(a), Math.abs(b));
      for (let i = 0; i < N; i++) {
        const x0 = a + (b - a) * i / N, x1 = a + (b - a) * (i + 1) / N; const r0 = Math.abs(r.f(x0)), r1 = Math.abs(r.f(x1));
        if (!isFinite(r0) || !isFinite(r1)) continue; ext = Math.max(ext, r0, r1);
        for (let j = 0; j < M; j++) { const t0 = j / M * 2 * Math.PI, t1 = (j + 1) / M * 2 * Math.PI; faces.push([[x0, r0 * Math.cos(t0), r0 * Math.sin(t0)], [x1, r1 * Math.cos(t0), r1 * Math.sin(t0)], [x1, r1 * Math.cos(t1), r1 * Math.sin(t1)], [x0, r0 * Math.cos(t1), r0 * Math.sin(t1)]]); }
      }
      const items = [{ type: 'mesh', faces, color: '#5b9bd5', alpha: 0.55, edges: false }];
      if (disc) for (let i = 0; i < 6; i++) { const x = a + (b - a) * (i + 0.5) / 6, rr = Math.abs(r.f(x)); if (isFinite(rr)) items.push({ type: 'circle3', c: [x, 0, 0], n: [1, 0, 0], r: rr, color: C.red, fill: true }); }
      const prof = []; for (let i = 0; i <= 60; i++) { const x = a + (b - a) * i / 60; const y = r.f(x); if (isFinite(y)) prof.push([x, 0, y]); }
      for (let i = 0; i < prof.length - 1; i++) items.push({ type: 'seg', a: prof[i], b: prof[i + 1], color: C.green, width: 3 });
      V3.set(items, Math.max(3, Math.ceil(ext * 1.1)));
      P.setView(autoView([r.f, x => -r.f(x)], a - (b - a) * 0.2, b + (b - a) * 0.2));
      P.set([{ type: 'area', f: r.f, g: x => -r.f(x), a, b, color: C.blue, alpha: 0.12, under: true }, { type: 'fn', f: r.f, color: C.green, label: 'f', trace: true, name: 'f' }, { type: 'fn', f: x => -r.f(x), color: C.green, dash: [5, 4], width: 1.5 }]);
    }
    upd();
    F.info.set(theory([
      { title: 'Rotation um die x-Achse', f: ['V=\\pi\\int_a^b \\big(f(x)\\big)^2\\,dx'] },
      { title: 'Zwischen zwei Graphen', f: ['V=\\pi\\int_a^b \\big(f(x)^2-g(x)^2\\big)\\,dx'], text: 'Für einen „Hohlkörper“, wenn f ≥ g ≥ 0.' },
      { title: 'Probe', text: 'Mit f(x) = √(r² − x²) von −r bis r entsteht eine Kugel: V = 4/3·π·r³.' },
    ]));
  },
};

export default [plotter, linExp, parabola, interpolation, efunc, zeros, intersections, secTan, derivative, curveSketch, integration, area, volume];
