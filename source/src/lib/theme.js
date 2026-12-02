// Hell/Dunkel-Modus: Zustand, Umschalten und Farben für Canvas-Grafiken
const KEY = 'tomathe-theme';
const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
let pref = null;
try { pref = localStorage.getItem(KEY); } catch { /* Speicher nicht verfügbar */ }
const listeners = new Set();
export const TH = { dark: false };

const LIGHT = { bg: '#ffffff', g1: '#f1f3ec', g2: '#e1e6d8', grid3: '#e6eadf', axis: '#3b4536', tick: '#4b5546', muted: '#7a8075', dash: '#9aa392', lab: 'rgba(255,255,255,.85)', tag: 'rgba(255,255,255,.92)', ink: '#1f2a1c', hover: 'rgba(31,42,28,.25)' };
const DARK = { bg: '#161c15', g1: '#1c231b', g2: '#2b3429', grid3: '#262f24', axis: '#c3ccbc', tick: '#a9b2a2', muted: '#98a291', dash: '#6f7a68', lab: 'rgba(22,28,21,.85)', tag: 'rgba(22,28,21,.94)', ink: '#e8ede3', hover: 'rgba(232,237,227,.3)' };
// Kräftigere Varianten der Grafikfarben für dunklen Hintergrund
export const DARKMAP = {
  '#1f2a1c': '#e8ede3', '#d9462b': '#ff7a5c', '#3f7d2c': '#7cc35a', '#2f6fb3': '#6aa8ec', '#8a4fbf': '#b88ae6',
  '#d18b12': '#e8a33d', '#14857a': '#3cc1b0', '#c2417f': '#ec6fa8', '#7a8075': '#a3ad9c', '#3b4536': '#c3ccbc',
  '#c9cfc0': '#4d5749', '#b9c0b0': '#5a6556', '#9aa392': '#6f7a68', '#d7dccf': '#3f483c', '#e0a23a': '#e0a23a', '#5b9bd5': '#5b9bd5',
};
export const tc = () => (TH.dark ? DARK : LIGHT);
export const tcol = c => (TH.dark && typeof c === 'string' && DARKMAP[c.toLowerCase()]) || c;

function resolve() { return pref === 'dark' || (pref !== 'light' && !!mq?.matches); }
export function applyTheme() {
  TH.dark = resolve();
  document.documentElement.dataset.theme = TH.dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = TH.dark ? '#1b2216' : '#eef3cf';
  const b = document.querySelector('.theme-toggle');
  if (b) { b.setAttribute('aria-pressed', String(TH.dark)); b.title = TH.dark ? 'Hellen Modus einschalten' : 'Dunklen Modus einschalten'; }
  for (const f of [...listeners]) f();
}
export function toggleTheme() {
  pref = TH.dark ? 'light' : 'dark';
  // Wenn die Wahl der Systemeinstellung entspricht, wieder „automatisch“ folgen
  if ((pref === 'dark') === !!mq?.matches) pref = null;
  try { pref ? localStorage.setItem(KEY, pref) : localStorage.removeItem(KEY); } catch { /* egal */ }
  applyTheme();
}
// Grafik neu zeichnen, solange sie auf der Seite ist
export function onTheme(el, f) {
  const g = () => { if (!el.isConnected) { listeners.delete(g); return; } f(); };
  listeners.add(g);
}
mq?.addEventListener?.('change', applyTheme);
TH.dark = resolve();
