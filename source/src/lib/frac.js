// Exakte Brüche mit BigInt
const big = BigInt;
function gcd(a, b) { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; }
export class Frac {
  constructor(n, d = 1n) {
    n = big(n); d = big(d);
    if (d === 0n) throw new Error('Division durch 0');
    if (d < 0n) { n = -n; d = -d; }
    const g = gcd(n, d) || 1n; this.n = n / g; this.d = d / g;
  }
  static of(x) {
    if (x instanceof Frac) return x;
    if (typeof x === 'bigint') return new Frac(x);
    if (typeof x === 'number') {
      if (Number.isInteger(x)) return new Frac(big(x));
      const s = x.toPrecision(15).replace(/0+$/, '');
      return Frac.parse(s) || new Frac(big(Math.round(x * 1e9)), 1000000000n);
    }
    return Frac.parse(String(x));
  }
  // "3/4", "-1,25", "2 1/2", "7"
  static parse(str) {
    str = String(str).trim().replace(/\s+/g, ' ').replace(',', '.').replace('−', '-');
    if (!str) return null;
    let m = str.match(/^(-?)(\d+) (\d+)\/(\d+)$/);
    if (m) { const f = new Frac(big(m[2]) * big(m[4]) + big(m[3]), big(m[4])); return m[1] ? f.neg() : f; }
    m = str.match(/^(-?\d*\.?\d+)\s*\/\s*(-?\d*\.?\d+)$/);
    if (m) { const a = Frac.parse(m[1]), b = Frac.parse(m[2]); if (!a || !b || b.isZero()) return null; return a.div(b); }
    m = str.match(/^(-?)(\d*)\.?(\d*)$/);
    if (m && (m[2] || m[3])) {
      const dec = m[3] || ''; const n = big((m[2] || '0') + dec); const d = 10n ** big(dec.length);
      const f = new Frac(n, d); return m[1] ? f.neg() : f;
    }
    return null;
  }
  add(o) { o = Frac.of(o); return new Frac(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o) { o = Frac.of(o); return new Frac(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o) { o = Frac.of(o); return new Frac(this.n * o.n, this.d * o.d); }
  div(o) { o = Frac.of(o); return new Frac(this.n * o.d, this.d * o.n); }
  neg() { return new Frac(-this.n, this.d); }
  inv() { return new Frac(this.d, this.n); }
  isZero() { return this.n === 0n; }
  isInt() { return this.d === 1n; }
  sign() { return this.n > 0n ? 1 : this.n < 0n ? -1 : 0; }
  eq(o) { o = Frac.of(o); return this.n === o.n && this.d === o.d; }
  valueOf() { return Number(this.n) / Number(this.d); }
  toNumber() { return Number(this.n) / Number(this.d); }
  toString() { return this.d === 1n ? String(this.n) : `${this.n}/${this.d}`; }
  tex(opt = {}) {
    if (this.d === 1n) return String(this.n);
    const s = this.n < 0n ? '-' : ''; const a = this.n < 0n ? -this.n : this.n;
    return `${s}\\frac{${a}}{${this.d}}`;
  }
  // in Klammern, falls negativ
  ptex() { return this.sign() < 0 ? `\\left(${this.tex()}\\right)` : this.tex(); }
}
export const F = x => Frac.of(x);
export const fgcd = (a, b) => gcd(big(a), big(b));
export const flcm = (a, b) => (big(a) * big(b)) / gcd(big(a), big(b));
