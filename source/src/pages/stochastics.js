import { h, tex, fmt, fmtT, num, parseList, form, kv, big, note, err, stepList, theory, table, btn, C, PAL, alpha, round } from '../lib/ui.js';
import { Frac } from '../lib/frac.js';
import { Plot } from '../lib/plot.js';
import { svg, txt, rect, line, circle, path, arrowDefs, wrapSvg } from '../lib/draw.js';
import { binomPdf, binomCdf, normPdf, normCdf, normInv, nCk, nCkBig, factBig, quantile, median } from '../lib/stats.js';

const P4 = x => fmtT(x, 4);
const pct = x => `${fmtT(x * 100, 2)}\\,\\%`;
const parseProb = s => { const f = Frac.parse(String(s).trim()); if (f) return f.toNumber(); const v = num(s); return v; };

/* ================= Erwartungswert ================= */
const expected = {
  path: '/expected-value', title: 'Erwartungswert', sym: 'E(X)', desc: 'Erwartungswert, Varianz und Standardabweichung einer Zufallsgröße.', keys: 'zufallsgröße varianz faires spiel',
  intro: 'Trage die möglichen Werte der Zufallsgröße X und ihre Wahrscheinlichkeiten ein. Der Erwartungswert ist der <b>Durchschnitt auf lange Sicht</b>.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'x', label: 'Werte xᵢ', type: 'text', value: '-2; 0; 3; 10' }, { k: 'p', label: 'P(X = xᵢ)', type: 'text', value: '1/2; 1/4; 1/6; 1/12', hint: 'Brüche wie 1/6, Dezimalzahlen oder Prozent (25%) – mit Semikolon trennen.' }], upd);
    const ex = h('div', { class: 'btnrow' }, [['Würfel', '1;2;3;4;5;6', '1/6;1/6;1/6;1/6;1/6;1/6'], ['Glücksspiel', '-1; 2; 5', '0,7; 0,2; 0,1'], ['Münzwurf ×2', '0;1;2', '1/4;1/2;1/4']].map(([l, a, b]) => btn(l, () => { fm.set('x', a); fm.set('p', b); upd(); })));
    F.inp.body.append(ex);
    const P = new Plot(F.viz.body, { height: 380, ylabel: 'P', pan: false });
    function upd() {
      const v = fm.get(); const xs = parseList(v.x);
      const ps = v.p.split(/;/).map(s => s.trim()).filter(Boolean).map(s => (s.endsWith('%') ? parseProb(s.slice(0, -1)) / 100 : parseProb(s)));
      if (!xs.length || xs.length !== ps.length) { F.res.set(err(`Es müssen gleich viele Werte (${xs.length}) wie Wahrscheinlichkeiten (${ps.length}) sein.`)); return; }
      if (ps.some(p => Number.isNaN(p) || p < 0 || p > 1)) { F.res.set(err('Wahrscheinlichkeiten müssen zwischen 0 und 1 liegen.')); return; }
      const S = ps.reduce((a, b) => a + b, 0);
      const E = xs.reduce((s, x, i) => s + x * ps[i], 0), Var = xs.reduce((s, x, i) => s + (x - E) ** 2 * ps[i], 0), sd = Math.sqrt(Var);
      F.res.set(Math.abs(S - 1) > 1e-9 ? err(`Die Wahrscheinlichkeiten ergeben zusammen ${fmt(S)} statt 1.`) : null, big(`E(X) = ${fmtT(E)}`, 'Erwartungswert'), kv([{ l: 'Varianz', tex: `V(X) = ${fmtT(Var)}` }, { l: 'Standardabweichung', tex: `\\sigma = ${fmtT(sd)}` }, { l: 'Spiel', v: Math.abs(E) < 1e-12 ? 'fair (E = 0)' : E > 0 ? 'günstig für den Spieler (E > 0)' : 'ungünstig für den Spieler (E < 0)' }]));
      F.steps.set(stepList([
        { t: 'Jeden Wert mit seiner Wahrscheinlichkeit gewichten und addieren', m: `E(X) = ${xs.map((x, i) => `${x < 0 ? `(${fmtT(x)})` : fmtT(x)}\\cdot ${fmtT(ps[i])}`).join('+')} = ${fmtT(E)}` },
        { t: 'Varianz: mittlere quadratische Abweichung vom Erwartungswert', m: `V(X) = ${xs.map((x, i) => `(${fmtT(x)} ${E < 0 ? '+' : '-'} ${fmtT(Math.abs(E))})^2\\cdot ${fmtT(ps[i])}`).slice(0, 6).join('+')}${xs.length > 6 ? '+\\dots' : ''} = ${fmtT(Var)}` },
      ]), table(['xᵢ', 'P(X = xᵢ)', 'xᵢ · P'], [...xs.map((x, i) => [fmt(x), fmt(ps[i]), fmt(x * ps[i])]), ['Summe', fmt(S), fmt(E)]]));
      const lo = Math.min(...xs), hi = Math.max(...xs), w = Math.max(1, (hi - lo) * 0.15);
      const bw = Math.min(0.8, ...xs.slice(1).map((x, i) => Math.abs(x - xs[i]) * 0.8).filter(Boolean), (hi - lo) / 6 || 0.8);
      P.setView({ xmin: lo - w, xmax: hi + w, ymin: -0.08 * Math.max(...ps), ymax: Math.max(...ps) * 1.3 });
      P.set([{ type: 'rect', x: E - sd, y: 0, w: 2 * sd, h: Math.max(...ps) * 1.25, fill: alpha(C.amber, 0.12), under: true }, { type: 'bars', data: xs.map((x, i) => ({ x, h: ps[i], color: alpha(C.teal, 0.75) })), width: bw }, { type: 'vline', x: E, color: C.red, label: `E(X) = ${fmt(E, 3)}`, width: 2.5 }, { type: 'text', x: E, y: Math.max(...ps) * 1.18, text: `±σ`, color: C.amber, dx: 0 }]);
    }
    upd();
    F.info.set(theory([{ title: 'Formeln', f: ['E(X)=\\sum x_i\\cdot P(X=x_i)', 'V(X)=\\sum (x_i-E(X))^2\\cdot P(X=x_i)', '\\sigma=\\sqrt{V(X)}'] }, { title: 'Faires Spiel', text: 'Ist X der Gewinn (Auszahlung minus Einsatz), dann ist das Spiel fair, wenn E(X) = 0.' }, { title: 'Grafik', text: 'Der Erwartungswert ist der Schwerpunkt des Säulendiagramms. Das gelbe Band zeigt E ± σ.' }]));
  },
};

