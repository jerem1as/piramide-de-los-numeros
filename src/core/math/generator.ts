import { BALANCE, Difficulty } from '../../config/balance';
import { Rng } from '../rng';
import { Fraction } from './fraction';
import { Expr, add, sub, mul, div, pow, sqrt, num, evaluate, format, MathError } from './expr';

export interface Operation {
  expr: Expr;
  /** texto mostrado en la palanca de operación */
  text: string;
  value: Fraction;
  /** texto mostrado en la palanca de resultado */
  answer: string;
}

type Template = (r: Rng) => Expr;

const SQUARES = [4, 9, 16, 25, 36, 49, 64, 81, 100, 121, 144];

/* ----------------------------- FÁCIL ------------------------------ */
const EASY: Template[] = [
  (r) => add(num(r.int(1, 12)), num(r.int(1, 12))),
  (r) => add(num(r.int(5, 19)), num(r.int(2, 9))),
  (r) => {
    const a = r.int(6, 20);
    return sub(num(a), num(r.int(1, a - 1)));
  },
  (r) => {
    const a = r.int(10, 25);
    return sub(num(a), num(r.int(2, 9)));
  },
  (r) => add(add(num(r.int(1, 9)), num(r.int(1, 9))), num(r.int(1, 9))),
];

/* --------------------------- INTERMEDIA --------------------------- */
const INTERMEDIATE: Template[] = [
  (r) => mul(num(r.int(2, 9)), num(r.int(3, 12))),
  (r) => mul(num(r.int(6, 12)), num(r.int(6, 12))),
  (r) => {
    const b = r.int(2, 9);
    const q = r.int(2, 12);
    return div(num(b * q), num(b));
  },
  (r) => add(num(r.int(15, 79)), num(r.int(12, 69))),
  (r) => {
    const a = r.int(40, 99);
    return sub(num(a), num(r.int(11, a - 5)));
  },
  (r) => {
    const b = r.int(3, 9);
    const q = r.int(5, 15);
    return div(num(b * q), num(b));
  },
];

/* ----------------------------- DIFÍCIL ---------------------------- */
const HARD: Template[] = [
  (r) => add(mul(num(r.int(3, 9)), num(r.int(3, 9))), num(r.int(2, 20))),
  (r) => sub(num(r.int(2, 15)), mul(num(r.int(3, 9)), num(r.int(2, 6)))),
  (r) => mul(add(num(r.int(2, 9)), num(r.int(2, 9))), num(r.int(2, 6))),
  (r) => mul(sub(num(r.int(1, 6)), num(r.int(7, 12))), num(r.int(2, 5))),
  (r) => mul(num(-r.int(2, 9)), num(r.int(2, 9))),
  (r) => mul(num(r.int(2, 9)), num(-r.int(2, 9))),
  (r) => add(pow(num(r.int(2, 12)), 2), num(r.int(1, 20))),
  (r) => sub(pow(num(r.int(2, 9)), 2), num(r.int(10, 60))),
  (r) => sub(pow(num(r.int(2, 5)), 3), num(r.int(1, 30))),
  (r) => add(sqrt(num(r.pick(SQUARES))), num(r.int(2, 30))),
  (r) => mul(sqrt(num(r.pick(SQUARES))), num(r.int(2, 6))),
  (r) => sub(num(r.int(1, 9)), sqrt(num(r.pick(SQUARES)))),
  (r) => add(num(-r.int(5, 30)), num(r.int(1, 25))),
  (r) => {
    const b = r.int(2, 9);
    return sub(div(num(b * r.int(2, 9)), num(b)), num(r.int(2, 15)));
  },
  (r) => mul(pow(num(-r.int(2, 5)), 2), num(r.int(1, 3))),
];

/* ----------------------------- EXPERTO ---------------------------- */
function frac(r: Rng, maxDen = 6): Expr {
  const d = r.int(2, maxDen);
  let n = r.int(1, d * 2 - 1);
  if (n % d === 0) n += 1;
  return num(n, d);
}

