// Formel-Parser, Auswertung, Vereinfachung, Ableitung, Stammfunktion, TeX-Ausgabe
export class ParseError extends Error {}

const FUNCS = {
  sin: 'sin', cos: 'cos', tan: 'tan', asin: 'asin', arcsin: 'asin', acos: 'acos', arccos: 'acos', atan: 'atan', arctan: 'atan',
  sqrt: 'sqrt', wurzel: 'sqrt', ln: 'ln', lg: 'lg', log: 'lg', exp: 'exp', abs: 'abs', betrag: 'abs', cbrt: 'cbrt',
};
const CONST = { pi: Math.PI, e: Math.E };
const NAMES = [...Object.keys(FUNCS), 'pi'].sort((a, b) => b.length - a.length);

function normalize(s) {
  return s.replace(/²/g, '^2').replace(/³/g, '^3').replace(/[·×⋅]/g, '*').replace(/:/g, '/').replace(/÷/g, '/')
    .replace(/[−–]/g, '-').replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/∛/g, 'cbrt').replace(/\*\*/g, '^')
    .replace(/[\[{]/g, '(').replace(/[\]}]/g, ')');
}

function tokenize(src) {
  const str = normalize(src); const toks = []; let i = 0;
  while (i < str.length) {
    const c = str[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9]/.test(c) || ((c === '.' || c === ',') && /[0-9]/.test(str[i + 1] || ''))) {
      const m = str.slice(i).match(/^\d*(?:[.,]\d+)?/);
      toks.push({ t: 'num', v: parseFloat(m[0].replace(',', '.')) }); i += m[0].length; continue;
    }
    if (/[a-zA-Zα-ωΑ-Ω]/.test(c)) {
      const rest = str.slice(i).toLowerCase();
      const name = NAMES.find(n => rest.startsWith(n));
      if (name) { i += name.length; toks.push(FUNCS[name] ? { t: 'fn', v: FUNCS[name] } : { t: 'const', v: name }); continue; }
      if (c === 'e') { toks.push({ t: 'const', v: 'e' }); i++; continue; }
      toks.push({ t: 'var', v: c }); i++; continue;
    }
    if ('+-*/^()!|'.includes(c)) { toks.push({ t: c }); i++; continue; }
    throw new ParseError(`Unerwartetes Zeichen „${c}“`);
  }
  return toks;
}

export function parse(src) {
  const toks = tokenize(String(src)); let p = 0;
  if (!toks.length) throw new ParseError('Leere Eingabe');
  const peek = () => toks[p];
  const expect = t => {
    if (!peek() || peek().t !== t) throw new ParseError(t === ')' ? 'Eine Klammer ist nicht geschlossen' : `„${t}“ fehlt`);
    p++;
  };
  const startsPrimary = tk => tk && ['num', 'var', 'const', 'fn', '('].includes(tk.t);
  function expr() {
    let a = term();
    while (peek() && (peek().t === '+' || peek().t === '-')) { const op = toks[p++].t; a = { t: 'op', op, a, b: term() }; }
    return a;
  }
  function term() {
    let a = unary();
    for (;;) {
      const tk = peek();
      if (tk && (tk.t === '*' || tk.t === '/')) { p++; a = { t: 'op', op: tk.t, a, b: unary() }; }
      else if (startsPrimary(tk)) a = { t: 'op', op: '*', a, b: power() };
      else break;
    }
    return a;
  }
  function unary() {
    const tk = peek();
    if (tk && tk.t === '-') { p++; return { t: 'neg', a: unary() }; }
    if (tk && tk.t === '+') { p++; return unary(); }
    return power();
  }
  function power() {
    const base = postfix();
    if (peek() && peek().t === '^') { p++; return { t: 'op', op: '^', a: base, b: unary() }; }
    return base;
  }
  function postfix() {
    let a = primary();
    while (peek() && peek().t === '!') { p++; a = { t: 'fn', f: 'fact', a }; }
    return a;
  }
  function primary() {
    const tk = toks[p++];
    if (!tk) throw new ParseError('Der Ausdruck ist unvollständig');
    switch (tk.t) {
      case 'num': return { t: 'num', v: tk.v };
      case 'const': return { t: 'const', n: tk.v };
      case 'var': return { t: 'var', n: tk.v };
      case '(': { const e = expr(); expect(')'); return e; }
      case '|': { const e = expr(); expect('|'); return { t: 'fn', f: 'abs', a: e }; }
      case 'fn': {
        let arg;
        if (peek() && peek().t === '(') { p++; arg = expr(); expect(')'); } else arg = power();
        return { t: 'fn', f: tk.v, a: arg };
      }
      default: throw new ParseError(tk.t === ')' ? 'Zu viele schließende Klammern' : `„${tk.t}“ an falscher Stelle`);
    }
  }
  const r = expr();
  if (p < toks.length) throw new ParseError(peek().t === ')' ? 'Zu viele schließende Klammern' : `„${peek().v ?? peek().t}“ an falscher Stelle`);
  return r;
}

