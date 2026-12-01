import { h, tex, fmt, fmtT, num, form, kv, big, note, err, stepList, theory, btn, C, PAL, alpha, round } from '../lib/ui.js';
import { parse, compile, vars } from '../lib/parse.js';
import { View3D, V } from '../lib/view3d.js';

const D = (x, d = 4) => fmtT(Math.abs(x) < 1e-10 ? 0 : x, d);
const vT = (v, d = 3) => `\\begin{pmatrix}${v.map(x => D(x, d)).join('\\\\')}\\end{pmatrix}`;
const pT = (n, v, d = 3) => `${n}(${v.map(x => D(x, d)).join('\\,|\\,')})`;
const pS = (n, v, d = 2) => `${n}(${v.map(x => fmt(x, d)).join(' | ')})`;
const par = x => (x < 0 ? `(${D(x)})` : D(x));
const ang = x => `${fmtT(x, 2)}^\\circ`;
const R2D = 180 / Math.PI;
export function parseVec(s) {
  if (s == null) return null;
  const parts = String(s).replace(/[()[\]{}]/g, ' ').trim().split(/\s*[|;]\s*|\s+/).filter(Boolean);
  if (parts.length !== 3) return null;
  const v = parts.map(num); return v.some(Number.isNaN) ? null : v;
}
// Koordinatenform "2x1 + x2 - x3 = 4" (auch x,y,z)
export function parsePlane(s) {
  let str = String(s).replace(/x_?1/g, 'x').replace(/x_?2/g, 'y').replace(/x_?3/g, 'z');
  const sides = str.split('='); if (sides.length !== 2) return null;
  try {
    const ast = { t: 'op', op: '-', a: parse(sides[0]), b: parse(sides[1]) };
    for (const v of vars(ast)) if (!'xyz'.includes(v)) return null;
    const c = compile(ast); const f = (x, y, z) => c({ x, y, z });
    const k = f(0, 0, 0), n = [f(1, 0, 0) - k, f(0, 1, 0) - k, f(0, 0, 1) - k];
    // Linearität prüfen
    for (const [x, y, z] of [[2, -3, 5], [-1.5, 4, 0.5]]) if (Math.abs(f(x, y, z) - (n[0] * x + n[1] * y + n[2] * z + k)) > 1e-9) return null;
    if (V.zero(n)) return null;
    return { n, d: -k };
  } catch { return null; }
}
const coordT = (n, d) => { let s = ''; n.forEach((c, i) => { if (Math.abs(c) < 1e-12) return; const a = Math.abs(c); s += `${c < 0 ? '-' : s ? '+' : ''}${Math.abs(a - 1) < 1e-12 ? '' : D(a)}x_${i + 1}`; }); return `${s || '0'} = ${D(d)}`; };
const lineT = (n, l, p = 's') => `${n}:\\ \\vec{x} = ${vT(l.p)} + ${p}\\cdot ${vT(l.u)}`;
const planeParT = (n, E, a = 'r', b = 's') => `${n}:\\ \\vec{x} = ${vT(E.p)} + ${a}\\cdot ${vT(E.u)} + ${b}\\cdot ${vT(E.v)}`;
const planeNT = (n, E) => `${n}:\\ \\left[\\vec{x} - ${vT(E.p)}\\right]\\cdot ${vT(E.n)} = 0`;
function completePlane(E) { // aus n,d: Punkt + Spannvektoren
  const n = E.n; const i = [0, 1, 2].reduce((a, b) => (Math.abs(n[b]) > Math.abs(n[a]) ? b : a), 0);
  if (!E.p) { const p = [0, 0, 0]; p[i] = E.d / n[i]; E.p = p; }
  if (!E.u) { const a = [0, 0, 0], b = [0, 0, 0]; const j = (i + 1) % 3, k = (i + 2) % 3; a[j] = n[i]; a[i] = -n[j]; b[k] = n[i]; b[i] = -n[k]; E.u = a; E.v = b; }
  return E;
}
const planeFromPts = (A, B, Cp) => { const u = V.sub(B, A), v = V.sub(Cp, A); const n = V.cross(u, v); return V.zero(n) ? null : { p: A, u, v, n, d: V.dot(n, A) }; };
const simpN = n => { // ganzzahlig kürzen, falls möglich
  if (n.every(x => Math.abs(x - Math.round(x)) < 1e-9)) { const g = n.map(x => Math.abs(Math.round(x))).filter(Boolean).reduce((a, b) => { while (b) [a, b] = [b, a % b]; return a; }, 0) || 1; return n.map(x => Math.round(x) / g); }
  return n;
};
function rangeOf(pts, min = 4) { let m = min; for (const p of pts) for (const x of p) if (isFinite(x)) m = Math.max(m, Math.abs(x) * 1.25); return Math.min(30, Math.ceil(m)); }

/* ---------- Objekteingabe (Punkt / Gerade / Ebene) ---------- */
function objForm(parent, kind, name, defs, onChange) {
  const box = h('div', { class: 'objbox' }); parent.append(box);
  if (kind !== 'P') box.append(h('div', { class: 'form-heading' }, `${kind === 'g' ? 'Gerade' : 'Ebene'} ${name}`));
  let f;
  if (kind === 'P') f = form(box, [{ k: 'p', label: name, type: 'text', value: defs.p, ph: '1 | 2 | 3' }], onChange);
  else if (kind === 'g') f = form(box, [{ k: 'm', type: 'seg', options: [{ v: 'pu', l: 'Punkt + Richtung' }, { v: 'pp', l: 'zwei Punkte' }], value: defs.m || 'pu' }, { k: 'p', label: 'Stützvektor', type: 'text', value: defs.p }, { k: 'u', label: 'Richtung', type: 'text', value: defs.u }, { k: 'q', label: '2. Punkt', type: 'text', value: defs.q || '' }], () => { sh(); onChange(); });
  else f = form(box, [{ k: 'm', type: 'seg', options: [{ v: 'k', l: 'Koordinatenform' }, { v: 'par', l: 'Parameterform' }, { v: 'n', l: 'Normalenform' }, { v: '3p', l: '3 Punkte' }], value: defs.m || 'k' },
    { k: 'k', label: 'Gleichung', type: 'text', value: defs.k || '', ph: '2x1 + x2 - x3 = 4' }, { k: 'p', label: 'Stützvektor / A', type: 'text', value: defs.p || '' }, { k: 'u', label: 'Richtung u / B', type: 'text', value: defs.u || '' }, { k: 'v', label: 'Richtung v / C', type: 'text', value: defs.v || '' }, { k: 'n', label: 'Normalenvektor', type: 'text', value: defs.n || '' }], () => { sh(); onChange(); });
  function sh() {
    const m = f.get().m;
    if (kind === 'g') { f.show('u', m === 'pu'); f.show('q', m === 'pp'); }
    if (kind === 'E') { f.show('k', m === 'k'); f.show('p', m !== 'k'); f.show('u', m === 'par' || m === '3p'); f.show('v', m === 'par' || m === '3p'); f.show('n', m === 'n'); }
  }
  sh();
  return {
    box, f,
    get() {
      const v = f.get();
      if (kind === 'P') { const p = parseVec(v.p); if (!p) throw new Error(`${name}: Bitte drei Koordinaten, z. B. 1 | 2 | 3`); return p; }
      if (kind === 'g') {
        const p = parseVec(v.p); if (!p) throw new Error(`${name}: Stützvektor ungültig`);
        const u = v.m === 'pu' ? parseVec(v.u) : (parseVec(v.q) && V.sub(parseVec(v.q), p));
        if (!u) throw new Error(`${name}: ${v.m === 'pu' ? 'Richtungsvektor' : '2. Punkt'} ungültig`); if (V.zero(u)) throw new Error(`${name}: Richtungsvektor darf nicht der Nullvektor sein`);
        return { p, u };
      }
      if (v.m === 'k') { const E = parsePlane(v.k); if (!E) throw new Error(`${name}: Koordinatenform nicht verstanden (z. B. 2x1 + x2 - x3 = 4)`); return completePlane(E); }
      const p = parseVec(v.p); if (!p) throw new Error(`${name}: Stützvektor ungültig`);
      if (v.m === 'n') { const n = parseVec(v.n); if (!n || V.zero(n)) throw new Error(`${name}: Normalenvektor ungültig`); return completePlane({ n, d: V.dot(n, p), p }); }
      const u = parseVec(v.u), w = parseVec(v.v); if (!u || !w) throw new Error(`${name}: Vektoren ungültig`);
      const E = v.m === '3p' ? planeFromPts(p, u, w) : (() => { const n = V.cross(u, w); return V.zero(n) ? null : { p, u, v: w, n, d: V.dot(n, p) }; })();
      if (!E) throw new Error(`${name}: Die Vektoren/Punkte spannen keine Ebene auf (sie sind linear abhängig).`);
      return E;
    },
  };
}

