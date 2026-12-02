import { h, frame, panel } from './lib/ui.js';
import { applyTheme, toggleTheme } from './lib/theme.js';
import { icon } from './lib/icons.js';
import basics from './pages/basics.js';
import geometry from './pages/geometry.js';
import analysis from './pages/analysis.js';
import linalg from './pages/linalg.js';
import vectors from './pages/vectors.js';
import stochastics from './pages/stochastics.js';
import privacyHtml from './pages/privacy.js';

export const CATS = [
  { id: 'basics', name: 'Basics', color: '#d9462b', blurb: 'Rechnen, Brüche, Potenzen & Co.', tools: basics },
  { id: 'geo', name: 'Geometrie', color: '#c47a0c', blurb: 'Dreiecke, Figuren und Körper', tools: geometry },
  { id: 'ana', name: 'Analysis', color: '#3f7d2c', blurb: 'Funktionen, Ableiten, Integrieren', tools: analysis },
  { id: 'la', name: 'Lineare Algebra', color: '#8a4fbf', blurb: 'Gleichungssysteme und Matrizen', tools: linalg },
  { id: 'ag', name: 'Analytische Geometrie', color: '#2f6fb3', blurb: 'Vektoren, Geraden und Ebenen im Raum', tools: vectors },
  { id: 'sto', name: 'Stochastik', color: '#14857a', blurb: 'Wahrscheinlichkeit und Statistik', tools: stochastics },
];
const ROUTES = new Map();
for (const c of CATS) for (const t of c.tools) ROUTES.set(t.path, { tool: t, cat: c });

const view = document.getElementById('view');

function home() {
  document.title = 'Tomathe – der anschauliche Schulrechner';
  view.innerHTML = '';
  const search = h('input', { type: 'search', class: 'search', placeholder: 'Rechner suchen … z. B. „Bruch“, „Ableitung“, „Ebene“', 'aria-label': 'Rechner suchen' });
  const count = CATS.reduce((s, c) => s + c.tools.length, 0);
  const hero = h('section', { class: 'hero' }, h('div', { class: 'hero-in' },
    h('div', { class: 'hero-text' },
      h('h1', null, 'Mathe, die man ', h('em', null, 'sehen'), ' kann.'),
      h('p', null, `${count} Rechner für die ganze Schulmathematik – von Bruchrechnung bis Hypothesentest. Jeder zeigt den Rechenweg und eine Veranschaulichung, die du anfassen und verändern kannst.`),
      search),
    h('img', { src: 'img/leaves.png', alt: '', class: 'hero-leaves' })));
  const nav = h('nav', { class: 'catnav' }, CATS.map(c => h('a', { href: `#/#${c.id}`, 'data-cat': c.id, onclick: e => { e.preventDefault(); document.getElementById(c.id)?.scrollIntoView({ behavior: 'smooth' }); } }, c.name)));
  const sections = CATS.map(c => h('section', { class: 'cat', id: c.id, 'data-cat': c.id },
    h('div', { class: 'cat-head' }, h('h2', null, c.name), h('span', null, c.blurb)),
    h('div', { class: 'cards-grid' }, c.tools.map(t => h('a', { class: 'tcard-link', href: '#' + t.path, 'data-s': (t.title + ' ' + t.desc + ' ' + c.name + ' ' + (t.keys || '')).toLowerCase() },
      h('span', { class: 'sym' }, icon(t.path) || t.sym), h('span', { class: 'tt' }, t.title), h('span', { class: 'td' }, t.desc))))));
  const empty = h('p', { class: 'empty', hidden: true }, 'Nichts gefunden – versuch es mit einem anderen Wort.');
  search.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase(); let any = false;
    for (const sec of sections) {
      let vis = 0;
      for (const a of sec.querySelectorAll('.tcard-link')) { const on = !q || q.split(/\s+/).every(w => a.dataset.s.includes(w)); a.hidden = !on; if (on) vis++; }
      sec.hidden = !vis; if (vis) any = true;
    }
    empty.hidden = any;
  });
  view.append(hero, nav, ...sections, empty);
}

function privacy() {
  document.title = 'Datenschutz – Tomathe';
  view.innerHTML = '';
  view.append(h('article', { class: 'prose', html: privacyHtml }));
}

function route() {
  const path = (location.hash.replace(/^#/, '') || '/').split('#')[0] || '/';
  document.body.classList.toggle('is-home', path === '/');
  delete view.dataset.cat;
  if (path === '/' || path === '') { home(); }
  else if (path === '/privacy-policy') privacy();
  else {
    const r = ROUTES.get(path);
    if (!r) { home(); return; }
    document.title = `${r.tool.title} – Tomathe`;
    view.dataset.cat = r.cat.id;
    const F = frame(view, { title: r.tool.title, intro: r.tool.intro, cat: r.cat.name });
    try { r.tool.render(F, r); }
    catch (e) { console.error(e); F.res.set(h('div', { class: 'note err' }, 'Hier ist leider etwas schiefgelaufen: ' + e.message)); }
    // weitere Rechner aus derselben Kategorie
    const more = panel('Mehr aus ' + r.cat.name, 'more');
    more.body.append(h('div', { class: 'chiplinks' }, r.cat.tools.filter(t => t !== r.tool).map(t => h('a', { href: '#' + t.path }, t.title))));
    view.append(more);
  }
  if (!location.hash.includes('#', 1)) window.scrollTo(0, 0);
}
applyTheme();
document.querySelector('.theme-toggle')?.addEventListener('click', toggleTheme);
window.addEventListener('hashchange', route);
route();

// Header-Suche: Logo
document.querySelector('.site-header')?.addEventListener('click', e => { if (e.target.closest('.logo')) { location.hash = '#/'; } });