/* ---------- Auswertung ---------- */
function fact(n) { if (n < 0 || !Number.isInteger(n)) return gamma(n + 1); let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; }
export function gamma(z) {
  if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
  z -= 1; const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  let x = c[0]; for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
  const t = z + g + 0.5; return Math.sqrt(2 * Math.PI) * t ** (z + 0.5) * Math.exp(-t) * x;
}
export function rpow(a, b) {
  if (a < 0 && !Number.isInteger(b)) {
    for (let q = 3; q <= 15; q += 2) { const pp = b * q; if (Math.abs(pp - Math.round(pp)) < 1e-9) { const r = Math.abs(a) ** b; return Math.round(pp) % 2 === 0 ? r : -r; } }
    return NaN;
  }
  return a ** b;
}
const FN = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sqrt: Math.sqrt, cbrt: Math.cbrt,
  ln: Math.log, lg: Math.log10, exp: Math.exp, abs: Math.abs, fact,
};
export function compile(ast, deg = false) {
  const k = deg ? Math.PI / 180 : 1;
  function c(n) {
    switch (n.t) {
      case 'num': { const v = n.v; return () => v; }
      case 'const': { const v = CONST[n.n]; return () => v; }
      case 'var': { const nm = n.n; return sc => { const v = sc[nm]; if (v === undefined) throw new ParseError(`Unbekannte Variable „${nm}“`); return v; }; }
      case 'neg': { const a = c(n.a); return sc => -a(sc); }
      case 'op': {
        const a = c(n.a), b = c(n.b);
        switch (n.op) {
          case '+': return sc => a(sc) + b(sc);
          case '-': return sc => a(sc) - b(sc);
          case '*': return sc => a(sc) * b(sc);
          case '/': return sc => a(sc) / b(sc);
          case '^': return sc => rpow(a(sc), b(sc));
        }
        break;
      }
      case 'fn': {
        const a = c(n.a); const f = FN[n.f];
        if (deg && ['sin', 'cos', 'tan'].includes(n.f)) return sc => { const v = a(sc) * k; const r = f(v); return Math.abs(r) < 1e-14 ? 0 : (n.f === 'tan' && Math.abs(Math.cos(v)) < 1e-14 ? NaN : r); };
        if (deg && ['asin', 'acos', 'atan'].includes(n.f)) return sc => f(a(sc)) / k;
        return sc => f(a(sc));
      }
    }
    throw new ParseError('Unbekannter Ausdruck');
  }
  return c(ast);
}
export function vars(ast, set = new Set()) {
  if (ast.t === 'var') set.add(ast.n);
  if (ast.a) vars(ast.a, set); if (ast.b) vars(ast.b, set);
  return set;
}
export const hasX = (ast, x = 'x') => vars(ast).has(x);

// Funktion f(x) aus Text
export function fn(src, x = 'x', allowed = []) {
  const ast = parse(src);
  for (const v of vars(ast)) if (v !== x && !allowed.includes(v)) throw new ParseError(`Unbekannte Variable „${v}“ – benutze ${x}`);
  const c = compile(ast);
  const f = xv => { try { const r = c({ [x]: xv }); return typeof r === 'number' ? r : NaN; } catch { return NaN; } };
  return { ast, f, src };
}

/* ---------- Vereinfachen ---------- */
const N = v => ({ t: 'num', v: Math.abs(v - Math.round(v)) < 1e-10 ? Math.round(v) : +v.toPrecision(13) });
const isN = n => n.t === 'num';
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const op = (o, a, b) => ({ t: 'op', op: o, a, b });
export const mk = { num: N, op, neg: a => ({ t: 'neg', a }), fn: (f, a) => ({ t: 'fn', f, a }), x: { t: 'var', n: 'x' } };
function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; }
const terminating = d => { d = Math.abs(d); while (d % 2 === 0) d /= 2; while (d % 5 === 0) d /= 5; return d === 1; };