/* ---------- Lagebeziehungen ---------- */
function lineLine(g, k) {
  const st = []; const c = V.cross(g.u, k.u);
  if (V.zero(c)) {
    st.push({ t: 'Richtungsvektoren sind Vielfache voneinander → parallel oder identisch', m: `${vT(g.u)} = \\lambda\\cdot ${vT(k.u)}` });
    const w = V.sub(k.p, g.p); const on = V.zero(V.cross(w, g.u));
    st.push({ t: 'Liegt der Stützpunkt von h auf g?', m: on ? '\\text{ja} \\Rightarrow \\text{identisch}' : '\\text{nein} \\Rightarrow \\text{echt parallel}' });
    return { kind: on ? 'identisch' : 'parallel', st };
  }
  // p + s u = q + t v  -> s u - t v = q - p
  const w = V.sub(k.p, g.p); const uu = V.dot(g.u, g.u), uv = V.dot(g.u, k.u), vv = V.dot(k.u, k.u), wu = V.dot(w, g.u), wv = V.dot(w, k.u);
  const den = uu * vv - uv * uv; const s = (wu * vv - wv * uv) / den, t = (wu * uv - wv * uu) / den;
  const P1 = V.add(g.p, V.mul(g.u, s)), P2 = V.add(k.p, V.mul(k.u, t));
  st.push({ t: 'Richtungsvektoren sind keine Vielfachen → schneiden oder windschief. Gleichsetzen:', m: `${vT(g.p)} + s${vT(g.u)} = ${vT(k.p)} + t${vT(k.u)}` });
  if (V.len(V.sub(P1, P2)) < 1e-7) {
    st.push({ t: 'Das Gleichungssystem ist lösbar', m: `s = ${D(s)},\\; t = ${D(t)}` });
    st.push({ t: 'Einsetzen ergibt den Schnittpunkt', m: pT('S', P1) });
    return { kind: 'schneiden sich', S: P1, st };
  }
  st.push({ t: 'Das Gleichungssystem hat keine Lösung (Widerspruch in einer Zeile) → <b>windschief</b>.' });
  return { kind: 'windschief', st, F1: P1, F2: P2 };
}
function linePlane(g, E) {
  const st = []; const nu = V.dot(E.n, g.u);
  st.push({ t: 'Gerade in die Koordinatenform einsetzen', m: `${coordT(E.n, E.d)},\\quad \\vec{x} = ${vT(g.p)} + s\\cdot ${vT(g.u)}` });
  const lhs0 = V.dot(E.n, g.p);
  st.push({ t: 'Ausmultiplizieren', m: `${D(lhs0)} ${nu < 0 ? '-' : '+'} ${D(Math.abs(nu))}s = ${D(E.d)}` });
  if (Math.abs(nu) < 1e-10) {
    const inP = Math.abs(lhs0 - E.d) < 1e-9;
    st.push({ t: inP ? 'Die Gleichung ist immer erfüllt → die Gerade <b>liegt in</b> der Ebene.' : 'Die Gleichung ist nie erfüllt → die Gerade ist <b>parallel</b> zur Ebene.' });
    return { kind: inP ? 'liegt in der Ebene' : 'parallel', st };
  }
  const s = (E.d - lhs0) / nu; const S = V.add(g.p, V.mul(g.u, s));
  st.push({ t: 'Nach s auflösen und in die Gerade einsetzen', m: [`s = ${D(s)}`, pT('S', S)] });
  return { kind: 'schneiden sich', S, st };
}
function planePlane(E1, E2) {
  const st = []; const w = V.cross(E1.n, E2.n);
  st.push({ t: 'Normalenvektoren vergleichen', m: `\\vec{n}_1 = ${vT(E1.n)},\\quad \\vec{n}_2 = ${vT(E2.n)}` });
  if (V.zero(w)) {
    const k = V.len(E2.n) / V.len(E1.n) * Math.sign(V.dot(E1.n, E2.n)); const same = Math.abs(E2.d - k * E1.d) < 1e-9;
    st.push({ t: 'Die Normalenvektoren sind Vielfache → Ebenen parallel oder identisch', m: same ? '\\text{Gleichungen sind Vielfache} \\Rightarrow \\text{identisch}' : '\\text{rechte Seiten passen nicht} \\Rightarrow \\text{parallel}' });
    return { kind: same ? 'identisch' : 'parallel', st };
  }
  // Punkt auf beiden Ebenen: Koordinate mit größtem |w_i| = 0 setzen
  const i = [0, 1, 2].reduce((a, b) => (Math.abs(w[b]) > Math.abs(w[a]) ? b : a), 0); const j = (i + 1) % 3, k = (i + 2) % 3;
  const det = E1.n[j] * E2.n[k] - E1.n[k] * E2.n[j];
  const p = [0, 0, 0]; p[j] = (E1.d * E2.n[k] - E1.n[k] * E2.d) / det; p[k] = (E1.n[j] * E2.d - E1.d * E2.n[j]) / det;
  const dir = simpN(w);
  st.push({ t: 'Normalenvektoren sind keine Vielfachen → die Ebenen schneiden sich in einer Geraden. Richtung = Kreuzprodukt der Normalen', m: `\\vec{u} = \\vec{n}_1\\times\\vec{n}_2 = ${vT(w)}${dir.join() !== w.join() ? ` \\parallel ${vT(dir)}` : ''}` });
  st.push({ t: `Einen gemeinsamen Punkt finden: x${i + 1} = 0 setzen und das 2×2-System lösen`, m: pT('P', p) });
  const L = { p, u: dir };
  st.push({ t: 'Schnittgerade', m: lineT('s', L, 't') });
  return { kind: 'schneiden sich', L, st };
}

/* ================= Seiten ================= */
const head = (F, h3 = 420) => new View3D(F.viz.body, { height: h3 });

const vectorsPage = {
  path: '/vectors', title: 'Vektoren aufstellen', sym: 'AB→', desc: 'Verbindungsvektor, Ortsvektor, Mittelpunkt, Parallelogramm.', keys: 'verbindungsvektor ortsvektor mittelpunkt',
  intro: 'Ein Vektor beschreibt eine <b>Verschiebung</b>. Der Verbindungsvektor von A nach B lautet „Spitze minus Fuß“: B − A.',
  render(F) {
    const A = objForm(F.inp.body, 'P', 'A', { p: '1 | 2 | 0' }, upd), B = objForm(F.inp.body, 'P', 'B', { p: '4 | 3 | 2' }, upd);
    const Cc = objForm(F.inp.body, 'P', 'C (optional)', { p: '2 | -1 | 3' }, upd);
    const V3 = head(F);
    function upd() {
      let a, b, c = null; try { a = A.get(); b = B.get(); } catch (e) { F.res.set(err(e.message)); return; }
      try { c = Cc.get(); } catch { c = null; }
      const ab = V.sub(b, a), M = V.mul(V.add(a, b), 0.5);
      const res = [big(`\\overrightarrow{AB} = ${vT(b)} - ${vT(a)} = ${vT(ab)}`), kv([{ l: 'Gegenvektor', tex: `\\overrightarrow{BA} = ${vT(V.mul(ab, -1))}` }, { l: 'Länge', tex: `|\\overrightarrow{AB}| = \\sqrt{${ab.map(x => par(x) + '^2').join('+')}} \\approx ${D(V.len(ab))}` }, { l: 'Mittelpunkt', tex: pT('M_{AB}', M) }])];
      let Dp = null;
      if (c) { Dp = V.add(a, V.sub(c, b)); res.push(kv([{ l: 'Parallelogramm ABCD', tex: `\\vec{d} = \\vec{a} + \\overrightarrow{BC} = ${pT('D', Dp)}` }, { l: 'Schwerpunkt ΔABC', tex: pT('S', V.mul(V.add(V.add(a, b), c), 1 / 3)) }])); }
      F.res.set(...res);
      F.steps.set(stepList([
        { t: 'Verbindungsvektor: Koordinaten des Endpunkts minus Koordinaten des Anfangspunkts', m: `\\overrightarrow{AB} = \\begin{pmatrix}${b.map((x, k) => `${D(x)}-${par(a[k])}`).join('\\\\')}\\end{pmatrix} = ${vT(ab)}` },
        { t: 'Mittelpunkt: Mittelwert der Koordinaten', m: `\\vec{m} = \\tfrac12\\left(\\vec{a}+\\vec{b}\\right) = ${vT(M)}` },
        c ? { t: 'Vierter Punkt eines Parallelogramms: Von A aus um den Vektor BC verschieben', m: `\\vec{d} = ${vT(a)} + ${vT(V.sub(c, b))} = ${vT(Dp)}` } : null,
      ]));
      const items = [{ type: 'vector', v: a, color: '#9aa392', dash: [5, 4], width: 1.6 }, { type: 'vector', v: b, color: '#9aa392', dash: [5, 4], width: 1.6 },
        { type: 'vector', from: a, v: ab, color: C.red, label: 'AB', width: 3.2 }, { type: 'point', p: a, color: C.ink, label: pS('A', a) }, { type: 'point', p: b, color: C.ink, label: pS('B', b) }, { type: 'point', p: M, color: C.amber, label: 'M', r: 4 }];
      if (c) items.push({ type: 'poly', pts: [a, b, c, Dp], color: C.blue, alpha: 0.15 }, { type: 'point', p: c, color: C.ink, label: pS('C', c) }, { type: 'point', p: Dp, color: C.blue, label: pS('D', Dp) }, { type: 'vector', from: b, v: V.sub(c, b), color: C.blue, width: 2, label: 'BC' }, { type: 'vector', from: a, v: V.sub(c, b), color: C.blue, width: 2, dash: [6, 4] });
      V3.set(items, rangeOf([a, b, c || a, Dp || a]));
    }
    upd();
    F.info.set(theory([{ title: 'Spitze minus Fuß', f: ['\\overrightarrow{AB}=\\vec{b}-\\vec{a}'] }, { title: 'Ortsvektor', text: 'Der Ortsvektor eines Punktes zeigt vom Ursprung O zum Punkt (gestrichelt). Seine Koordinaten sind die Koordinaten des Punktes.' }, { title: 'Mittelpunkt', f: ['\\vec{m}=\\tfrac12(\\vec{a}+\\vec{b})'] }]));
  },
};