const EXPERT: Template[] = [
  (r) => add(frac(r), frac(r)),
  (r) => sub(frac(r), frac(r)),
  (r) => mul(frac(r), frac(r)),
  (r) => div(frac(r, 5), frac(r, 5)),
  (r) => {
    const d = r.int(2, 6);
    return mul(num(r.int(1, d - 1), d), num(d * r.int(2, 9)));
  },
  (r) => sub(add(num(r.int(2, 20)), mul(num(r.int(2, 9)), num(r.int(2, 9)))), num(r.int(2, 30))),
  (r) => sub(mul(num(r.int(2, 9)), num(r.int(2, 9))), mul(num(r.int(2, 9)), num(r.int(2, 9)))),
  (r) => sub(pow(num(r.int(3, 9)), 2), mul(sqrt(num(r.pick(SQUARES))), num(r.int(2, 6)))),
  (r) => {
    const c = r.int(2, 6);
    const s = c * r.int(1, 4);
    const a = r.int(1, s - 1);
    return div(pow(add(num(a), num(s - a)), 2), num(c));
  },
  (r) => sub(pow(num(r.int(2, 4)), 3), mul(num(r.int(2, 9)), num(r.int(2, 9)))),
  (r) => add(mul(num(r.int(2, 9)), sub(num(r.int(2, 9)), num(r.int(5, 15)))), num(r.int(2, 20))),
  (r) => {
    const triples = [
      [3, 4],
      [6, 8],
      [5, 12],
      [8, 6],
      [9, 12],
      [12, 5],
      [4, 3],
    ];
    const [a, b] = r.pick(triples);
    return sqrt(add(pow(num(a), 2), pow(num(b), 2)));
  },
  (r) => mul(pow(num(r.int(2, 3)), 3), sqrt(num(r.pick(SQUARES.slice(0, 7))))),
  (r) => sub(mul(frac(r, 4), num(r.int(2, 8))), frac(r, 4)),
  (r) => {
    const d = r.int(2, 5);
    return add(div(num(r.int(1, 9)), num(d)), num(r.int(1, 4), d));
  },
];

export const TEMPLATES: Record<Difficulty, Template[]> = {
  facil: EASY,
  intermedia: INTERMEDIATE,
  dificil: HARD,
  experto: EXPERT,
};

/** Restricciones de validez por dificultad. */
function acceptable(diff: Difficulty, e: Expr, v: Fraction, text: string): boolean {
  if (text.length > BALANCE.math.maxOperationLength) return false;
  const abs = Math.abs(v.valueOf());
  switch (diff) {
    case 'facil':
      return v.isInteger() && v.num > 0 && v.num <= 40;
    case 'intermedia':
      return v.isInteger() && v.num > 0 && v.num <= 200;
    case 'dificil':
      return v.isInteger() && abs <= 200;
    case 'experto': {
      if (!v.isInteger() && v.den > 12) return false;
      if (abs > 200) return false;
      // evita resultados triviales en expresiones de una sola fracción
      return !(e.k === 'num');
    }
  }
}

export function makeOperation(e: Expr): Operation {
  const value = evaluate(e);
  return { expr: e, text: format(e), value, answer: value.toString() };
}

/**
 * Genera `count` operaciones con resultados distintos entre sí.
 * Lanza error si no puede (no debería ocurrir con los rangos actuales).
 */
export function generateOperations(diff: Difficulty, count: number, rng: Rng): Operation[] {
  const templates = TEMPLATES[diff];
  const ops: Operation[] = [];
  const seenValues = new Set<string>();
  const seenTexts = new Set<string>();
  // recorre las plantillas en orden mezclado para dar variedad
  let order: number[] = [];
  let attempts = 0;
  while (ops.length < count) {
    if (++attempts > BALANCE.math.maxGenerationAttempts) {
      throw new Error(`No se pudieron generar ${count} operaciones (${diff})`);
    }
    if (order.length === 0) order = rng.shuffle(templates.map((_, i) => i));
    const t = templates[order.pop()!];
    let e: Expr;
    let op: Operation;
    try {
      e = t(rng);
      op = makeOperation(e);
    } catch (err) {
      if (err instanceof MathError || (err as Error).message === 'División por cero') continue;
      throw err;
    }
    if (!acceptable(diff, e, op.value, op.text)) continue;
    if (seenValues.has(op.value.key()) || seenTexts.has(op.text)) continue;
    seenValues.add(op.value.key());
    seenTexts.add(op.text);
    ops.push(op);
  }
  return ops;
}