export function simplify(n) {
  let prev, cur = n;
  for (let i = 0; i < 6; i++) { prev = JSON.stringify(cur); cur = simp(cur); if (JSON.stringify(cur) === prev) break; }
  return cur;
}
function baseExp(n) { if (n.t === 'op' && n.op === '^') return [n.a, n.b]; return [n, N(1)]; }
function simp(n) {
  switch (n.t) {
    case 'num': return n.v < 0 ? { t: 'neg', a: N(-n.v) } : n;
    case 'var': case 'const': return n;
    case 'neg': {
      const a = simp(n.a);
      if (isN(a)) return a.v === 0 ? N(0) : { t: 'neg', a };
      if (a.t === 'neg') return a.a;
      return { t: 'neg', a };
    }
    case 'fn': {
      const a = simp(n.a);
      const nv = numVal(a);
      if (nv !== null) {
        const v = FN[n.f](nv);
        if (Number.isInteger(round12(v))) return N(round12(v));
      }
      if (n.f === 'exp') return op('^', { t: 'const', n: 'e' }, a);
      if (n.f === 'ln' && a.t === 'op' && a.op === '^' && a.a.t === 'const' && a.a.n === 'e') return a.b;
      if (n.f === 'ln' && a.t === 'const' && a.n === 'e') return N(1);
      return { t: 'fn', f: n.f, a };
    }
    case 'op': {
      let a = simp(n.a), b = simp(n.b);
      const av = numVal(a), bv = numVal(b);
      const an = isN(a), bn = isN(b);
      switch (n.op) {
        case '+':
          if (an && bn) return N(a.v + b.v);
          if (an && a.v === 0) return b; if (bn && b.v === 0) return a;
          if (b.t === 'neg') return op('-', a, b.a);
          if (a.t === 'neg' && b.t !== 'neg') return op('-', b, a.a);
          if (eq(a, b)) return op('*', N(2), a);
          if (an && !bn) return op('+', b, a);
          { const [ca, ra] = coefRest(a), [cb, rb] = coefRest(b); if (ra && rb && eq(ra, rb)) return mulC(ca + cb, ra); }
          return op('+', a, b);
        case '-':
          if (an && bn) return N(a.v - b.v);
          if (bn && b.v === 0) return a;
          if (an && a.v === 0) return { t: 'neg', a: b };
          if (eq(a, b)) return N(0);
          if (b.t === 'neg') return op('+', a, b.a);
          { const [ca, ra] = coefRest(a), [cb, rb] = coefRest(b); if (ra && rb && eq(ra, rb)) return mulC(ca - cb, ra); }
          return op('-', a, b);
        case '*':
          if (an && bn) return N(a.v * b.v);
          if ((an && a.v === 0) || (bn && b.v === 0)) return N(0);
          if (an && a.v === 1) return b; if (bn && b.v === 1) return a;
          if (a.t === 'neg') return { t: 'neg', a: op('*', a.a, b) };
          if (b.t === 'neg') return { t: 'neg', a: op('*', a, b.a) };
          if (bn && !an) return op('*', b, a);
          if (an && b.t === 'op' && b.op === '*' && isN(b.a)) return op('*', N(a.v * b.a.v), b.b);
          if (an && b.t === 'op' && b.op === '/' && isN(b.a)) return simpFracMul(a.v, b);
          if (!an && b.t === 'op' && b.op === '*' && isN(b.a)) return op('*', b.a, op('*', a, b.b));
          if (a.t === 'op' && a.op === '*' && isN(a.a) && !bn) return op('*', a.a, op('*', a.b, b));
          if (b.t === 'op' && b.op === '/' && numVal(b.b) === null) return op('/', op('*', a, b.a), b.b);
          if (a.t === 'op' && a.op === '/' && numVal(a.b) === null) return op('/', op('*', a.a, b), a.b);
          if (rank(b) < rank(a)) return op('*', b, a);
          {
            const [ba, ea] = baseExp(a), [bb, eb] = baseExp(b);
            if (eq(ba, bb) && !isN(ba)) return op('^', ba, op('+', ea, eb));
          }
          return op('*', a, b);
        case '/':
          if (bn && b.v === 1) return a;
          if (an && a.v === 0) return N(0);
          if (eq(a, b)) return N(1);
          if (an && bn) {
            if (Number.isInteger(a.v) && Number.isInteger(b.v)) {
              const g = gcd(a.v, b.v); let p = a.v / g, q = b.v / g; if (q < 0) { p = -p; q = -q; }
              if (q === 1) return N(p);
              if (terminating(q)) return N(p / q);
              return p < 0 ? { t: 'neg', a: op('/', N(-p), N(q)) } : op('/', N(p), N(q));
            }
            return N(a.v / b.v);
          }
          if (a.t === 'neg') return { t: 'neg', a: op('/', a.a, b) };
          if (b.t === 'neg') return { t: 'neg', a: op('/', a, b.a) };
          if (bn && a.t === 'op' && a.op === '*' && isN(a.a)) {
            const q = simp(op('/', a.a, b));
            return op('*', q, a.b);
          }
          if (bn && !an) {
            const q = simp(op('/', N(1), b)); if (isN(q)) return op('*', q, a);
          }
          {
            const [ba, ea] = baseExp(a), [bb, eb] = baseExp(b);
            if (eq(ba, bb) && !isN(ba)) return op('^', ba, op('-', ea, eb));
          }
          return op('/', a, b);
        case '^':
          if (bn && b.v === 0) return N(1);
          if (bn && b.v === 1) return a;
          if (an && a.v === 1) return N(1);
          if (an && a.v === 0) return N(0);
          if (an && bn && Number.isInteger(b.v) && Math.abs(a.v ** b.v) < 1e12) return N(a.v ** b.v);
          if (a.t === 'op' && a.op === '^' && bv !== null && numVal(a.b) !== null) return op('^', a.a, N(numVal(a.b) * bv));
          if (b.t === 'neg' && isN(b.a) && b.a.v === 1) return op('/', N(1), a);
          return op('^', a, b);
      }
    }
  }
  return n;
}
function rank(n) { if (n.t === 'num') return 0; if (n.t === 'var' || (n.t === 'op' && n.op === '^' && n.a.t === 'var' && isN(n.b))) return 1; if (n.t === 'op' && n.op === '*') return rank(n.a); return 2; }
function simpFracMul(k, b) { // k * (c / d)
  return simp(op('/', N(k * b.a.v), b.b));
}
function coefRest(n) {
  if (n.t === 'op' && n.op === '*' && isN(n.a)) return [n.a.v, n.b];
  if (n.t === 'neg') { const [c, r] = coefRest(n.a); return [-c, r]; }
  if (isN(n)) return [n.v, null];
  return [1, n];
}
function mulC(c, r) { if (c === 0) return N(0); if (c === 1) return r; if (c === -1) return { t: 'neg', a: r }; return c < 0 ? { t: 'neg', a: op('*', N(-c), r) } : op('*', N(c), r); }
const round12 = v => Math.round(v * 1e10) / 1e10;
export function numVal(n) {
  if (vars(n).size) return null;
  try { const v = compile(n)({}); return isFinite(v) ? v : null; } catch { return null; }
}