const lineEq = {
  path: '/line-equation', title: 'Geradengleichung aufstellen', sym: 'g:x', desc: 'Parameterform, Punktprobe und Spurpunkte einer Geraden.', keys: 'gerade parameterform punktprobe spurpunkt',
  intro: 'Eine Gerade im Raum wird durch einen <b>Stützpunkt</b> und einen <b>Richtungsvektor</b> beschrieben. Jeder Wert des Parameters s liefert einen Punkt der Geraden.',
  render(F) {
    const g = objForm(F.inp.body, 'g', 'g', { m: 'pp', p: '1 | 0 | 2', u: '2 | 1 | -1', q: '3 | 2 | 0' }, upd);
    const Pq = objForm(F.inp.body, 'P', 'P (Punktprobe)', { p: '5 | 4 | -2' }, upd);
    const sl = form(F.inp.body, [{ k: 's', label: 'Parameter s', type: 'range', min: -4, max: 4, step: 0.1, value: 1 }], upd);
    const V3 = head(F);
    function upd() {
      let L, P; try { L = g.get(); P = Pq.get(); } catch (e) { F.res.set(err(e.message)); return; }
      const s = sl.get().s; const X = V.add(L.p, V.mul(L.u, s));
      // Punktprobe
      const i = [0, 1, 2].find(k => Math.abs(L.u[k]) > 1e-12); const t = (P[i] - L.p[i]) / L.u[i]; const on = V.len(V.sub(V.add(L.p, V.mul(L.u, t)), P)) < 1e-9;
      // Spurpunkte
      const sp = [0, 1, 2].map(k => (Math.abs(L.u[k]) < 1e-12 ? null : (() => { const tt = -L.p[k] / L.u[k]; return V.add(L.p, V.mul(L.u, tt)); })()));
      F.res.set(big(lineT('g', L)), kv([
        { l: 'Punktprobe', tex: on ? `P \\in g \\;(s = ${D(t)})` : 'P \\notin g', hi: true },
        ...sp.map((q, k) => ({ l: `Spurpunkt mit x${'₂₃₁'[k] === undefined ? '' : ''}${['x₂x₃', 'x₁x₃', 'x₁x₂'][k]}-Ebene`, tex: q ? pT(`S_{${['23', '13', '12'][k]}}`, q) : '\\text{keiner (parallel)}' })),
      ]));
      F.steps.set(stepList([
        { t: 'Stützvektor = Ortsvektor eines Punktes, Richtungsvektor = Verbindungsvektor zweier Punkte', m: lineT('g', L) },
        { t: 'Punktprobe: P für x einsetzen und jede Zeile nach s auflösen', m: [`${vT(P)} = ${vT(L.p)} + s\\cdot ${vT(L.u)}`, `\\begin{aligned}${[0, 1, 2].map(k => (Math.abs(L.u[k]) < 1e-12 ? `${D(P[k])} &= ${D(L.p[k])} \\;${Math.abs(P[k] - L.p[k]) < 1e-9 ? '\\checkmark' : '\\text{(Widerspruch)}'}` : `s &= ${D((P[k] - L.p[k]) / L.u[k])}`)).join('\\\\')}\\end{aligned}`] },
        { t: on ? 'Alle Zeilen liefern dasselbe s → P liegt auf g.' : 'Die Zeilen liefern verschiedene Werte → P liegt nicht auf g.' },
        { t: 'Spurpunkte: Eine Koordinate gleich 0 setzen (z. B. x₃ = 0 für die x₁x₂-Ebene).' },
      ]));
      const items = [{ type: 'line', p: L.p, d: L.u, color: C.blue, label: 'g' }, { type: 'vector', v: L.p, color: '#9aa392', dash: [5, 4], width: 1.5 }, { type: 'vector', from: L.p, v: L.u, color: C.red, label: 'u', width: 3 },
        { type: 'point', p: L.p, color: C.ink, label: 'Stützpunkt' }, { type: 'point', p: X, color: C.amber, label: `s = ${fmt(s, 1)}` }, { type: 'point', p: P, color: on ? C.green : C.purple, label: pS('P', P) }, ...sp.filter(Boolean).map(q => ({ type: 'point', p: q, color: C.teal, r: 3.5 }))];
      V3.set(items, rangeOf([L.p, V.add(L.p, L.u), P], 5));
    }
    upd();
    F.info.set(theory([{ title: 'Parameterform', f: ['g:\\ \\vec{x}=\\vec{p}+s\\cdot\\vec{u},\\quad s\\in\\mathbb{R}'] }, { title: 'Durch zwei Punkte A, B', f: ['g:\\ \\vec{x}=\\vec{a}+s\\cdot\\overrightarrow{AB}'] }, { title: 'Strecke AB', text: 'Nur Parameterwerte 0 ≤ s ≤ 1 verwenden.' }]));
  },
};

const planeEq = {
  path: '/plane-equation', title: 'Ebenengleichung aufstellen', sym: 'E', desc: 'Ebene aus drei Punkten: Parameter-, Normalen- und Koordinatenform.', keys: 'ebene drei punkte',
  intro: 'Drei Punkte, die nicht auf einer Geraden liegen, legen genau eine Ebene fest. Der <b>Normalenvektor</b> steht senkrecht auf ihr.',
  render(F) {
    const A = objForm(F.inp.body, 'P', 'A', { p: '2 | 0 | 0' }, upd), B = objForm(F.inp.body, 'P', 'B', { p: '0 | 3 | 0' }, upd), Cc = objForm(F.inp.body, 'P', 'C', { p: '0 | 0 | 4' }, upd);
    const V3 = head(F);
    function upd() {
      let a, b, c; try { a = A.get(); b = B.get(); c = Cc.get(); } catch (e) { F.res.set(err(e.message)); return; }
      const E = planeFromPts(a, b, c); if (!E) { F.res.set(err('Die drei Punkte liegen auf einer Geraden – sie legen keine Ebene fest.')); return; }
      const n = simpN(E.n); const d = V.dot(n, a);
      F.res.set(big(planeParT('E', E), 'Parameterform'), big(planeNT('E', { p: a, n }), 'Normalenform'), big(`E:\\ ${coordT(n, d)}`, 'Koordinatenform'));
      F.steps.set(stepList([
        { t: 'Stützvektor: Ortsvektor von A. Spannvektoren: AB und AC', m: `\\overrightarrow{AB} = ${vT(E.u)},\\quad \\overrightarrow{AC} = ${vT(E.v)}` },
        { t: 'Normalenvektor mit dem Kreuzprodukt', m: `\\vec{n} = \\overrightarrow{AB}\\times\\overrightarrow{AC} = \\begin{pmatrix}${par(E.u[1])}\\cdot ${par(E.v[2])} - ${par(E.u[2])}\\cdot ${par(E.v[1])}\\\\ ${par(E.u[2])}\\cdot ${par(E.v[0])} - ${par(E.u[0])}\\cdot ${par(E.v[2])}\\\\ ${par(E.u[0])}\\cdot ${par(E.v[1])} - ${par(E.u[1])}\\cdot ${par(E.v[0])}\\end{pmatrix} = ${vT(E.n)}${n.join() !== E.n.join() ? ` \\parallel ${vT(n)}` : ''}` },
        { t: 'Koordinatenform: Normalenvektor liefert die Koeffizienten, d durch Einsetzen von A', m: `${n.map((x, i) => `${par(x)}\\cdot ${par(a[i])}`).join('+')} = ${D(d)}` },
        { t: 'Probe mit B und C', m: `${D(V.dot(n, b))} = ${D(d)}\\;\\checkmark,\\quad ${D(V.dot(n, c))} = ${D(d)}\\;\\checkmark` },
      ]));
      const cen = V.mul(V.add(V.add(a, b), c), 1 / 3);
      V3.set([{ type: 'plane', n, d, color: C.blue, label: 'E' }, { type: 'poly', pts: [a, b, c], color: C.amber, alpha: 0.35 }, { type: 'vector', from: a, v: E.u, color: C.red, label: 'AB' }, { type: 'vector', from: a, v: E.v, color: C.purple, label: 'AC' }, { type: 'vector', from: cen, v: V.mul(V.norm(n), 2), color: C.green, label: 'n', width: 3 }, ...[[a, 'A'], [b, 'B'], [c, 'C']].map(([p, l]) => ({ type: 'point', p, color: C.ink, label: pS(l, p) }))], rangeOf([a, b, c]));
    }
    upd();
    F.info.set(theory([{ title: 'Parameterform', f: ['E:\\ \\vec{x}=\\vec{p}+r\\vec{u}+s\\vec{v}'] }, { title: 'Normalenform', f: ['E:\\ (\\vec{x}-\\vec{p})\\cdot\\vec{n}=0'] }, { title: 'Koordinatenform', f: ['E:\\ n_1x_1+n_2x_2+n_3x_3=d'], text: 'Die Koeffizienten bilden den Normalenvektor.' }]));
  },
};

