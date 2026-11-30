import { LevelGrid } from '../level/grid';
import { Cell } from '../level/types';

export interface MoveIntent {
  dx: -1 | 0 | 1;
  dy: -1 | 0 | 1;
}

export interface MoverSpeeds {
  walk: number;
  climb: number;
  fall: number;
}

export type MoverState = 'idle' | 'walk' | 'climb' | 'fall';

const EPS = 1e-4;

function approach(v: number, target: number, step: number): number {
  if (Math.abs(target - v) <= step) return target;
  return v + Math.sign(target - v) * step;
}

/**
 * Movimiento en grilla con interpolación continua, común al jugador y a las
 * momias. Coordenadas en casillas: (x, y) es la casilla de los pies; valores
 * enteros significan alineado con la grilla.
 * Reglas: se camina sobre suelo sólido o escaleras, se sube/baja por
 * escaleras y se cae al pisar un hueco. No hay saltos.
 */
export class GridMover {
  x: number;
  y: number;
  state: MoverState = 'idle';
  facing: -1 | 1 = 1;
  falling = false;
  private fallTarget = 0;
  /** distancia recorrida en el último paso (para sonidos/animación) */
  moved = 0;

  constructor(
    private grid: LevelGrid,
    start: Cell,
  ) {
    this.x = start.x;
    this.y = start.y;
  }

  setGrid(grid: LevelGrid) {
    this.grid = grid;
  }

  reset(c: Cell) {
    this.x = c.x;
    this.y = c.y;
    this.falling = false;
    this.state = 'idle';
  }

  get cellX() {
    return Math.round(this.x);
  }
  get cellY() {
    return Math.round(this.y);
  }
  get alignedX() {
    return Math.abs(this.x - Math.round(this.x)) < EPS;
  }
  get alignedY() {
    return Math.abs(this.y - Math.round(this.y)) < EPS;
  }

  /** casilla "lógica" (si cae, la de aterrizaje) */
  logicalCell(): Cell {
    if (this.falling) return { x: this.cellX, y: this.fallTarget };
    return { x: this.cellX, y: this.cellY };
  }

  canClimb(dy: -1 | 1): boolean {
    const g = this.grid;
    const c = this.cellX;
    if (!this.alignedY) return true; // a mitad de escalera
    const cy = this.cellY;
    if (dy < 0) return g.isLadder(c, cy) && !g.isSolid(c, cy - 1);
    return !g.isSolid(c, cy + 1) && (g.isLadder(c, cy + 1) || g.isLadder(c, cy));
  }

  update(dt: number, intent: MoveIntent, speeds: MoverSpeeds): void {
    const g = this.grid;
    const startX = this.x;
    const startY = this.y;
    dt = Math.min(dt, 0.05);

    if (this.falling) {
      this.y = approach(this.y, this.fallTarget, speeds.fall * dt);
      if (Math.abs(this.y - this.fallTarget) < EPS) {
        this.y = this.fallTarget;
        this.falling = false;
      }
      this.state = 'fall';
      this.finish(startX, startY);
      return;
    }

    if (this.alignedX) this.x = Math.round(this.x);
    if (this.alignedY) this.y = Math.round(this.y);

    const cx = this.cellX;
    const cy = this.cellY;

    // ¿empezar a caer?
    if (this.alignedY && !g.isStandable(cx, cy)) {
      if (this.alignedX) {
        this.falling = true;
        this.fallTarget = g.landing(cx, cy).y;
        this.state = 'fall';
        this.update(0, intent, speeds);
        return;
      }
      this.x = approach(this.x, cx, speeds.walk * dt);
      this.state = 'walk';
      this.finish(startX, startY);
      return;
    }

    let acted = false;
    if (intent.dy !== 0 && this.canClimb(intent.dy)) {
      acted = true;
      if (!this.alignedX) {
        this.x = approach(this.x, cx, speeds.climb * dt);
        this.state = 'climb';
      } else {
        const target = this.alignedY ? cy + intent.dy : intent.dy < 0 ? Math.floor(this.y) : Math.ceil(this.y);
        this.y = approach(this.y, target, speeds.climb * dt);
        this.state = 'climb';
      }
    } else if (intent.dx !== 0) {
      acted = true;
      this.facing = intent.dx;
      if (!this.alignedY) {
        // a mitad de escalera: primero alinear con la fila más cercana
        this.y = approach(this.y, Math.round(this.y), speeds.climb * dt);
        this.state = 'climb';
      } else {
        let target: number;
        if (this.alignedX) target = cx + intent.dx;
        else target = intent.dx > 0 ? Math.ceil(this.x) : Math.floor(this.x);
        if (g.isSolid(target, cy)) {
          this.state = 'idle';
          acted = false;
        } else {
          this.x = approach(this.x, target, speeds.walk * dt);
          this.state = 'walk';
        }
      }
    }

    if (!acted) {
      if (!this.alignedY && g.isLadder(cx, cy)) this.state = 'climb';
      else if (g.isLadder(cx, cy) && !g.isSolid(cx, cy + 1) && !this.isOnFloor()) this.state = 'climb';
      else this.state = 'idle';
    }
    this.finish(startX, startY);
  }

  /** ¿está apoyado sobre suelo sólido o en lo alto de una escalera? */
  isOnFloor(): boolean {
    const g = this.grid;
    return g.isSolid(this.cellX, this.cellY + 1) || (g.isLadder(this.cellX, this.cellY + 1) && !g.isLadder(this.cellX, this.cellY));
  }

  private finish(sx: number, sy: number) {
    this.moved = Math.abs(this.x - sx) + Math.abs(this.y - sy);
  }
}
