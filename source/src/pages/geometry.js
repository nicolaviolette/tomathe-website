import { h, tex, fmt, fmtT, form, kv, big, note, err, stepList, theory, C, alpha, round } from '../lib/ui.js';
import { svg, txt, rect, line, circle, path, poly as spoly, arrowDefs, wrapSvg } from '../lib/draw.js';
import { View3D, V } from '../lib/view3d.js';

const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const deg = x => `${fmtT(x, 2)}^\\circ`;

/* ================= Dreiecke ================= */
function solveTriangle(g) {
  // g: {a,b,c,al,be,ga} (NaN = unbekannt); Winkel in Grad
  const sides = ['a', 'b', 'c'], angs = ['al', 'be', 'ga'];
  const names = { a: 'a', b: 'b', c: 'c', al: '\\alpha', be: '\\beta', ga: '\\gamma' };
  const sols = [{ v: { ...g }, steps: [] }];
  const known = (v, k) => !Number.isNaN(v[k]);
  for (let iter = 0; iter < 12; iter++) {
    let changed = false;
    for (const S of [...sols]) {
      const v = S.v, st = S.steps;
      if (sides.every(k => known(v, k)) && angs.every(k => known(v, k))) continue;
      const ka = angs.filter(k => known(v, k));
      if (ka.length === 2) {
        const m = angs.find(k => !known(v, k)); v[m] = 180 - v[ka[0]] - v[ka[1]];
        st.push({ t: 'Winkelsumme im Dreieck: 180°', m: `${names[m]} = 180^\\circ - ${deg(v[ka[0]])} - ${deg(v[ka[1]])} = ${deg(v[m])}` });
        changed = true; continue;
      }
      if (sides.every(k => known(v, k)) && ka.length < 2) {
        const i = angs.findIndex(k => !known(v, k)); const [x, y, z] = [sides[i], sides[(i + 1) % 3], sides[(i + 2) % 3]];
        const cosv = (v[y] ** 2 + v[z] ** 2 - v[x] ** 2) / (2 * v[y] * v[z]);
        v[angs[i]] = Math.acos(Math.max(-1, Math.min(1, cosv))) * R2D;
        st.push({ t: 'Kosinussatz (nach dem Winkel umgestellt)', m: `\\cos ${names[angs[i]]} = \\frac{${y}^2+${z}^2-${x}^2}{2${y}${z}} = \\frac{${fmtT(v[y])}^2+${fmtT(v[z])}^2-${fmtT(v[x])}^2}{2\\cdot ${fmtT(v[y])}\\cdot ${fmtT(v[z])}} \\approx ${fmtT(cosv)} \\;\\Rightarrow\\; ${names[angs[i]]}\\approx ${deg(v[angs[i]])}` });
        changed = true; continue;
      }
      // SWS: zwei Seiten + eingeschlossener Winkel
      let done = false;
      for (let i = 0; i < 3 && !done; i++) {
        const x = sides[i], y = sides[(i + 1) % 3], z = sides[(i + 2) % 3];
        if (!known(v, x) && known(v, y) && known(v, z) && known(v, angs[i])) {
          v[x] = Math.sqrt(v[y] ** 2 + v[z] ** 2 - 2 * v[y] * v[z] * Math.cos(v[angs[i]] * D2R));
          st.push({ t: 'Kosinussatz', m: `${x}^2 = ${y}^2+${z}^2-2${y}${z}\\cos ${names[angs[i]]} \\;\\Rightarrow\\; ${x} = \\sqrt{${fmtT(v[y])}^2+${fmtT(v[z])}^2-2\\cdot ${fmtT(v[y])}\\cdot ${fmtT(v[z])}\\cdot\\cos ${deg(v[angs[i]])}} \\approx ${fmtT(v[x])}` });
          done = changed = true;
        }
      }
      if (done) continue;
      // Sinussatz: Paar (Seite, Gegenwinkel) bekannt
      const pi = [0, 1, 2].find(i => known(v, sides[i]) && known(v, angs[i]));
      if (pi !== undefined) {
        const ratio = v[sides[pi]] / Math.sin(v[angs[pi]] * D2R);
        for (let j = 0; j < 3 && !done; j++) {
          if (j === pi) continue;
          if (known(v, angs[j]) && !known(v, sides[j])) {
            v[sides[j]] = ratio * Math.sin(v[angs[j]] * D2R);
            st.push({ t: 'Sinussatz', m: `\\frac{${sides[j]}}{\\sin ${names[angs[j]]}} = \\frac{${sides[pi]}}{\\sin ${names[angs[pi]]}} \\;\\Rightarrow\\; ${sides[j]} = \\frac{${fmtT(v[sides[pi]])}\\cdot\\sin ${deg(v[angs[j]])}}{\\sin ${deg(v[angs[pi]])}} \\approx ${fmtT(v[sides[j]])}` });
            done = changed = true;
          } else if (known(v, sides[j]) && !known(v, angs[j])) {
            const sn = v[sides[j]] / ratio;
            if (sn > 1 + 1e-12) return { error: `Mit diesen Werten gibt es kein Dreieck: sin ${names[angs[j]].replace('\\', '')} wäre ${fmt(sn)} > 1.` };
            const w1 = Math.asin(Math.min(1, sn)) * R2D, w2 = 180 - w1;
            const stp = { t: 'Sinussatz', m: `\\sin ${names[angs[j]]} = \\frac{${fmtT(v[sides[j]])}\\cdot\\sin ${deg(v[angs[pi]])}}{${fmtT(v[sides[pi]])}} \\approx ${fmtT(sn)}` };
            const ok2 = Math.abs(w2 - w1) > 1e-9 && w2 + v[angs[pi]] < 180 - 1e-9;
            if (ok2) {
              const S2 = { v: { ...v, [angs[j]]: w2 }, steps: [...st, { ...stp, m: stp.m + ` \\;\\Rightarrow\\; ${names[angs[j]]}_2 = 180^\\circ - ${deg(w1)} = ${deg(w2)}` }], second: true };
              sols.push(S2);
            }
            v[angs[j]] = w1; st.push({ ...stp, m: stp.m + ` \\;\\Rightarrow\\; ${names[angs[j]]} \\approx ${deg(w1)}` });
            done = changed = true;
          }
        }
      }
    }
    if (!changed) break;
  }
  const out = sols.filter(S => sides.every(k => S.v[k] > 1e-12) && angs.every(k => S.v[k] > 1e-9 && S.v[k] < 180));
  if (!out.length) {
    if (sols.some(S => sides.some(k => Number.isNaN(S.v[k])) || angs.some(k => Number.isNaN(S.v[k])))) return { error: 'Die Angaben reichen nicht. Gib drei Größen an, darunter mindestens eine Seite.' };
    return { error: 'Mit diesen Werten gibt es kein Dreieck (Dreiecksungleichung oder Winkelsumme verletzt).' };
  }
  return { sols: out };
}
const triangle = {
  path: '/triangle', title: 'Dreiecke', sym: '△', desc: 'Dreiecksrechner: Sinussatz, Kosinussatz, Pythagoras, Fläche.', keys: 'pythagoras sinussatz kosinussatz trigonometrie',
  intro: 'Gib <b>drei</b> beliebige Größen ein (mindestens eine Seite). Alle anderen werden berechnet – die Zeichnung ist maßstabsgetreu.',
  render(F) {
    const fm = form(F.inp.body, [
      { type: 'heading', label: 'Seiten' },
      { k: 'a', label: 'a', tex: true, value: '5' }, { k: 'b', label: 'b', tex: true, value: '' }, { k: 'c', label: 'c', tex: true, value: '7' },
      { type: 'heading', label: 'Winkel in Grad' },
      { k: 'al', label: '\\alpha', tex: true, value: '' }, { k: 'be', label: '\\beta', tex: true, value: '40' }, { k: 'ga', label: '\\gamma', tex: true, value: '' },
      { type: 'heading', label: 'Zeichnung' },
      { k: 'hc', label: 'Höhen zeigen', type: 'check', value: false }, { k: 'inc', label: 'Inkreis', type: 'check', value: false }, { k: 'cc', label: 'Umkreis', type: 'check', value: false },
    ], upd);
    const presets = h('div', { class: 'btnrow' }, [
      ['3-4-5 (rechtwinklig)', { a: 3, b: 4, c: 5, al: '', be: '', ga: '' }], ['SWS', { a: 6, b: 4, c: '', al: '', be: '', ga: 50 }], ['WSW', { a: '', b: '', c: 8, al: 45, be: 60, ga: '' }], ['SsW (2 Lösungen)', { a: 6, b: 8, c: '', al: 40, be: '', ga: '' }],
    ].map(([l, p]) => h('button', { type: 'button', class: 'btn', onclick: () => { for (const k in p) fm.set(k, String(p[k]).replace('.', ',')); upd(); } }, l)));
    F.inp.body.append(presets);
    let which = 0;
    function upd() {
      const v = fm.get();
      const g = { a: v.a, b: v.b, c: v.c, al: v.al, be: v.be, ga: v.ga };
      const nk = Object.values(g).filter(x => !Number.isNaN(x)).length;
      const ns = ['a', 'b', 'c'].filter(k => !Number.isNaN(g[k])).length;
      if (Object.values(g).some(x => !Number.isNaN(x) && x <= 0)) { F.res.set(err('Alle Größen müssen positiv sein.')); return; }
      if (nk !== 3 || ns < 1) { F.res.set(note(nk > 3 ? 'Bitte <b>genau drei</b> Größen eingeben – sonst können sich die Angaben widersprechen.' : 'Gib drei Größen ein, darunter mindestens eine Seite.')); F.steps.hide(); return; }
      const R = solveTriangle(g);
      if (R.error) { F.res.set(err(R.error)); F.steps.hide(); F.viz.set(note('Keine Zeichnung möglich.')); return; }
      if (which >= R.sols.length) which = 0;
      const S = R.sols[which]; const t = S.v;
      const s2 = (t.a + t.b + t.c) / 2, A = 0.5 * t.a * t.b * Math.sin(t.ga * D2R);
      const ru = t.a / (2 * Math.sin(t.al * D2R)), ri = A / s2;
      const maxA = Math.max(t.al, t.be, t.ga);
      const kind = (Math.abs(maxA - 90) < 1e-6 ? 'rechtwinklig' : maxA > 90 ? 'stumpfwinklig' : 'spitzwinklig') + ', ' +
        (Math.abs(t.a - t.b) < 1e-9 && Math.abs(t.b - t.c) < 1e-9 ? 'gleichseitig' : (Math.abs(t.a - t.b) < 1e-9 || Math.abs(t.b - t.c) < 1e-9 || Math.abs(t.a - t.c) < 1e-9) ? 'gleichschenklig' : 'unregelmäßig');
      const out = [];
      if (R.sols.length > 1) {
        out.push(note('Achtung: Bei diesen Angaben (SsW) gibt es <b>zwei</b> Dreiecke.'));
        out.push(h('div', { class: 'seg' }, R.sols.map((_, i) => h('button', { type: 'button', class: i === which ? 'on' : '', onclick: () => { which = i; upd(); } }, `Lösung ${i + 1}`))));
      }
      out.push(kv([
        { l: 'Seiten', tex: `a=${fmtT(t.a)},\\; b=${fmtT(t.b)},\\; c=${fmtT(t.c)}`, hi: true },
        { l: 'Winkel', tex: `\\alpha=${deg(t.al)},\\; \\beta=${deg(t.be)},\\; \\gamma=${deg(t.ga)}`, hi: true },
        { l: 'Flächeninhalt', tex: `A \\approx ${fmtT(A)}` }, { l: 'Umfang', tex: `u = ${fmtT(2 * s2)}` },
        { l: 'Höhen', tex: `h_a=${fmtT(2 * A / t.a, 3)},\\; h_b=${fmtT(2 * A / t.b, 3)},\\; h_c=${fmtT(2 * A / t.c, 3)}` },
        { l: 'Inkreisradius', tex: `\\rho = ${fmtT(ri)}` }, { l: 'Umkreisradius', tex: `r = ${fmtT(ru)}` },
        { l: 'Art', v: kind },
      ]));
      F.res.set(...out);
      const st = [...S.steps, { t: 'Flächeninhalt aus zwei Seiten und dem eingeschlossenen Winkel', m: `A = \\tfrac12\\, a\\, b\\, \\sin\\gamma = \\tfrac12\\cdot ${fmtT(t.a)}\\cdot ${fmtT(t.b)}\\cdot\\sin ${deg(t.ga)} \\approx ${fmtT(A)}` }];
      if (Math.abs(maxA - 90) < 1e-6) { const hyp = t.ga === maxA ? 'c' : t.al === maxA ? 'a' : 'b'; const ks = ['a', 'b', 'c'].filter(k => k !== hyp); st.push({ t: 'Probe mit dem Satz des Pythagoras', m: `${ks[0]}^2 + ${ks[1]}^2 = ${fmtT(t[ks[0]] ** 2)} + ${fmtT(t[ks[1]] ** 2)} = ${fmtT(t[hyp] ** 2)} = ${hyp}^2` }); }
      F.steps.set(stepList(st));
      // Zeichnung: A=(0,0), B=(c,0), C
      const Cx = t.b * Math.cos(t.al * D2R), Cy = t.b * Math.sin(t.al * D2R);
      const pts = [[0, 0], [t.c, 0], [Cx, Cy]];
      let xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      const ccx = t.c / 2, ccy = (Cx * Cx + Cy * Cy - t.c * Cx) / (2 * Cy);
      if (v.cc) { xs.push(ccx - ru, ccx + ru); ys.push(ccy - ru, ccy + ru); }
      const minx = Math.min(...xs), maxx = Math.max(...xs), miny = Math.min(...ys), maxy = Math.max(...ys);
      const W = 560, H = 400, pad = 46; const sc = Math.min((W - 2 * pad) / (maxx - minx), (H - 2 * pad) / (maxy - miny));
      const X = x => pad + (x - minx) * sc + ((W - 2 * pad) - (maxx - minx) * sc) / 2, Y = y => H - pad - (y - miny) * sc;
      const P = pts.map(([x, y]) => [X(x), Y(y)]);
      const gS = svg(W, H, arrowDefs());
      if (v.cc) gS.append(circle(X(ccx), Y(ccy), ru * sc, { stroke: C.purple, sw: 1.5, dash: '6 4' }), circle(X(ccx), Y(ccy), 3, { fill: C.purple }));
      if (v.inc) { const ix = (t.a * 0 + t.b * t.c + t.c * Cx) / (2 * s2), iy = (t.c * Cy) / (2 * s2); gS.append(circle(X(ix), Y(iy), ri * sc, { stroke: C.teal, sw: 1.5, dash: '6 4' }), circle(X(ix), Y(iy), 3, { fill: C.teal })); }
      gS.append(spoly(P, { fill: alpha(C.amber, 0.14), stroke: C.ink, sw: 2.2 }));
      // Winkelbögen
      const arc = (i, val, name, col) => {
        const p = P[i], q = P[(i + 1) % 3], r = P[(i + 2) % 3];
        const a1 = Math.atan2(q[1] - p[1], q[0] - p[0]), a2 = Math.atan2(r[1] - p[1], r[0] - p[0]); const rr = 30;
        if (Math.abs(val - 90) < 1e-6) { const u = [Math.cos(a1), Math.sin(a1)], w = [Math.cos(a2), Math.sin(a2)]; const k = 16; gS.append(path(`M${p[0] + u[0] * k},${p[1] + u[1] * k} L${p[0] + (u[0] + w[0]) * k},${p[1] + (u[1] + w[1]) * k} L${p[0] + w[0] * k},${p[1] + w[1] * k}`, { stroke: col, sw: 1.8 }), circle(p[0] + (u[0] + w[0]) * k * 0.5, p[1] + (u[1] + w[1]) * k * 0.5, 2, { fill: col })); }
        else {
          let d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
          gS.append(path(`M${p[0] + rr * Math.cos(a1)},${p[1] + rr * Math.sin(a1)} A${rr},${rr} 0 0 ${d > 0 ? 1 : 0} ${p[0] + rr * Math.cos(a1 + d)},${p[1] + rr * Math.sin(a1 + d)} L${p[0]},${p[1]} Z`, { fill: alpha(col, 0.18), stroke: col, sw: 1.5 }));
        }
        let bis = Math.atan2(Math.sin(a1) + Math.sin(a2), Math.cos(a1) + Math.cos(a2));
        gS.append(txt(p[0] + 52 * Math.cos(bis), p[1] + 52 * Math.sin(bis), `${name} ${fmt(val, 1)}°`, { size: 13, color: col }));
      };
      arc(0, t.al, 'α', C.red); arc(1, t.be, 'β', C.blue); arc(2, t.ga, 'γ', C.green);
      if (v.hc) {
        const foot = (pi, qi, ri) => { const p = pts[pi], q = pts[qi], r = pts[ri]; const d = [r[0] - q[0], r[1] - q[1]]; const tt = ((p[0] - q[0]) * d[0] + (p[1] - q[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2); return [q[0] + tt * d[0], q[1] + tt * d[1], tt]; };
        [[2, 0, 1, 'h_c'], [0, 1, 2, 'h_a'], [1, 2, 0, 'h_b']].forEach(([pi, qi, ri, nm]) => {
          const f = foot(pi, qi, ri);
          if (f[2] < 0 || f[2] > 1) { const end = f[2] < 0 ? pts[qi] : pts[ri]; gS.append(line(X(end[0]), Y(end[1]), X(f[0]), Y(f[1]), { color: C.gray, sw: 1, dash: '3 3' })); }
          gS.append(line(X(pts[pi][0]), Y(pts[pi][1]), X(f[0]), Y(f[1]), { color: C.purple, sw: 1.5, dash: '5 4' }), txt((X(pts[pi][0]) + X(f[0])) / 2 + 12, (Y(pts[pi][1]) + Y(f[1])) / 2, nm.replace('_', ''), { size: 12, color: C.purple }));
        });
      }
      const lab = (i, j, name, val) => { const m = [(P[i][0] + P[j][0]) / 2, (P[i][1] + P[j][1]) / 2]; const cx = (P[0][0] + P[1][0] + P[2][0]) / 3, cy = (P[0][1] + P[1][1] + P[2][1]) / 3; const d = Math.hypot(m[0] - cx, m[1] - cy) || 1; gS.append(txt(m[0] + (m[0] - cx) / d * 22, m[1] + (m[1] - cy) / d * 22, `${name} = ${fmt(val, 2)}`, { size: 14, italic: false })); };
      lab(1, 2, 'a', t.a); lab(0, 2, 'b', t.b); lab(0, 1, 'c', t.c);
      ['A', 'B', 'C'].forEach((n, i) => { const cx = (P[0][0] + P[1][0] + P[2][0]) / 3, cy = (P[0][1] + P[1][1] + P[2][1]) / 3; const d = Math.hypot(P[i][0] - cx, P[i][1] - cy) || 1; gS.append(circle(P[i][0], P[i][1], 4, { fill: C.ink }), txt(P[i][0] + (P[i][0] - cx) / d * 18, P[i][1] + (P[i][1] - cy) / d * 18, n, { size: 17, weight: 800 })); });
      F.viz.set(wrapSvg(gS), h('p', { class: 'muted' }, 'Maßstabsgetreue Zeichnung. Die Seite a liegt gegenüber von A, b gegenüber von B, c gegenüber von C.'));
      F.info.set(theory([
        { title: 'Sinussatz', f: ['\\frac{a}{\\sin\\alpha}=\\frac{b}{\\sin\\beta}=\\frac{c}{\\sin\\gamma}=2r'], text: 'Für Seite + Gegenwinkel und eine weitere Größe.' },
        { title: 'Kosinussatz', f: ['c^2=a^2+b^2-2ab\\cos\\gamma'], text: 'Für drei Seiten (SSS) oder zwei Seiten und den eingeschlossenen Winkel (SWS). Mit γ = 90° wird daraus Pythagoras.' },
        { title: 'Rechtwinkliges Dreieck', f: ['a^2+b^2=c^2', '\\sin\\alpha=\\frac{a}{c},\\;\\cos\\alpha=\\frac{b}{c},\\;\\tan\\alpha=\\frac{a}{b}'], text: 'Gilt für γ = 90° (c ist die Hypotenuse).' },
        { title: 'Fläche', f: ['A=\\tfrac12\\, g\\cdot h=\\tfrac12\\, ab\\sin\\gamma', 'A=\\sqrt{s(s-a)(s-b)(s-c)},\\;s=\\tfrac{a+b+c}{2}'] },
      ]));
    }
    upd();
  },
};

/* ================= Figuren und Körper ================= */
const π = Math.PI;
function boxFaces(w, d, hh, ox = 0, oy = 0, oz = 0) {
  const p = (x, y, z) => [ox + x, oy + y, oz + z];
  const c = [p(0, 0, 0), p(w, 0, 0), p(w, d, 0), p(0, d, 0), p(0, 0, hh), p(w, 0, hh), p(w, d, hh), p(0, d, hh)];
  return [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].map(f => f.map(i => c[i]));
}
function revFaces(prof, n = 40) { // Rotationskörper um z-Achse: prof [[r,z],...]
  const faces = [];
  for (let i = 0; i < n; i++) {
    const t0 = i / n * 2 * π, t1 = (i + 1) / n * 2 * π;
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, z0] = prof[j], [r1, z1] = prof[j + 1];
      faces.push([[r0 * Math.cos(t0), r0 * Math.sin(t0), z0], [r0 * Math.cos(t1), r0 * Math.sin(t1), z0], [r1 * Math.cos(t1), r1 * Math.sin(t1), z1], [r1 * Math.cos(t0), r1 * Math.sin(t0), z1]]);
    }
  }
  return faces;
}
const SHAPES = {
  // 2D
  quadrat: { n: 'Quadrat', d: 2, p: [['a', 'Seite a', 4]], c: ({ a }) => [['A', 'A=a^2', a * a], ['u', 'u=4a', 4 * a], ['d', 'd=a\\sqrt2', a * Math.SQRT2]], draw: ({ a }) => ({ poly: [[0, 0], [a, 0], [a, a], [0, a]], labels: [[a / 2, 0, 'a', 'b'], [a, a / 2, 'a', 'r']] }) },
  rechteck: { n: 'Rechteck', d: 2, p: [['a', 'Länge a', 6], ['b', 'Breite b', 3.5]], c: ({ a, b }) => [['A', 'A=a\\cdot b', a * b], ['u', 'u=2a+2b', 2 * a + 2 * b], ['d', 'd=\\sqrt{a^2+b^2}', Math.hypot(a, b)]], draw: ({ a, b }) => ({ poly: [[0, 0], [a, 0], [a, b], [0, b]], labels: [[a / 2, 0, 'a', 'b'], [a, b / 2, 'b', 'r']], diag: [[0, 0], [a, b]] }) },
  dreieck: { n: 'Dreieck (g, h)', d: 2, p: [['g', 'Grundseite g', 6], ['h', 'Höhe h', 4], ['s', 'Lage der Spitze (0…1)', 0.35]], c: ({ g, h: hh, s }) => { const p = Math.hypot(s * g, hh) + Math.hypot((1 - s) * g, hh) + g; return [['A', 'A=\\tfrac12\\, g\\cdot h', g * hh / 2], ['u', 'u=a+b+c', p]]; }, draw: ({ g, h: hh, s }) => ({ poly: [[0, 0], [g, 0], [s * g, hh]], labels: [[g / 2, 0, 'g', 'b']], height: [[s * g, hh], [s * g, 0], 'h'] }) },
  parallelogramm: { n: 'Parallelogramm', d: 2, p: [['a', 'Grundseite a', 6], ['h', 'Höhe h', 3], ['v', 'Versatz', 2]], c: ({ a, h: hh, v }) => [['A', 'A=a\\cdot h_a', a * hh], ['u', 'u=2a+2b', 2 * a + 2 * Math.hypot(v, hh)]], draw: ({ a, h: hh, v }) => ({ poly: [[0, 0], [a, 0], [a + v, hh], [v, hh]], labels: [[a / 2, 0, 'a', 'b']], height: [[v, hh], [v, 0], 'h'] }) },
  trapez: { n: 'Trapez', d: 2, p: [['a', 'Grundseite a', 7], ['c', 'Gegenseite c', 4], ['h', 'Höhe h', 3]], c: ({ a, c, h: hh }) => { const o = (a - c) / 2; return [['A', 'A=\\frac{a+c}{2}\\cdot h', (a + c) / 2 * hh], ['u', 'u=a+b+c+d', a + c + 2 * Math.hypot(o, hh)], ['m', 'm=\\frac{a+c}{2}', (a + c) / 2]]; }, draw: ({ a, c, h: hh }) => { const o = (a - c) / 2; return { poly: [[0, 0], [a, 0], [o + c, hh], [o, hh]], labels: [[a / 2, 0, 'a', 'b'], [o + c / 2, hh, 'c', 't']], height: [[o, hh], [o, 0], 'h'] }; } },
  raute: { n: 'Raute', d: 2, p: [['e', 'Diagonale e', 6], ['f', 'Diagonale f', 4]], c: ({ e, f }) => [['A', 'A=\\frac{e\\cdot f}{2}', e * f / 2], ['u', 'u=4a,\\; a=\\sqrt{(e/2)^2+(f/2)^2}', 4 * Math.hypot(e / 2, f / 2)]], draw: ({ e, f }) => ({ poly: [[0, f / 2], [e / 2, 0], [e, f / 2], [e / 2, f]], diag: [[0, f / 2], [e, f / 2]], diag2: [[e / 2, 0], [e / 2, f]], labels: [[e * 0.3, f / 2, 'e', 't'], [e / 2, f * 0.7, 'f', 'r']] }) },
  drachen: { n: 'Drachenviereck', d: 2, p: [['e', 'Diagonale e', 6], ['f', 'Diagonale f', 4.5], ['k', 'Teilung von e (0…1)', 0.3]], c: ({ e, f, k }) => [['A', 'A=\\frac{e\\cdot f}{2}', e * f / 2], ['u', 'u=2a+2b', 2 * Math.hypot(k * e, f / 2) + 2 * Math.hypot((1 - k) * e, f / 2)]], draw: ({ e, f, k }) => ({ poly: [[0, f / 2], [k * e, 0], [e, f / 2], [k * e, f]], diag: [[0, f / 2], [e, f / 2]], diag2: [[k * e, 0], [k * e, f]], labels: [[e * 0.6, f / 2, 'e', 't'], [k * e, f * 0.75, 'f', 'r']] }) },
  kreis: { n: 'Kreis', d: 2, p: [['r', 'Radius r', 3]], c: ({ r }) => [['A', 'A=\\pi r^2', π * r * r], ['u', 'u=2\\pi r', 2 * π * r], ['d', 'd=2r', 2 * r]], draw: ({ r }) => ({ circle: [r, r, r], radius: true }) },
  sektor: { n: 'Kreisausschnitt', d: 2, p: [['r', 'Radius r', 4], ['al', 'Winkel α (Grad)', 70]], c: ({ r, al }) => [['A', 'A=\\pi r^2\\cdot\\frac{\\alpha}{360^\\circ}', π * r * r * al / 360], ['b', 'b=2\\pi r\\cdot\\frac{\\alpha}{360^\\circ}', 2 * π * r * al / 360], ['u', 'u=2r+b', 2 * r + 2 * π * r * al / 360]], draw: ({ r, al }) => ({ sector: [r, al] }) },
  ring: { n: 'Kreisring', d: 2, p: [['R', 'Außenradius R', 4], ['r', 'Innenradius r', 2.5]], c: ({ R, r }) => [['A', 'A=\\pi(R^2-r^2)', π * (R * R - r * r)], ['u', 'u=2\\pi(R+r)', 2 * π * (R + r)]], draw: ({ R, r }) => ({ ring: [R, r] }) },
  // 3D
  wuerfel: { n: 'Würfel', d: 3, p: [['a', 'Kante a', 3]], c: ({ a }) => [['V', 'V=a^3', a ** 3], ['O', 'O=6a^2', 6 * a * a], ['d', 'd=a\\sqrt3', a * Math.sqrt(3)]], mesh: ({ a }) => boxFaces(a, a, a, -a / 2, -a / 2, 0) },
  quader: { n: 'Quader', d: 3, p: [['a', 'Länge a', 4], ['b', 'Breite b', 2.5], ['c', 'Höhe c', 2]], c: ({ a, b, c }) => [['V', 'V=a\\cdot b\\cdot c', a * b * c], ['O', 'O=2(ab+ac+bc)', 2 * (a * b + a * c + b * c)], ['d', 'd=\\sqrt{a^2+b^2+c^2}', Math.hypot(a, b, c)]], mesh: ({ a, b, c }) => boxFaces(a, b, c, -a / 2, -b / 2, 0) },
  prisma: { n: 'Dreiecksprisma', d: 3, p: [['g', 'Grundseite g', 3], ['hg', 'Höhe des Dreiecks', 2.5], ['h', 'Prismenhöhe h', 4]], c: ({ g, hg, h: hh }) => { const s = Math.hypot(g / 2, hg); return [['G', 'G=\\tfrac12\\, g\\cdot h_g', g * hg / 2], ['V', 'V=G\\cdot h', g * hg / 2 * hh], ['O', 'O=2G+u\\cdot h', g * hg + (g + 2 * s) * hh]]; }, mesh: ({ g, hg, h: hh }) => { const A = [-g / 2, -hg / 3, 0], B = [g / 2, -hg / 3, 0], Cc = [0, 2 * hg / 3, 0], up = p => [p[0], p[1], hh]; return [[A, B, Cc], [up(A), up(B), up(Cc)], [A, B, up(B), up(A)], [B, Cc, up(Cc), up(B)], [Cc, A, up(A), up(Cc)]]; } },
  pyramide: { n: 'Quadratische Pyramide', d: 3, p: [['a', 'Grundkante a', 4], ['h', 'Höhe h', 4]], c: ({ a, h: hh }) => { const hs = Math.hypot(hh, a / 2); return [['V', 'V=\\tfrac13\\, a^2 h', a * a * hh / 3], ['h_s', 'h_s=\\sqrt{h^2+(a/2)^2}', hs], ['O', 'O=a^2+2a\\,h_s', a * a + 2 * a * hs]]; }, mesh: ({ a, h: hh }) => { const s = a / 2, T = [0, 0, hh], c = [[-s, -s, 0], [s, -s, 0], [s, s, 0], [-s, s, 0]]; return [c, ...c.map((p, i) => [p, c[(i + 1) % 4], T])]; } },
  zylinder: { n: 'Zylinder', d: 3, p: [['r', 'Radius r', 2], ['h', 'Höhe h', 4]], c: ({ r, h: hh }) => [['V', 'V=\\pi r^2 h', π * r * r * hh], ['M', 'M=2\\pi r h', 2 * π * r * hh], ['O', 'O=2\\pi r^2+2\\pi r h', 2 * π * r * r + 2 * π * r * hh]], mesh: ({ r, h: hh }) => revFaces([[0, 0], [r, 0], [r, hh], [0, hh]]) },
  kegel: { n: 'Kegel', d: 3, p: [['r', 'Radius r', 2.5], ['h', 'Höhe h', 4]], c: ({ r, h: hh }) => { const s = Math.hypot(r, hh); return [['V', 'V=\\tfrac13\\pi r^2 h', π * r * r * hh / 3], ['s', 's=\\sqrt{r^2+h^2}', s], ['M', 'M=\\pi r s', π * r * s], ['O', 'O=\\pi r^2+\\pi r s', π * r * r + π * r * s]]; }, mesh: ({ r, h: hh }) => revFaces([[0, 0], [r, 0], [0.0001, hh]]) },
  kugel: { n: 'Kugel', d: 3, p: [['r', 'Radius r', 3]], c: ({ r }) => [['V', 'V=\\tfrac43\\pi r^3', 4 / 3 * π * r ** 3], ['O', 'O=4\\pi r^2', 4 * π * r * r]], mesh: ({ r }) => revFaces(Array.from({ length: 17 }, (_, i) => { const t = -π / 2 + i / 16 * π; return [r * Math.cos(t), r * Math.sin(t) + r]; }), 32) },
};
const figures = {
  path: '/figures', title: 'Figuren und Körper', sym: '⬡', desc: 'Fläche, Umfang, Volumen und Oberfläche – mit drehbaren 3D-Körpern.', keys: 'würfel quader zylinder kegel kugel pyramide kreis trapez volumen oberfläche',
  intro: 'Wähle eine Figur oder einen Körper und gib die Maße ein. Körper kannst du mit der Maus drehen.',
  render(F) {
    const opts = Object.entries(SHAPES).map(([k, s]) => ({ v: k, l: (s.d === 2 ? '▭ ' : '▣ ') + s.n }));
    const sel = form(F.inp.body, [{ k: 'shape', label: 'Figur / Körper', type: 'select', options: opts, value: 'zylinder' }], () => build());
    const paramBox = h('div'); F.inp.body.append(paramBox);
    const vizBox = h('div'); F.viz.body.append(vizBox);
    let fm, view3 = null, cur;
    function build() {
      cur = SHAPES[sel.get().shape]; paramBox.innerHTML = '';
      fm = form(paramBox, cur.p.map(([k, l, v]) => ({ k, label: l, value: String(v).replace('.', ',') })), upd);
      vizBox.innerHTML = ''; view3 = null;
      if (cur.d === 3) view3 = new View3D(vizBox, { height: 420, grid: true, az: 0.5, el: 0.35 });
      upd();
    }
    function upd() {
      const p = fm.get();
      if (Object.values(p).some(x => Number.isNaN(x) || x <= 0) && cur.n !== 'Dreieck (g, h)') { F.res.set(err('Alle Maße müssen positive Zahlen sein.')); return; }
      if (cur === SHAPES.ring && p.r >= p.R) { F.res.set(err('Der Innenradius muss kleiner als der Außenradius sein.')); return; }
      if (cur === SHAPES.sektor && p.al > 360) { F.res.set(err('Der Winkel darf höchstens 360° sein.')); return; }
      const res = cur.c(p);
      F.res.set(kv(res.map(([n, f, v], i) => ({ l: { A: 'Flächeninhalt', u: 'Umfang', d: 'Diagonale', V: 'Volumen', O: 'Oberfläche', M: 'Mantelfläche', G: 'Grundfläche', s: 'Mantellinie', h_s: 'Höhe der Seitenfläche', b: 'Bogenlänge', m: 'Mittellinie' }[n] || n, tex: `${f} \\approx ${fmtT(v)}`, hi: i === 0 }))));
      F.steps.set(stepList(res.map(([n, f, v]) => {
        let ins = f.split('=').pop();
        for (const [k] of cur.p) ins = ins.replace(new RegExp(`(?<![a-zA-Z\\\\_])${k}(?![a-zA-Z_])`, 'g'), `\u0001${fmtT(p[k])}\u0002`);
        ins = ins.replace(/\u0002\s*(\\,)?\s*\u0001/g, '\u0002\\cdot\u0001').replace(/(\d|\}|\\pi|\))\s*(\\,)?\s*\u0001/g, '$1\\cdot\u0001').replace(/\u0002\s*(\(|\\pi|\\sqrt)/g, '\u0002\\cdot $1').replace(/\u0001/g, '{').replace(/\u0002/g, '}');
        return { m: `${f} = ${ins} \\approx ${fmtT(v)}` };
      })));
      if (cur.d === 3) {
        const faces = cur.mesh(p); let ext = 0; faces.flat().forEach(q => { ext = Math.max(ext, Math.abs(q[0]), Math.abs(q[1]), Math.abs(q[2])); });
        view3.set([{ type: 'mesh', faces, color: '#e0a23a', alpha: 0.9, edges: faces.length < 40 }], Math.max(3, Math.ceil(ext * 1.15)));
      } else draw2d(p);
      F.info.set(theory([
        { title: 'Prismen und Zylinder', f: ['V = G\\cdot h'], text: 'Grundfläche mal Höhe – egal ob Quader, Prisma oder Zylinder.' },
        { title: 'Spitze Körper', f: ['V=\\tfrac13\\, G\\cdot h'], text: 'Pyramide und Kegel haben ein Drittel des Volumens des passenden Prismas bzw. Zylinders.' },
        { title: 'Kreis', f: ['A=\\pi r^2', 'u=2\\pi r'], text: 'π ≈ 3,14159 ist das Verhältnis von Umfang zu Durchmesser.' },
      ]));
    }
    function draw2d(p) {
      const d = cur.draw(p); const W = 560, H = 380, pad = 50;
      let pts = d.poly || [];
      if (d.circle) pts = [[0, 0], [2 * d.circle[2], 2 * d.circle[2]]];
      if (d.ring) pts = [[-d.ring[0], -d.ring[0]], [d.ring[0], d.ring[0]]];
      if (d.sector) { const [r, al] = d.sector; pts = [[0, 0]]; for (let i = 0; i <= 24; i++) { const t = i / 24 * al * D2R; pts.push([r * Math.cos(t), r * Math.sin(t)]); } }
      const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
      if (d.sector) { xs.push(-0.2 * d.sector[0], d.sector[0]); ys.push(-0.2 * d.sector[0]); }
      const minx = Math.min(...xs), maxx = Math.max(...xs), miny = Math.min(...ys), maxy = Math.max(...ys);
      const sc = Math.min((W - 2 * pad) / (maxx - minx || 1), (H - 2 * pad) / (maxy - miny || 1));
      const ox = (W - (maxx - minx) * sc) / 2, oy = (H - (maxy - miny) * sc) / 2;
      const X = x => ox + (x - minx) * sc, Y = y => H - oy - (y - miny) * sc;
      const g = svg(W, H, arrowDefs());
      const fill = alpha(C.amber, 0.25);
      if (d.poly) g.append(spoly(d.poly.map(q => [X(q[0]), Y(q[1])]), { fill, stroke: C.amber, sw: 2.5 }));
      if (d.circle) { const [cx, cy, r] = d.circle; g.append(circle(X(cx), Y(cy), r * sc, { fill, stroke: C.amber, sw: 2.5 }), line(X(cx), Y(cy), X(cx + r), Y(cy), { color: C.red }), circle(X(cx), Y(cy), 3.5, { fill: C.ink }), txt(X(cx + r / 2), Y(cy) - 12, `r = ${fmt(r)}`, { color: C.red })); }
      if (d.ring) { const [R, r] = d.ring; g.append(path(`M${X(-R)},${Y(0)} a${R * sc},${R * sc} 0 1,0 ${2 * R * sc},0 a${R * sc},${R * sc} 0 1,0 ${-2 * R * sc},0 M${X(-r)},${Y(0)} a${r * sc},${r * sc} 0 1,1 ${2 * r * sc},0 a${r * sc},${r * sc} 0 1,1 ${-2 * r * sc},0`, { fill, stroke: C.amber, sw: 2.5 })); g.setAttribute('fill-rule', 'evenodd'); g.append(line(X(0), Y(0), X(R * 0.7071), Y(R * 0.7071), { color: C.red }), txt(X(R * 0.45), Y(R * 0.6) - 8, `R`, { color: C.red }), line(X(0), Y(0), X(-r), Y(0), { color: C.blue }), txt(X(-r / 2), Y(0) - 12, 'r', { color: C.blue })); }
      if (d.sector) { const [r, al] = d.sector; const a = al * D2R; g.append(path(`M${X(0)},${Y(0)} L${X(r)},${Y(0)} A${r * sc},${r * sc} 0 ${al > 180 ? 1 : 0} 0 ${X(r * Math.cos(a))},${Y(r * Math.sin(a))} Z`, { fill, stroke: C.amber, sw: 2.5 }), txt(X(r / 2), Y(0) + 16, 'r', { color: C.red }), path(`M${X(0.25 * r)},${Y(0)} A${0.25 * r * sc},${0.25 * r * sc} 0 ${al > 180 ? 1 : 0} 0 ${X(0.25 * r * Math.cos(a))},${Y(0.25 * r * Math.sin(a))}`, { stroke: C.blue, sw: 1.5 }), txt(X(0.38 * r * Math.cos(a / 2)), Y(0.38 * r * Math.sin(a / 2)), `${fmt(al)}°`, { color: C.blue, size: 13 })); }
      if (d.diag) g.append(line(X(d.diag[0][0]), Y(d.diag[0][1]), X(d.diag[1][0]), Y(d.diag[1][1]), { color: C.purple, sw: 1.5, dash: '6 4' }));
      if (d.diag2) g.append(line(X(d.diag2[0][0]), Y(d.diag2[0][1]), X(d.diag2[1][0]), Y(d.diag2[1][1]), { color: C.purple, sw: 1.5, dash: '6 4' }));
      if (d.height) { const [a, b, nm] = d.height; g.append(line(X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), { color: C.red, sw: 2, dash: '6 4' }), path(`M${X(b[0]) + 10},${Y(b[1])} v-10 h-10`, { stroke: C.red, sw: 1.5 }), txt(X(a[0]) + 14, (Y(a[1]) + Y(b[1])) / 2, nm, { color: C.red, italic: true })); }
      for (const [x, y, n, pos] of d.labels || []) {
        const dx = pos === 'r' ? 16 : 0, dy = pos === 'b' ? 18 : pos === 't' ? -14 : 0;
        g.append(txt(X(x) + dx, Y(y) + dy, `${n} = ${fmt(p[n] ?? (n === 'a' ? p.a : p[n]))}`, { anchor: pos === 'r' ? 'start' : 'middle', size: 14 }));
      }
      vizBox.innerHTML = ''; vizBox.append(wrapSvg(g));
    }
    build();
  },
};

