import { describe, it, expect } from 'vitest';
import { Fraction } from '../src/core/math/fraction';
import { evaluate, format, parse, num, add, sub, mul, div, pow, sqrt } from '../src/core/math/expr';
import { generateOperations } from '../src/core/math/generator';
import { DIFFICULTIES } from '../src/config/balance';
import { Rng } from '../src/core/rng';

describe('Fraction', () => {
  it('normaliza y opera', () => {
    expect(new Fraction(2, 4).toString()).toBe('1/2');
    expect(new Fraction(3, -6).toString()).toBe('−1/2');
    expect(Fraction.of(1, 2).add(Fraction.of(1, 3)).toString()).toBe('5/6');
    expect(Fraction.of(3, 4).div(Fraction.of(3, 2)).toString()).toBe('1/2');
    expect(Fraction.of(9, 4).sqrt()!.toString()).toBe('3/2');
    expect(Fraction.of(8).sqrt()).toBeNull();
    expect(() => Fraction.of(1).div(Fraction.of(0))).toThrow();
  });
});

describe('Expresiones', () => {
  it('evalúa con jerarquía de operaciones', () => {
    expect(evaluate(add(num(2), mul(num(3), num(4)))).toString()).toBe('14');
    expect(evaluate(mul(add(num(2), num(3)), num(4))).toString()).toBe('20');
    expect(evaluate(sub(pow(num(5), 2), sqrt(num(49)))).toString()).toBe('18');
    expect(() => evaluate(div(num(3), sub(num(2), num(2))))).toThrow();
  });
  it('formatea con paréntesis mínimos y signos escolares', () => {
    expect(format(mul(add(num(2), num(3)), num(4)))).toBe('(2 + 3) × 4');
    expect(format(add(num(2), mul(num(3), num(4))))).toBe('2 + 3 × 4');
    expect(format(sub(num(10), sub(num(4), num(1))))).toBe('10 − (4 − 1)');
    expect(format(mul(num(-3), num(4)))).toBe('−3 × 4');
    expect(format(mul(num(4), num(-3)))).toBe('4 × (−3)');
    expect(format(pow(num(-2), 2))).toBe('(−2)²');
    expect(format(sqrt(add(pow(num(3), 2), pow(num(4), 2))))).toBe('√(3² + 4²)');
    expect(format(div(num(1, 2), num(3, 4)))).toBe('1/2 ÷ 3/4');
  });
  it('el parser reconstruye el mismo valor (sin eval)', () => {
    const cases = ['2 + 3 × 4', '(2 + 3) × 4', '−3 × 4', '4 × (−3)', '(−2)²', '√49 − 5', '1/2 ÷ 3/4', '2³ × √49 − 5', '10 − (4 − 1)'];
    const values = ['14', '20', '−12', '−12', '4', '2', '2/3', '51', '7'];
    cases.forEach((c, i) => expect(evaluate(parse(c)).toString()).toBe(values[i]));
  });
});

describe('Generador de operaciones', () => {
  for (const diff of DIFFICULTIES) {
    it(`genera operaciones válidas y únicas (${diff})`, () => {
      for (let seed = 0; seed < 60; seed++) {
        const ops = generateOperations(diff, 8, new Rng(seed));
        expect(ops).toHaveLength(8);
        const keys = new Set(ops.map((o) => o.value.key()));
        expect(keys.size).toBe(8);
        for (const op of ops) {
          // el texto mostrado es inequívoco: al reinterpretarlo da el mismo resultado
          expect(evaluate(parse(op.text)).equals(op.value)).toBe(true);
          // la respuesta mostrada corresponde al valor
          expect(evaluate(parse(op.answer)).equals(op.value)).toBe(true);
          expect(op.text.length).toBeLessThanOrEqual(13);
          if (diff === 'facil') {
            expect(op.value.isInteger() && op.value.num > 0).toBe(true);
            expect(op.text).toMatch(/^[0-9 +−]+$/);
          }
          if (diff === 'intermedia') expect(op.value.isInteger() && op.value.num > 0).toBe(true);
        }
      }
    });
  }
  it('es determinista con la misma semilla', () => {
    const a = generateOperations('experto', 6, new Rng('abc')).map((o) => o.text);
    const b = generateOperations('experto', 6, new Rng('abc')).map((o) => o.text);
    expect(a).toEqual(b);
  });
  it('dificultades avanzadas incluyen los tipos pedidos', () => {
    const hard = Array.from({ length: 40 }, (_, s) => generateOperations('dificil', 8, new Rng(s)))
      .flat()
      .map((o) => o.text)
      .join(' ');
    expect(hard).toContain('²');
    expect(hard).toContain('√');
    expect(hard).toContain('(');
    const expert = Array.from({ length: 40 }, (_, s) => generateOperations('experto', 8, new Rng(s))).flat();
    expect(expert.some((o) => !o.value.isInteger())).toBe(true);
    expect(expert.some((o) => o.text.includes('/'))).toBe(true);
  });
});
