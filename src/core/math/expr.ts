import { Fraction } from './fraction';

/**
 * Árbol de expresiones aritméticas. Se evalúa con aritmética racional exacta,
 * sin eval(). Incluye formateador y un analizador sintáctico (parser) propio
 * que permite verificar que el texto mostrado es inequívoco.
 */
export type BinOp = '+' | '-' | '*' | '/';

export type Expr =
  | { k: 'num'; v: Fraction }
  | { k: 'bin'; op: BinOp; a: Expr; b: Expr }
  | { k: 'pow'; base: Expr; exp: number }
  | { k: 'sqrt'; arg: Expr };

export const num = (n: number, d = 1): Expr => ({ k: 'num', v: new Fraction(n, d) });
export const add = (a: Expr, b: Expr): Expr => ({ k: 'bin', op: '+', a, b });
export const sub = (a: Expr, b: Expr): Expr => ({ k: 'bin', op: '-', a, b });
export const mul = (a: Expr, b: Expr): Expr => ({ k: 'bin', op: '*', a, b });
export const div = (a: Expr, b: Expr): Expr => ({ k: 'bin', op: '/', a, b });
export const pow = (base: Expr, exp: number): Expr => ({ k: 'pow', base, exp });
export const sqrt = (arg: Expr): Expr => ({ k: 'sqrt', arg });

export class MathError extends Error {}

export function evaluate(e: Expr): Fraction {
  switch (e.k) {
    case 'num':
      return e.v;
    case 'bin': {
      const a = evaluate(e.a);
      const b = evaluate(e.b);
      switch (e.op) {
        case '+':
          return a.add(b);
        case '-':
          return a.sub(b);
        case '*':
          return a.mul(b);
        case '/':
          if (b.num === 0) throw new MathError('División por cero');
          return a.div(b);
      }
      break;
    }
    case 'pow':
      return evaluate(e.base).pow(e.exp);
    case 'sqrt': {
      const r = evaluate(e.arg).sqrt();
      if (!r) throw new MathError('Raíz no exacta');
      return r;
    }
  }
  throw new MathError('Expresión inválida');
}

/** ¿Contiene alguna división entre fracciones o divisores no enteros? */
export function hasDivisionByZero(e: Expr): boolean {
  try {
    evaluate(e);
    return false;
  } catch {
    return true;
  }
}

const PREC: Record<BinOp, number> = { '+': 1, '-': 1, '*': 2, '/': 2 };
const SYM: Record<BinOp, string> = { '+': ' + ', '-': ' − ', '*': ' × ', '/': ' ÷ ' };
const SUP: Record<number, string> = { 2: '²', 3: '³' };

function isNegLiteral(e: Expr): boolean {
  return e.k === 'num' && e.v.isNegative();
}
function isFracLiteral(e: Expr): boolean {
  return e.k === 'num' && !e.v.isInteger();
}

/** Formatea la expresión con la notación escolar (× ÷ − ² √). */
export function format(e: Expr): string {
  return fmt(e, true);
}

function fmt(e: Expr, leftmost: boolean): string {
  switch (e.k) {
    case 'num': {
      const s = e.v.toString();
      return isNegLiteral(e) && !leftmost ? `(${s})` : s;
    }
    case 'pow': {
      if (!SUP[e.exp]) throw new MathError('Exponente no representable');
      const b = e.base;
      const needParen = b.k !== 'num' || isNegLiteral(b) || isFracLiteral(b);
      const inner = needParen ? `(${fmt(b, true)})` : fmt(b, true);
      return inner + SUP[e.exp];
    }
    case 'sqrt': {
      const a = e.arg;
      const atom = a.k === 'num' && a.v.isInteger() && !a.v.isNegative();
      return atom ? `√${fmt(a, true)}` : `√(${fmt(a, true)})`;
    }
    case 'bin': {
      const p = PREC[e.op];
      const left = wrap(e.a, p, false, leftmost);
      const right = wrap(e.b, p, true, false);
      return left + SYM[e.op] + right;
    }
  }
}