/* ================= Binomialverteilung ================= */
const binomial = {
  path: '/binomial', title: 'Binomialverteilung', sym: 'B(n,p)', desc: 'P(X = k), P(X ≤ k), P(X ≥ k) und Intervalle – mit Histogramm.', keys: 'bernoulli kumuliert binomialverteilung',
  intro: 'Ein Bernoulli-Experiment mit Trefferwahrscheinlichkeit p wird n-mal unabhängig wiederholt. X zählt die Treffer.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'n', label: 'n (Anzahl Versuche)', value: '20' }, { k: 'p', label: 'p (Trefferwahrscheinlichkeit)', value: '0,3' },
      { k: 'mode', type: 'seg', label: 'Gesucht', options: [{ v: 'eq', l: 'P(X = k)' }, { v: 'le', l: 'P(X ≤ k)' }, { v: 'ge', l: 'P(X ≥ k)' }, { v: 'iv', l: 'P(a ≤ X ≤ b)' }], value: 'le' },
      { k: 'k', label: 'k bzw. a', value: '5' }, { k: 'b', label: 'b', value: '8' }], upd);
    const P = new Plot(F.viz.body, { height: 400, ylabel: 'P', pan: true });
    function upd() {
      const v = fm.get(); const n = Math.round(v.n), p = v.p; fm.show('b', v.mode === 'iv');
      if (!(n >= 1 && n <= 2000) || !(p >= 0 && p <= 1)) { F.res.set(err('n: 1 … 2000, p zwischen 0 und 1.')); return; }
      let a = Math.round(v.k), b = v.mode === 'iv' ? Math.round(v.b) : a;
      if (Number.isNaN(a) || Number.isNaN(b)) { F.res.set(err('k bzw. a, b eingeben.')); return; }
      let lo, hi, lab;
      if (v.mode === 'eq') { lo = hi = a; lab = `P(X = ${a})`; }
      if (v.mode === 'le') { lo = 0; hi = a; lab = `P(X \\le ${a})`; }
      if (v.mode === 'ge') { lo = a; hi = n; lab = `P(X \\ge ${a})`; }
      if (v.mode === 'iv') { lo = Math.min(a, b); hi = Math.max(a, b); lab = `P(${lo} \\le X \\le ${hi})`; }
      let pr = 0; for (let k = Math.max(0, lo); k <= Math.min(n, hi); k++) pr += binomPdf(n, p, k);
      const mu = n * p, sd = Math.sqrt(n * p * (1 - p));
      F.res.set(big(`${lab} \\approx ${P4(pr)}`, ''), note(`≈ ${tex(pct(pr))}`), kv([{ l: 'Erwartungswert', tex: `\\mu = n\\cdot p = ${fmtT(mu)}` }, { l: 'Standardabweichung', tex: `\\sigma = \\sqrt{np(1-p)} = ${fmtT(sd)}` }, { l: 'Wahrscheinlichster Wert', tex: `k = ${Math.floor((n + 1) * p) > n ? n : Math.floor((n + 1) * p)}` }]));
      const st = [{ t: 'Bernoulli-Formel', m: `P(X=k) = \\binom{n}{k}\\, p^k\\,(1-p)^{n-k}` }];
      if (v.mode === 'eq') st.push({ t: 'Einsetzen', m: `P(X=${a}) = \\binom{${n}}{${a}}\\cdot ${fmtT(p)}^{${a}}\\cdot ${fmtT(1 - p)}^{${n - a}} = ${fmtT(nCk(n, a))}\\cdot ${fmtT(p ** a, 6)}\\cdot ${fmtT((1 - p) ** (n - a), 6)} \\approx ${P4(pr)}` });
      if (v.mode === 'le') st.push({ t: 'Kumuliert: alle Wahrscheinlichkeiten von 0 bis k addieren', m: `P(X\\le ${a}) = P(X=0)+\\dots+P(X=${a}) \\approx ${P4(pr)}` });
      if (v.mode === 'ge') st.push({ t: 'Gegenereignis nutzen', m: `P(X\\ge ${a}) = 1 - P(X\\le ${a - 1}) = 1 - ${P4(binomCdf(n, p, a - 1))} \\approx ${P4(pr)}` });
      if (v.mode === 'iv') st.push({ t: 'Differenz zweier kumulierter Wahrscheinlichkeiten', m: `P(${lo}\\le X\\le ${hi}) = P(X\\le ${hi}) - P(X\\le ${lo - 1}) = ${P4(binomCdf(n, p, hi))} - ${P4(binomCdf(n, p, lo - 1))} \\approx ${P4(pr)}` });
      const k0 = Math.max(0, Math.floor(mu - 4 * sd - 2)), k1 = Math.min(n, Math.ceil(mu + 4 * sd + 2));
      const rows = []; for (let k = k0; k <= k1 && rows.length < 60; k++) rows.push([String(k), fmt(binomPdf(n, p, k), 5), fmt(binomCdf(n, p, k), 5)]);
      F.steps.set(stepList(st), h('div', { class: 'scrollbox' }, table(['k', 'P(X = k)', 'P(X ≤ k)'], rows)));
      const data = []; let mx = 0; for (let k = k0; k <= k1; k++) { const y = binomPdf(n, p, k); mx = Math.max(mx, y); data.push({ x: k, h: y, color: k >= lo && k <= hi ? alpha(C.teal, 0.9) : alpha('#9aa392', 0.45) }); }
      P.setView({ xmin: k0 - 1, xmax: k1 + 1, ymin: -mx * 0.06, ymax: mx * 1.2 });
      P.set([{ type: 'bars', data, width: 0.9 }, { type: 'vline', x: mu, color: C.red, dash: true, label: `μ = ${fmt(mu, 2)}` }, { type: 'seg', x1: mu - sd, y1: mx * 1.1, x2: mu + sd, y2: mx * 1.1, color: C.amber, width: 3, label: 'μ ± σ' }]);
    }
    upd();
    F.info.set(theory([{ title: 'Bernoulli-Formel', f: ['P(X=k)=\\binom{n}{k}p^k(1-p)^{n-k}'] }, { title: 'Kenngrößen', f: ['\\mu=n\\cdot p,\\quad \\sigma=\\sqrt{n\\cdot p\\cdot(1-p)}'] }, { title: 'Übersetzungen', text: '„höchstens k“: X ≤ k · „mindestens k“: X ≥ k = 1 − P(X ≤ k−1) · „mehr als k“: X ≥ k+1 · „weniger als k“: X ≤ k−1' }]));
  },
};