/* ---------- Polynome ---------- */
export function poly(n, x = 'x') {
  const vs = vars(n);
  if (!vs.has(x)) { if (vs.size) return null; const v = numVal(n); return v === null ? null : [v]; }
  switch (n.t) {
    case 'var': return n.n === x ? [0, 1] : null;
    case 'neg': { const a = poly(n.a, x); return a && a.map(c => -c); }
    case 'op': {
      const a = poly(n.a, x); if (!a) return null;
      if (n.op === '^') {
        const e = numVal(n.b); if (e === null || !Number.isInteger(e) || e < 0 || e > 40) return null;
        let r = [1]; for (let i = 0; i < e; i++) r = pmul(r, a); return r;
      }
      const b = poly(n.b, x); if (!b) return null;
      if (n.op === '+') return padd(a, b);
      if (n.op === '-') return padd(a, b.map(c => -c));
      if (n.op === '*') return pmul(a, b);
      if (n.op === '/') { if (b.length !== 1 || b[0] === 0) return null; return a.map(c => c / b[0]); }
      return null;
    }
    default: return null;
  }
}
export function padd(a, b) { const r = []; for (let i = 0; i < Math.max(a.length, b.length); i++) r[i] = (a[i] || 0) + (b[i] || 0); return ptrim(r); }
export function pmul(a, b) { const r = new Array(a.length + b.length - 1).fill(0); a.forEach((x, i) => b.forEach((y, j) => { r[i + j] += x * y; })); return ptrim(r); }
export function ptrim(a) { a = a.map(c => (Math.abs(c) < 1e-12 ? 0 : c)); while (a.length > 1 && a[a.length - 1] === 0) a.pop(); return a; }
export const pder = a => ptrim(a.length <= 1 ? [0] : a.slice(1).map((c, i) => c * (i + 1)));
export const pint = a => [0, ...a.map((c, i) => c / (i + 1))];
export const peval = (a, x) => a.reduceRight((s, c) => s * x + c, 0);

export function numTeX(v) {
  if (!isFinite(v)) return v > 0 ? '\\infty' : v < 0 ? '-\\infty' : '\\text{?}';
  v = round12(v);
  if (Number.isInteger(v)) return String(v);
  if (Math.abs(v * 1e4 - Math.round(v * 1e4)) < 1e-7) return String(v).replace('.', '{,}');
  const fr = toFrac(v);
  if (fr) return (fr[0] < 0 ? '-' : '') + `\\frac{${Math.abs(fr[0])}}{${fr[1]}}`;
  return (+v.toFixed(4)).toString().replace('.', '{,}');
}
export function toFrac(v, maxD = 200) {
  for (let d = 2; d <= maxD; d++) { const n = Math.round(v * d); if (Math.abs(n / d - v) < 1e-10) return [n, d]; }
  return null;
}
export function polyTeX(c, x = 'x') {
  c = ptrim(c); let s = '';
  for (let i = c.length - 1; i >= 0; i--) {
    const k = c[i]; if (k === 0) continue;
    const ak = Math.abs(k);
    const sign = k < 0 ? '-' : (s ? '+' : '');
    let coef = numTeX(ak);
    if (i > 0 && coef === '1') coef = '';
    const pw = i === 0 ? '' : i === 1 ? x : `${x}^{${i}}`;
    s += sign + coef + pw;
  }
  return s || '0';
}
export function polyAst(c, x = 'x') {
  c = ptrim(c); let r = null;
  for (let i = c.length - 1; i >= 0; i--) {
    const k = c[i]; if (k === 0) continue;
    const pw = i === 0 ? null : i === 1 ? { t: 'var', n: x } : op('^', { t: 'var', n: x }, N(i));
    let term = pw ? (Math.abs(k) === 1 ? pw : op('*', N(Math.abs(k)), pw)) : N(Math.abs(k));
    if (!r) r = k < 0 ? { t: 'neg', a: term } : term;
    else r = op(k < 0 ? '-' : '+', r, term);
  }
  return r || N(0);
}

