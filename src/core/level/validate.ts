import { BALANCE } from '../../config/balance';
import { LevelGrid } from './grid';
import { Cell, ParsedLevel } from './types';
import { NavGraph, NavEdge } from '../nav/navGraph';
import { bfsDistances } from '../nav/pathfinding';

export interface ValidationReport {
  ok: boolean;
  errors: string[];
  /** conectores (escaleras/huecos) cuya eliminación aislaría algún objeto clave */
  criticalConnectors: string[];
  /** distancia (pasos) entre el jugador y el sarcófago más cercano */
  minSpawnDistance: number;
}

export interface ValidationOptions {
  /** máximo de conectores críticos admitidos (rutas alternativas) */
  maxCriticalConnectors?: number;
  minSpawnDistance?: number;
}

const fmtCell = (c: Cell) => `(${c.x},${c.y})`;

/** Valida que un nivel sea jugable y justo. */
export function validateLevel(level: ParsedLevel, opts: ValidationOptions = {}): ValidationReport {
  const errors: string[] = [];
  const grid = LevelGrid.from(level);
  const graph = new NavGraph(grid);
  const maxCritical = opts.maxCriticalConnectors ?? 2;
  const minSpawn = opts.minSpawnDistance ?? BALANCE.mummy.minSpawnDistance;

  // bordes cerrados
  for (let x = 0; x < level.width; x++) {
    if (!grid.isSolid(x, 0) || !grid.isSolid(x, level.height - 1)) errors.push(`Borde abierto en columna ${x}`);
  }
  for (let y = 0; y < level.height; y++) {
    if (!grid.isSolid(0, y) || !grid.isSolid(level.width - 1, y)) errors.push(`Borde abierto en fila ${y}`);
  }

  const n = level.def.operations;
  if (n < 1) errors.push('Debe haber al menos una operación');
  if (level.opLevers.length !== n) errors.push(`Palancas de operación: ${level.opLevers.length} ≠ ${n}`);
  if (level.resultLevers.length !== n) errors.push(`Palancas de resultado: ${level.resultLevers.length} ≠ ${n}`);
  if (level.def.enemies.count < 1) errors.push('Debe haber al menos una momia');

  // los objetos deben estar apoyados sobre suelo firme
  const onFloor = (c: Cell) => grid.isSolid(c.x, c.y + 1) && !grid.isLadder(c.x, c.y);
  const keyObjects: [string, Cell][] = [
    ['jugador', level.player],
    ['cetro', level.scepter],
    ['salida', level.exit],
    ...level.opLevers.map((c, i) => [`operación ${i}`, c] as [string, Cell]),
    ...level.resultLevers.map((c, i) => [`resultado ${i}`, c] as [string, Cell]),
  ];
  for (const [name, c] of keyObjects) {
    if (!onFloor(c)) errors.push(`${name} ${fmtCell(c)} no está sobre suelo firme`);
  }
  for (const c of level.sarcophagi) {
    if (!onFloor(c)) errors.push(`sarcófago ${fmtCell(c)} no está sobre suelo firme`);
    if (grid.isSolid(c.x, c.y - 1)) errors.push(`sarcófago ${fmtCell(c)} sin espacio arriba`);
  }
  if (grid.isSolid(level.exit.x, level.exit.y - 1)) errors.push('la salida necesita dos casillas de alto');

  // espacio para las placas de las palancas
  const levers = [
    ...level.opLevers.map((c) => ({ c, op: true })),
    ...level.resultLevers.map((c) => ({ c, op: false })),
  ];
  for (const { c } of levers) {
    if (grid.isSolid(c.x, c.y - 1) || grid.isSolid(c.x, c.y - 2)) errors.push(`palanca ${fmtCell(c)} sin espacio para su placa`);
  }
  for (let i = 0; i < levers.length; i++) {
    for (let j = i + 1; j < levers.length; j++) {
      const a = levers[i];
      const b = levers[j];
      if (a.c.y !== b.c.y) continue;
      const need = a.op && b.op ? 6 : a.op || b.op ? 4 : 3;
      if (Math.abs(a.c.x - b.c.x) < need) errors.push(`palancas demasiado juntas ${fmtCell(a.c)} ${fmtCell(b.c)}`);
    }
  }

  const start = graph.id(level.player.x, level.player.y);
  if (start < 0) {
    errors.push('El jugador no está en una casilla transitable');
    return { ok: false, errors, criticalConnectors: [], minSpawnDistance: 0 };
  }

  const reach = graph.reachable(start);
  const back = graph.reverseReachable(start);
  for (const [name, c] of keyObjects) {
    const id = graph.id(c.x, c.y);
    if (id < 0 || !reach.has(id)) errors.push(`${name} ${fmtCell(c)} inalcanzable`);
  }
  // sin trampas: desde cualquier lugar alcanzable se puede volver al inicio
  for (const id of reach) {
    if (!back.has(id)) {
      errors.push(`zona sin retorno en ${fmtCell(graph.nodes[id])}`);
      break;
    }
  }
  // las momias deben poder llegar al jugador y no aparecer encima
  const dist = bfsDistances(graph, start);
  let minSpawnDistance = Infinity;
  for (const s of level.sarcophagi) {
    const id = graph.id(s.x, s.y);
    if (id < 0 || !back.has(id)) errors.push(`sarcófago ${fmtCell(s)} sin camino hacia el jugador`);
    else minSpawnDistance = Math.min(minSpawnDistance, dist[id]);
  }
  if (minSpawnDistance < minSpawn) errors.push(`sarcófago demasiado cerca del jugador (${minSpawnDistance} pasos)`);

  // rutas alternativas: ningún conector debe ser imprescindible (con tolerancia)
  const critical = findCriticalConnectors(graph, start, keyObjects.map(([, c]) => c));
  if (critical.length > maxCritical) {
    errors.push(`pocas rutas alternativas: ${critical.length} conectores críticos (${critical.join(', ')})`);
  }

  return { ok: errors.length === 0, errors, criticalConnectors: critical, minSpawnDistance };
}