/* ================= Normalverteilung ================= */
const normal = {
  path: '/normal', title: 'Normalverteilung', sym: 'φ', desc: 'Glockenkurve: Wahrscheinlichkeiten als Fläche, Quantile, Sigma-Regeln.', keys: 'gauß glockenkurve sigma',
  intro: 'Bei stetigen Zufallsgrößen ist die Wahrscheinlichkeit eine <b>Fläche unter der Dichtefunktion</b>.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'mu', label: 'μ (Erwartungswert)', value: '100' }, { k: 'sd', label: 'σ (Standardabweichung)', value: '15' },
      { k: 'mode', type: 'seg', label: 'Gesucht', options: [{ v: 'le', l: 'P(X ≤ b)' }, { v: 'ge', l: 'P(X ≥ a)' }, { v: 'iv', l: 'P(a ≤ X ≤ b)' }, { v: 'q', l: 'Quantil' }], value: 'iv' },
      { k: 'a', label: 'a', value: '85' }, { k: 'b', label: 'b', value: '115' }, { k: 'q', label: 'Wahrscheinlichkeit q', value: '0,95' }], upd);
    const P = new Plot(F.viz.body, { height: 380, ylabel: 'φ', pan: true });
    function upd() {
      const v = fm.get(); const { mu, sd } = v; fm.show('a', v.mode === 'ge' || v.mode === 'iv'); fm.show('b', v.mode === 'le' || v.mode === 'iv'); fm.show('q', v.mode === 'q');
      if (Number.isNaN(mu) || !(sd > 0)) { F.res.set(err('μ und σ > 0 angeben.')); return; }
      let a = -Infinity, b = Infinity, lab, pr; const st = [];
      const z = x => (x - mu) / sd;
      if (v.mode === 'q') {
        if (!(v.q > 0 && v.q < 1)) { F.res.set(err('q zwischen 0 und 1.')); return; }
        b = normInv(v.q, mu, sd); pr = v.q; lab = `P(X\\le x) = ${fmtT(v.q)} \\Rightarrow x \\approx ${fmtT(b)}`;
        st.push({ t: 'Standardisieren: zuerst das Quantil der Standardnormalverteilung', m: `z = \\Phi^{-1}(${fmtT(v.q)}) \\approx ${fmtT(normInv(v.q))}` }, { t: 'Zurückrechnen', m: `x = \\mu + z\\cdot\\sigma = ${fmtT(mu)} + ${fmtT(normInv(v.q))}\\cdot ${fmtT(sd)} \\approx ${fmtT(b)}` });
      } else {
        if (v.mode !== 'le') a = v.a; if (v.mode !== 'ge') b = v.b;
        if ((v.mode !== 'le' && Number.isNaN(a)) || (v.mode !== 'ge' && Number.isNaN(b))) { F.res.set(err('Grenzen eingeben.')); return; }
        if (a > b) [a, b] = [b, a];
        pr = normCdf(b, mu, sd) - normCdf(a, mu, sd);
        lab = v.mode === 'le' ? `P(X\\le ${fmtT(b)})` : v.mode === 'ge' ? `P(X\\ge ${fmtT(a)})` : `P(${fmtT(a)}\\le X\\le ${fmtT(b)})`;
        lab += ` \\approx ${P4(pr)}`;
        st.push({ t: 'Standardisieren (z-Werte)', m: [isFinite(a) ? `z_a = \\frac{${fmtT(a)} - ${fmtT(mu)}}{${fmtT(sd)}} = ${fmtT(z(a))}` : null, isFinite(b) ? `z_b = \\frac{${fmtT(b)} - ${fmtT(mu)}}{${fmtT(sd)}} = ${fmtT(z(b))}` : null].filter(Boolean) });
        st.push({ t: 'Mit der Verteilungsfunktion Φ der Standardnormalverteilung', m: v.mode === 'le' ? `\\Phi(${fmtT(z(b))}) \\approx ${P4(pr)}` : v.mode === 'ge' ? `1-\\Phi(${fmtT(z(a))}) \\approx ${P4(pr)}` : `\\Phi(${fmtT(z(b))}) - \\Phi(${fmtT(z(a))}) \\approx ${P4(normCdf(z(b)))} - ${P4(normCdf(z(a)))} = ${P4(pr)}` });
      }
      F.res.set(big(lab), note(`≈ ${tex(pct(pr))}`));
      F.steps.set(stepList(st));
      const fa = Math.max(a, mu - 5 * sd), fb = Math.min(b, mu + 5 * sd);
      const top = normPdf(mu, mu, sd);
      if (P._k !== `${mu}|${sd}`) { P.setView({ xmin: mu - 4.2 * sd, xmax: mu + 4.2 * sd, ymin: -top * 0.08, ymax: top * 1.25 }); P._k = `${mu}|${sd}`; }
      P.set([{ type: 'area', f: x => normPdf(x, mu, sd), a: fa, b: fb, color: C.teal, alpha: 0.4, under: true },
        { type: 'fn', f: x => normPdf(x, mu, sd), color: C.teal, label: null, trace: true, name: 'φ' },
        { type: 'vline', x: mu, color: C.red, dash: true, label: 'μ' },
        ...[-2, -1, 1, 2].map(k => ({ type: 'seg', x1: mu + k * sd, y1: 0, x2: mu + k * sd, y2: normPdf(mu + k * sd, mu, sd), color: '#b9c0b0', dash: [3, 3], width: 1 })),
        { type: 'text', x: (fa + fb) / 2, y: normPdf((fa + fb) / 2, mu, sd) * 0.4, text: pct(pr).replace('\\,\\%', ' %').replace('{,}', ','), color: C.teal, tag: true }]);
    }
    upd();
    F.info.set(theory([{ title: 'Dichte', f: ['\\varphi(x)=\\frac{1}{\\sigma\\sqrt{2\\pi}}e^{-\\frac12\\left(\\frac{x-\\mu}{\\sigma}\\right)^2}'] }, { title: 'Sigma-Regeln', text: 'P(μ − σ ≤ X ≤ μ + σ) ≈ 68,3 % · P(μ − 2σ ≤ X ≤ μ + 2σ) ≈ 95,4 % · P(μ − 3σ ≤ X ≤ μ + 3σ) ≈ 99,7 %' }, { title: 'Standardisieren', f: ['z=\\frac{x-\\mu}{\\sigma}'] }]));
  },
};

