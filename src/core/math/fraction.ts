/** Número racional exacto. Siempre normalizado (den > 0, fracción irreducible). */
export class Fraction {
  readonly num: number;
  readonly den: number;

  constructor(num: number, den = 1) {
    if (!Number.isInteger(num) || !Number.isInteger(den)) {
      throw new Error(`Fracción con valores no enteros: ${num}/${den}`);
    }
    if (den === 0) throw new Error('División por cero');
    if (den < 0) {
      num = -num;
      den = -den;
    }
    const g = gcd(Math.abs(num), den) || 1;
    this.num = num / g === 0 ? 0 : num / g;
    this.den = den / g;
  }

  static of(n: number, d = 1): Fraction {
    return new Fraction(n, d);
  }

  add(o: Fraction): Fraction {
    return new Fraction(this.num * o.den + o.num * this.den, this.den * o.den);
  }
  sub(o: Fraction): Fraction {
    return new Fraction(this.num * o.den - o.num * this.den, this.den * o.den);
  }
  mul(o: Fraction): Fraction {
    return new Fraction(this.num * o.num, this.den * o.den);
  }
  div(o: Fraction): Fraction {
    if (o.num === 0) throw new Error('División por cero');
    return new Fraction(this.num * o.den, this.den * o.num);
  }
  pow(exp: number): Fraction {
    if (!Number.isInteger(exp) || exp < 0) throw new Error('Exponente inválido');
    let n = 1;
    let d = 1;
    for (let i = 0; i < exp; i++) {
      n *= this.num;
      d *= this.den;
    }
    return new Fraction(n, d);
  }
  /** raíz cuadrada exacta o null si no es un cuadrado perfecto */
  sqrt(): Fraction | null {
    if (this.num < 0) return null;
    const n = Math.round(Math.sqrt(this.num));
    const d = Math.round(Math.sqrt(this.den));
    if (n * n !== this.num || d * d !== this.den) return null;
    return new Fraction(n, d);
  }
  neg(): Fraction {
    return new Fraction(-this.num, this.den);
  }
  equals(o: Fraction): boolean {
    return this.num === o.num && this.den === o.den;
  }
  isInteger(): boolean {
    return this.den === 1;
  }
  isNegative(): boolean {
    return this.num < 0;
  }
  valueOf(): number {
    return this.num / this.den;
  }
  /** Representación para mostrar en pantalla, con signo menos tipográfico. */
  toString(): string {
    const sign = this.num < 0 ? '−' : '';
    const a = Math.abs(this.num);
    return this.den === 1 ? `${sign}${a}` : `${sign}${a}/${this.den}`;
  }
  key(): string {
    return `${this.num}/${this.den}`;
  }
}

export function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}