/* ================= Strahlensatz ================= */
const interceptTheorem = {
  path: '/intercept-theorem', title: 'Strahlensatz', sym: '∠∥', desc: 'Fehlende Streckenlängen mit den Strahlensätzen.', keys: 'ähnlichkeit zentrische streckung',
  intro: 'Zwei Strahlen mit gemeinsamem Startpunkt S werden von zwei <b>parallelen</b> Geraden geschnitten. Trage die bekannten Längen ein und lasse gesuchte Felder leer.',
  render(F) {
    const fm = form(F.inp.body, [
      { k: 'sa', label: 'SA', value: '3' }, { k: 'sa2', label: 'SA′', value: '5' },
      { k: 'sb', label: 'SB', value: '2,4' }, { k: 'sb2', label: 'SB′', value: '' },
      { k: 'ab', label: 'AB', value: '2' }, { k: 'ab2', label: 'A′B′', value: '' },
    ], upd);
    function upd() {
      const v = fm.get(); const k = ['sa', 'sa2', 'sb', 'sb2', 'ab', 'ab2'];
      const pairs = [['sa', 'sa2'], ['sb', 'sb2'], ['ab', 'ab2']];
      const kn = x => !Number.isNaN(v[x]) && v[x] > 0;
      const full = pairs.find(([a, b]) => kn(a) && kn(b));
      if (!full) { F.res.set(note('Mindestens ein Paar (z. B. SA und SA′) muss vollständig bekannt sein.')); F.steps.hide(); return; }
      if (k.some(x => !Number.isNaN(v[x]) && v[x] <= 0)) { F.res.set(err('Längen müssen positiv sein.')); return; }
      const ratio = v[full[1]] / v[full[0]];
      const r = { ...v }; const st = [];
      const L = { sa: '\\overline{SA}', sa2: "\\overline{SA'}", sb: '\\overline{SB}', sb2: "\\overline{SB'}", ab: '\\overline{AB}', ab2: "\\overline{A'B'}" };
      st.push({ t: 'Streckfaktor aus dem vollständigen Paar', m: `k = \\frac{${L[full[1]]}}{${L[full[0]]}} = \\frac{${fmtT(v[full[1]])}}{${fmtT(v[full[0]])}} ${approxEq(ratio)} ${fmtT(ratio)}` });
      for (const [a, b] of pairs) {
        if (kn(a) && !kn(b)) { r[b] = v[a] * ratio; st.push({ t: pairs.indexOf([a, b]) === 2 || a === 'ab' ? '2. Strahlensatz' : '1. Strahlensatz', m: `\\frac{${L[b]}}{${L[a]}} = k \\;\\Rightarrow\\; ${L[b]} = ${fmtT(v[a])}\\cdot ${fmtT(ratio)} ${approxEq(r[b])} ${fmtT(r[b])}` }); }
        else if (!kn(a) && kn(b)) { r[a] = v[b] / ratio; st.push({ t: a === 'ab' ? '2. Strahlensatz' : '1. Strahlensatz', m: `\\frac{${L[b]}}{${L[a]}} = k \\;\\Rightarrow\\; ${L[a]} = \\frac{${fmtT(v[b])}}{${fmtT(ratio)}} ${approxEq(r[a])} ${fmtT(r[a])}` }); }
        else if (kn(a) && kn(b) && Math.abs(v[b] / v[a] - ratio) > 1e-6) st.push({ t: `<span style="color:${C.red}">Achtung: ${a.toUpperCase()}-Paar passt nicht zum Faktor k – sind die Geraden wirklich parallel?</span>` });
      }
      const missing = k.filter(x => Number.isNaN(r[x]));
      F.res.set(kv([
        { l: 'Streckfaktor', tex: `k = ${fmtT(ratio)}`, hi: true },
        ...k.map(x => ({ l: L[x].replace('\\overline{', '').replace('}', ''), tex: Number.isNaN(r[x]) ? '\\text{unbekannt}' : `${L[x]} = ${fmtT(r[x])}${!kn(x) ? '\\;\\checkmark' : ''}` })),
        !Number.isNaN(r.sa) && !Number.isNaN(r.sa2) ? { l: "AA′", tex: `\\overline{AA'} = ${fmtT(r.sa2 - r.sa)}` } : null,
        !Number.isNaN(r.sb) && !Number.isNaN(r.sb2) ? { l: "BB′", tex: `\\overline{BB'} = ${fmtT(r.sb2 - r.sb)}` } : null,
      ]), missing.length ? note('Für die übrigen Strecken fehlen Angaben auf diesem Strahl.') : null);
      F.steps.set(stepList(st));
      // Zeichnung
      const sa = r.sa || 3, sb = r.sb || sa * 0.85, ab = r.ab;
      let ang = 32 * D2R;
      if (!Number.isNaN(ab)) { const c = (sa * sa + sb * sb - ab * ab) / (2 * sa * sb); if (c > -1 && c < 1) ang = Math.acos(c); }
      const kk = ratio; const W = 560, H = 340;
      const A = [sa, 0], B = [sb * Math.cos(ang), sb * Math.sin(ang)], A2 = [sa * kk, 0], B2 = [B[0] * kk, B[1] * kk];
      const maxX = Math.max(A2[0], B2[0], A[0]) * 1.12, maxY = Math.max(B2[1], 0.1) * 1.2, minY = Math.min(0, B2[1]);
      const sc = Math.min((W - 80) / maxX, (H - 80) / (maxY - minY));
      const X = x => 40 + x * sc, Y = y => H - 45 - (y - minY) * sc;
      const g = svg(W, H, arrowDefs());
      g.append(line(X(0), Y(0), X(maxX), Y(0), { color: C.ink, sw: 2, arrow: true }), line(X(0), Y(0), X(B2[0] * 1.12), Y(B2[1] * 1.12), { color: C.ink, sw: 2, arrow: true }));
      g.append(path(`M${X(A[0])},${Y(A[1])} L${X(B[0])},${Y(B[1])}`, { stroke: C.blue, sw: 3 }), path(`M${X(A2[0])},${Y(A2[1])} L${X(B2[0])},${Y(B2[1])}`, { stroke: C.red, sw: 3 }));
      const P = (p, n, dx, dy) => g.append(circle(X(p[0]), Y(p[1]), 4.5, { fill: C.ink }), txt(X(p[0]) + dx, Y(p[1]) + dy, n, { size: 16, weight: 800 }));
      P([0, 0], 'S', -14, 6); P(A, 'A', 0, 20); P(A2, "A′", 0, 20); P(B, 'B', -8, -14); P(B2, "B′", -8, -14);
      const val = (x) => (Number.isNaN(r[x]) ? '?' : fmt(r[x], 2)), col = x => (kn(x) ? C.ink : C.green);
      g.append(txt(X(sa / 2), Y(0) + 36, `SA = ${val('sa')}`, { size: 13, color: col('sa') }), txt(X((sa + A2[0]) / 2), Y(0) + 36, `SA′ = ${val('sa2')}`, { size: 13, color: col('sa2') }));
      g.append(txt(X(B[0] / 2) - 30, Y(B[1] / 2) - 6, `SB = ${val('sb')}`, { size: 13, color: col('sb'), anchor: 'end' }), txt(X((B[0] + B2[0]) / 2) - 30, Y((B[1] + B2[1]) / 2) - 6, `SB′ = ${val('sb2')}`, { size: 13, color: col('sb2'), anchor: 'end' }));
      g.append(txt(X((A[0] + B[0]) / 2) + 8, Y((A[1] + B[1]) / 2), `${val('ab')}`, { size: 13, color: C.blue, anchor: 'start' }), txt(X((A2[0] + B2[0]) / 2) + 8, Y((A2[1] + B2[1]) / 2), `${val('ab2')}`, { size: 13, color: C.red, anchor: 'start' }));
      g.append(txt(W - 10, 20, 'AB ∥ A′B′', { anchor: 'end', size: 14, color: C.purple }));
      F.viz.set(wrapSvg(g), h('p', { class: 'muted' }, 'Berechnete Werte sind grün. Die rote Parallele ist die mit dem Faktor k gestreckte blaue.'));
      F.info.set(theory([
        { title: '1. Strahlensatz', f: ["\\frac{\\overline{SA'}}{\\overline{SA}}=\\frac{\\overline{SB'}}{\\overline{SB}}"], text: 'Abschnitte auf den Strahlen (immer von S aus gemessen).' },
        { title: '2. Strahlensatz', f: ["\\frac{\\overline{A'B'}}{\\overline{AB}}=\\frac{\\overline{SA'}}{\\overline{SA}}"], text: 'Parallele Strecken verhalten sich wie die zugehörigen Strahlabschnitte von S aus.' },
        { title: 'Typischer Fehler', text: 'Beim 2. Strahlensatz nie die Teilstrecke AA′ verwenden – immer die ganze Strecke von S aus!' },
      ]));
    }
    const approxEq = x => (Math.abs(round(x, 4) - x) > 1e-10 ? '\\approx' : '=');
    upd();
  },
};

export default [triangle, figures, interceptTheorem];