const angles = {
  path: '/angles', title: 'Winkel zwischen zwei 3-dim. Objekten', sym: '∢', desc: 'Schnittwinkel zwischen Vektoren, Geraden und Ebenen.', keys: 'schnittwinkel winkel vektoren',
  intro: 'Winkel werden über das <b>Skalarprodukt</b> berechnet: bei Geraden mit den Richtungsvektoren, bei Ebenen mit den Normalenvektoren.',
  render(F) {
    const tf = form(F.inp.body, [{ k: 't', type: 'seg', label: 'Objekte', options: [{ v: 'vv', l: 'Vektor–Vektor' }, { v: 'gg', l: 'Gerade–Gerade' }, { v: 'gE', l: 'Gerade–Ebene' }, { v: 'EE', l: 'Ebene–Ebene' }], value: 'gE' }], () => build());
    const box = h('div'); F.inp.body.append(box);
    const V3 = head(F); let o1, o2;
    function build() {
      box.innerHTML = ''; const t = tf.get().t;
      if (t === 'vv') { o1 = objForm(box, 'P', 'Vektor a', { p: '1 | 2 | 2' }, upd); o2 = objForm(box, 'P', 'Vektor b', { p: '3 | 0 | 4' }, upd); }
      if (t === 'gg') { o1 = objForm(box, 'g', 'g', { p: '1 | 1 | 0', u: '1 | 2 | 2' }, upd); o2 = objForm(box, 'g', 'h', { p: '1 | 1 | 0', u: '2 | -1 | 1' }, upd); }
      if (t === 'gE') { o1 = objForm(box, 'g', 'g', { p: '1 | 1 | 4', u: '1 | 1 | -2' }, upd); o2 = objForm(box, 'E', 'E', { k: 'x3 = 0' }, upd); }
      if (t === 'EE') { o1 = objForm(box, 'E', 'E₁', { k: '2x1 + x2 + 2x3 = 6' }, upd); o2 = objForm(box, 'E', 'E₂', { k: 'x3 = 1' }, upd); }
      upd();
    }
    function upd() {
      const t = tf.get().t; let A, B; try { A = o1.get(); B = o2.get(); } catch (e) { F.res.set(err(e.message)); return; }
      const a = t === 'vv' ? A : t === 'EE' ? A.n : A.u, b = t === 'vv' ? B : t === 'gg' ? B.u : B.n;
      if (V.zero(a) || V.zero(b)) { F.res.set(err('Nullvektor hat keinen Winkel.')); return; }
      const dot = V.dot(a, b), la = V.len(a), lb = V.len(b);
      const abs = t !== 'vv'; const q = (abs ? Math.abs(dot) : dot) / (la * lb);
      const w = (t === 'gE' ? Math.asin(Math.min(1, q)) : Math.acos(Math.max(-1, Math.min(1, q)))) * R2D;
      const fn = t === 'gE' ? '\\sin' : '\\cos';
      const nm = { vv: ['\\vec{a}', '\\vec{b}'], gg: ['\\vec{u}', '\\vec{v}'], gE: ['\\vec{u}', '\\vec{n}'], EE: ['\\vec{n}_1', '\\vec{n}_2'] }[t];
      F.res.set(big(`\\varphi ${Math.abs(round(w, 2) - w) > 1e-9 ? '\\approx' : '='} ${ang(w)}`, 'Winkel'), note(w < 1e-6 ? (t === 'vv' ? 'Die Vektoren sind gleichgerichtet.' : 'Die Objekte sind parallel.') : Math.abs(w - 90) < 1e-6 ? 'Die Objekte stehen <b>senkrecht</b> (orthogonal) aufeinander – das Skalarprodukt ist 0.' : t === 'gg' ? 'Hinweis: Geraden müssen sich nicht schneiden – der Winkel wird trotzdem über die Richtungen definiert.' : ''));
      F.steps.set(stepList([
        { t: t === 'gE' ? 'Richtungsvektor der Geraden und Normalenvektor der Ebene verwenden. Weil n senkrecht auf E steht, nimmt man den <b>Sinus</b>.' : t === 'EE' ? 'Normalenvektoren der beiden Ebenen verwenden' : t === 'gg' ? 'Richtungsvektoren der beiden Geraden verwenden' : 'Skalarprodukt und Längen', m: `${nm[0]} = ${vT(a)},\\quad ${nm[1]} = ${vT(b)}` },
        { t: 'Skalarprodukt', m: `${nm[0]}\\cdot ${nm[1]} = ${a.map((x, i) => `${par(x)}\\cdot ${par(b[i])}`).join('+')} = ${D(dot)}` },
        { t: 'Längen', m: `|${nm[0]}| = ${D(la)},\\quad |${nm[1]}| = ${D(lb)}` },
        { t: 'Formel', m: `${fn}\\varphi = \\frac{${abs ? `\\left|${nm[0]}\\cdot ${nm[1]}\\right|` : `${nm[0]}\\cdot ${nm[1]}`}}{|${nm[0]}|\\cdot|${nm[1]}|} = \\frac{${D(abs ? Math.abs(dot) : dot)}}{${D(la * lb)}} \\approx ${D(q)} \\;\\Rightarrow\\; \\varphi \\approx ${ang(w)}` },
      ]));
      const items = [];
      if (t === 'vv') items.push({ type: 'vector', v: a, color: C.red, label: 'a' }, { type: 'vector', v: b, color: C.blue, label: 'b' });
      if (t === 'gg') items.push({ type: 'line', ...A, d: A.u, color: C.red, label: 'g' }, { type: 'line', p: B.p, d: B.u, color: C.blue, label: 'h' });
      if (t === 'gE') { const r = linePlane(A, B); items.push({ type: 'plane', n: B.n, d: B.d, color: C.blue, label: 'E' }, { type: 'line', p: A.p, d: A.u, color: C.red, label: 'g' }); if (r.S) items.push({ type: 'point', p: r.S, color: C.ink, label: 'S' }, { type: 'vector', from: r.S, v: V.mul(V.norm(B.n), 2), color: C.green, label: 'n' }); }
      if (t === 'EE') items.push({ type: 'plane', n: A.n, d: A.d, color: C.red, label: 'E₁' }, { type: 'plane', n: B.n, d: B.d, color: C.blue, label: 'E₂' }, (() => { const r = planePlane(A, B); return r.L ? { type: 'line', p: r.L.p, d: r.L.u, color: C.ink, width: 3 } : null; })());
      V3.set(items, rangeOf([a, b, A.p || a, B.p || b], 4));
    }
    build();
    F.info.set(theory([{ title: 'Vektoren', f: ['\\cos\\varphi=\\frac{\\vec a\\cdot\\vec b}{|\\vec a|\\cdot|\\vec b|}'] }, { title: 'Gerade–Gerade, Ebene–Ebene', f: ['\\cos\\varphi=\\frac{|\\vec u\\cdot\\vec v|}{|\\vec u|\\cdot|\\vec v|}'], text: 'Mit Betrag: Der Schnittwinkel liegt zwischen 0° und 90°.' }, { title: 'Gerade–Ebene', f: ['\\sin\\varphi=\\frac{|\\vec u\\cdot\\vec n|}{|\\vec u|\\cdot|\\vec n|}'] }]));
  },
};

const figures3d = {
  path: '/figures-3d', title: 'Figuren', sym: '◬', desc: 'Dreiecke, Parallelogramme und Pyramiden im Raum: Fläche, Winkel, Volumen.', keys: 'dreieck fläche pyramide volumen spatprodukt',
  intro: 'Gib die Eckpunkte ein. Fläche und Volumen werden über das <b>Kreuzprodukt</b> bzw. das <b>Spatprodukt</b> berechnet.',
  render(F) {
    const A = objForm(F.inp.body, 'P', 'A', { p: '0 | 0 | 0' }, upd), B = objForm(F.inp.body, 'P', 'B', { p: '4 | 0 | 0' }, upd), Cc = objForm(F.inp.body, 'P', 'C', { p: '1 | 3 | 0' }, upd);
    const S = objForm(F.inp.body, 'P', 'Spitze S (optional, für Pyramide)', { p: '1 | 1 | 4' }, upd);
    const V3 = head(F);
    function upd() {
      let a, b, c, s = null; try { a = A.get(); b = B.get(); c = Cc.get(); } catch (e) { F.res.set(err(e.message)); return; } try { s = S.get(); } catch { s = null; }
      const ab = V.sub(b, a), ac = V.sub(c, a), bc = V.sub(c, b); const cr = V.cross(ab, ac); const A2 = V.len(cr);
      if (A2 < 1e-12) { F.res.set(err('Die Punkte liegen auf einer Geraden.')); return; }
      const L = [V.len(bc), V.len(ac), V.len(ab)];
      const angAt = (p, q, r) => Math.acos(V.dot(V.sub(q, p), V.sub(r, p)) / (V.len(V.sub(q, p)) * V.len(V.sub(r, p)))) * R2D;
      const wa = angAt(a, b, c), wb = angAt(b, a, c), wc = 180 - wa - wb;
      const kind = [Math.abs(wa - 90) < 1e-6 ? 'rechtwinklig bei A' : null, Math.abs(wb - 90) < 1e-6 ? 'rechtwinklig bei B' : null, Math.abs(wc - 90) < 1e-6 ? 'rechtwinklig bei C' : null, Math.abs(L[0] - L[1]) < 1e-9 || Math.abs(L[1] - L[2]) < 1e-9 || Math.abs(L[0] - L[2]) < 1e-9 ? 'gleichschenklig' : null].filter(Boolean).join(', ') || 'allgemeines Dreieck';
      const res = [kv([{ l: 'Seitenlängen', tex: `|BC| = ${D(L[0])},\\; |AC| = ${D(L[1])},\\; |AB| = ${D(L[2])}` }, { l: 'Winkel', tex: `\\alpha = ${ang(wa)},\\; \\beta = ${ang(wb)},\\; \\gamma = ${ang(wc)}` }, { l: 'Dreiecksfläche', tex: `A_\\triangle = ${D(A2 / 2)}`, hi: true }, { l: 'Parallelogramm ABDC', tex: `A = ${D(A2)}` }, { l: 'Art', v: kind }])];
      let vol = null;
      if (s) { const sp = V.dot(cr, V.sub(s, a)); vol = Math.abs(sp) / 6; res.push(kv([{ l: 'Pyramide ABCS', tex: `V = \\tfrac16\\left|(\\overrightarrow{AB}\\times\\overrightarrow{AC})\\cdot\\overrightarrow{AS}\\right| = ${D(vol)}`, hi: true }, { l: 'Höhe', tex: `h = \\frac{3V}{A_\\triangle} = ${D(3 * vol / (A2 / 2))}` }])); }
      F.res.set(...res);
      F.steps.set(stepList([
        { t: 'Kreuzprodukt der Seitenvektoren', m: `\\overrightarrow{AB}\\times\\overrightarrow{AC} = ${vT(ab)}\\times ${vT(ac)} = ${vT(cr)}` },
        { t: 'Der Betrag ist die Fläche des Parallelogramms, die Hälfte die Dreiecksfläche', m: `A_\\triangle = \\tfrac12\\left|${vT(cr)}\\right| = \\tfrac12\\cdot ${D(A2)} = ${D(A2 / 2)}` },
        { t: 'Winkel über das Skalarprodukt', m: `\\cos\\alpha = \\frac{\\overrightarrow{AB}\\cdot\\overrightarrow{AC}}{|\\overrightarrow{AB}|\\cdot|\\overrightarrow{AC}|} = \\frac{${D(V.dot(ab, ac))}}{${D(L[2] * L[1])}}` },
        s ? { t: 'Spatprodukt für das Volumen der dreiseitigen Pyramide', m: `V = \\tfrac16\\left|${vT(cr)}\\cdot ${vT(V.sub(s, a))}\\right| = \\tfrac16\\cdot ${D(Math.abs(V.dot(cr, V.sub(s, a))))} = ${D(vol)}` } : null,
      ]));
      const items = [{ type: 'poly', pts: [a, b, c], color: C.amber, alpha: 0.35 }, ...[[a, 'A'], [b, 'B'], [c, 'C']].map(([p, l]) => ({ type: 'point', p, color: C.ink, label: l }))];
      if (s) { items.push({ type: 'mesh', faces: [[a, b, s], [b, c, s], [c, a, s]], color: C.blue, alpha: 0.25 }, { type: 'point', p: s, color: C.blue, label: 'S' }); }
      V3.set(items, rangeOf([a, b, c, s || a]));
    }
    upd();
    F.info.set(theory([{ title: 'Flächen', f: ['A_{\\text{Parallelogramm}}=|\\vec u\\times\\vec v|', 'A_\\triangle=\\tfrac12|\\vec u\\times\\vec v|'] }, { title: 'Volumen', f: ['V_{\\text{Spat}}=|(\\vec a\\times\\vec b)\\cdot\\vec c|', 'V_{\\text{Pyramide (Dreieck)}}=\\tfrac16|(\\vec a\\times\\vec b)\\cdot\\vec c|'] }, { title: 'Rechter Winkel', text: 'Zwei Seiten stehen senkrecht, wenn ihr Skalarprodukt 0 ist.' }]));
  },
};