/* ---------- TeX ---------- */
const PREC = { '+': 1, '-': 1, '*': 2, '/': 2, neg: 2, '^': 4 };
function prec(n) { if (n.t === 'op') return PREC[n.op]; if (n.t === 'neg') return 2; if (n.t === 'num' && n.v < 0) return 2; return 9; }
const FNT = { sin: '\\sin', cos: '\\cos', tan: '\\tan', asin: '\\arcsin', acos: '\\arccos', atan: '\\arctan', ln: '\\ln', lg: '\\lg' };
const wrap = s => `\\left(${s}\\right)`;
function startsWithNumber(n) {
  if (n.t === 'num') return true; if (n.t === 'op' && (n.op === '*' || n.op === '^' || n.op === '+' || n.op === '-')) return startsWithNumber(n.a); return false;
}
export function toTeX(n) {
  switch (n.t) {
    case 'num': return numTeX(n.v);
    case 'const': return n.n === 'pi' ? '\\pi' : 'e';
    case 'var': return n.n;
    case 'neg': { const s = toTeX(n.a); return '-' + (prec(n.a) <= 2 && n.a.t !== 'op' || (n.a.t === 'op' && PREC[n.a.op] === 1) ? wrap(s) : s); }
    case 'fn': {
      const a = toTeX(n.a);
      if (n.f === 'sqrt') return `\\sqrt{${a}}`;
      if (n.f === 'cbrt') return `\\sqrt[3]{${a}}`;
      if (n.f === 'abs') return `\\left|${a}\\right|`;
      if (n.f === 'exp') return `e^{${a}}`;
      if (n.f === 'fact') return (prec(n.a) < 9 ? wrap(a) : a) + '!';
      return `${FNT[n.f]}${wrap(a)}`;
    }
    case 'op': {
      const p = PREC[n.op];
      if (n.op === '/') return `\\frac{${toTeX(n.a)}}{${toTeX(n.b)}}`;
      if (n.op === '^') {
        let base = toTeX(n.a);
        if (prec(n.a) < 9 || n.a.t === 'fn' && !['sqrt', 'abs'].includes(n.a.f) || (n.a.t === 'num' && n.a.v < 0) || (n.a.t === 'num' && !Number.isInteger(n.a.v))) base = wrap(base);
        return `${base}^{${toTeX(n.b)}}`;
      }
      let a = toTeX(n.a), b = toTeX(n.b);
      if (prec(n.a) < p) a = wrap(a);
      if (n.op === '-' && prec(n.b) <= 1) b = wrap(b);
      else if (prec(n.b) < p || (n.op !== '+' && n.b.t === 'neg') || (n.b.t === 'num' && n.b.v < 0)) b = wrap(b);
      if (n.op === '+') return b.startsWith('-') ? `${a}${b}` : `${a}+${b}`;
      if (n.op === '-') return `${a}-${b}`;
      // '*'
      if (n.a.t === 'num' && (n.b.t === 'var' || n.b.t === 'const' || n.b.t === 'fn' || (n.b.t === 'op' && n.b.op === '^' && !startsWithNumber(n.b)))) return a + b;
      if (n.a.t === 'num' && b.startsWith('\\left(')) return a + b;
      if (n.a.t === 'num' && n.b.t === 'op' && n.b.op === '*' && !startsWithNumber(n.b) && (n.b.a.t === 'var' || n.b.a.t === 'const' || n.b.a.t === 'fn' || (n.b.a.t === 'op' && n.b.a.op === '^'))) return a + b;
      if (n.a.t === 'var' && n.b.t === 'var') return a + b;
      return `${a}\\cdot ${b}`;
    }
  }
  return '?';
}

/* "schön" darstellen: Polynome normalisieren, sonst vereinfachen */
function niceRec(n, x, inDen) {
  if (!vars(n).has(x)) return n;
  const p = poly(n, x);
  if (p && !(inDen && p.length > 2)) return polyAst(p, x);
  if (n.t === 'op') return op(n.op, niceRec(n.a, x, false), niceRec(n.b, x, n.op === '/'));
  if (n.t === 'neg') return { t: 'neg', a: niceRec(n.a, x, inDen) };
  if (n.t === 'fn') return { t: 'fn', f: n.f, a: niceRec(n.a, x, false) };
  return n;
}
export function nice(ast, x = 'x') {
  const p = poly(ast, x);
  if (p) return polyAst(p, x);
  return simplify(niceRec(simplify(ast), x, false));
}
export const niceTeX = (ast, x = 'x') => { const p = poly(ast, x); return p ? polyTeX(p, x) : toTeX(nice(ast, x)); };