/* ================= Hypothesentest ================= */
const hypothesis = {
  path: '/hypothesis-test', title: 'Hypothesentest', sym: 'H₀', desc: 'Binomialtest: Ablehnungsbereich, Fehler 1. und 2. Art.', keys: 'signifikanztest ablehnungsbereich irrtumswahrscheinlichkeit fehler',
  intro: 'Wir testen eine Behauptung über eine Wahrscheinlichkeit p. Liegt das Stichprobenergebnis im <b>Ablehnungsbereich</b>, wird die Nullhypothese H₀ verworfen.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'n', label: 'Stichprobenumfang n', value: '100' }, { k: 'p0', label: 'H₀: p = p₀', value: '0,5' }, { k: 'al', label: 'Signifikanzniveau α', value: '0,05' },
      { k: 'side', type: 'seg', label: 'Test', options: [{ v: 'l', l: 'linksseitig (H₁: p < p₀)' }, { v: 'r', l: 'rechtsseitig (H₁: p > p₀)' }, { v: 'b', l: 'beidseitig' }], value: 'r' },
      { k: 'k', label: 'beobachtete Treffer (optional)', value: '61' }, { k: 'p1', label: 'tatsächliches p₁ (für Fehler 2. Art)', value: '0,6' }], upd);
    const P = new Plot(F.viz.body, { height: 400, ylabel: 'P', pan: true });
    F.viz.body.append(h('div', { class: 'legend' }, h('span', null, h('i', { style: { background: C.red } }), 'Ablehnungsbereich'), h('span', null, h('i', { style: { background: C.teal } }), 'Annahmebereich (unter H₀)'), h('span', null, h('i', { style: { background: C.purple } }), 'Verteilung unter p₁')));
    function upd() {
      const v = fm.get(); const n = Math.round(v.n), p0 = v.p0, al = v.al;
      if (!(n >= 1 && n <= 3000) || !(p0 > 0 && p0 < 1) || !(al > 0 && al < 0.5)) { F.res.set(err('n: 1 … 3000, 0 < p₀ < 1, 0 < α < 0,5.')); return; }
      let L = -1, R = n + 1; // Ablehnung: X ≤ L oder X ≥ R
      const cdf = k => binomCdf(n, p0, k);
      const findL = a => { let k = -1; while (k + 1 <= n && cdf(k + 1) <= a) k++; return k; };
      const findR = a => { let k = n + 1; while (k - 1 >= 0 && 1 - cdf(k - 2) <= a) k--; return k; };
      if (v.side === 'l') L = findL(al); else if (v.side === 'r') R = findR(al); else { L = findL(al / 2); R = findR(al / 2); }
      const alphaReal = (L >= 0 ? cdf(L) : 0) + (R <= n ? 1 - cdf(R - 1) : 0);
      const K = [L >= 0 ? `\\{0,\\dots,${L}\\}` : null, R <= n ? `\\{${R},\\dots,${n}\\}` : null].filter(Boolean).join('\\cup ') || '\\emptyset';
      const out = [big(`\\overline{A} = ${K}`, 'Ablehnungsbereich'), kv([{ l: 'Annahmebereich', tex: `A = \\{${L + 1},\\dots,${R - 1}\\}` }, { l: 'tatsächliche Irrtumswahrscheinlichkeit (Fehler 1. Art)', tex: `${P4(alphaReal)} \\le ${fmtT(al)}` }])];
      if (!Number.isNaN(v.k)) { const k = Math.round(v.k); const rej = k <= L || k >= R; out.push(note(`Beobachtet: ${tex('X = ' + k)} → ${rej ? '<b>liegt im Ablehnungsbereich: H₀ wird verworfen.</b>' : 'liegt im Annahmebereich: H₀ wird <b>nicht</b> verworfen.'}`, rej ? 'err' : 'ok')); }
      let beta = null; const p1 = v.p1;
      if (p1 > 0 && p1 < 1) { beta = binomCdf(n, p1, R - 1) - binomCdf(n, p1, L); out.push(kv([{ l: `Fehler 2. Art (falls p = ${fmt(p1)})`, tex: `\\beta = P_{p_1}(${L + 1}\\le X\\le ${R - 1}) \\approx ${P4(beta)}` }, { l: 'Güte (Teststärke)', tex: `1-\\beta \\approx ${P4(1 - beta)}` }])); }
      F.res.set(...out);
      const st = [{ t: 'Hypothesen und Testgröße', m: `H_0: p = ${fmtT(p0)},\\quad H_1: p ${v.side === 'l' ? '<' : v.side === 'r' ? '>' : '\\ne'} ${fmtT(p0)},\\quad X\\sim B(${n};\\,${fmtT(p0)})` }];
      if (v.side !== 'r') st.push({ t: `Linke Grenze: größtes k mit P(X ≤ k) ≤ ${v.side === 'b' ? 'α/2' : 'α'}`, m: `P(X\\le ${L}) \\approx ${P4(cdf(L))} \\le ${fmtT(v.side === 'b' ? al / 2 : al)},\\quad P(X\\le ${L + 1}) \\approx ${P4(cdf(L + 1))} > ${fmtT(v.side === 'b' ? al / 2 : al)}` });
      if (v.side !== 'l') st.push({ t: `Rechte Grenze: kleinstes k mit P(X ≥ k) ≤ ${v.side === 'b' ? 'α/2' : 'α'}`, m: `P(X\\ge ${R}) \\approx ${P4(1 - cdf(R - 1))} \\le ${fmtT(v.side === 'b' ? al / 2 : al)},\\quad P(X\\ge ${R - 1}) \\approx ${P4(1 - cdf(R - 2))} > ${fmtT(v.side === 'b' ? al / 2 : al)}` });
      st.push({ t: 'Entscheidungsregel', m: `\\text{Verwerfe } H_0, \\text{ wenn } X\\in ${K}` });
      F.steps.set(stepList(st));
      const mu = n * p0, sd = Math.sqrt(n * p0 * (1 - p0)); const mu1 = beta !== null ? n * p1 : mu, sd1 = beta !== null ? Math.sqrt(n * p1 * (1 - p1)) : sd;
      const k0 = Math.max(0, Math.floor(Math.min(mu - 4.5 * sd, mu1 - 4.5 * sd1))), k1 = Math.min(n, Math.ceil(Math.max(mu + 4.5 * sd, mu1 + 4.5 * sd1)));
      const data = []; let mx = 0; for (let k = k0; k <= k1; k++) { const y = binomPdf(n, p0, k); mx = Math.max(mx, y); data.push({ x: k, h: y, color: k <= L || k >= R ? alpha(C.red, 0.8) : alpha(C.teal, 0.7) }); }
      const layers = [{ type: 'bars', data, width: 0.86 }];
      if (beta !== null) { const pts = []; for (let k = k0; k <= k1; k++) pts.push([k, binomPdf(n, p1, k)]); layers.push({ type: 'poly', pts, closed: false, stroke: C.purple, width: 2 }); }
      if (!Number.isNaN(v.k)) layers.push({ type: 'vline', x: Math.round(v.k), color: C.ink, dash: true, label: `beobachtet: ${Math.round(v.k)}` });
      P.setView({ xmin: k0 - 1, xmax: k1 + 1, ymin: -mx * 0.06, ymax: mx * 1.25 }); P.set(layers);
    }
    upd();
    F.info.set(theory([{ title: 'Fehler 1. Art', text: 'H₀ wird verworfen, obwohl sie stimmt. Seine Wahrscheinlichkeit ist höchstens α (rote Säulen).' }, { title: 'Fehler 2. Art', text: 'H₀ wird beibehalten, obwohl sie falsch ist. Wahrscheinlichkeit β hängt vom wahren p ab (violette Kurve über dem Annahmebereich).' }, { title: 'Wichtig', text: '„H₀ nicht verwerfen“ heißt nicht „H₀ ist bewiesen“ – nur, dass die Daten nicht ausreichend dagegen sprechen.' }]));
  },
};

