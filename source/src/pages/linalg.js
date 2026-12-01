import { h, tex, fmt, fmtT, form, kv, big, note, err, stepList, theory, btn, C, PAL, alpha } from '../lib/ui.js';
import { Frac } from '../lib/frac.js';
import { Plot } from '../lib/plot.js';
import { View3D, V } from '../lib/view3d.js';

/* ---------- Matrix-Eingabe ---------- */
export function matInput(parent, rows, cols, init, onChange, aug = false) {
  const wrap = h('div', { class: 'mat-wrap' }); parent.append(wrap);
  let cells = [];
  const api = {
    build(r, c, vals) {
      rows = r; cols = c; wrap.innerHTML = '';
      const g = h('div', { class: 'mat', style: { gridTemplateColumns: `repeat(${c}, auto)` } });
      cells = [];
      for (let i = 0; i < r; i++) { const row = []; for (let j = 0; j < c; j++) { const inp = h('input', { type: 'text', value: vals?.[i]?.[j] ?? (i === j ? '1' : '0'), class: aug && j === c - 1 ? 'aug' : '', 'aria-label': `Zeile ${i + 1}, Spalte ${j + 1}` }); inp.addEventListener('input', onChange); g.append(inp); row.push(inp); } cells.push(row); }
      wrap.append(g);
    },
    get() {
      let ok = true;
      const M = cells.map(r => r.map(inp => { const f = Frac.parse(inp.value || '0'); inp.classList.toggle('bad', !f); if (!f) ok = false; return f || Frac.of(0); }));
      return ok ? M : null;
    },
    raw() { return cells.map(r => r.map(i => i.value)); },
  };
  api.build(rows, cols, init);
  return api;
}
export const matTeX = (M, aug = false) => `\\left(\\begin{array}{${M[0].map((_, j) => (aug && j === M[0].length - 1 ? '|r' : 'r')).join('')}}${M.map(r => r.map(x => (x instanceof Frac ? x.tex() : fmtT(x))).join(' & ')).join('\\\\')}\\end{array}\\right)`;