const cross = {
  path: '/cross-product', title: 'Kreuzprodukt', sym: 'a×b', desc: 'Vektorprodukt mit Rechenschema – senkrecht auf beiden Vektoren.', keys: 'vektorprodukt normalenvektor',
  intro: 'Das Kreuzprodukt a × b ist ein Vektor, der <b>senkrecht</b> auf a und b steht. Seine Länge ist die Fläche des aufgespannten Parallelogramms.',
  render(F) {
    const A = objForm(F.inp.body, 'P', 'Vektor a', { p: '2 | 0 | 1' }, upd), B = objForm(F.inp.body, 'P', 'Vektor b', { p: '1 | 3 | 0' }, upd);
    const V3 = head(F);
    function upd() {
      let a, b; try { a = A.get(); b = B.get(); } catch (e) { F.res.set(err(e.message)); return; }
      const c = V.cross(a, b);
      F.res.set(big(`\\vec{a}\\times\\vec{b} = ${vT(c)}`), kv([{ l: 'Länge = Parallelogrammfläche', tex: `|\\vec a\\times\\vec b| = ${D(V.len(c))}` }, { l: 'Probe a · (a×b)', tex: `${D(V.dot(a, c))}` }, { l: 'Probe b · (a×b)', tex: `${D(V.dot(b, c))}` }, V.zero(c) ? { l: 'Hinweis', v: 'a und b sind parallel (kollinear).' } : null]));
      F.steps.set(stepList([
        { t: 'Merkschema: Vektoren zweimal untereinander schreiben, oberste und unterste Zeile streichen, dann „über Kreuz“ multiplizieren', m: `\\begin{array}{ccc} ${D(a[0])} & & ${D(b[0])}\\\\ \\hline ${D(a[1])} & \\times & ${D(b[1])}\\\\ ${D(a[2])} & \\times & ${D(b[2])}\\\\ ${D(a[0])} & \\times & ${D(b[0])}\\\\ ${D(a[1])} & \\times & ${D(b[1])}\\\\ \\hline ${D(a[2])} & & ${D(b[2])}\\end{array}` },
        { t: 'Ausrechnen', m: `\\vec{a}\\times\\vec{b} = \\begin{pmatrix}${par(a[1])}\\cdot ${par(b[2])} - ${par(a[2])}\\cdot ${par(b[1])}\\\\ ${par(a[2])}\\cdot ${par(b[0])} - ${par(a[0])}\\cdot ${par(b[2])}\\\\ ${par(a[0])}\\cdot ${par(b[1])} - ${par(a[1])}\\cdot ${par(b[0])}\\end{pmatrix} = ${vT(c)}` },
        { t: 'Probe: Das Skalarprodukt mit a und b muss 0 sein.' },
      ]));
      V3.set([{ type: 'poly', pts: [[0, 0, 0], a, V.add(a, b), b], color: C.amber, alpha: 0.3 }, { type: 'vector', v: a, color: C.red, label: 'a' }, { type: 'vector', v: b, color: C.blue, label: 'b' }, { type: 'vector', v: c, color: C.green, label: 'a × b', width: 3.2 }], rangeOf([a, b, c]));
    }
    upd();
    F.info.set(theory([{ title: 'Definition', f: ['\\vec a\\times\\vec b=\\begin{pmatrix}a_2b_3-a_3b_2\\\\a_3b_1-a_1b_3\\\\a_1b_2-a_2b_1\\end{pmatrix}'] }, { title: 'Eigenschaften', text: 'Senkrecht auf a und b · Rechte-Hand-Regel · b × a = −(a × b) · Nullvektor genau dann, wenn a ∥ b.' }, { title: 'Anwendung', text: 'Normalenvektor einer Ebene, Flächen von Dreiecken/Parallelogrammen, Volumen mit dem Spatprodukt.' }]));
  },
};

function relationPage(path, title, sym, desc, intro, emph) {
  return {
    path, title, sym, desc, keys: 'lage schnitt parallel windschief identisch schnittgerade schnittpunkt',
    intro,
    render(F) {
      const tf = form(F.inp.body, [{ k: 't', type: 'seg', label: 'Objekte', options: [{ v: 'gg', l: 'Gerade–Gerade' }, { v: 'gE', l: 'Gerade–Ebene' }, { v: 'EE', l: 'Ebene–Ebene' }], value: emph }], () => build());
      const box = h('div'); F.inp.body.append(box);
      const V3 = head(F); let o1, o2;
      function build() {
        box.innerHTML = ''; const t = tf.get().t;
        if (t === 'gg') { o1 = objForm(box, 'g', 'g', { p: '1 | 0 | 2', u: '1 | 1 | 0' }, upd); o2 = objForm(box, 'g', 'h', { p: '0 | 3 | 1', u: '1 | -1 | 1' }, upd); }
        if (t === 'gE') { o1 = objForm(box, 'g', 'g', { p: '1 | 2 | 5', u: '1 | 0 | -2' }, upd); o2 = objForm(box, 'E', 'E', { k: 'x1 + x2 + x3 = 3' }, upd); }
        if (t === 'EE') { o1 = objForm(box, 'E', 'E₁', { k: 'x1 + 2x2 + x3 = 4' }, upd); o2 = objForm(box, 'E', 'E₂', { k: '2x1 - x2 + x3 = 1' }, upd); }
        upd();
      }
      function upd() {
        const t = tf.get().t; let A, B; try { A = o1.get(); B = o2.get(); } catch (e) { F.res.set(err(e.message)); return; }
        const r = t === 'gg' ? lineLine(A, B) : t === 'gE' ? linePlane(A, B) : planePlane(A, B);
        const out = [big(`\\text{${r.kind}}`, 'Lagebeziehung')];
        if (r.S) out.push(big(pT('S', r.S), 'Schnittpunkt'));
        if (r.L) out.push(big(lineT('s', r.L, 't'), 'Schnittgerade'));
        if (r.kind === 'windschief') { const dd = Math.abs(V.dot(V.sub(B.p, A.p), V.norm(V.cross(A.u, B.u)))); out.push(kv([{ l: 'Abstand', tex: `d \\approx ${D(dd)}` }])); }
        F.res.set(...out);
        F.steps.set(stepList(r.st));
        const items = [];
        if (t === 'gg') items.push({ type: 'line', p: A.p, d: A.u, color: C.red, label: 'g' }, { type: 'line', p: B.p, d: B.u, color: C.blue, label: 'h' });
        if (t === 'gE') items.push({ type: 'plane', n: B.n, d: B.d, color: C.blue, label: 'E' }, { type: 'line', p: A.p, d: A.u, color: C.red, label: 'g' });
        if (t === 'EE') items.push({ type: 'plane', n: A.n, d: A.d, color: C.red, label: 'E₁' }, { type: 'plane', n: B.n, d: B.d, color: C.blue, label: 'E₂' });
        if (r.S) items.push({ type: 'point', p: r.S, color: C.ink, label: pS('S', r.S), r: 6 });
        if (r.L) items.push({ type: 'line', p: r.L.p, d: r.L.u, color: C.ink, width: 3.5, label: 's' });
        if (r.F1) items.push({ type: 'seg', a: r.F1, b: r.F2, color: C.green, dash: [5, 4], label: 'Abstand' }, { type: 'point', p: r.F1, color: C.green, r: 4 }, { type: 'point', p: r.F2, color: C.green, r: 4 });
        V3.set(items, rangeOf([A.p, B.p, r.S || A.p], 5));
      }
      build();
      F.info.set(theory([
        { title: 'Gerade–Gerade', text: 'Richtungsvektoren parallel? → identisch oder parallel (Punktprobe). Sonst gleichsetzen: lösbar → Schnittpunkt, unlösbar → windschief.' },
        { title: 'Gerade–Ebene', text: 'Gerade in die Koordinatenform einsetzen: eine Lösung → Schnittpunkt, keine → parallel, unendlich viele → Gerade liegt in E.' },
        { title: 'Ebene–Ebene', text: 'Normalenvektoren parallel? → parallel oder identisch. Sonst Schnittgerade mit Richtung n₁ × n₂.' },
      ]));
    },
  };
}
const relPos = relationPage('/relative-position', 'Lagebeziehungen zwischen zwei 3-dim. Objekten', '∥', 'Parallel, identisch, schneidend oder windschief?', 'Wähle zwei Objekte. Der Rechner bestimmt ihre gegenseitige Lage mit vollständigem Rechenweg.', 'gg');
const inter3d = relationPage('/intersections-3d', 'Schnittpunkte und Schnittgeraden', '∩', 'Schnittpunkt Gerade–Ebene, Schnittgerade zweier Ebenen.', 'Berechne, wo sich eine Gerade und eine Ebene schneiden oder wie die Schnittgerade zweier Ebenen lautet.', 'gE');