/* ================= Vierfeldertafel & Baumdiagramm ================= */
function treeSvg(pA, pBA, pBnA, flip = false) {
  const W = 560, H = 320; const g = svg(W, H, arrowDefs());
  const [A, nA, B, nB] = flip ? ['B', 'B̄', 'A', 'Ā'] : ['A', 'Ā', 'B', 'B̄'];
  const ql = [pA, 1 - pA], q2 = [[pBA, 1 - pBA], [pBnA, 1 - pBnA]];
  const x0 = 30, x1 = 210, x2 = 400; const y1 = [90, 230], y2 = [[50, 130], [190, 270]];
  g.append(circle(x0, 160, 6, { fill: C.ink }));
  [A, nA].forEach((nm, i) => {
    g.append(line(x0, 160, x1 - 16, y1[i], { color: C.teal, sw: 2 }), txt((x0 + x1) / 2 - 6, (160 + y1[i]) / 2 + (i ? 14 : -10), fmt(ql[i], 4), { size: 13, color: C.teal }));
    g.append(circle(x1, y1[i], 16, { fill: '#fff', stroke: C.ink }), txt(x1, y1[i] + 1, nm, { size: 15 }));
    [B, nB].forEach((nm2, j) => {
      g.append(line(x1 + 16, y1[i], x2 - 16, y2[i][j], { color: C.purple, sw: 2 }), txt((x1 + x2) / 2 + 4, (y1[i] + y2[i][j]) / 2 + (j ? 13 : -9), fmt(q2[i][j], 4), { size: 12, color: C.purple }));
      g.append(circle(x2, y2[i][j], 16, { fill: '#fff', stroke: C.ink }), txt(x2, y2[i][j] + 1, nm2, { size: 15 }));
      g.append(txt(x2 + 26, y2[i][j], `P(${nm}∩${nm2}) = ${fmt(ql[i] * q2[i][j], 4)}`, { anchor: 'start', size: 13, weight: 500 }));
    });
  });
  return g;
}
function fourField(a, b, c, d, rowN = ['A', 'Ā'], colN = ['B', 'B̄']) {
  const T = a + b + c + d;
  return table(['', colN[0], colN[1], 'Summe'], [[rowN[0], fmt(a, 4), fmt(b, 4), `<b>${fmt(a + b, 4)}</b>`], [rowN[1], fmt(c, 4), fmt(d, 4), `<b>${fmt(c + d, 4)}</b>`], ['Summe', `<b>${fmt(a + c, 4)}</b>`, `<b>${fmt(b + d, 4)}</b>`, `<b>${fmt(T, 4)}</b>`]], 'grid');
}
const treeDiagram = {
  path: '/tree-diagram', title: 'Vierfeldertafel und Baumdiagramme', sym: '⊞', desc: 'Vierfeldertafel ↔ Baumdiagramm ↔ umgekehrtes Baumdiagramm.', keys: 'vierfeldertafel baumdiagramm pfadregel',
  intro: 'Gib die Daten entweder als Baumdiagramm (Wahrscheinlichkeiten) oder als Vierfeldertafel (absolute Häufigkeiten) ein. Alles andere wird ergänzt.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'm', type: 'seg', label: 'Eingabe', options: [{ v: 't', l: 'Baumdiagramm' }, { v: 'f', l: 'Vierfeldertafel' }], value: 't' },
      { k: 'pA', label: 'P(A)', value: '0,3' }, { k: 'pBA', label: 'P<sub>A</sub>(B)', value: '0,8' }, { k: 'pBnA', label: 'P<sub>Ā</sub>(B)', value: '0,1' },
      { k: 'a', label: 'A ∩ B', value: '24' }, { k: 'b', label: 'A ∩ B̄', value: '6' }, { k: 'c', label: 'Ā ∩ B', value: '7' }, { k: 'd', label: 'Ā ∩ B̄', value: '63' }], upd);
    function upd() {
      const v = fm.get(); const t = v.m === 't';['pA', 'pBA', 'pBnA'].forEach(k => fm.show(k, t));['a', 'b', 'c', 'd'].forEach(k => fm.show(k, !t));
      let pA, pBA, pBnA, abs = null;
      if (t) { pA = v.pA; pBA = v.pBA; pBnA = v.pBnA; if ([pA, pBA, pBnA].some(x => Number.isNaN(x) || x < 0 || x > 1)) { F.res.set(err('Wahrscheinlichkeiten zwischen 0 und 1.')); return; } }
      else { const { a, b, c, d } = v; if ([a, b, c, d].some(x => Number.isNaN(x) || x < 0)) { F.res.set(err('Häufigkeiten ≥ 0 eingeben.')); return; } const T = a + b + c + d; if (!T) return; abs = { a, b, c, d, T }; pA = (a + b) / T; pBA = a + b ? a / (a + b) : 0; pBnA = c + d ? c / (c + d) : 0; }
      const pAB = pA * pBA, pAnB = pA * (1 - pBA), pnAB = (1 - pA) * pBnA, pnAnB = (1 - pA) * (1 - pBnA); const pB = pAB + pnAB;
      const pAgB = pB ? pAB / pB : NaN, pAgnB = 1 - pB ? pAnB / (1 - pB) : NaN;
      const indep = Math.abs(pAB - pA * pB) < 1e-9;
      F.res.set(kv([{ l: 'P(B)', tex: `${P4(pB)}`, hi: true }, { l: 'P<sub>B</sub>(A)', tex: `\\frac{P(A\\cap B)}{P(B)} = ${P4(pAgB)}`, hi: true }, { l: 'P<sub>B̄</sub>(A)', tex: P4(pAgnB) }, { l: 'Unabhängigkeit', v: indep ? 'A und B sind stochastisch unabhängig.' : `abhängig, da P(A)·P(B) = ${fmt(pA * pB, 4)} ≠ P(A∩B) = ${fmt(pAB, 4)}` }]),
        h('div', { class: 'form-heading' }, 'Vierfeldertafel (Wahrscheinlichkeiten)'), fourField(pAB, pAnB, pnAB, pnAnB), abs ? h('div', null, h('div', { class: 'form-heading' }, 'absolute Häufigkeiten'), fourField(abs.a, abs.b, abs.c, abs.d)) : null);
      F.viz.set(h('p', { class: 'muted' }, 'Baumdiagramm (zuerst A, dann B)'), wrapSvg(treeSvg(pA, pBA, pBnA)), h('p', { class: 'muted' }, 'Umgekehrtes Baumdiagramm (zuerst B, dann A)'), wrapSvg(treeSvg(pB, pAgB, (1 - pB) ? pAnB / (1 - pB) : 0, true)));
      F.steps.set(stepList([
        { t: '1. Pfadregel: entlang eines Pfades multiplizieren', m: `P(A\\cap B) = P(A)\\cdot P_A(B) = ${fmtT(pA)}\\cdot ${fmtT(pBA)} = ${P4(pAB)}` },
        { t: '2. Pfadregel: Wahrscheinlichkeiten aller Pfade zu B addieren', m: `P(B) = P(A\\cap B) + P(\\overline{A}\\cap B) = ${P4(pAB)} + ${P4(pnAB)} = ${P4(pB)}` },
        { t: 'Satz von Bayes: Baum „umdrehen“', m: `P_B(A) = \\frac{P(A\\cap B)}{P(B)} = \\frac{${P4(pAB)}}{${P4(pB)}} \\approx ${P4(pAgB)}` },
      ]));
    }
    upd();
    F.info.set(theory([{ title: 'Pfadregeln', text: '1. Entlang eines Pfades multiplizieren. 2. Pfade, die zum selben Ereignis gehören, addieren.' }, { title: 'Bedingte Wahrscheinlichkeit', f: ['P_A(B)=\\frac{P(A\\cap B)}{P(A)}'] }, { title: 'Unabhängigkeit', f: ['P(A\\cap B)=P(A)\\cdot P(B)'] }]));
  },
};