/* ---------- Gauß ---------- */
function gaussSteps(M0) {
  let M = M0.map(r => r.map(x => x)); const n = M.length, m = M[0].length - 1; const steps = [];
  let row = 0; const piv = [];
  for (let col = 0; col < m && row < n; col++) {
    let p = row; while (p < n && M[p][col].isZero()) p++;
    if (p === n) continue;
    if (p !== row) { [M[row], M[p]] = [M[p], M[row]]; steps.push({ t: `Zeilen ${row + 1} und ${p + 1} tauschen`, M: M.map(r => [...r]) }); }
    const ops = [];
    for (let r = row + 1; r < n; r++) {
      if (M[r][col].isZero()) continue;
      const f = M[r][col].div(M[row][col]);
      M[r] = M[r].map((x, j) => x.sub(M[row][j].mul(f)));
      ops.push(`\\text{Z}_${r + 1} ${f.sign() < 0 ? '+' : '-'} ${f.sign() < 0 ? f.neg().tex() : f.tex()}\\cdot\\text{Z}_${row + 1}`);
    }
    if (ops.length) steps.push({ t: `Spalte ${col + 1}: Einträge unter dem Pivot ${M[row][col].tex()} zu 0 machen`, ops, M: M.map(r => [...r]) });
    piv.push([row, col]); row++;
  }
  // Rang & Widerspruch
  for (let r = row; r < n; r++) if (!M[r][m].isZero()) return { steps, none: true, M };
  // Rückwärts
  const free = []; for (let c = 0; c < m; c++) if (!piv.some(([, pc]) => pc === c)) free.push(c);
  const back = [];
  // Lösungen als affine Ausdrücke in freien Variablen: sol[c] = {const: Frac, coef: {free: Frac}}
  const sol = Array(m).fill(null);
  for (const c of free) sol[c] = { k: Frac.of(0), co: { [c]: Frac.of(1) } };
  for (let i = piv.length - 1; i >= 0; i--) {
    const [r, c] = piv[i]; let k = M[r][m]; const co = {};
    for (let j = c + 1; j < m; j++) {
      if (M[r][j].isZero()) continue; const s = sol[j];
      k = k.sub(M[r][j].mul(s.k)); for (const [fv, val] of Object.entries(s.co)) co[fv] = (co[fv] || Frac.of(0)).sub(M[r][j].mul(val));
    }
    const d = M[r][c]; k = k.div(d); for (const fv in co) co[fv] = co[fv].div(d);
    sol[c] = { k, co };
    back.push(c);
  }
  return { steps, sol, free, M, back };
}
const VN = ['x', 'y', 'z', 'u', 'v', 'w'];
const affTeX = (s, names) => { let t = s.k.isZero() && Object.values(s.co).some(v => !v.isZero()) ? '' : s.k.tex(); for (const [fv, val] of Object.entries(s.co)) { if (val.isZero()) continue; const neg = val.sign() < 0; const a = neg ? val.neg() : val; t += `${neg ? '-' : t ? '+' : ''}${a.eq(1) ? '' : a.tex()}${names[fv]}`; } return t || '0'; };
const gauss = {
  path: '/gauss', title: 'LGS & Gauß-Verfahren', sym: '[A|b]', desc: 'Lineare Gleichungssysteme exakt lösen – Schritt für Schritt.', keys: 'gleichungssystem lgs gauss',
  intro: 'Trage die Koeffizienten ein (Brüche wie <code>1/3</code> erlaubt). Das Gauß-Verfahren bringt das System auf Stufenform. Bei 2 bzw. 3 Variablen siehst du die Geraden bzw. Ebenen.',
  render(F) {
    const sz = form(F.inp.body, [{ k: 'n', label: 'Gleichungen', type: 'select', options: ['2', '3', '4', '5'], value: '3' }, { k: 'm', label: 'Variablen', type: 'select', options: ['2', '3', '4', '5'], value: '3' }], () => { const v = sz.get(); mi.build(+v.n, +v.m + 1, null); upd(); });
    const lab = h('p', { class: 'muted' }); F.inp.body.append(lab);
    const mi = matInput(F.inp.body, 3, 4, [['2', '1', '-1', '8'], ['-3', '-1', '2', '-11'], ['-2', '1', '2', '-3']], () => upd(), true);
    const ex = h('div', { class: 'btnrow' }, [['eindeutig', 3, 3, [['2', '1', '-1', '8'], ['-3', '-1', '2', '-11'], ['-2', '1', '2', '-3']]], ['unendlich viele', 3, 3, [['1', '2', '-1', '3'], ['2', '4', '-2', '6'], ['1', '-1', '1', '0']]], ['keine Lösung', 3, 3, [['1', '1', '1', '2'], ['1', '1', '1', '5'], ['0', '1', '2', '1']]], ['2×2', 2, 2, [['1', '2', '4'], ['3', '-1', '5']]]].map(([l, n, m, vals]) => btn(l, () => { sz.set('n', String(n)); sz.set('m', String(m)); mi.build(n, m + 1, vals); upd(); })));
    F.inp.body.append(ex);
    let P2 = null, P3 = null; const vz = h('div'); F.viz.body.append(vz);
    function upd() {
      const { n, m } = sz.get(); const names = VN.slice(0, +m);
      lab.innerHTML = 'Jede Zeile: ' + tex(names.map((x, i) => `a_{${i + 1}}${x}`).join('+') + ' = b');
      const M = mi.get(); if (!M) { F.res.set(err('Ungültiger Eintrag (rot markiert).')); return; }
      const sys = `\\begin{aligned}${M.map(r => { let s = ''; r.slice(0, -1).forEach((c, j) => { if (c.isZero()) return; const neg = c.sign() < 0, a = neg ? c.neg() : c; s += `${neg ? '-' : s ? '+' : ''}${a.eq(1) ? '' : a.tex()}${names[j]}`; }); return `${s || '0'} &= ${r[r.length - 1].tex()}`; }).join('\\\\')}\\end{aligned}`;
      const R = gaussSteps(M);
      const st = [{ t: 'Gleichungssystem und erweiterte Koeffizientenmatrix', m: [sys, matTeX(M, true)] }, ...R.steps.map(s => ({ t: s.t, m: [s.ops ? s.ops.join(',\\quad ') : null, matTeX(s.M, true)].filter(Boolean) }))];
      if (R.none) {
        const bad = R.M.findIndex(r => r.slice(0, -1).every(x => x.isZero()) && !r[r.length - 1].isZero());
        st.push({ t: 'Eine Zeile lautet 0 = (Zahl ≠ 0) – ein Widerspruch.', m: `0 = ${R.M[bad][R.M[0].length - 1].tex()}` });
        F.res.set(big('\\mathbb{L} = \\{\\,\\}', 'Keine Lösung'), note('Das System ist widersprüchlich.'));
      } else if (!R.free.length) {
        st.push({ t: 'Rückwärts einsetzen (von unten nach oben)', m: R.back.map(c => `${names[c]} = ${R.sol[c].k.tex()}`).join(',\\quad ') });
        F.res.set(big(R.sol.map((s, i) => `${names[i]} = ${s.k.tex()}`).join(',\\quad '), 'Eindeutige Lösung'), note(R.sol.some(s => !s.k.isInt()) ? 'Dezimal: ' + R.sol.map((s, i) => `${names[i]} ≈ ${fmt(s.k.toNumber())}`).join(', ') : 'Probe: Alle Gleichungen sind erfüllt.'));
      } else {
        const pn = ['t', 's', 'r'];
        const nm = names.map((x, i) => (R.free.includes(i) ? pn[R.free.indexOf(i)] : x));
        st.push({ t: `Weniger Stufen als Variablen: ${R.free.map(c => names[c]).join(', ')} frei wählbar → Parameter ${R.free.map((c, i) => pn[i]).join(', ')}`, m: R.sol.map((s, i) => `${names[i]} = ${affTeX(s, nm)}`).join(',\\quad ') });
        F.res.set(big(R.sol.map((s, i) => `${names[i]} = ${affTeX(s, nm)}`).join(',\\; '), 'Unendlich viele Lösungen'), note(`Für jeden Wert von ${R.free.map((c, i) => pn[i]).join(', ')} ∈ ℝ erhält man eine Lösung.`));
      }
      F.steps.set(stepList(st));
      // Visualisierung
      vz.innerHTML = ''; P2 = P3 = null;
      const Mn = M.map(r => r.map(x => x.toNumber()));
      if (+m === 2) {
        P2 = new Plot(vz, { height: 400, equal: true });
        const L = Mn.map((r, i) => (Math.abs(r[1]) > 1e-12 ? { type: 'fn', f: x => (r[2] - r[0] * x) / r[1], color: PAL[i], label: `G${i + 1}`, labelPos: 0.15 + i * 0.25 } : { type: 'vline', x: r[2] / r[0], color: PAL[i], label: `G${i + 1}` }));
        const pts = !R.none && !R.free.length ? [{ type: 'point', x: R.sol[0].k.toNumber(), y: R.sol[1].k.toNumber(), color: C.ink, label: `(${fmt(R.sol[0].k.toNumber(), 2)} | ${fmt(R.sol[1].k.toNumber(), 2)})` }] : [];
        if (pts.length) P2.setView({ xmin: pts[0].x - 6, xmax: pts[0].x + 6, ymin: pts[0].y - 5, ymax: pts[0].y + 5 });
        P2.set([...L, ...pts]); vz.append(h('p', { class: 'muted' }, 'Jede Gleichung ist eine Gerade. Die Lösung ist ihr gemeinsamer Punkt.'));
      } else if (+m === 3) {
        P3 = new View3D(vz, { height: 420 });
        const items = Mn.map((r, i) => ({ type: 'plane', n: [r[0], r[1], r[2]], d: r[3], color: PAL[i] }));
        let range = 5;
        if (!R.none && !R.free.length) { const p = R.sol.map(s => s.k.toNumber()); items.push({ type: 'point', p, color: C.ink, label: `(${p.map(x => fmt(x, 2)).join(' | ')})` }); range = Math.max(4, Math.ceil(Math.max(...p.map(Math.abs)) * 1.4)); }
        if (!R.none && R.free.length === 1) { const p = R.sol.map(s => s.k.toNumber()); const d = R.sol.map(s => (s.co[R.free[0]] || Frac.of(0)).toNumber()); items.push({ type: 'line', p, d, color: C.ink, width: 3.5 }); }
        P3.set(items, range); vz.append(h('p', { class: 'muted' }, 'Jede Gleichung ist eine Ebene im Raum. Die Lösungsmenge ist ihr gemeinsamer Schnitt.'));
      } else vz.append(note('Für mehr als drei Variablen gibt es keine anschauliche Darstellung – aber das Verfahren funktioniert genauso.'));
    }
    upd();
    F.info.set(theory([
      { title: 'Erlaubte Umformungen', text: 'Zeilen vertauschen · eine Zeile mit einer Zahl ≠ 0 multiplizieren · ein Vielfaches einer Zeile zu einer anderen addieren.' },
      { title: 'Lösungsfälle', text: '<b>Eindeutig:</b> so viele Stufen wie Variablen. <b>Keine:</b> eine Zeile 0 = c mit c ≠ 0. <b>Unendlich viele:</b> eine Nullzeile 0 = 0, also weniger Stufen als Variablen.' },
      { title: 'Stufenform', f: ['\\left(\\begin{array}{rrr|r}* & * & * & *\\\\ 0 & * & * & *\\\\ 0 & 0 & * & *\\end{array}\\right)'] },
    ]));
  },
};

