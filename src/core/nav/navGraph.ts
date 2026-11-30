import { LevelGrid } from '../level/grid';
import { Cell } from '../level/types';

export type EdgeKind = 'walk' | 'climb' | 'fall';

export interface NavEdge {
  to: number;
  cost: number;
  kind: EdgeKind;
}

/**
 * Grafo de navegación: un nodo por casilla en la que una entidad puede
 * permanecer. Las aristas replican exactamente las reglas de movimiento del
 * motor (caminar, subir/bajar escaleras y caer por huecos).
 */
export class NavGraph {
  readonly nodeIndex: Int32Array;
  readonly nodes: Cell[] = [];
  readonly edges: NavEdge[][] = [];

  constructor(readonly grid: LevelGrid) {
    const { width, height } = grid;
    this.nodeIndex = new Int32Array(width * height).fill(-1);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (grid.isStandable(x, y)) {
          this.nodeIndex[y * width + x] = this.nodes.length;
          this.nodes.push({ x, y });
        }
      }
    }
    for (const n of this.nodes) this.edges.push(this.computeEdges(n));
  }

  id(x: number, y: number): number {
    if (!this.grid.inBounds(x, y)) return -1;
    return this.nodeIndex[y * this.grid.width + x];
  }

  /** nodo más cercano (en la misma columna, hacia abajo) para una casilla arbitraria */
  idNear(x: number, y: number): number {
    const direct = this.id(x, y);
    if (direct >= 0) return direct;
    if (this.grid.isSolid(x, y)) return -1;
    const l = this.grid.landing(x, y);
    return this.id(l.x, l.y);
  }

  private computeEdges(n: Cell): NavEdge[] {
    const g = this.grid;
    const out: NavEdge[] = [];
    const push = (c: Cell, cost: number, kind: EdgeKind) => {
      const id = this.id(c.x, c.y);
      if (id >= 0) out.push({ to: id, cost, kind });
    };
    for (const dx of [-1, 1]) {
      const nx = n.x + dx;
      if (g.isSolid(nx, n.y)) continue;
      if (g.isStandable(nx, n.y)) push({ x: nx, y: n.y }, 1, 'walk');
      else {
        const l = g.landing(nx, n.y);
        push(l, 1 + 0.5 * (l.y - n.y), 'fall');
      }
    }
    if (g.isLadder(n.x, n.y) && !g.isSolid(n.x, n.y - 1)) push({ x: n.x, y: n.y - 1 }, 1, 'climb');
    if (!g.isSolid(n.x, n.y + 1) && (g.isLadder(n.x, n.y + 1) || g.isLadder(n.x, n.y))) {
      if (g.isStandable(n.x, n.y + 1)) push({ x: n.x, y: n.y + 1 }, 1, 'climb');
      else {
        const l = g.landing(n.x, n.y + 1);
        push(l, 1 + 0.5 * (l.y - n.y), 'fall');
      }
    }
    return out;
  }

  /** conjunto de nodos alcanzables desde `start` */
  reachable(start: number): Set<number> {
    const seen = new Set<number>([start]);
    const queue = [start];
    while (queue.length) {
      const u = queue.shift()!;
      for (const e of this.edges[u]) {
        if (!seen.has(e.to)) {
          seen.add(e.to);
          queue.push(e.to);
        }
      }
    }
    return seen;
  }

  /** grafo inverso para comprobar que se puede volver desde cualquier lugar */
  reverseReachable(target: number): Set<number> {
    const rev: number[][] = this.nodes.map(() => []);
    this.edges.forEach((es, u) => es.forEach((e) => rev[e.to].push(u)));
    const seen = new Set<number>([target]);
    const queue = [target];
    while (queue.length) {
      const u = queue.shift()!;
      for (const v of rev[u]) {
        if (!seen.has(v)) {
          seen.add(v);
          queue.push(v);
        }
      }
    }
    return seen;
  }
}