/* ---------- Ableitung ---------- */
export function derive(n, x = 'x', rules = new Set()) {
  const D = m => derive(m, x, rules);
  const dep = m => vars(m).has(x);
  const isInnerTrivial = m => m.t === 'var';
  switch (n.t) {
    case 'num': case 'const': return N(0);
    case 'var': return N(n.n === x ? 1 : 0);
    case 'neg': rules.add('faktor'); return { t: 'neg', a: D(n.a) };
    case 'op': {
      const { a, b } = n;
      switch (n.op) {
        case '+': case '-': rules.add('summe'); return op(n.op, D(a), D(b));
        case '*':
          if (!dep(a)) { rules.add('faktor'); return op('*', a, D(b)); }
          if (!dep(b)) { rules.add('faktor'); return op('*', D(a), b); }
          rules.add('produkt'); return op('+', op('*', D(a), b), op('*', a, D(b)));
        case '/':
          if (!dep(b)) { rules.add('faktor'); return op('/', D(a), b); }
          if (!dep(a)) { // c/u = c*u^-1
            rules.add('potenz'); if (!isInnerTrivial(b)) rules.add('kette');
            return op('/', op('*', { t: 'neg', a }, D(b)), op('^', b, N(2)));
          }
          rules.add('quotient');
          return op('/', op('-', op('*', D(a), b), op('*', a, D(b))), op('^', b, N(2)));
        case '^':
          if (!dep(b)) {
            rules.add('potenz'); if (!isInnerTrivial(a)) rules.add('kette');
            return op('*', op('*', b, op('^', a, op('-', b, N(1)))), D(a));
          }
          if (!dep(a)) {
            rules.add('exp'); if (!isInnerTrivial(b)) rules.add('kette');
            const lnA = a.t === 'const' && a.n === 'e' ? N(1) : { t: 'fn', f: 'ln', a };
            return op('*', op('*', n, lnA), D(b));
          }
          rules.add('exp'); rules.add('kette');
          return op('*', n, op('+', op('*', D(b), { t: 'fn', f: 'ln', a }), op('/', op('*', b, D(a)), a)));
      }
      break;
    }
    case 'fn': {
      const u = n.a; const du = D(u);
      if (!dep(u)) return N(0);
      if (!isInnerTrivial(u)) rules.add('kette');
      let outer;
      switch (n.f) {
        case 'sin': rules.add('trig'); outer = { t: 'fn', f: 'cos', a: u }; break;
        case 'cos': rules.add('trig'); outer = { t: 'neg', a: { t: 'fn', f: 'sin', a: u } }; break;
        case 'tan': rules.add('trig'); outer = op('/', N(1), op('^', { t: 'fn', f: 'cos', a: u }, N(2))); break;
        case 'ln': rules.add('ln'); outer = op('/', N(1), u); break;
        case 'lg': rules.add('ln'); outer = op('/', N(1), op('*', u, { t: 'fn', f: 'ln', a: N(10) })); break;
        case 'exp': rules.add('exp'); outer = op('^', { t: 'const', n: 'e' }, u); break;
        case 'sqrt': rules.add('potenz'); outer = op('/', N(1), op('*', N(2), { t: 'fn', f: 'sqrt', a: u })); break;
        case 'cbrt': rules.add('potenz'); outer = op('/', N(1), op('*', N(3), op('^', { t: 'fn', f: 'cbrt', a: u }, N(2)))); break;
        case 'abs': outer = op('/', u, { t: 'fn', f: 'abs', a: u }); break;
        case 'asin': outer = op('/', N(1), { t: 'fn', f: 'sqrt', a: op('-', N(1), op('^', u, N(2))) }); break;
        case 'acos': outer = { t: 'neg', a: op('/', N(1), { t: 'fn', f: 'sqrt', a: op('-', N(1), op('^', u, N(2))) }) }; break;
        case 'atan': outer = op('/', N(1), op('+', N(1), op('^', u, N(2)))); break;
        default: throw new ParseError('Diese Funktion kann ich nicht ableiten');
      }
      return op('*', outer, du);
    }
  }
  throw new ParseError('Ableitung nicht möglich');
}
export const RULES = {
  summe: ['Summenregel', "(u+v)'=u'+v'"],
  faktor: ['Faktorregel', "(c\\cdot u)'=c\\cdot u'"],
  potenz: ['Potenzregel', "(x^n)'=n\\cdot x^{n-1}"],
  produkt: ['Produktregel', "(u\\cdot v)'=u'\\cdot v+u\\cdot v'"],
  quotient: ['Quotientenregel', "\\left(\\frac{u}{v}\\right)'=\\frac{u'v-uv'}{v^2}"],
  kette: ['Kettenregel', "\\big(u(v(x))\\big)'=u'(v(x))\\cdot v'(x)"],
  exp: ['e-Funktion', "(e^x)'=e^x,\\quad (a^x)'=a^x\\ln a"],
  trig: ['Trigonometrische Funktionen', "(\\sin x)'=\\cos x,\\quad (\\cos x)'=-\\sin x"],
  ln: ['Logarithmus', "(\\ln x)'=\\frac{1}{x}"],
};