/* ---------- Matrizen ---------- */
const mmul = (A, B) => A.map(r => B[0].map((_, j) => r.reduce((s, x, k) => s.add(x.mul(B[k][j])), Frac.of(0))));
function det(M) {
  const n = M.length; if (n === 1) return M[0][0]; if (n === 2) return M[0][0].mul(M[1][1]).sub(M[0][1].mul(M[1][0]));
  let d = Frac.of(0); for (let j = 0; j < n; j++) { const minor = M.slice(1).map(r => r.filter((_, k) => k !== j)); const t = M[0][j].mul(det(minor)); d = j % 2 ? d.sub(t) : d.add(t); } return d;
}
function inverse(M) {
  const n = M.length; let A = M.map((r, i) => [...r, ...M.map((_, j) => Frac.of(i === j ? 1 : 0))]);
  for (let c = 0; c < n; c++) {
    let p = c; while (p < n && A[p][c].isZero()) p++; if (p === n) return null;
    [A[c], A[p]] = [A[p], A[c]]; const iv = A[c][c].inv(); A[c] = A[c].map(x => x.mul(iv));
    for (let r = 0; r < n; r++) if (r !== c && !A[r][c].isZero()) { const f = A[r][c]; A[r] = A[r].map((x, j) => x.sub(A[c][j].mul(f))); }
  }
  return A.map(r => r.slice(n));
}
const matrix = {
  path: '/matrix', title: 'Matrizenrechner', sym: '[ ]', desc: 'Addition, Multiplikation, Determinante, Inverse – mit geometrischer Deutung.', keys: 'matrix determinante inverse',
  intro: 'Eine 2×2- oder 3×3-Matrix ist eine <b>Abbildung</b>: Sie verzerrt das Einheitsquadrat bzw. den Einheitswürfel. Die Determinante ist der Faktor, um den sich Fläche bzw. Volumen ändert.',
  render(F) {
    const fm = form(F.inp.body, [
      { k: 'op', label: 'Rechnung', type: 'select', options: [{ v: 'det', l: 'det(A)' }, { v: 'inv', l: 'A⁻¹ (Inverse)' }, { v: 'mul', l: 'A · B' }, { v: 'add', l: 'A + B' }, { v: 'sub', l: 'A − B' }, { v: 'k', l: 'k · A' }, { v: 'T', l: 'Aᵀ (transponiert)' }, { v: 'pow', l: 'Aⁿ' }], value: 'det' },
      { k: 'ra', label: 'A: Zeilen × Spalten', type: 'select', options: ['1×1', '2×2', '2×3', '3×2', '3×3', '4×4'].map(x => ({ v: x, l: x })), value: '2×2' },
      { k: 'rb', label: 'B: Zeilen × Spalten', type: 'select', options: ['2×2', '2×1', '2×3', '3×1', '3×2', '3×3', '4×4'].map(x => ({ v: x, l: x })), value: '2×2' },
      { k: 'k', label: 'k bzw. n', value: '2' },
    ], () => { const v = fm.get(); const [r, c] = v.ra.split('×').map(Number); if (r !== A.rows || c !== A.cols) { A.build(r, c); A.rows = r; A.cols = c; } const [r2, c2] = v.rb.split('×').map(Number); if (r2 !== B.rows || c2 !== B.cols) { B.build(r2, c2); B.rows = r2; B.cols = c2; } upd(); });
    F.inp.body.append(h('div', { class: 'form-heading' }, 'Matrix A'));
    const A = matInput(F.inp.body, 2, 2, [['2', '1'], ['1', '3']], () => upd()); A.rows = 2; A.cols = 2;
    const bh = h('div', { class: 'form-heading' }, 'Matrix B'); F.inp.body.append(bh);
    const B = matInput(F.inp.body, 2, 2, [['1', '-1'], ['0', '2']], () => upd()); B.rows = 2; B.cols = 2;
    const vz = h('div'); F.viz.body.append(vz);
    let curViz = null;
    function upd() {
      const v = fm.get(); const needB = ['mul', 'add', 'sub'].includes(v.op);
      fm.show('rb', needB); fm.show('k', v.op === 'k' || v.op === 'pow'); bh.hidden = !needB; B.raw && (B.raw(), 0);
      F.inp.body.querySelectorAll('.mat-wrap')[1].hidden = !needB;
      const Am = A.get(), Bm = B.get(); if (!Am || (needB && !Bm)) { F.res.set(err('Ungültiger Eintrag (rot markiert).')); return; }
      const sq = Am.length === Am[0].length; const st = [];
      let R = null, label = '';
      try {
        switch (v.op) {
          case 'det': {
            if (!sq) throw new Error('Die Determinante gibt es nur für quadratische Matrizen.');
            const d = det(Am); R = d; label = `\\det(A) = ${d.tex()}`;
            if (Am.length === 2) st.push({ t: 'Hauptdiagonale minus Nebendiagonale', m: `\\det(A) = ${Am[0][0].ptex()}\\cdot ${Am[1][1].ptex()} - ${Am[0][1].ptex()}\\cdot ${Am[1][0].ptex()} = ${d.tex()}` });
            if (Am.length === 3) { const a = Am; const p = [a[0][0].mul(a[1][1]).mul(a[2][2]), a[0][1].mul(a[1][2]).mul(a[2][0]), a[0][2].mul(a[1][0]).mul(a[2][1])], q = [a[0][2].mul(a[1][1]).mul(a[2][0]), a[0][0].mul(a[1][2]).mul(a[2][1]), a[0][1].mul(a[1][0]).mul(a[2][2])]; st.push({ t: 'Regel von Sarrus: drei Diagonalen nach rechts unten plus, drei nach links unten minus', m: `\\det(A) = ${p.map(x => x.ptex()).join('+')} - ${q.map(x => x.ptex()).join('-')} = ${d.tex()}` }); }
            if (Am.length > 3) st.push({ t: 'Laplace-Entwicklung nach der ersten Zeile', m: `\\det(A) = ${d.tex()}` });
            st.push({ t: d.isZero() ? 'det = 0: Die Matrix ist <b>nicht invertierbar</b> (sie „plättet“ den Raum).' : `det ≠ 0: Die Matrix ist invertierbar. Flächen/Volumen werden mit dem Faktor ${fmt(Math.abs(d.toNumber()))} multipliziert${d.sign() < 0 ? ' und gespiegelt' : ''}.` });
            break;
          }
          case 'inv': {
            if (!sq) throw new Error('Nur quadratische Matrizen können eine Inverse haben.');
            const d = det(Am); if (d.isZero()) throw new Error('det(A) = 0 – die Matrix ist nicht invertierbar.');
            R = inverse(Am); label = `A^{-1} = ${matTeX(R)}`;
            if (Am.length === 2) st.push({ t: 'Formel für 2×2-Matrizen', m: `A^{-1} = \\frac{1}{\\det A}\\begin{pmatrix} d & -b\\\\ -c & a\\end{pmatrix} = \\frac{1}{${d.tex()}}\\begin{pmatrix}${Am[1][1].tex()} & ${Am[0][1].neg().tex()}\\\\ ${Am[1][0].neg().tex()} & ${Am[0][0].tex()}\\end{pmatrix}` });
            else st.push({ t: 'Gauß-Jordan: (A | E) umformen, bis links E steht – rechts steht dann A⁻¹', m: `\\left(A\\,|\\,E\\right) \\;\\to\\; \\left(E\\,|\\,A^{-1}\\right)` });
            st.push({ t: 'Probe', m: `A\\cdot A^{-1} = ${matTeX(mmul(Am, R))}` });
            break;
          }
          case 'mul': {
            if (Am[0].length !== Bm.length) throw new Error(`A hat ${Am[0].length} Spalten, B hat ${Bm.length} Zeilen – das muss übereinstimmen.`);
            R = mmul(Am, Bm); label = `A\\cdot B = ${matTeX(R)}`;
            st.push({ t: 'Eintrag in Zeile i, Spalte j: Zeile i von A „mal“ Spalte j von B (Skalarprodukt)', m: R.map((r, i) => r.map((_, j) => `c_{${i + 1}${j + 1}} = ${Am[i].map((x, k) => `${x.ptex()}\\cdot ${Bm[k][j].ptex()}`).join('+')} = ${R[i][j].tex()}`).join(',\\;\\; ')).slice(0, 4) });
            break;
          }
          case 'add': case 'sub': {
            if (Am.length !== Bm.length || Am[0].length !== Bm[0].length) throw new Error('A und B müssen gleich groß sein.');
            R = Am.map((r, i) => r.map((x, j) => (v.op === 'add' ? x.add(Bm[i][j]) : x.sub(Bm[i][j])))); label = `A ${v.op === 'add' ? '+' : '-'} B = ${matTeX(R)}`;
            st.push({ t: 'Eintragsweise rechnen' }); break;
          }
          case 'k': { const k = Frac.of(Number.isNaN(v.k) ? 1 : v.k); R = Am.map(r => r.map(x => x.mul(k))); label = `${k.tex()}\\cdot A = ${matTeX(R)}`; st.push({ t: 'Jeden Eintrag mit k multiplizieren' }); break; }
          case 'T': R = Am[0].map((_, j) => Am.map(r => r[j])); label = `A^T = ${matTeX(R)}`; st.push({ t: 'Zeilen werden zu Spalten' }); break;
          case 'pow': {
            if (!sq) throw new Error('Potenzen gibt es nur für quadratische Matrizen.');
            const n = Math.round(v.k); if (!(n >= 0 && n <= 30)) throw new Error('n zwischen 0 und 30.');
            R = Am.map((r, i) => r.map((_, j) => Frac.of(i === j ? 1 : 0))); for (let i = 0; i < n; i++) R = mmul(R, Am);
            label = `A^{${n}} = ${matTeX(R)}`; st.push({ t: `A ${n}-mal mit sich selbst multiplizieren` }); break;
          }
        }
      } catch (e) { F.res.set(err(e.message)); F.steps.hide(); return; }
      F.res.set(big(label), note(`A = ${tex(matTeX(Am))}${needB ? ` &nbsp; B = ${tex(matTeX(Bm))}` : ''}`));
      F.steps.set(stepList(st));
      // Geometrie
      const Mv = (v.op === 'inv' && R ? R : v.op === 'mul' && R && R.length === R[0].length ? R : Am).map(r => r.map(x => x.toNumber()));
      const n = Mv.length;
      if (curViz !== n) { vz.innerHTML = ''; curViz = n; vz.P = n === 2 && Mv[0].length === 2 ? new Plot(vz, { height: 400, equal: true, xmin: -4, xmax: 4, ymin: -4, ymax: 4 }) : n === 3 && Mv[0].length === 3 ? new View3D(vz, { height: 420 }) : null; if (!vz.P) vz.append(note('Die geometrische Deutung gibt es für 2×2- und 3×3-Matrizen.')); else vz.append(h('p', { class: 'muted', id: 'mcap' })); }
      if (!vz.P || Mv[0].length !== n) return;
      const d = n === 2 ? Mv[0][0] * Mv[1][1] - Mv[0][1] * Mv[1][0] : det(Mv.map(r => r.map(Frac.of))).toNumber();
      const cap = vz.querySelector('#mcap');
      if (cap) cap.textContent = `Abgebildet wird ${v.op === 'inv' ? 'durch A⁻¹' : v.op === 'mul' ? 'durch A·B' : 'durch A'}. Blau: vorher, Rot: nachher. ${n === 2 ? 'Fläche' : 'Volumen'} wird mit |det| = ${fmt(Math.abs(d))} multipliziert.`;
      if (n === 2) {
        const T = ([x, y]) => [Mv[0][0] * x + Mv[0][1] * y, Mv[1][0] * x + Mv[1][1] * y];
        const sq0 = [[0, 0], [1, 0], [1, 1], [0, 1]], sq1 = sq0.map(T);
        const grid = []; for (let k = -4; k <= 4; k++) { const a = T([k, -4]), b = T([k, 4]), c = T([-4, k]), e = T([4, k]); grid.push({ type: 'seg', x1: a[0], y1: a[1], x2: b[0], y2: b[1], color: alpha(C.red, 0.18), width: 1 }, { type: 'seg', x1: c[0], y1: c[1], x2: e[0], y2: e[1], color: alpha(C.red, 0.18), width: 1 }); }
        const e1 = T([1, 0]), e2 = T([0, 1]);
        const ext = Math.max(3, ...sq1.flat().map(Math.abs)) * 1.3; vz.P.setView({ xmin: -ext, xmax: ext, ymin: -ext, ymax: ext });
        vz.P.set([...grid, { type: 'poly', pts: sq0, fill: alpha(C.blue, 0.2), stroke: C.blue }, { type: 'poly', pts: sq1, fill: alpha(C.red, 0.25), stroke: C.red },
          { type: 'arrow', x1: 0, y1: 0, x2: e1[0], y2: e1[1], color: C.red, width: 2.5, label: 'A·e₁' }, { type: 'arrow', x1: 0, y1: 0, x2: e2[0], y2: e2[1], color: C.purple, width: 2.5, label: 'A·e₂' },
          { type: 'text', x: (sq1[0][0] + sq1[2][0]) / 2, y: (sq1[0][1] + sq1[2][1]) / 2, text: `det = ${fmt(d)}`, color: C.red, tag: true }]);
      } else {
        const T = p => Mv.map(r => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]);
        const cube = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
        const fidx = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
        const c1 = cube.map(T); const ext = Math.max(3, ...c1.flat().map(Math.abs)) * 1.2;
        vz.P.set([{ type: 'mesh', faces: fidx.map(f => f.map(i => cube[i])), color: C.blue, alpha: 0.25 }, { type: 'mesh', faces: fidx.map(f => f.map(i => c1[i])), color: C.red, alpha: 0.35 },
          ...[0, 1, 2].map(i => ({ type: 'vector', v: T([0, 1, 2].map(j => (i === j ? 1 : 0))), color: PAL[i + 1], label: `A·e${'₁₂₃'[i]}` }))], Math.ceil(ext));
      }
    }
    upd();
    F.info.set(theory([
      { title: 'Matrixmultiplikation', text: 'Zeile mal Spalte. A·B ist nur definiert, wenn A so viele Spalten hat wie B Zeilen. Im Allgemeinen gilt A·B ≠ B·A.' },
      { title: 'Determinante 2×2', f: ['\\det\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}=ad-bc'] },
      { title: 'Inverse 2×2', f: ['A^{-1}=\\frac{1}{ad-bc}\\begin{pmatrix}d&-b\\\\-c&a\\end{pmatrix}'] },
      { title: 'Spalten = Bilder', text: 'Die Spalten der Matrix sind die Bilder der Einheitsvektoren e₁, e₂ (, e₃).' },
    ]));
  },
};

export default [gauss, matrix];