const vecLen = {
  path: '/vector-length', title: 'Betrag des Vektors', sym: '|v|', desc: 'Länge eines Vektors, Einheitsvektor, Abstand zweier Punkte.', keys: 'länge betrag einheitsvektor',
  intro: 'Die Länge eines Vektors berechnet man mit dem <b>Satz des Pythagoras im Raum</b> – als Diagonale eines Quaders.',
  render(F) {
    const A = objForm(F.inp.body, 'P', 'Vektor v', { p: '3 | 4 | 2' }, upd);
    const V3 = head(F);
    function upd() {
      let v; try { v = A.get(); } catch (e) { F.res.set(err(e.message)); return; }
      const L = V.len(v);
      F.res.set(big(`|\\vec{v}| = \\sqrt{${v.map(x => par(x) + '^2').join('+')}} = \\sqrt{${D(L * L)}} ${Number.isInteger(round(L, 9)) ? '=' : '\\approx'} ${D(L)}`), kv([{ l: 'Einheitsvektor', tex: L ? `\\vec{v}_0 = \\frac{1}{${D(L)}}${vT(v)} = ${vT(V.mul(v, 1 / L))}` : '\\text{–}' }]));
      const d12 = Math.hypot(v[0], v[1]);
      F.steps.set(stepList([{ t: 'Zuerst die Diagonale der Grundfläche (Pythagoras in der Ebene)', m: `d = \\sqrt{v_1^2+v_2^2} = \\sqrt{${D(v[0] ** 2)}+${D(v[1] ** 2)}} = ${D(d12)}` }, { t: 'Dann mit der Höhe v₃ die Raumdiagonale', m: `|\\vec v| = \\sqrt{d^2+v_3^2} = \\sqrt{${D(d12 ** 2)}+${D(v[2] ** 2)}} = ${D(L)}` }, { t: 'Abstand zweier Punkte A, B = Länge von AB.' }]));
      const [x, y, z] = v; const box = [[0, 0, 0], [x, 0, 0], [x, y, 0], [0, y, 0], [0, 0, z], [x, 0, z], [x, y, z], [0, y, z]];
      const E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
      V3.set([...E.map(([i, j]) => ({ type: 'seg', a: box[i], b: box[j], color: '#b9c0b0', width: 1.2, dash: [4, 3] })), { type: 'seg', a: [0, 0, 0], b: [x, y, 0], color: C.amber, width: 2.5, label: 'd' }, { type: 'seg', a: [x, y, 0], b: [x, y, z], color: C.purple, width: 2.5, label: 'v₃' }, { type: 'vector', v, color: C.red, label: `|v| = ${fmt(L, 2)}`, width: 3.2 }], rangeOf([v]));
    }
    upd();
    F.info.set(theory([{ title: 'Betrag', f: ['|\\vec v|=\\sqrt{v_1^2+v_2^2+v_3^2}'] }, { title: 'Abstand zweier Punkte', f: ['d(A,B)=|\\overrightarrow{AB}|'] }, { title: 'Einheitsvektor', f: ['\\vec v_0=\\frac{1}{|\\vec v|}\\,\\vec v'], text: 'Gleiche Richtung, Länge 1.' }]));
  },
};

const distances = {
  path: '/distances', title: 'Abstände zwischen zwei 3-dim. Objekten', sym: 'd', desc: 'Punkt–Ebene (HNF), Punkt–Gerade, windschiefe Geraden u. v. m.', keys: 'abstand hesse normalenform lotfußpunkt',
  intro: 'Der Abstand ist immer die <b>kürzeste</b> Verbindung – sie steht senkrecht auf den Objekten. Der Lotfußpunkt wird mit angezeigt.',
  render(F) {
    const tf = form(F.inp.body, [{ k: 't', label: 'Abstand', type: 'select', options: [{ v: 'PP', l: 'Punkt – Punkt' }, { v: 'PE', l: 'Punkt – Ebene' }, { v: 'Pg', l: 'Punkt – Gerade' }, { v: 'gg', l: 'Gerade – Gerade' }, { v: 'gE', l: 'Gerade – Ebene (parallel)' }, { v: 'EE', l: 'Ebene – Ebene (parallel)' }], value: 'PE' }], () => build());
    const box = h('div'); F.inp.body.append(box);
    const V3 = head(F); let o1, o2;
    function build() {
      box.innerHTML = ''; const t = tf.get().t;
      const defs = { PP: [['P', 'A', { p: '1 | 2 | 3' }], ['P', 'B', { p: '4 | -2 | 3' }]], PE: [['P', 'P', { p: '4 | 3 | 5' }], ['E', 'E', { k: '2x1 + x2 + 2x3 = 6' }]], Pg: [['P', 'P', { p: '3 | 4 | 4' }], ['g', 'g', { p: '1 | 0 | 0', u: '1 | 1 | 1' }]], gg: [['g', 'g', { p: '1 | 0 | 0', u: '1 | 1 | 0' }], ['g', 'h', { p: '0 | 0 | 3', u: '1 | -1 | 0' }]], gE: [['g', 'g', { p: '0 | 0 | 4', u: '1 | -1 | 0' }], ['E', 'E', { k: 'x1 + x2 + x3 = 1' }]], EE: [['E', 'E₁', { k: 'x1 + 2x2 + 2x3 = 2' }], ['E', 'E₂', { k: 'x1 + 2x2 + 2x3 = 11' }]] }[t];
      o1 = objForm(box, ...defs[0], upd); o2 = objForm(box, ...defs[1], upd); upd();
    }
    function upd() {
      const t = tf.get().t; let A, B; try { A = o1.get(); B = o2.get(); } catch (e) { F.res.set(err(e.message)); return; }
      let d = 0, F1 = null, F2 = null; const st = []; const items = [];
      const hnf = (E, Q) => { const nl = V.len(E.n); const dd = (V.dot(E.n, Q) - E.d) / nl; return { dd, foot: V.sub(Q, V.mul(E.n, dd / nl)), nl }; };
      if (t === 'PP') { const v = V.sub(B, A); d = V.len(v); F1 = A; F2 = B; st.push({ t: 'Länge des Verbindungsvektors', m: `d = |\\overrightarrow{AB}| = \\left|${vT(v)}\\right| = ${D(d)}` }); items.push({ type: 'point', p: A, color: C.ink, label: 'A' }, { type: 'point', p: B, color: C.ink, label: 'B' }); }
      if (t === 'PE' || t === 'gE' || t === 'EE') {
        const E = t === 'PE' ? B : t === 'gE' ? B : A; const Q = t === 'PE' ? A : t === 'gE' ? A.p : B.p;
        if (t === 'gE' && Math.abs(V.dot(A.u, B.n)) > 1e-10) { F.res.set(err('Die Gerade ist nicht parallel zur Ebene – sie schneidet sie, der Abstand ist 0.')); return; }
        if (t === 'EE' && !V.zero(V.cross(A.n, B.n))) { F.res.set(err('Die Ebenen sind nicht parallel – sie schneiden sich, der Abstand ist 0.')); return; }
        const r = hnf(E, Q); d = Math.abs(r.dd); F1 = Q; F2 = r.foot;
        if (t !== 'PE') st.push({ t: t === 'gE' ? 'Gerade ∥ Ebene: Abstand eines beliebigen Geradenpunkts (Stützpunkt) zur Ebene' : 'Parallele Ebenen: Abstand eines Punkts der zweiten Ebene zur ersten', m: pT('Q', Q) });
        st.push({ t: 'Hessesche Normalenform: durch die Länge des Normalenvektors teilen', m: `\\text{HNF: } \\frac{${coordT(E.n, E.d).replace('=', '-')}}{${D(r.nl)}} = 0` });
        st.push({ t: 'Punkt einsetzen, Betrag nehmen', m: `d = \\frac{\\left|${E.n.map((x, i) => `${par(x)}\\cdot ${par(Q[i])}`).join('+')} - ${par(E.d)}\\right|}{${D(r.nl)}} = \\frac{${D(Math.abs(V.dot(E.n, Q) - E.d))}}{${D(r.nl)}} = ${D(d)}` });
        st.push({ t: 'Lotfußpunkt: Lotgerade mit Richtung n durch den Punkt mit der Ebene schneiden', m: pT('F', r.foot) });
        items.push({ type: 'plane', n: E.n, d: E.d, color: C.blue, label: t === 'EE' ? 'E₁' : 'E' }, { type: 'point', p: Q, color: C.ink, label: t === 'PE' ? 'P' : 'Q' });
        if (t === 'gE') items.push({ type: 'line', p: A.p, d: A.u, color: C.red, label: 'g' }); if (t === 'EE') items.push({ type: 'plane', n: B.n, d: B.d, color: C.red, label: 'E₂' });
      }
      if (t === 'Pg') {
        const w = V.sub(A, B.p); const s = V.dot(w, B.u) / V.dot(B.u, B.u); const Fp = V.add(B.p, V.mul(B.u, s)); d = V.len(V.sub(A, Fp)); F1 = A; F2 = Fp;
        st.push({ t: 'Allgemeiner Geradenpunkt und Verbindungsvektor zu P', m: `\\overrightarrow{F_sP} = ${vT(A)} - \\left(${vT(B.p)} + s${vT(B.u)}\\right)` });
        st.push({ t: 'Dieser Vektor muss senkrecht auf u stehen: Skalarprodukt = 0', m: `\\overrightarrow{F_sP}\\cdot\\vec u = 0 \\;\\Rightarrow\\; s = ${D(s)}` });
        st.push({ t: 'Lotfußpunkt und Abstand', m: [pT('F', Fp), `d = |\\overrightarrow{FP}| = ${D(d)}`] });
        items.push({ type: 'line', p: B.p, d: B.u, color: C.blue, label: 'g' }, { type: 'point', p: A, color: C.ink, label: 'P' });
      }
      if (t === 'gg') {
        const c = V.cross(A.u, B.u); const w = V.sub(B.p, A.p);
        if (V.zero(c)) { const s = V.dot(w, A.u) / V.dot(A.u, A.u); F1 = B.p; F2 = V.add(A.p, V.mul(A.u, s)); d = V.len(V.sub(F1, F2)); st.push({ t: 'Die Geraden sind parallel: Abstand des Stützpunkts von h zur Geraden g (Punkt–Gerade).', m: `d = ${D(d)}` }); }
        else {
          const r = lineLine(A, B); if (r.S) { F.res.set(note('Die Geraden schneiden sich – ihr Abstand ist 0.')); d = 0; F1 = F2 = r.S; }
          else { d = Math.abs(V.dot(w, c)) / V.len(c); F1 = r.F1; F2 = r.F2; st.push({ t: 'Windschief: Ein Vektor senkrecht zu beiden Geraden ist das Kreuzprodukt der Richtungen', m: `\\vec n = \\vec u\\times\\vec v = ${vT(c)}` }); st.push({ t: 'Abstand = Projektion des Verbindungsvektors der Stützpunkte auf n', m: `d = \\frac{\\left|${vT(w)}\\cdot ${vT(c)}\\right|}{${D(V.len(c))}} = ${D(d)}` }); st.push({ t: 'Lotfußpunkte (gemeinsames Lot)', m: [pT('F_g', F1), pT('F_h', F2)] }); }
        }
        items.push({ type: 'line', p: A.p, d: A.u, color: C.red, label: 'g' }, { type: 'line', p: B.p, d: B.u, color: C.blue, label: 'h' });
      }
      F.res.set(big(`d ${Math.abs(round(d, 4) - d) > 1e-9 ? '\\approx' : '='} ${D(d)}`, 'Abstand'), F2 && t !== 'PP' ? kv([{ l: 'Lotfußpunkt', tex: pT('F', F2) }]) : null);
      F.steps.set(stepList(st));
      if (F1 && F2) items.push({ type: 'seg', a: F1, b: F2, color: C.green, width: 3, label: `d = ${fmt(d, 2)}` }, { type: 'point', p: F2, color: C.green, r: 4.5, label: t === 'PP' ? null : 'F' });
      V3.set(items, rangeOf([F1 || [0, 0, 0], F2 || [0, 0, 0], A.p || A, B.p || B], 5));
    }
    build();
    F.info.set(theory([{ title: 'Punkt–Ebene (HNF)', f: ['d=\\frac{|n_1p_1+n_2p_2+n_3p_3-d|}{|\\vec n|}'] }, { title: 'Punkt–Gerade', text: 'Lotfußpunkt F so bestimmen, dass FP senkrecht auf dem Richtungsvektor steht. Dann d = |FP|.' }, { title: 'Windschiefe Geraden', f: ['d=\\frac{|(\\vec q-\\vec p)\\cdot(\\vec u\\times\\vec v)|}{|\\vec u\\times\\vec v|}'] }]));
  },
};