/* ================= Bedingte Wahrscheinlichkeit ================= */
const conditional = {
  path: '/conditional-probability', title: 'Bedingte Wahrscheinlichkeit', sym: 'P_A(B)', desc: 'Satz von Bayes mit natürlichen Häufigkeiten – das Test-Paradoxon.', keys: 'bayes sensitivität spezifität test',
  intro: 'Ein medizinischer Test ist positiv – wie wahrscheinlich ist man wirklich krank? Die Punktgrafik zeigt 1000 Personen und macht das Ergebnis greifbar.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'prev', label: 'Anteil Kranke (Prävalenz)', value: '0,02' }, { k: 'sens', label: 'Sensitivität P<sub>K</sub>(+)', value: '0,95' }, { k: 'spec', label: 'Spezifität P<sub>K̄</sub>(−)', value: '0,9' }, { k: 'N', label: 'Personen in der Grafik', type: 'select', options: ['100', '1000'], value: '1000' }], upd);
    function upd() {
      const { prev, sens, spec, N } = fm.get(); const n = +N;
      if ([prev, sens, spec].some(x => Number.isNaN(x) || x < 0 || x > 1)) { F.res.set(err('Werte zwischen 0 und 1.')); return; }
      const TP = prev * sens, FN = prev * (1 - sens), FP = (1 - prev) * (1 - spec), TN = (1 - prev) * spec;
      const ppv = TP / (TP + FP), npv = TN / (TN + FN);
      const c = x => Math.round(x * n);
      F.res.set(big(`P_{+}(K) = \\frac{${P4(TP)}}{${P4(TP + FP)}} \\approx ${pct(ppv)}`, 'Krank, wenn Test positiv'), kv([{ l: 'Gesund, wenn Test negativ', tex: `P_{-}(\\overline{K}) \\approx ${pct(npv)}` }, { l: `Von ${n} Personen`, v: `${c(prev)} krank, ${c(TP + FP)} positiv getestet, davon ${c(TP)} wirklich krank` }]));
      F.steps.set(stepList([
        { t: 'Natürliche Häufigkeiten: Stell dir ' + n + ' Personen vor', m: `\\text{krank: } ${fmtT(prev * n, 1)},\\quad \\text{davon positiv: } ${fmtT(TP * n, 1)}` },
        { t: 'Gesunde mit falsch-positivem Test', m: `${fmtT((1 - prev) * n, 1)}\\cdot ${fmtT(1 - spec)} = ${fmtT(FP * n, 1)}` },
        { t: 'Anteil der wirklich Kranken unter allen Positiven (Satz von Bayes)', m: `P_{+}(K) = \\frac{${fmtT(TP * n, 1)}}{${fmtT(TP * n, 1)} + ${fmtT(FP * n, 1)}} \\approx ${pct(ppv)}` },
      ]));
      // Punktgrafik
      const cols = n === 100 ? 10 : 40, rows = n / cols, cs = n === 100 ? 40 : 13.5; const W = cols * cs + 20, H = rows * cs + 70;
      const g = svg(W, H); let i = 0; const counts = [c(TP), c(FN), c(FP)];
      for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
        const col = i < counts[0] ? C.red : i < counts[0] + counts[1] ? '#f0a693' : i < counts[0] + counts[1] + counts[2] ? C.amber : '#d7dccf';
        g.append(circle(10 + q * cs + cs / 2, 10 + r * cs + cs / 2, cs * 0.36, { fill: col })); i++;
      }
      const lg = [[C.red, `krank & positiv (${counts[0]})`], ['#f0a693', `krank & negativ (${counts[1]})`], [C.amber, `gesund & positiv (${counts[2]})`], ['#d7dccf', `gesund & negativ (${n - counts[0] - counts[1] - counts[2]})`]];
      lg.forEach(([col, l], k) => { const x = 10 + (k % 2) * (W / 2), y = rows * cs + 32 + Math.floor(k / 2) * 22; g.append(circle(x + 6, y, 6, { fill: col }), txt(x + 18, y, l, { anchor: 'start', size: 13, weight: 500 })); });
      F.viz.set(wrapSvg(g), note(`Unter allen <b>positiv</b> Getesteten (rot + orange: ${counts[0] + counts[2]}) sind nur <b>${counts[0]}</b> wirklich krank.`));
      F.info.set(theory([{ title: 'Satz von Bayes', f: ['P_B(A)=\\frac{P(A)\\cdot P_A(B)}{P(A)\\cdot P_A(B)+P(\\overline A)\\cdot P_{\\overline A}(B)}'] }, { title: 'Warum so wenig?', text: 'Wenn eine Krankheit selten ist, gibt es viel mehr Gesunde – und schon ein kleiner Anteil falsch-positiver Tests unter ihnen übertrifft die Zahl der richtig-positiven.' }]));
    }
    upd();
  },
};

/* ================= Boxplot ================= */
const boxplot = {
  path: '/boxplot', title: 'Boxplot', sym: '⊢□⊣', desc: 'Quartile, Median, Ausreißer – und Boxplots im Vergleich.', keys: 'quartile median spannweite',
  intro: 'Ein Boxplot fasst eine Datenreihe in fünf Kennzahlen zusammen. Gib optional eine zweite Datenreihe zum Vergleich ein.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'a', label: 'Datenreihe 1', type: 'area', rows: 3, value: '12; 15; 17; 18; 18; 20; 21; 22; 24; 25; 27; 38' }, { k: 'b', label: 'Datenreihe 2 (optional)', type: 'area', rows: 3, value: '14; 16; 19; 19; 21; 22; 23; 23; 25; 26' }, { k: 'out', label: 'Ausreißer markieren (1,5 · IQR)', type: 'check', value: true }], upd);
    function stats(xs, outl) {
      const s = [...xs].sort((a, b) => a - b); const q1 = quantile(s, 0.25), md = median(s), q3 = quantile(s, 0.75), iqr = q3 - q1;
      const lo = outl ? q1 - 1.5 * iqr : -Infinity, hi = outl ? q3 + 1.5 * iqr : Infinity;
      const inl = s.filter(x => x >= lo && x <= hi);
      return { s, q1, md, q3, iqr, min: s[0], max: s[s.length - 1], wl: inl[0], wh: inl[inl.length - 1], out: s.filter(x => x < lo || x > hi), mean: s.reduce((a, b) => a + b, 0) / s.length };
    }
    function upd() {
      const v = fm.get(); const A = parseList(v.a), B = parseList(v.b);
      if (A.length < 2) { F.res.set(err('Datenreihe 1: mindestens zwei Werte.')); return; }
      const S = [stats(A, v.out)]; if (B.length >= 2) S.push(stats(B, v.out));
      F.res.set(table(['', ...S.map((_, i) => `Reihe ${i + 1}`)], [['Minimum', ...S.map(s => fmt(s.min))], ['unteres Quartil Q₁', ...S.map(s => fmt(s.q1))], ['Median', ...S.map(s => `<b>${fmt(s.md)}</b>`)], ['oberes Quartil Q₃', ...S.map(s => fmt(s.q3))], ['Maximum', ...S.map(s => fmt(s.max))], ['Quartilsabstand', ...S.map(s => fmt(s.iqr))], ['Spannweite', ...S.map(s => fmt(s.max - s.min))], ['Mittelwert', ...S.map(s => fmt(s.mean))], ['Ausreißer', ...S.map(s => (s.out.length ? s.out.map(x => fmt(x)).join(', ') : '–'))]]));
      const s0 = S[0]; const n = s0.s.length;
      F.steps.set(stepList([{ t: 'Werte der Reihe 1 sortieren', m: s0.s.map(x => fmtT(x)).join(';\\ ') }, { t: 'Median = mittlerer Wert', m: `\\tilde{x} = ${fmtT(s0.md)}` }, { t: `Q₁: Wert an Position n·0,25 = ${fmt(n * 0.25)} (aufrunden; ist es ganzzahlig, Mittel mit dem nächsten Wert)`, m: `Q_1 = ${fmtT(s0.q1)}` }, { t: `Q₃: Wert an Position n·0,75 = ${fmt(n * 0.75)}`, m: `Q_3 = ${fmtT(s0.q3)}` }, v.out ? { t: 'Ausreißer: weiter als 1,5 Quartilsabstände von der Box entfernt', m: `[${fmtT(s0.q1)} - 1{,}5\\cdot ${fmtT(s0.iqr)};\\; ${fmtT(s0.q3)} + 1{,}5\\cdot ${fmtT(s0.iqr)}] = [${fmtT(s0.q1 - 1.5 * s0.iqr)};\\; ${fmtT(s0.q3 + 1.5 * s0.iqr)}]` } : null]));
      const all = S.flatMap(s => s.s); const lo = Math.min(...all), hi = Math.max(...all), pad = (hi - lo) * 0.08 || 1;
      const W = 560, H = 80 + S.length * 110; const X = x => 40 + (x - lo + pad) / (hi - lo + 2 * pad) * (W - 80);
      const g = svg(W, H);
      // Achse
      const ay = H - 34; g.append(line(30, ay, W - 30, ay, { color: '#7a8075', sw: 1.5 }));
      const step = (() => { const r = (hi - lo + 2 * pad) / 8; const p = 10 ** Math.floor(Math.log10(r)); const m = r / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; })();
      for (let t = Math.ceil((lo - pad) / step) * step; t <= hi + pad; t += step) g.append(line(X(t), ay - 4, X(t), ay + 4, { color: '#7a8075', sw: 1 }), txt(X(t), ay + 17, fmt(t), { size: 11, weight: 400 }));
      S.forEach((s, i) => {
        const y = 40 + i * 110, col = PAL[i === 0 ? 5 : 1];
        s.s.forEach((x, k) => g.append(circle(X(x), y + 72 + (k % 3) * 5, 3, { fill: alpha(col, 0.55) })));
        g.append(line(X(s.wl), y + 30, X(s.q1), y + 30, { color: col, sw: 2 }), line(X(s.q3), y + 30, X(s.wh), y + 30, { color: col, sw: 2 }), line(X(s.wl), y + 18, X(s.wl), y + 42, { color: col, sw: 2 }), line(X(s.wh), y + 18, X(s.wh), y + 42, { color: col, sw: 2 }));
        g.append(rect(X(s.q1), y + 8, X(s.q3) - X(s.q1), 44, { fill: alpha(col, 0.22), stroke: col, sw: 2, rx: 4 }), line(X(s.md), y + 8, X(s.md), y + 52, { color: C.red, sw: 3 }));
        s.out.forEach(x => g.append(circle(X(x), y + 30, 5, { fill: '#fff', stroke: C.red, sw: 2 })));
        g.append(txt(X(s.q1), y, 'Q₁', { size: 11, color: col }), txt(X(s.md), y, 'Median', { size: 11, color: C.red }), txt(X(s.q3), y, 'Q₃', { size: 11, color: col }), txt(10, y + 30, `${i + 1}`, { anchor: 'start', size: 14, color: col }));
      });
      F.viz.set(wrapSvg(g), h('p', { class: 'muted' }, 'In der Box liegen die mittleren 50 % der Daten. Die Punkte darunter zeigen alle Einzelwerte.'));
    }
    upd();
    F.info.set(theory([{ title: 'Fünf-Zahlen-Zusammenfassung', text: 'Minimum, unteres Quartil Q₁, Median, oberes Quartil Q₃, Maximum.' }, { title: 'Lesehilfe', text: 'Je 25 % der Daten liegen zwischen zwei benachbarten Kennzahlen. Eine lange Antenne heißt nicht „viele Daten“, sondern „weit gestreut“.' }, { title: 'Hinweis', text: 'Für Quartile gibt es verschiedene Definitionen – Taschenrechner und Bücher können leicht abweichen.' }]));
  },
};