function wrap(child: Expr, parentPrec: number, isRight: boolean, leftmost: boolean): string {
  if (child.k === 'bin') {
    const cp = PREC[child.op];
    if (cp < parentPrec || (isRight && cp === parentPrec)) return `(${fmt(child, true)})`;
    return fmt(child, leftmost);
  }
  if (child.k === 'num' && isFracLiteral(child) && parentPrec === 2) {
    // una fracción junto a × o ÷ se lee como literal (convención escolar),
    // pero si es negativa necesita paréntesis
    return fmt(child, leftmost);
  }
  return fmt(child, leftmost);
}

/* ------------------------------------------------------------------ */
/* Analizador sintáctico (sin eval)                                    */
/* ------------------------------------------------------------------ */

type Tok =
  | { t: 'num'; v: number }
  | { t: 'op'; v: '+' | '-' | '*' | '/' | 'frac' }
  | { t: '('; v?: undefined }
  | { t: ')'; v?: undefined }
  | { t: 'sup'; v: number }
  | { t: 'sqrt'; v?: undefined };

function tokenize(s: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === ' ') {
      i++;
      continue;
    }
    if (c >= '0' && c <= '9') {
      let j = i;
      while (j < s.length && s[j] >= '0' && s[j] <= '9') j++;
      out.push({ t: 'num', v: parseInt(s.slice(i, j), 10) });
      i = j;
      continue;
    }
    if (c === '+') out.push({ t: 'op', v: '+' });
    else if (c === '−' || c === '-') out.push({ t: 'op', v: '-' });
    else if (c === '×' || c === '*') out.push({ t: 'op', v: '*' });
    else if (c === '÷') out.push({ t: 'op', v: '/' });
    else if (c === '/') out.push({ t: 'op', v: 'frac' });
    else if (c === '(') out.push({ t: '(' });
    else if (c === ')') out.push({ t: ')' });
    else if (c === '²') out.push({ t: 'sup', v: 2 });
    else if (c === '³') out.push({ t: 'sup', v: 3 });
    else if (c === '√') out.push({ t: 'sqrt' });
    else throw new MathError(`Carácter inesperado: ${c}`);
    i++;
  }
  return out;
}

/**
 * Gramática:
 *  expr   := term (('+'|'-') term)*
 *  term   := unary (('*'|'/') unary)*
 *  unary  := '-' unary | power
 *  power  := atom sup*
 *  atom   := NUM ('/' NUM)? | '(' expr ')' | '√' atom
 */
export function parse(s: string): Expr {
  const toks = tokenize(s);
  let p = 0;
  const peek = () => toks[p];
  const eat = () => toks[p++];

  function expr(): Expr {
    let left = term();
    while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = eat().v as BinOp;
      left = { k: 'bin', op, a: left, b: term() };
    }
    return left;
  }
  function term(): Expr {
    let left = unary();
    while (peek() && peek().t === 'op' && (peek().v === '*' || peek().v === '/')) {
      const op = eat().v as BinOp;
      left = { k: 'bin', op, a: left, b: unary() };
    }
    return left;
  }
  function unary(): Expr {
    const t = peek();
    if (t && t.t === 'op' && t.v === '-') {
      eat();
      const inner = unary();
      if (inner.k === 'num') return { k: 'num', v: inner.v.neg() };
      return { k: 'bin', op: '-', a: num(0), b: inner };
    }
    return power();
  }
  function power(): Expr {
    let base = atom();
    while (peek() && peek().t === 'sup') {
      base = { k: 'pow', base, exp: eat().v as number };
    }
    return base;
  }
  function atom(): Expr {
    const t = eat();
    if (!t) throw new MathError('Fin inesperado');
    if (t.t === 'num') {
      const n = peek();
      if (n && n.t === 'op' && n.v === 'frac') {
        eat();
        const d = eat();
        if (!d || d.t !== 'num') throw new MathError('Fracción mal formada');
        if (d.v === 0) throw new MathError('División por cero');
        return num(t.v, d.v);
      }
      return num(t.v);
    }
    if (t.t === '(') {
      const e = expr();
      const c = eat();
      if (!c || c.t !== ')') throw new MathError('Falta paréntesis');
      return e;
    }
    if (t.t === 'sqrt') return { k: 'sqrt', arg: atom() };
    throw new MathError('Símbolo inesperado');
  }

  const e = expr();
  if (p !== toks.length) throw new MathError('Sobran símbolos');
  return e;
}