const planeForms = {
  path: '/plane-forms', title: 'Ebenenformen umstellen', sym: 'E⇄', desc: 'Parameter-, Normalen-, Koordinaten- und Achsenabschnittsform ineinander umwandeln.', keys: 'spurpunkte achsenabschnitt spurgeraden',
  intro: 'Gib die Ebene in einer beliebigen Form ein. Alle anderen Formen und die <b>Spurpunkte</b> (Schnittpunkte mit den Koordinatenachsen) werden berechnet.',
  render(F) {
    const E1 = objForm(F.inp.body, 'E', 'E', { m: 'par', p: '1 | 0 | 2', u: '2 | 1 | -1', v: '0 | 2 | 1', k: '3x1 + 2x2 + 6x3 = 12' }, upd);
    const V3 = head(F);
    function upd() {
      let E; try { E = E1.get(); } catch (e) { F.res.set(err(e.message)); return; }
      const n = simpN(E.n), d = V.dot(n, E.p);
      const sp = [0, 1, 2].map(i => (Math.abs(n[i]) < 1e-12 ? null : d / n[i]));
      const ach = Math.abs(d) > 1e-12 && sp.every(x => x !== null) ? `\\frac{x_1}{${D(sp[0])}}+\\frac{x_2}{${D(sp[1])}}+\\frac{x_3}{${D(sp[2])}} = 1` : null;
      const Ec = completePlane({ n, d, p: E.p, u: E.u, v: E.v });
      F.res.set(big(planeParT('E', Ec), 'Parameterform'), big(planeNT('E', { p: E.p, n }), 'Normalenform'), big(`E:\\ ${coordT(n, d)}`, 'Koordinatenform'), ach ? big(`E:\\ ${ach}`, 'Achsenabschnittsform') : null,
        kv(sp.map((x, i) => ({ l: `Spurpunkt auf der x${'₁₂₃'[i]}-Achse`, tex: x === null ? '\\text{keiner (parallel)}' : pT(`S_${i + 1}`, [0, 1, 2].map(k => (k === i ? x : 0))) }))));
      F.steps.set(stepList([
        { t: 'Parameter → Normalenvektor: Kreuzprodukt der Spannvektoren', m: `\\vec n = ${vT(Ec.u)}\\times ${vT(Ec.v)} = ${vT(V.cross(Ec.u, Ec.v))}${simpN(V.cross(Ec.u, Ec.v)).join() !== V.cross(Ec.u, Ec.v).join() ? ` \\parallel ${vT(n)}` : ''}` },
        { t: 'Normalenform → Koordinatenform: ausmultiplizieren', m: `${n.map((x, i) => `${par(x)}x_${i + 1}`).join('+')} = ${vT(n)}\\cdot ${vT(E.p)} = ${D(d)}` },
        { t: 'Koordinatenform → Parameterform: drei Punkte der Ebene wählen (z. B. Spurpunkte) oder Spannvektoren senkrecht zu n bilden', m: `\\vec u = ${vT(Ec.u)},\\; \\vec v = ${vT(Ec.v)}\\quad (\\vec n\\cdot\\vec u = \\vec n\\cdot\\vec v = 0)` },
        ach ? { t: 'Achsenabschnittsform: durch d teilen', m: ach } : null,
        { t: 'Spurpunkte: Zwei Koordinaten 0 setzen, die dritte ausrechnen.' },
      ]));
      const S = sp.map((x, i) => (x === null ? null : [0, 1, 2].map(k => (k === i ? x : 0))));
      const items = [{ type: 'plane', n, d, color: C.blue, label: 'E' }, { type: 'vector', from: E.p, v: V.mul(V.norm(n), 2), color: C.green, label: 'n' }, { type: 'point', p: E.p, color: C.ink, label: 'P' }, ...S.filter(Boolean).map((p, i) => ({ type: 'point', p, color: C.red, label: `S${'₁₂₃'[S.indexOf(p)]}` }))];
      if (S.every(Boolean)) items.push({ type: 'poly', pts: S, color: C.amber, alpha: 0.35 });
      V3.set(items, rangeOf([E.p, ...S.filter(Boolean)], 4));
    }
    upd();
    F.info.set(theory([{ title: 'Achsenabschnittsform', f: ['\\frac{x_1}{a}+\\frac{x_2}{b}+\\frac{x_3}{c}=1'], text: 'a, b, c sind die Achsenabschnitte – ideal zum Zeichnen des Spurdreiecks (orange).' }, { title: 'Wege', text: 'Parameter → Normalen: Kreuzprodukt. Normalen → Koordinaten: ausmultiplizieren. Koordinaten → Parameter: drei Punkte ausrechnen.' }]));
  },
};

const reflections = {
  path: '/reflections', title: 'Spiegelungen', sym: 'P′', desc: 'Punkte an Punkten, Geraden und Ebenen spiegeln.', keys: 'spiegelpunkt lot',
  intro: 'Gespiegelt wird immer über den <b>Lotfußpunkt</b> F: Der Bildpunkt P′ liegt genauso weit hinter dem Spiegel wie P davor.',
  render(F) {
    const tf = form(F.inp.body, [{ k: 't', type: 'seg', label: 'Spiegeln an', options: [{ v: 'P', l: 'Punkt' }, { v: 'g', l: 'Gerade' }, { v: 'E', l: 'Ebene' }], value: 'E' }], () => build());
    const box = h('div'); F.inp.body.append(box);
    const V3 = head(F); let o1, o2;
    function build() {
      box.innerHTML = ''; const t = tf.get().t;
      o1 = objForm(box, 'P', 'P', { p: '3 | 4 | 5' }, upd);
      o2 = t === 'P' ? objForm(box, 'P', 'Z', { p: '1 | 1 | 1' }, upd) : t === 'g' ? objForm(box, 'g', 'g', { p: '0 | 0 | 0', u: '1 | 1 | 0' }, upd) : objForm(box, 'E', 'E', { k: 'x1 + x2 + x3 = 3' }, upd);
      upd();
    }
    function upd() {
      const t = tf.get().t; let P, S; try { P = o1.get(); S = o2.get(); } catch (e) { F.res.set(err(e.message)); return; }
      let Fp, st = [], items = [];
      if (t === 'P') { Fp = S; st.push({ t: 'Z ist der Mittelpunkt von P und P′' }); items.push({ type: 'point', p: S, color: C.blue, label: 'Z' }); }
      if (t === 'g') { const s = V.dot(V.sub(P, S.p), S.u) / V.dot(S.u, S.u); Fp = V.add(S.p, V.mul(S.u, s)); st.push({ t: 'Lotfußpunkt auf g: FP ⊥ u', m: `s = ${D(s)} \\;\\Rightarrow\\; ${pT('F', Fp)}` }); items.push({ type: 'line', p: S.p, d: S.u, color: C.blue, label: 'g' }); }
      if (t === 'E') { const k = (S.d - V.dot(S.n, P)) / V.dot(S.n, S.n); Fp = V.add(P, V.mul(S.n, k)); st.push({ t: 'Lotgerade durch P mit Richtung n', m: `\\ell:\\ \\vec x = ${vT(P)} + t\\cdot ${vT(S.n)}` }); st.push({ t: 'Mit der Ebene schneiden → Lotfußpunkt', m: `t = ${D(k)} \\;\\Rightarrow\\; ${pT('F', Fp)}` }); items.push({ type: 'plane', n: S.n, d: S.d, color: C.blue, label: 'E' }); }
      const P2 = V.sub(V.mul(Fp, 2), P);
      st.push({ t: 'Vom Punkt P aus zweimal den Vektor PF gehen', m: `\\vec{p}\\,' = \\vec p + 2\\cdot\\overrightarrow{PF} = ${vT(P)} + 2\\cdot ${vT(V.sub(Fp, P))} = ${vT(P2)}` });
      F.res.set(big(pT("P'", P2), 'Bildpunkt'), kv([{ l: 'Lotfußpunkt / Zentrum', tex: pT('F', Fp) }, { l: 'Abstand P zum Spiegel', tex: D(V.len(V.sub(Fp, P))) }]));
      F.steps.set(stepList(st));
      items.push({ type: 'seg', a: P, b: P2, color: C.gray, dash: [5, 4] }, { type: 'point', p: P, color: C.red, label: pS('P', P) }, { type: 'point', p: P2, color: C.green, label: pS("P'", P2) }, { type: 'point', p: Fp, color: C.ink, r: 4, label: 'F' });
      V3.set(items, rangeOf([P, P2, Fp]));
    }
    build();
    F.info.set(theory([{ title: 'Grundidee', f: ["\\vec p\\,'=\\vec p+2\\cdot\\overrightarrow{PF}=2\\vec f-\\vec p"] }, { title: 'Ebene spiegeln', text: 'Eine Ebene an einem Punkt spiegeln: Stützpunkt spiegeln, Normalenvektor bleibt gleich.' }]));
  },
};

