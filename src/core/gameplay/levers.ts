import { Operation } from '../math/generator';
import { Cell } from '../level/types';
import { Rng } from '../rng';

export type LeverKind = 'op' | 'result';
export type LeverState = 'idle' | 'active' | 'resolved';

export interface Lever {
  id: number;
  kind: LeverKind;
  cell: Cell;
  label: string;
  /** índice de la operación (para palancas de operación) o de la operación cuyo resultado muestra */
  opIndex: number;
  state: LeverState;
}

export type InteractResult =
  | { type: 'selected'; lever: Lever; previous: Lever | null }
  | { type: 'deselected'; lever: Lever }
  | { type: 'correct'; op: Lever; result: Lever }
  | { type: 'wrong'; op: Lever; result: Lever }
  | { type: 'noActive'; lever: Lever }
  | { type: 'alreadyResolved'; lever: Lever };

/**
 * Sistema de palancas: una operación activa como máximo; al accionar la
 * palanca del resultado correcto ambas quedan resueltas para siempre.
 */
export class LeverSystem {
  readonly levers: Lever[] = [];
  activeOp: Lever | null = null;

  constructor(
    readonly operations: Operation[],
    opCells: Cell[],
    resultCells: Cell[],
    rng: Rng,
  ) {
    if (opCells.length !== operations.length || resultCells.length !== operations.length) {
      throw new Error('La cantidad de palancas no coincide con las operaciones');
    }
    const resultOrder = pickResultAssignment(opCells, resultCells, rng);
    operations.forEach((op, i) => {
      this.levers.push({ id: this.levers.length, kind: 'op', cell: opCells[i], label: op.text, opIndex: i, state: 'idle' });
    });
    operations.forEach((op, i) => {
      this.levers.push({
        id: this.levers.length,
        kind: 'result',
        cell: resultCells[resultOrder[i]],
        label: op.answer,
        opIndex: i,
        state: 'idle',
      });
    });
  }

  get opLevers() {
    return this.levers.filter((l) => l.kind === 'op');
  }
  get resultLevers() {
    return this.levers.filter((l) => l.kind === 'result');
  }
  get resolvedCount() {
    return this.opLevers.filter((l) => l.state === 'resolved').length;
  }
  get total() {
    return this.operations.length;
  }
  allResolved(): boolean {
    return this.resolvedCount === this.total;
  }

  interact(lever: Lever): InteractResult {
    if (lever.state === 'resolved') return { type: 'alreadyResolved', lever };
    if (lever.kind === 'op') {
      if (this.activeOp === lever) {
        lever.state = 'idle';
        this.activeOp = null;
        return { type: 'deselected', lever };
      }
      const previous = this.activeOp;
      if (previous) previous.state = 'idle';
      lever.state = 'active';
      this.activeOp = lever;
      return { type: 'selected', lever, previous };
    }
    if (!this.activeOp) return { type: 'noActive', lever };
    const op = this.activeOp;
    const opValue = this.operations[op.opIndex].value;
    const resValue = this.operations[lever.opIndex].value;
    if (opValue.equals(resValue)) {
      op.state = 'resolved';
      lever.state = 'resolved';
      this.activeOp = null;
      return { type: 'correct', op, result: lever };
    }
    return { type: 'wrong', op, result: lever };
  }

  clearSelection() {
    if (this.activeOp) this.activeOp.state = 'idle';
    this.activeOp = null;
  }

  /** palanca a la que el jugador puede llegar desde la casilla dada */
  leverAt(x: number, y: number, range: number): Lever | null {
    let best: Lever | null = null;
    let bestD = Infinity;
    for (const l of this.levers) {
      if (l.cell.y !== Math.round(y)) continue;
      const d = Math.abs(l.cell.x - x);
      if (d <= range && d < bestD) {
        best = l;
        bestD = d;
      }
    }
    return best;
  }
}

/**
 * Asigna resultados a las posiciones de resultado intentando que ningún
 * resultado quede cerca de su propia operación.
 */
function pickResultAssignment(opCells: Cell[], resultCells: Cell[], rng: Rng): number[] {
  const n = opCells.length;
  let best: number[] = [...Array(n).keys()];
  let bestScore = -Infinity;
  for (let attempt = 0; attempt < 40; attempt++) {
    const perm = rng.shuffle([...Array(n).keys()]);
    let minDist = Infinity;
    for (let i = 0; i < n; i++) {
      const a = opCells[i];
      const b = resultCells[perm[i]];
      minDist = Math.min(minDist, Math.abs(a.x - b.x) + Math.abs(a.y - b.y) * 2);
    }
    if (minDist > bestScore) {
      bestScore = minDist;
      best = perm;
    }
  }
  return best;
}