/* ================= Kombinatorik ================= */
const combinatorics = {
  path: '/combinatorics', title: 'Kombinatorik', sym: 'n!', desc: 'Urnenmodell: mit/ohne Zurücklegen, mit/ohne Reihenfolge.', keys: 'permutation variation kombination binomialkoeffizient fakultät lotto',
  intro: 'Aus einer Urne mit n Kugeln wird k-mal gezogen. Wie viele Möglichkeiten gibt es? Das hängt davon ab, ob die <b>Reihenfolge</b> zählt und ob <b>zurückgelegt</b> wird.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'n', label: 'n (Kugeln in der Urne)', value: '5' }, { k: 'k', label: 'k (Anzahl Züge)', value: '3' }, { k: 'sel', type: 'seg', label: 'Auflisten für', options: [{ v: 'om', l: 'geordnet, mit Z.' }, { v: 'oo', l: 'geordnet, ohne Z.' }, { v: 'uo', l: 'ungeordnet, ohne Z.' }, { v: 'um', l: 'ungeordnet, mit Z.' }], value: 'uo' }], upd);
    const ex = h('div', { class: 'btnrow' }, [['Lotto 6 aus 49', 49, 6, 'uo'], ['PIN (4 Ziffern)', 10, 4, 'om'], ['Siegerpodest (10 Läufer)', 10, 3, 'oo'], ['Anordnungen von 5', 5, 5, 'oo']].map(([l, n, k, s]) => btn(l, () => { fm.set('n', String(n)); fm.set('k', String(k)); fm.set('sel', s); upd(); })));
    F.inp.body.append(ex);
    function upd() {
      const v = fm.get(); const n = Math.round(v.n), k = Math.round(v.k);
      if (!(n >= 1 && n <= 1000 && k >= 0 && k <= 1000)) { F.res.set(err('n und k: natürliche Zahlen bis 1000.')); return; }
      const big2 = x => { const s = x.toString(); return s.length > 15 ? `${s[0]},${s.slice(1, 5)}\\cdot 10^{${s.length - 1}}` : s.replace(/\B(?=(\d{3})+(?!\d))/g, '\\,'); };
      const om = BigInt(n) ** BigInt(k), oo = k <= n ? factBig(n) / factBig(n - k) : 0n, uo = nCkBig(n, k), um = nCkBig(n + k - 1, k);
      F.res.set(table(['', 'mit Zurücklegen', 'ohne Zurücklegen'], [
        ['<b>mit Reihenfolge</b>', tex(`n^k = ${n}^{${k}} = ${big2(om)}`), tex(k <= n ? `\\frac{n!}{(n-k)!} = ${big2(oo)}` : '0')],
        ['<b>ohne Reihenfolge</b>', tex(`\\binom{n+k-1}{k} = ${big2(um)}`), tex(`\\binom{n}{k} = ${big2(uo)}`)],
      ], 'grid'), k === n ? note(`Sonderfall k = n ohne Zurücklegen mit Reihenfolge: ${tex(`n! = ${n}! = ${big2(factBig(n))}`)} Anordnungen (Permutationen).`) : null,
        v.sel === 'uo' && n === 49 && k === 6 ? note(`Chance auf 6 Richtige: 1 : ${big2(uo).replace(/\\,/g, '.')} ≈ ${fmt(1 / Number(uo) * 100, 8)} %`) : null);
      F.steps.set(stepList([
        { t: '<b>Geordnet, mit Zurücklegen:</b> Für jeden der k Züge gibt es n Möglichkeiten', m: `${Array(Math.min(k, 6)).fill(n).join('\\cdot ')}${k > 6 ? '\\cdots' : ''} = ${n}^{${k}}` },
        { t: '<b>Geordnet, ohne Zurücklegen:</b> Die Auswahl wird mit jedem Zug um 1 kleiner', m: k <= n ? `${Array.from({ length: Math.min(k, 6) }, (_, i) => n - i).join('\\cdot ')}${k > 6 ? '\\cdots' : ''} = ${big2(oo)}` : '0' },
        { t: '<b>Ungeordnet, ohne Zurücklegen:</b> Jede Auswahl kommt in k! Reihenfolgen vor – also teilen', m: `\\binom{${n}}{${k}} = \\frac{${big2(oo)}}{${k}!} = ${big2(uo)}` },
      ]));
      // Auflisten
      const sym = i => String.fromCharCode(65 + i);
      const res = []; const lim = 120; const cur = [];
      const rec = (start) => {
        if (res.length >= lim) return;
        if (cur.length === k) { res.push([...cur]); return; }
        for (let i = 0; i < n; i++) {
          if (v.sel === 'oo' && cur.includes(i)) continue;
          if (v.sel === 'uo' && (cur.includes(i) || i < start)) continue;
          if (v.sel === 'um' && i < start) continue;
          cur.push(i); rec(v.sel === 'uo' ? i + 1 : i); cur.pop(); if (res.length >= lim) return;
        }
      };
      if (n <= 26 && k <= 8) rec(0);
      const total = { om, oo, uo, um }[v.sel];
      const g = svg(560, 150);
      for (let i = 0; i < Math.min(n, 12); i++) { const x = 70 + (i % 6) * 34, y = 52 + Math.floor(i / 6) * 34; g.append(circle(x, y, 14, { fill: alpha(PAL[i % PAL.length], 0.85) }), txt(x, y + 1, n <= 26 ? sym(i) : String(i + 1), { color: '#fff', size: 13 })); }
      g.append(path('M40,20 L40,110 Q40,130 60,130 L270,130 Q290,130 290,110 L290,20', { stroke: C.ink, sw: 2.5 }), txt(165, 145, `Urne mit ${n} Kugeln${n > 12 ? ' (Ausschnitt)' : ''}`, { size: 12, weight: 500 }));
      for (let j = 0; j < Math.min(k, 6); j++) g.append(rect(330 + j * 36, 50, 30, 30, { stroke: C.teal, sw: 2, rx: 6, dash: '4 3' }), txt(345 + j * 36, 92, `${j + 1}.`, { size: 11, weight: 500 }));
      g.append(txt(420, 30, `${k} Züge`, { size: 13, color: C.teal }));
      F.viz.set(wrapSvg(g), res.length ? h('div', null, h('p', { class: 'muted' }, `Alle Möglichkeiten (${res.length < lim ? res.length : `erste ${lim} von ${big2(total).replace(/\\,/g, '.')}`}):`), h('div', { class: 'enum' }, res.map(r => h('span', null, r.map(sym).join(v.sel[0] === 'u' ? '' : ''))))) : note('Für die Auflistung n ≤ 26 und k ≤ 8 wählen.'));
    }
    upd();
    F.info.set(theory([{ title: 'Fakultät', f: ['n!=1\\cdot 2\\cdot\\ldots\\cdot n,\\quad 0!=1'] }, { title: 'Binomialkoeffizient', f: ['\\binom{n}{k}=\\frac{n!}{k!\\,(n-k)!}'], text: '„n über k“: Anzahl der k-elementigen Teilmengen.' }, { title: 'Typische Beispiele', text: 'Zahlenschloss: geordnet mit Z. · Siegerehrung: geordnet ohne Z. · Lotto: ungeordnet ohne Z. · Eiskugeln mit Wiederholung: ungeordnet mit Z.' }]));
  },
};

