// Eigene Icons für die Rechner-Karten (32×32, Linienstärke über CSS)
const AX = '<path class="ax" d="M5 3v24h24"/>';
const AX0 = '<path class="ax" d="M3 17h26M10 3v26"/>';
const AX3 = '<path class="ax" d="M12 20V4M12 20l17 0M12 20l-8 8"/>';
const dot = (x, y, r = 2.4) => `<circle class="d" cx="${x}" cy="${y}" r="${r}"/>`;
const ring = (x, y, r = 2.4) => `<circle class="h" cx="${x}" cy="${y}" r="${r}"/>`;
const arrow = (x1, y1, x2, y2) => {
  const a = Math.atan2(y2 - y1, x2 - x1), s = 5.5;
  const p = (k) => `${(x2 - s * Math.cos(a + k)).toFixed(1)} ${(y2 - s * Math.sin(a + k)).toFixed(1)}`;
  return `<path d="M${x1} ${y1}L${x2} ${y2}"/><path class="d" d="M${x2} ${y2}L${p(0.45)}L${p(-0.45)}Z"/>`;
};
const T = (x, y, s, size = 15, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" ${extra}>${s}</text>`;

export const ICONS = {
  // Basics
  '/calculator': '<rect x="7" y="3" width="18" height="26" rx="3"/><rect class="f" x="10" y="6" width="12" height="6" rx="1"/>' + [12, 16, 20].map(x => [17, 21, 25].map(y => dot(x, y, 1.5)).join('')).join(''),
  '/unit-converter': '<rect x="3" y="10" width="26" height="12" rx="2"/><path d="M8 10v5M13 10v3M18 10v5M23 10v3"/>',
  '/average': '<path d="M3 18h26"/><path class="f" d="M16 18l-4 8h8z"/><path d="M16 18l-4 8h8z"/>' + dot(6, 14.5) + dot(11, 14.5) + dot(25, 14.5),
  '/basic-arithmetic-rules': '<rect x="3" y="7" width="26" height="18" rx="1.5"/><rect class="f" x="3" y="7" width="15" height="18"/><path d="M18 7v18"/>',
  '/fraction-calculator': '<circle cx="16" cy="16" r="12"/><path class="f" d="M16 16V4a12 12 0 0 1 12 12z"/><path d="M16 4v24M4 16h24"/>',
  '/rule-of-three': AX + '<path d="M5 27L28 6"/>' + dot(13, 20) + dot(22, 11.5),
  '/binomial-formulas': '<rect x="4" y="4" width="24" height="24"/><rect class="f" x="4" y="4" width="15" height="15"/><path d="M19 4v24M4 19h24"/><rect class="f2" x="19" y="19" width="9" height="9"/>',
  '/power-laws': T(4, 26, 'a', 21, 'font-style="italic"') + T(17, 14, 'n', 13, 'font-style="italic"'),
  '/roots': '<path d="M3 17l3-2 5 10 6-21h12"/>' + T(17, 24, 'x', 13, 'font-style="italic"'),
  '/logarithm': AX + '<path d="M8 27C9 18 14 12 28 9"/>',
  // Geometrie
  '/triangle': '<path class="f" d="M3 26h26L11 6z"/><path d="M3 26h26L11 6z"/><path d="M9 26a6 6 0 0 0-1.6-4.6"/>',
  '/figures': '<path d="M16 3l11 6v14l-11 6-11-6V9z"/><path d="M5 9l11 6 11-6M16 15v14"/><path class="f" d="M5 9l11 6 11-6-11-6z"/>',
  '/intercept-theorem': '<path d="M3 24L29 4M3 24l26 4"/><path d="M14 15.5v10M24 7.8v18.8"/>' + dot(3, 24, 2),
  // Analysis
  '/plotter': AX0 + '<path d="M3 17c4-12 7-12 10 0s6 12 10 0 5-8 6-6"/>',
  '/linear-exponential': AX + '<path d="M5 24L28 10"/><path class="alt" d="M5 26C16 25 22 18 27 4"/>',
  '/parabola': AX0 + '<path d="M4 4c3 18 9 22 12 22S25 22 28 4"/>' + dot(16, 26, 2.2),
  '/interpolation': AX + '<path d="M6 22C10 6 16 6 19 16s7 6 9-8"/>' + dot(6, 22) + dot(13, 9) + dot(19, 16) + dot(27, 10),
  '/e-function': AX + '<path class="dash" d="M5 22h24"/><path d="M5 21C17 20 22 15 27 3"/>',
  '/zeros': '<path class="ax" d="M2 17h28"/><path d="M3 6c4 22 9 22 13 11s8-17 13 4"/>' + ring(7.5, 17, 2.6) + ring(16.2, 17, 2.6) + ring(26.6, 17, 2.6),
  '/intersections': '<path d="M3 26C12 26 20 18 29 4"/><path class="alt" d="M3 6c8 0 17 10 26 18"/>' + dot(15.3, 16.1, 3),
  '/secant-tangent': '<path d="M3 25C12 25 20 18 28 5"/><path class="alt" d="M6 28L29 10"/>' + dot(19.5, 15.5),
  '/derivative': '<path d="M3 24C9 3 16 3 20 14s5 8 9 0"/><path class="alt" d="M9 9l7-1M18 11l4 5M23 18l4-1"/>',
  '/curve-sketching': '<path d="M3 26C7 6 12 6 16 16s9 10 13-10"/>' + dot(10, 9) + dot(22, 22) + ring(16, 16, 2.6),
  '/integration': AX + '<rect class="f" x="8" y="16" width="5" height="11"/><rect class="f" x="13" y="12" width="5" height="15"/><rect class="f" x="18" y="9" width="5" height="18"/><path d="M8 27V16h5v-4h5V9h5v18"/><path d="M5 20C14 16 20 10 28 5"/>',
  '/area': AX + '<path class="f" d="M9 27V17C14 7 19 6 24 11v16z"/><path d="M5 22C12 8 20 4 28 14"/><path d="M9 27V17M24 27V11"/>',
  '/volume': '<path d="M5 12c8 0 14-4 22-7M5 20c8 0 14 4 22 7"/><ellipse cx="27" cy="16" rx="3.5" ry="11"/><ellipse class="f" cx="5" cy="16" rx="2" ry="4"/><path class="ax" d="M2 16h28"/>',
  // Lineare Algebra
  '/gauss': '<path d="M7 4H4v24h3M25 4h3v24h-3"/>' + [[9, 9], [15, 9], [21, 9], [15, 16], [21, 16], [21, 23]].map(([x, y]) => dot(x, y, 2)).join('') + '<path class="ax" d="M11 12h3v7h4v6"/>',
  '/matrix': '<path d="M7 4H4v24h3M25 4h3v24h-3"/>' + [10, 16, 22].map(x => [10, 16, 22].map(y => dot(x, y, 1.9)).join('')).join(''),
  // Analytische Geometrie
  '/vectors': arrow(5, 25, 26, 7) + dot(5, 25),
  '/line-equation': AX3 + '<path d="M2 12L30 23"/>' + dot(12, 16) + dot(22, 19.8),
  '/plane-equation': '<path class="f" d="M3 22l8-12h18l-8 12z"/><path d="M3 22l8-12h18l-8 12z"/>' + arrow(16, 16, 16, 2),
  '/angles': '<path d="M4 26L28 26M4 26L22 6"/><path d="M14 26a10 10 0 0 0-3.3-7.4"/>',
  '/figures-3d': '<path class="f" d="M4 24l10 5 14-7z"/><path d="M4 24l10 5 14-7L16 4zM14 29L16 4"/><path class="dash" d="M4 24l24-2"/>',
  '/cross-product': '<path class="f" d="M4 24l14 5 10-8-14-5z"/>' + arrow(4, 24, 18, 29) + arrow(4, 24, 14, 16) + arrow(16, 22, 16, 3),
  '/relative-position': '<path d="M3 8l26 10"/><path class="alt" d="M6 28l8-12"/><path class="alt dash" d="M14 16l3-4.5"/><path class="alt" d="M17 11.5L22 4"/>',
  '/vector-length': arrow(4, 22, 26, 8) + '<path class="ax" d="M7 28l22-14M6 26.5l2 3M28 12.5l2 3"/>',
  '/distances': '<path class="f" d="M3 25l7-8h19l-7 8z"/><path d="M3 25l7-8h19l-7 8z"/><path class="dash" d="M16 4v17"/>' + dot(16, 4) + dot(16, 21, 1.8),
  '/plane-forms': AX3 + '<path class="f" d="M12 7L27 20 7 25z"/><path d="M12 7L27 20 7 25z"/>' + dot(12, 7, 2) + dot(27, 20, 2) + dot(7, 25, 2),
  '/intersections-3d': '<path class="f" d="M3 20l8-10h18l-8 10z"/><path d="M3 20l8-10h18l-8 10z"/><path class="alt" d="M9 4h12v24H9z"/><path class="thick" d="M9 15h12"/>',
  '/reflections': '<path class="ax" d="M16 3v26"/><path class="dash" d="M6 12h20"/>' + dot(6, 12, 3) + ring(26, 12, 3) + '<path d="M5 26h6M21 26h6"/>',
  '/sphere': '<circle class="f" cx="16" cy="16" r="12"/><circle cx="16" cy="16" r="12"/><ellipse cx="16" cy="16" rx="12" ry="4.5"/>' + dot(16, 16, 1.6),
  // Stochastik
  '/expected-value': '<path class="ax" d="M2 28h28"/><rect class="f" x="4" y="16" width="6" height="12"/><rect x="4" y="16" width="6" height="12"/><rect class="f" x="13" y="8" width="6" height="20"/><rect x="13" y="8" width="6" height="20"/><rect class="f" x="22" y="19" width="6" height="9"/><rect x="22" y="19" width="6" height="9"/><path class="d" d="M15 28l-3.5 4h7z"/>',
  '/binomial': '<path class="ax" d="M2 28h28"/>' + [[4, 24], [8, 17], [12, 9], [16, 5], [20, 9], [24, 17], [28, 24]].map(([x, y]) => `<rect class="f" x="${x - 1.6}" y="${y}" width="3.2" height="${28 - y}"/><path d="M${x} 28V${y}"/>`).join(''),
  '/normal': '<path class="ax" d="M2 27h28"/><path class="f" d="M11 27V14c2-6 3-9 5-9s3 3 5 9v13z"/><path d="M2 26c6 0 7-1 9-12s3-9 5-9 3 3 5 9 3 12 9 12"/>',
  '/hypothesis-test': '<path class="ax" d="M2 28h28"/>' + [[4, 21], [9, 11], [14, 6], [19, 12]].map(([x, y]) => `<rect class="f" x="${x - 2}" y="${y}" width="4" height="${28 - y}"/><rect x="${x - 2}" y="${y}" width="4" height="${28 - y}"/>`).join('') + '<rect class="d" x="24" y="19" width="4" height="9"/><path class="dash" d="M22 3v25"/>',
  '/tree-diagram': '<path d="M4 16l10-8M4 16l10 8M14 8l12-4M14 8l12 4M14 24l12-4M14 24l12 4"/>' + dot(4, 16) + dot(14, 8, 2) + dot(14, 24, 2),
  '/conditional-probability': [0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => (r * 4 + c < 3 ? dot(7 + c * 6, 7 + r * 6, 2.3) : r * 4 + c < 6 ? ring(7 + c * 6, 7 + r * 6, 2.1) : `<circle class="f" cx="${7 + c * 6}" cy="${7 + r * 6}" r="2.3"/>`)).join('')).join(''),
  '/boxplot': '<path d="M3 16h6M23 16h6M3 12v8M29 12v8"/><rect class="f" x="9" y="9" width="14" height="14"/><rect x="9" y="9" width="14" height="14"/><path class="thick" d="M15 9v14"/>',
  '/combinatorics': '<path d="M5 6v17a5 5 0 0 0 5 5h12a5 5 0 0 0 5-5V6"/>' + dot(11, 22, 3) + dot(19, 22, 3) + `<circle class="f" cx="15" cy="15.5" r="3"/>` + ring(22, 14, 2.6),
  '/histogram': '<path class="ax" d="M2 28h28"/><path class="f" d="M4 28V20h6v-9h6V6h6v10h6v12z"/><path d="M4 28V20h6v-9h6V6h6v10h6v12M10 20v8M16 11v17M22 16v12"/>',
};
export function icon(path) {
  const inner = ICONS[path]; if (!inner) return null;
  const wrap = document.createElement('span');
  wrap.innerHTML = `<svg class="ic" viewBox="0 0 32 32" aria-hidden="true">${inner}</svg>`;
  return wrap.firstChild;
}