function connectorKey(graph: NavGraph, from: number, e: NavEdge): string | null {
  if (e.kind === 'walk') return null;
  const a = graph.nodes[from];
  const b = graph.nodes[e.to];
  const g = graph.grid;
  if (a.x === b.x) {
    // escalera: identificar el tramo por la casilla de escalera más alta
    let x = a.x;
    let y = g.isLadder(x, Math.max(a.y, b.y)) ? Math.max(a.y, b.y) : Math.min(a.y, b.y);
    while (g.isLadder(x, y - 1)) y--;
    return `escalera ${x}:${y}`;
  }
  return `hueco ${b.x}:${a.y}`;
}

function findCriticalConnectors(graph: NavGraph, start: number, targets: Cell[]): string[] {
  const groups = new Map<string, Set<string>>();
  graph.edges.forEach((es, u) =>
    es.forEach((e, i) => {
      const k = connectorKey(graph, u, e);
      if (!k) return;
      if (!groups.has(k)) groups.set(k, new Set());
      groups.get(k)!.add(`${u}:${i}`);
    }),
  );
  const targetIds = targets.map((c) => graph.id(c.x, c.y)).filter((id) => id >= 0);
  const critical: string[] = [];
  for (const [key, blocked] of groups) {
    const seen = new Set<number>([start]);
    const queue = [start];
    while (queue.length) {
      const u = queue.shift()!;
      graph.edges[u].forEach((e, i) => {
        if (blocked.has(`${u}:${i}`) || seen.has(e.to)) return;
        seen.add(e.to);
        queue.push(e.to);
      });
    }
    if (targetIds.some((t) => !seen.has(t))) critical.push(key);
  }
  return critical;
}