const sphere = {
  path: '/sphere', title: 'Kugelgleichung', sym: '○', desc: 'Kugelgleichung, Mittelpunkt und Radius, Lage von Punkten, Schnitt mit Ebenen.', keys: 'kugel schnittkreis tangentialebene',
  intro: 'Eine Kugel besteht aus allen Punkten mit gleichem Abstand r vom Mittelpunkt M. Optional: Schnitt mit einer Ebene (Schnittkreis).',
  render(F) {
    const md = form(F.inp.body, [{ k: 'm', type: 'seg', label: 'Eingabe', options: [{ v: 'mr', l: 'Mittelpunkt + Radius' }, { v: 'eq', l: 'Gleichung' }], value: 'mr' }, { k: 'M', label: 'Mittelpunkt M', type: 'text', value: '1 | 2 | 1' }, { k: 'r', label: 'Radius r', value: '3' }, { k: 'eq', label: 'Gleichung', type: 'text', value: 'x1^2 + x2^2 + x3^2 - 2x1 - 4x2 - 2x3 - 3 = 0' }], upd);
    const Pp = objForm(F.inp.body, 'P', 'P (Lage prüfen)', { p: '3 | 4 | 2' }, upd);
    const Ef = objForm(F.inp.body, 'E', 'E (optional)', { k: 'x3 = 2' }, upd);
    const V3 = head(F);
    function upd() {
      const v = md.get(); md.show('M', v.m === 'mr'); md.show('r', v.m === 'mr'); md.show('eq', v.m === 'eq');
      let M, r; const st = [];
      if (v.m === 'mr') { M = parseVec(v.M); r = v.r; if (!M || !(r > 0)) { F.res.set(err('Mittelpunkt (z. B. 1 | 2 | 1) und positiven Radius angeben.')); return; } }
      else {
        const s = v.eq.replace(/x_?1/g, 'x').replace(/x_?2/g, 'y').replace(/x_?3/g, 'z'); const sides = s.split('='); if (sides.length !== 2) { F.res.set(err('Gleichung mit = eingeben.')); return; }
        let f; try { const c = compile({ t: 'op', op: '-', a: parse(sides[0]), b: parse(sides[1]) }); f = (x, y, z) => c({ x, y, z }); } catch (e) { F.res.set(err(e.message)); return; }
        const k0 = f(0, 0, 0), a2 = f(1, 0, 0) + f(-1, 0, 0) - 2 * k0; if (Math.abs(a2) < 1e-12) { F.res.set(err('Keine Kugelgleichung.')); return; }
        const lin = [0, 1, 2].map(i => { const e = [0, 0, 0]; e[i] = 1; const ep = f(...e); e[i] = -1; const em = f(...e); return (ep - em) / 2 / (a2 / 2); });
        const k = k0 / (a2 / 2); M = lin.map(c => -c / 2); const r2 = M.reduce((s2, m) => s2 + m * m, 0) - k;
        if (r2 <= 0) { F.res.set(err('Diese Gleichung beschreibt keine Kugel (r² ≤ 0).')); return; } r = Math.sqrt(r2);
        st.push({ t: 'Quadratische Ergänzung für jede Koordinate', m: `\\left(x_1 ${M[0] < 0 ? '+' : '-'} ${D(Math.abs(M[0]))}\\right)^2 + \\left(x_2 ${M[1] < 0 ? '+' : '-'} ${D(Math.abs(M[1]))}\\right)^2 + \\left(x_3 ${M[2] < 0 ? '+' : '-'} ${D(Math.abs(M[2]))}\\right)^2 = ${D(r2)}` });
      }
      const sq = i => `\\left(x_${i + 1} ${M[i] < 0 ? '+' : '-'} ${D(Math.abs(M[i]))}\\right)^2`.replace(/\\left\(x_(\d) - 0\\right\)\^2/, 'x_$1^2');
      const out = [big(`K:\\ ${sq(0)} + ${sq(1)} + ${sq(2)} = ${D(r * r)}`, 'Kugelgleichung'), kv([{ l: 'Mittelpunkt', tex: pT('M', M) }, { l: 'Radius', tex: `r = ${D(r)}` }, { l: 'Volumen / Oberfläche', tex: `V = ${D(4 / 3 * Math.PI * r ** 3)},\\; O = ${D(4 * Math.PI * r * r)}` }])];
      const items = [{ type: 'sphere', c: M, r, color: C.blue }, { type: 'point', p: M, color: C.ink, label: 'M', r: 4 }];
      let P = null; try { P = Pp.get(); } catch { }
      if (P) { const dP = V.len(V.sub(P, M)); const pos = Math.abs(dP - r) < 1e-9 ? 'auf der Kugel' : dP < r ? 'innerhalb' : 'außerhalb'; out.push(kv([{ l: 'Lage von P', tex: `|\\overrightarrow{MP}| = ${D(dP)} ${Math.abs(dP - r) < 1e-9 ? '=' : dP < r ? '<' : '>'} r \\Rightarrow \\text{${pos}}` }])); items.push({ type: 'point', p: P, color: C.red, label: 'P' }, { type: 'seg', a: M, b: P, color: C.red, dash: [4, 3] });
        st.push({ t: 'Lage eines Punktes: Abstand zu M mit r vergleichen', m: `|\\overrightarrow{MP}| = ${D(dP)}` });
        if (Math.abs(dP - r) < 1e-9) { const n = V.sub(P, M); out.push(kv([{ l: 'Tangentialebene in P', tex: coordT(n, V.dot(n, P)) }])); items.push({ type: 'plane', n, d: V.dot(n, P), color: C.amber, alpha: 0.18 }); }
      }
      let E = null; try { E = Ef.get(); } catch { }
      if (E) {
        const nl = V.len(E.n), dd = (V.dot(E.n, M) - E.d) / nl, Fp = V.sub(M, V.mul(E.n, dd / nl));
        items.push({ type: 'plane', n: E.n, d: E.d, color: C.green, alpha: 0.15 });
        if (Math.abs(dd) < r - 1e-9) { const rho = Math.sqrt(r * r - dd * dd); out.push(kv([{ l: 'Schnitt mit E', v: 'Schnittkreis' }, { l: 'Kreismittelpunkt', tex: pT('M_K', Fp) }, { l: 'Kreisradius', tex: `\\rho = \\sqrt{r^2-d^2} = ${D(rho)}` }])); items.push({ type: 'circle3', c: Fp, n: E.n, r: rho, color: C.red, fill: true }); st.push({ t: 'Schnittkreis: Abstand d von M zur Ebene (HNF), dann Pythagoras', m: `d = ${D(Math.abs(dd))},\\quad \\rho = \\sqrt{${D(r * r)} - ${D(dd * dd)}} = ${D(rho)}` }); }
        else out.push(kv([{ l: 'Schnitt mit E', v: Math.abs(Math.abs(dd) - r) < 1e-9 ? 'E berührt die Kugel (Tangentialebene)' : 'E schneidet die Kugel nicht' }]));
      }
      F.res.set(...out); F.steps.set(stepList(st.length ? st : [{ t: 'Kugelgleichung: Abstand eines Punktes X zum Mittelpunkt ist r', m: `|\\vec x - \\vec m| = r \\iff (x_1-m_1)^2+(x_2-m_2)^2+(x_3-m_3)^2 = r^2` }]));
      V3.set(items, rangeOf([V.add(M, [r, r, r]), V.sub(M, [r, r, r]), P || M]));
    }
    upd();
    F.info.set(theory([{ title: 'Kugelgleichung', f: ['(x_1-m_1)^2+(x_2-m_2)^2+(x_3-m_3)^2=r^2'] }, { title: 'Schnittkreis', f: ['\\rho=\\sqrt{r^2-d^2}'], text: 'd: Abstand von M zur Ebene. Der Kreismittelpunkt ist der Lotfußpunkt von M auf E.' }, { title: 'Tangentialebene in B', f: ['(\\vec x-\\vec b)\\cdot(\\vec b-\\vec m)=0'] }]));
  },
};

export default [vectorsPage, lineEq, planeEq, angles, figures3d, cross, relPos, vecLen, distances, planeForms, inter3d, reflections, sphere];