/* ---------- Stammfunktion ---------- */
export function integrate(n, x = 'x') {
  const dep = m => vars(m).has(x);
  const p = poly(n, x);
  if (p) return polyAst(pint(p), x);
  if (!dep(n)) return op('*', n, { t: 'var', n: x });
  const lin = u => { const q = poly(u, x); return q && q.length === 2 && q[1] !== 0 ? q : null; };
  switch (n.t) {
    case 'neg': { const r = integrate(n.a, x); return r && { t: 'neg', a: r }; }
    case 'op': {
      const { a, b } = n;
      if (n.op === '+' || n.op === '-') { const A = integrate(a, x), B = integrate(b, x); return A && B ? op(n.op, A, B) : null; }
      if (n.op === '*') {
        if (!dep(a)) { const B = integrate(b, x); return B && op('*', a, B); }
        if (!dep(b)) { const A = integrate(a, x); return A && op('*', b, A); }
        return null;
      }
      if (n.op === '/') {
        if (!dep(b)) { const A = integrate(a, x); return A && op('/', A, b); }
        if (!dep(a)) { // c / u
          const l = lin(b); if (l) return op('*', op('/', a, N(l[1])), { t: 'fn', f: 'ln', a: { t: 'fn', f: 'abs', a: b } });
          if (b.t === 'op' && b.op === '^') { const l2 = lin(b.a); const e = numVal(b.b); if (l2 && e !== null && e !== 1) { const ne = 1 - e; return op('*', N(numVal(a) / (l2[1] * ne)), op('^', b.a, N(ne))); } }
        }
        return null;
      }
      if (n.op === '^') {
        if (!dep(b)) { const l = lin(a); const e = numVal(b); if (l && e !== null) { if (e === -1) return op('*', N(1 / l[1]), { t: 'fn', f: 'ln', a: { t: 'fn', f: 'abs', a } }); return op('*', N(1 / (l[1] * (e + 1))), op('^', a, N(e + 1))); } return null; }
        if (!dep(a)) { const l = lin(b); if (l) { const lnA = a.t === 'const' && a.n === 'e' ? N(1) : { t: 'fn', f: 'ln', a }; return op('/', n, op('*', N(l[1]), lnA)); } }
        return null;
      }
      return null;
    }
    case 'fn': {
      const l = lin(n.a); if (!l) return null;
      const k = N(1 / l[1]); const u = n.a;
      switch (n.f) {
        case 'sin': return { t: 'neg', a: op('*', k, { t: 'fn', f: 'cos', a: u }) };
        case 'cos': return op('*', k, { t: 'fn', f: 'sin', a: u });
        case 'exp': return op('*', k, op('^', { t: 'const', n: 'e' }, u));
        case 'sqrt': return op('*', N(2 / (3 * l[1])), op('^', u, op('/', N(3), N(2))));
        case 'ln': return op('*', k, op('-', op('*', u, { t: 'fn', f: 'ln', a: u }), u));
        default: return null;
      }
    }
  }
  return null;
}

/* ---------- Numerik ---------- */
export function bisect(f, a, b, it = 80) {
  let fa = f(a);
  for (let i = 0; i < it; i++) { const m = (a + b) / 2, fm = f(m); if (fm === 0) return m; if (Math.sign(fm) === Math.sign(fa)) { a = m; fa = fm; } else b = m; }
  return (a + b) / 2;
}
// alle Nullstellen in [a,b]
export function roots(f, a, b, n = 4000) {
  const res = []; const h = (b - a) / n;
  let x0 = a, y0 = f(a);
  const push = r => { if (!res.some(q => Math.abs(q - r) < h * 2)) res.push(r); };
  for (let i = 1; i <= n; i++) {
    const x1 = a + i * h, y1 = f(x1);
    if (isFinite(y0) && isFinite(y1)) {
      if (y0 === 0) push(x0);
      else if (y0 * y1 < 0) { const r = bisect(f, x0, x1); if (Math.abs(f(r)) < 1e-6 * (1 + Math.abs(y0) + Math.abs(y1))) push(r); }
      else if (i > 1) { // Berührpunkt: |f| hat lokales Minimum nahe 0
        const ym = f(x0 - h);
        if (isFinite(ym) && Math.abs(y0) < Math.abs(ym) && Math.abs(y0) < Math.abs(y1) && Math.sign(ym) === Math.sign(y0) && Math.sign(y1) === Math.sign(y0)) {
          // golden section on |f|
          let lo = x0 - h, hi = x1; for (let k = 0; k < 60; k++) { const m1 = lo + (hi - lo) * 0.382, m2 = lo + (hi - lo) * 0.618; if (Math.abs(f(m1)) < Math.abs(f(m2))) hi = m2; else lo = m1; }
          const r = (lo + hi) / 2; if (Math.abs(f(r)) < 1e-7) push(r);
        }
      }
    }
    x0 = x1; y0 = y1;
  }
  if (isFinite(y0) && Math.abs(y0) < 1e-12) push(b);
  return res.map(r => (Math.abs(r - Math.round(r * 1e6) / 1e6) < 1e-7 ? Math.round(r * 1e6) / 1e6 : r)).sort((p, q) => p - q);
}
export function simpson(f, a, b, n = 2000) {
  if (n % 2) n++; const h = (b - a) / n; let s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
  return s * h / 3;
}
export function numDeriv(f, x, h = 1e-5) { return (f(x + h) - f(x - h)) / (2 * h); }