/* ================= Histogramme ================= */
const histogram = {
  path: '/histogram', title: 'Histogramme', sym: '▇▅▂', desc: 'Klasseneinteilung, Häufigkeitstabelle und Histogramm.', keys: 'klassen häufigkeit dichte',
  intro: 'Bei vielen verschiedenen Werten fasst man sie zu <b>Klassen</b> zusammen. Im Histogramm entspricht die <b>Fläche</b> eines Balkens der Häufigkeit.',
  render(F) {
    const fm = form(F.inp.body, [{ k: 'd', label: 'Daten', type: 'area', rows: 4, value: '152 158 161 163 164 165 166 167 168 168 170 171 172 172 173 174 175 176 178 179 180 181 183 185 188 192' }, { k: 'start', label: 'erste Klasse beginnt bei', value: '150' }, { k: 'w', label: 'Klassenbreite', value: '5' }, { k: 'y', type: 'seg', label: 'y-Achse', options: [{ v: 'abs', l: 'absolut' }, { v: 'rel', l: 'relativ' }, { v: 'dens', l: 'Dichte' }], value: 'abs' }, { k: 'poly', label: 'Häufigkeitspolygon', type: 'check', value: false }], upd);
    const P = new Plot(F.viz.body, { height: 400, pan: true, ylabel: 'h' });
    function upd() {
      const v = fm.get(); const xs = parseList(v.d);
      if (xs.length < 2) { F.res.set(err('Mindestens zwei Werte.')); return; }
      const w = v.w, lo0 = v.start; if (!(w > 0) || Number.isNaN(lo0)) { F.res.set(err('Start und positive Klassenbreite angeben.')); return; }
      const mx = Math.max(...xs); if (Math.min(...xs) < lo0) { F.res.set(err('Einige Werte liegen unter dem Start der ersten Klasse.')); return; }
      const nC = Math.max(1, Math.floor((mx - lo0) / w) + 1); if (nC > 200) { F.res.set(err('Zu viele Klassen – Klassenbreite vergrößern.')); return; }
      const cnt = Array(nC).fill(0); xs.forEach(x => { cnt[Math.min(nC - 1, Math.floor((x - lo0) / w + 1e-12))]++; });
      const n = xs.length; const val = c => (v.y === 'abs' ? c : v.y === 'rel' ? c / n : c / n / w);
      const mean = cnt.reduce((s, c, i) => s + c * (lo0 + (i + 0.5) * w), 0) / n;
      F.res.set(table(['Klasse', 'absolut', 'relativ', 'Dichte'], cnt.map((c, i) => [`[${fmt(lo0 + i * w)}; ${fmt(lo0 + (i + 1) * w)}[`, String(c), fmt(c / n, 3), fmt(c / n / w, 4)])), kv([{ l: 'n', tex: String(n) }, { l: 'Mittelwert (Klassenmitten)', tex: fmtT(mean) }, { l: 'Mittelwert (exakt)', tex: fmtT(xs.reduce((a, b) => a + b, 0) / n) }]));
      F.steps.set(stepList([{ t: 'Klassen bilden: Intervalle gleicher Breite (linke Grenze gehört dazu, rechte nicht).' }, { t: 'Werte in jeder Klasse zählen (absolute Häufigkeit), durch n teilen (relative Häufigkeit).' }, { t: 'Dichte = relative Häufigkeit / Klassenbreite. Dann ist die Gesamtfläche aller Balken genau 1.' }]));
      const ys = cnt.map(val); const top = Math.max(...ys);
      P.o.ylabel = v.y === 'abs' ? 'h' : v.y === 'rel' ? 'r' : 'd';
      P.setView({ xmin: lo0 - w, xmax: lo0 + (nC + 1) * w, ymin: -top * 0.06, ymax: top * 1.2 });
      P.set([{ type: 'bars', data: cnt.map((c, i) => ({ x: lo0 + (i + 0.5) * w, h: val(c), w, color: alpha(C.teal, 0.6) })), stroke: C.teal, gap: 0 },
        v.poly ? { type: 'poly', pts: [[lo0 - w / 2, 0], ...cnt.map((c, i) => [lo0 + (i + 0.5) * w, val(c)]), [lo0 + (nC + 0.5) * w, 0]], closed: false, stroke: C.red, width: 2 } : null,
        { type: 'vline', x: mean, color: C.red, dash: true, label: `x̄ ≈ ${fmt(mean, 1)}` }]);
    }
    upd();
    F.info.set(theory([{ title: 'Histogramm vs. Säulendiagramm', text: 'Im Histogramm liegen die Balken lückenlos nebeneinander, weil die Klassen aneinandergrenzen. Bei ungleichen Klassenbreiten muss die Dichte verwendet werden.' }, { title: 'Klassenbreite wählen', text: 'Faustregel: etwa √n Klassen. Zu breite Klassen verwischen Details, zu schmale erzeugen Rauschen.' }]));
  },
};

export default [expected, binomial, normal, hypothesis, treeDiagram, conditional, boxplot, combinatorics, histogram];
