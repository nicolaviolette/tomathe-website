// Stochastik-Helfer
export function lnGamma(z) {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let x = z, y = z, tmp = x + 5.5; tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015; for (const ci of c) ser += ci / ++y;
  return -tmp + Math.log(2.5066282746310005 * ser / x);
}
export function lnFact(n) { if (n < 2) return 0; if (n < 170) { let r = 0; for (let i = 2; i <= n; i++) r += Math.log(i); return r; } return lnGamma(n + 1); }
export function nCk(n, k) {
  if (k < 0 || k > n) return 0;
  if (n <= 60) { let r = 1; k = Math.min(k, n - k); for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); }
  return Math.exp(lnFact(n) - lnFact(k) - lnFact(n - k));
}
export function nCkBig(n, k) { if (k < 0 || k > n) return 0n; k = Math.min(k, n - k); let r = 1n; for (let i = 1; i <= k; i++) r = r * BigInt(n - k + i) / BigInt(i); return r; }
export function factBig(n) { let r = 1n; for (let i = 2; i <= n; i++) r *= BigInt(i); return r; }
export function binomPdf(n, p, k) {
  if (k < 0 || k > n) return 0;
  if (p === 0) return k === 0 ? 1 : 0; if (p === 1) return k === n ? 1 : 0;
  return Math.exp(lnFact(n) - lnFact(k) - lnFact(n - k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
}
export function binomCdf(n, p, k) { if (k < 0) return 0; if (k >= n) return 1; let s = 0; for (let i = 0; i <= k; i++) s += binomPdf(n, p, i); return Math.min(1, s); }
export function erf(x) {
  // hohe Genauigkeit über erfc (Numerical Recipes, Chebyshev) + Reihe für kleine x
  const z = Math.abs(x);
  if (z < 2) { let sum = x, term = x, n = 0; while (Math.abs(term) > 1e-17 * Math.abs(sum) && n < 200) { n++; term *= -x * x / n; sum += term / (2 * n + 1); } return 2 / Math.sqrt(Math.PI) * sum; }
  const t = 1 / (1 + 0.5 * z);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? 1 - r : r - 1;
}
export const normPdf = (x, m = 0, s = 1) => Math.exp(-0.5 * ((x - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));
export const normCdf = (x, m = 0, s = 1) => (x === Infinity ? 1 : x === -Infinity ? 0 : 0.5 * (1 + erf((x - m) / (s * Math.SQRT2))));
export function normInv(p, m = 0, s = 1) {
  if (p <= 0) return -Infinity; if (p >= 1) return Infinity;
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const pl = 0.02425; let q, r, x;
  if (p < pl) { q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  else if (p <= 1 - pl) { q = p - 0.5; r = q * q; x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
  else { q = Math.sqrt(-2 * Math.log(1 - p)); x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  // Newton-Verfeinerung
  for (let i = 0; i < 2; i++) { const e = normCdf(x) - p; x -= e / normPdf(x); }
  return m + s * x;
}
export function quantile(sorted, q) { // Schul-Definition (wie in vielen Lehrbüchern): n*q ganzzahlig -> Mittel, sonst aufrunden
  const n = sorted.length; const k = n * q;
  if (Number.isInteger(k)) return (sorted[k - 1] + sorted[k]) / 2;
  return sorted[Math.ceil(k) - 1];
}
export function median(sorted) { const n = sorted.length; return n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2; }