/* ---------- gemeinsamen Faktor ausklammern: (2x - x^2)·e^{-x} ---------- */
function sumTerms(n, sign = 1, out = []) {
  if (n.t === 'op' && (n.op === '+' || n.op === '-')) { sumTerms(n.a, sign, out); sumTerms(n.b, n.op === '-' ? -sign : sign, out); }
  else if (n.t === 'neg') sumTerms(n.a, -sign, out);
  else out.push({ s: sign, n });
  return out;
}
function prodFactors(n, out = []) {
  if (n.t === 'op' && n.op === '*') { prodFactors(n.a, out); prodFactors(n.b, out); }
  else if (n.t === 'neg') { out.push({ t: 'num', v: -1 }); prodFactors(n.a, out); }
  else out.push(n);
  return out;
}
// gleichartige Summanden zusammenfassen
export function collect(ast) {
  const terms = sumTerms(ast); if (terms.length < 2) return ast;
  const map = new Map();
  for (const t of terms) {
    const fs = prodFactors(t.n); let c = t.s; const rest = [];
    for (const f of fs) { const v = f.t === 'num' ? f.v : null; if (v !== null) c *= v; else rest.push(f); }
    rest.sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
    const k = JSON.stringify(rest);
    const e = map.get(k); if (e) e.c += c; else map.set(k, { c, rest });
  }
  let out = null;
  for (const { c, rest } of map.values()) {
    if (Math.abs(c) < 1e-12) continue;
    let term = rest.length ? rest.reduce((a, b) => ({ t: 'op', op: '*', a, b })) : null;
    const ac = Math.abs(c);
    term = term ? (ac === 1 ? term : { t: 'op', op: '*', a: N(ac), b: term }) : N(ac);
    out = out ? { t: 'op', op: c < 0 ? '-' : '+', a: out, b: term } : (c < 0 ? { t: 'neg', a: term } : term);
  }
  return simplify(out || N(0));
}
function factorOne(ast, x) {
  const terms = sumTerms(ast);
  if (terms.length < 2) return ast;
  const fl = terms.map(t => prodFactors(t.n));
  const key = f => JSON.stringify(f);
  const cand = fl[0].filter(f => vars(f).has(x) && !poly(f, x));
  for (const c of cand) {
    const k = key(c);
    if (!fl.every(fs => fs.some(f => key(f) === k))) continue;
    let rest = null;
    terms.forEach((t, i) => {
      const fs = [...fl[i]]; fs.splice(fs.findIndex(f => key(f) === k), 1);
      let term = fs.length ? fs.reduce((a, b) => ({ t: 'op', op: '*', a, b })) : { t: 'num', v: 1 };
      if (t.s < 0) term = { t: 'neg', a: term };
      rest = rest ? { t: 'op', op: '+', a: rest, b: term } : term;
    });
    let r = nice(rest, x); if (!poly(r, x)) r = collect(r);
    if (r.t === 'num') return simplify({ t: 'op', op: '*', a: r, b: c });
    return { t: 'op', op: '*', a: r, b: c };
  }
  return ast;
}
export function factorOut(ast, x = 'x') {
  // erst Kinder, dann Knoten
  const rec = n => {
    if (n.t === 'op') n = { ...n, a: rec(n.a), b: rec(n.b) };
    else if (n.t === 'neg' || n.t === 'fn') n = { ...n, a: rec(n.a) };
    if (n.t === 'op' && (n.op === '+' || n.op === '-')) n = factorOne(n, x);
    // Zahl · (P · c) -> (Zahl·P) · c
    if (n.t === 'op' && n.op === '*' && n.b.t === 'op' && n.b.op === '*' && numVal(n.a) !== null && poly(n.b.a, x)) {
      return { t: 'op', op: '*', a: polyAst(pmul(poly(n.a, x), poly(n.b.a, x)), x), b: n.b.b };
    }
    if (n.t === 'neg' && n.a.t === 'op' && n.a.op === '*' && poly(n.a.a, x) && vars(n.a.a).has(x)) return { t: 'op', op: '*', a: polyAst(poly(n.a.a, x).map(c => -c), x), b: n.a.b };
    return n;
  };
  const r = rec(ast);
  return poly(r, x) ? polyAst(poly(r, x), x) : r;
}
