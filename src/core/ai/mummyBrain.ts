import { BALANCE } from '../../config/balance';
import { Cell } from '../level/types';
import { NavGraph } from '../nav/navGraph';
import { astar } from '../nav/pathfinding';
import { GridMover, MoveIntent } from '../physics/mover';

/**
 * Cerebro de una momia: calcula rutas con A* sobre el grafo de navegación
 * (recalculando periódicamente, no en cada frame) y traduce la ruta en una
 * intención de movimiento para el GridMover, igual que el teclado del jugador.
 */
export class MummyBrain {
  path: number[] = [];
  private sinceReplan = Infinity;
  private lastTarget = -1;
  private stuckTime = 0;
  replans = 0;

  constructor(
    private graph: NavGraph,
    readonly mover: GridMover,
  ) {}

  setGraph(g: NavGraph) {
    this.graph = g;
    this.path = [];
    this.sinceReplan = Infinity;
  }

  resetPlan() {
    this.path = [];
    this.sinceReplan = Infinity;
    this.lastTarget = -1;
  }

  /**
   * @param target casilla objetivo (jugador)
   * @param penalty nodos con costo extra (rutas de otras momias)
   */
  think(dt: number, target: Cell, penalty?: Map<number, number>): MoveIntent {
    this.sinceReplan += dt;
    const goal = this.graph.idNear(target.x, target.y);
    const here = this.currentNode();
    const cfg = BALANCE.mummy;
    const targetChanged = goal !== this.lastTarget;
    if (
      this.sinceReplan >= cfg.replanInterval ||
      (targetChanged && this.sinceReplan >= cfg.minReplanInterval) ||
      this.path.length === 0 ||
      !this.path.includes(here) ||
      this.stuckTime > 0.8
    ) {
      this.replan(here, goal, penalty);
    }
    if (this.mover.moved < 1e-5 && !this.mover.falling) this.stuckTime += dt;
    else this.stuckTime = 0;
    return this.intentFromPath(here);
  }

  private currentNode(): number {
    const c = this.mover.logicalCell();
    return this.graph.idNear(c.x, c.y);
  }

  private replan(here: number, goal: number, penalty?: Map<number, number>) {
    this.sinceReplan = 0;
    this.lastTarget = goal;
    this.stuckTime = 0;
    this.replans++;
    if (here < 0 || goal < 0) {
      this.path = [];
      return;
    }
    this.path = astar(this.graph, here, goal, { penalty }) ?? [];
  }

  private intentFromPath(here: number): MoveIntent {
    if (this.mover.falling) return { dx: 0, dy: 0 };
    // descartar nodos ya alcanzados
    const idx = this.path.indexOf(here);
    if (idx > 0) this.path = this.path.slice(idx);
    if (this.path.length < 2) {
      // en el destino: acercarse al centro exacto del objetivo
      return { dx: 0, dy: 0 };
    }
    const cur = this.graph.nodes[this.path[0]];
    const next = this.graph.nodes[this.path[1]];
    const m = this.mover;
    if (next.x === cur.x) {
      // movimiento vertical por escalera
      if (!m.alignedY && Math.abs(m.y - next.y) < 1 && Math.abs(m.y - next.y) > 0) {
        return { dx: 0, dy: next.y < m.y ? -1 : 1 };
      }
      return { dx: 0, dy: next.y < cur.y ? -1 : 1 };
    }
    return { dx: next.x > cur.x ? 1 : -1, dy: 0 };
  }

  /** nodos de la ruta planificada (para penalizar a otras momias y depurar) */
  plannedNodes(): number[] {
    return this.path;
  }
}
