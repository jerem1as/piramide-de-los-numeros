import { NavGraph } from './navGraph';

/** Búsqueda en anchura: cantidad mínima de movimientos (ignora costos). */
export function bfs(graph: NavGraph, start: number, goal: number): number[] | null {
  if (start < 0 || goal < 0) return null;
  const prev = new Int32Array(graph.nodes.length).fill(-2);
  prev[start] = -1;
  const queue = [start];
  let head = 0;
  while (head < queue.length) {
    const u = queue[head++];
    if (u === goal) break;
    for (const e of graph.edges[u]) {
      if (prev[e.to] === -2) {
        prev[e.to] = u;
        queue.push(e.to);
      }
    }
  }
  if (prev[goal] === -2) return null;
  return rebuild(prev, goal);
}

/** distancias BFS desde un nodo a todos los demás (Infinity si no alcanzable) */
export function bfsDistances(graph: NavGraph, start: number): Float64Array {
  const dist = new Float64Array(graph.nodes.length).fill(Infinity);
  if (start < 0) return dist;
  dist[start] = 0;
  const queue = [start];
  let head = 0;
  while (head < queue.length) {
    const u = queue[head++];
    for (const e of graph.edges[u]) {
      if (dist[e.to] === Infinity) {
        dist[e.to] = dist[u] + 1;
        queue.push(e.to);
      }
    }
  }
  return dist;
}

/** Montículo binario mínimo simple para A*. */
class MinHeap {
  private items: number[] = [];
  private prio: number[] = [];
  get size() {
    return this.items.length;
  }
  push(item: number, p: number) {
    this.items.push(item);
    this.prio.push(p);
    let i = this.items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.prio[parent] <= this.prio[i]) break;
      this.swap(i, parent);
      i = parent;
    }
  }
  pop(): number {
    const top = this.items[0];
    const lastI = this.items.pop()!;
    const lastP = this.prio.pop()!;
    if (this.items.length) {
      this.items[0] = lastI;
      this.prio[0] = lastP;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < this.items.length && this.prio[l] < this.prio[m]) m = l;
        if (r < this.items.length && this.prio[r] < this.prio[m]) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }
  private swap(a: number, b: number) {
    [this.items[a], this.items[b]] = [this.items[b], this.items[a]];
    [this.prio[a], this.prio[b]] = [this.prio[b], this.prio[a]];
  }
}

export interface AStarOptions {
  /** costo extra por entrar a ciertos nodos (p. ej. rutas de otras momias) */
  penalty?: Map<number, number>;
}

/**
 * A* con heurística admisible |dx| + 0.5·|dy| (caer cuesta 0.5 por fila,
 * subir 1 por fila, caminar 1 por columna).
 */
export function astar(graph: NavGraph, start: number, goal: number, opts: AStarOptions = {}): number[] | null {
  if (start < 0 || goal < 0) return null;
  const n = graph.nodes.length;
  const g = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-2);
  const closed = new Uint8Array(n);
  const goalNode = graph.nodes[goal];
  const h = (i: number) => {
    const c = graph.nodes[i];
    return Math.abs(c.x - goalNode.x) + 0.5 * Math.abs(c.y - goalNode.y);
  };
  g[start] = 0;
  prev[start] = -1;
  const open = new MinHeap();
  open.push(start, h(start));
  while (open.size) {
    const u = open.pop();
    if (closed[u]) continue;
    if (u === goal) return rebuild(prev, goal);
    closed[u] = 1;
    for (const e of graph.edges[u]) {
      const extra = opts.penalty?.get(e.to) ?? 0;
      const ng = g[u] + e.cost + extra;
      if (ng < g[e.to]) {
        g[e.to] = ng;
        prev[e.to] = u;
        open.push(e.to, ng + h(e.to));
      }
    }
  }
  return null;
}

function rebuild(prev: Int32Array, goal: number): number[] {
  const path: number[] = [];
  for (let c = goal; c !== -1; c = prev[c]) path.push(c);
  return path.reverse();
}
