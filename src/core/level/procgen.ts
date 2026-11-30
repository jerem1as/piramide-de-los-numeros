import { BALANCE } from '../../config/balance';
import { Rng, hashString } from '../rng';
import { LevelGrid, parseLevel } from './grid';
import { Cell, LevelDef, ParsedLevel } from './types';
import { validateLevel, ValidationReport } from './validate';
import { NavGraph } from '../nav/navGraph';
import { bfsDistances } from '../nav/pathfinding';

const W = BALANCE.screen.cols;
const H = BALANCE.screen.rows;

export interface GeneratedLevel {
  def: LevelDef;
  level: ParsedLevel;
  report: ValidationReport;
  attempts: number;
}

/** Parámetros de dificultad de una etapa del modo infinito. */
export function stageParams(stage: number) {
  const c = BALANCE.infinite;
  const s = stage - 1;
  const operations = Math.min(c.maxOperations, c.baseOperations + Math.floor(s / 2));
  const mummies = Math.min(c.maxMummies, c.baseMummies + Math.floor(s / 4));
  return {
    operations,
    mummies,
    speed: Math.min(c.maxSpeed, c.baseSpeed + s * c.speedPerStage),
    spawnDelay: Math.max(c.minSpawnDelay, c.baseSpawnDelay - s * c.spawnDelayPerStage),
    stories: Math.min(5, 3 + Math.floor(s / 3)),
    parTime: c.parTimeBase + operations * c.parTimePerOp,
  };
}

/**
 * Genera un nivel procedural a partir de una semilla y una etapa.
 * Cada candidato se valida; si falla se intenta con otra sub-semilla.
 */
export function generateLevel(seed: string, stage: number): GeneratedLevel {
  const p = stageParams(stage);
  for (let attempt = 1; attempt <= 400; attempt++) {
    const rng = new Rng(hashString(`${seed}#${stage}#${attempt}`));
    const def = buildCandidate(rng, stage, p);
    if (!def) continue;
    let level: ParsedLevel;
    try {
      level = parseLevel(def);
    } catch {
      continue;
    }
    const report = validateLevel(level, { maxCriticalConnectors: 0 });
    if (report.ok) return { def, level, report, attempts: attempt };
  }
  throw new Error(`No se pudo generar un nivel válido (semilla ${seed}, etapa ${stage})`);
}

type Grid = string[][];

function buildCandidate(rng: Rng, stage: number, p: ReturnType<typeof stageParams>): LevelDef | null {
  const g: Grid = Array.from({ length: H }, (_, y) =>
    Array.from({ length: W }, (_, x) => (y === 0 || y === H - 1 || x === 0 || x === W - 1 ? '#' : '.')),
  );
  const k = p.stories;
  const storyH = k >= 5 ? 5 : k === 4 ? 6 : 7;
  const floors: number[] = [];
  for (let i = 0; i < k; i++) floors.push(H - 1 - i * storyH);
  const topStand = floors[k - 1] - 1;
  // techo decorativo sobre el piso superior
  for (let y = 1; y < topStand - (storyH - 1); y++) for (let x = 1; x < W - 1; x++) g[y][x] = '#';

  // pisos intermedios con huecos
  const holes = new Map<number, number[]>();
  for (let i = 1; i < k; i++) {
    const f = floors[i];
    for (let x = 1; x < W - 1; x++) g[f][x] = '#';
    const hs: number[] = [];
    const holeCount = rng.int(1, 2);
    for (let h = 0; h < holeCount; h++) {
      const w = rng.int(1, 2);
      const x0 = rng.int(3, W - 4 - w);
      for (let x = x0; x < x0 + w; x++) {
        g[f][x] = '.';
        hs.push(x);
      }
    }
    holes.set(f, hs);
  }

  // escaleras entre pisos consecutivos (al menos dos por tramo)
  const ladderCols = new Map<number, number[]>();
  for (let i = 1; i < k; i++) {
    const upper = floors[i];
    const lowerFloor = floors[i - 1];
    const count = rng.int(2, 3);
    const cols: number[] = [];
    let tries = 0;
    while (cols.length < count && tries++ < 200) {
      const x = rng.int(2, W - 3);
      if (cols.some((c) => Math.abs(c - x) < 7)) continue;
      if (g[upper][x] !== '#' || g[upper][x - 1] !== '#' || g[upper][x + 1] !== '#') continue;
      if (i > 1 && g[lowerFloor][x] !== '#') continue;
      if ((ladderCols.get(lowerFloor) ?? []).some((c) => Math.abs(c - x) < 2)) continue;
      cols.push(x);
    }
    if (cols.length < 2) return null;
    for (const x of cols) for (let y = upper; y < lowerFloor; y++) g[y][x] = 'H';
    ladderCols.set(upper, cols);
  }

  // paredes internas ocasionales que fuerzan rutas
  for (let i = 0; i < k; i++) {
    if (!rng.chance(0.3 + stage * 0.02)) continue;
    const f = floors[i];
    const top = i === k - 1 ? topStand - (storyH - 2) : floors[i + 1] + 1;
    const x = rng.int(8, W - 9);
    let ok = true;
    for (let y = top; y < f; y++) if (g[y][x] !== '.' || g[y][x - 1] === 'H' || g[y][x + 1] === 'H') ok = false;
    if (!ok) continue;
    // deja un pasadizo bajo (dos casillas) o la pared completa
    const low = rng.chance(0.5);
    for (let y = top; y < f - (low ? 2 : 0); y++) g[y][x] = '#';
  }

  const tmpDef = (): LevelDef => ({
    id: 0,
    name: '',
    zone: '',
    width: W,
    height: H,
    map: g.map((r) => r.join('')),
    enemies: { count: 1, speed: 0.7, spawnDelay: 10 },
    operations: 0,
    parTime: 100,
  });

  let parsed: ParsedLevel;
  try {
    // marcador temporal de jugador/cetro/salida para poder parsear
    const d = tmpDef();
    d.map = d.map.slice();
    d.map[H - 2] = d.map[H - 2].slice(0, 1) + 'P' + 'S' + 'E' + 'M' + d.map[H - 2].slice(5);
    parsed = parseLevel(d);
  } catch {
    return null;
  }
  const grid = LevelGrid.from(parsed);
  const isFloorCell = (x: number, y: number) =>
    g[y][x] === '.' && grid.isSolid(x, y + 1) && !grid.isLadder(x, y) && !grid.isLadder(x, y + 1) && g[y - 1][x] !== '#' && g[y - 2]?.[x] !== '#';
  const candidates: Cell[] = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (isFloorCell(x, y)) candidates.push({ x, y });
  if (candidates.length < 30) return null;

  const used: Cell[] = [];
  const free = (c: Cell, d: number) => used.every((u) => u.y !== c.y || Math.abs(u.x - c.x) >= d);
  const place = (ch: string, c: Cell) => {
    g[c.y][c.x] = ch;
    used.push(c);
  };

  // jugador en planta baja
  const ground = candidates.filter((c) => c.y === H - 2 && (c.x < 8 || c.x > W - 9));
  if (!ground.length) return null;
  const player = rng.pick(ground);
  place('P', player);

  const graph = new NavGraph(grid);
  const dist = bfsDistances(graph, graph.id(player.x, player.y));
  const reachableCands = candidates.filter((c) => Number.isFinite(dist[graph.id(c.x, c.y)]));

  // salida: lejos del jugador
  const far = [...reachableCands].sort((a, b) => dist[graph.id(b.x, b.y)] - dist[graph.id(a.x, a.y)]);
  const exit = far.slice(0, 12).find((c) => free(c, 3));
  if (!exit) return null;
  place('E', exit);

  // sarcófagos
  const sarcCount = Math.max(1, Math.min(3, p.mummies + (rng.chance(0.4) ? 1 : 0)));
  const sarcPool = rng.shuffle(reachableCands.filter((c) => dist[graph.id(c.x, c.y)] >= 18));
  for (const c of sarcPool) {
    if (used.filter((u) => g[u.y][u.x] === 'M').length >= sarcCount) break;
    if (free(c, 4)) place('M', c);
  }
  if (!used.some((u) => g[u.y][u.x] === 'M')) return null;

  // palancas
  const pool = rng.shuffle([...reachableCands]);
  const levers: { c: Cell; op: boolean }[] = [];
  const leverFree = (c: Cell, op: boolean) =>
    free(c, 3) &&
    levers.every((l) => l.c.y !== c.y || Math.abs(l.c.x - c.x) >= (l.op && op ? 6 : l.op || op ? 4 : 3));
  for (const want of [true, false]) {
    let placed = 0;
    for (const c of pool) {
      if (placed >= p.operations) break;
      if (!leverFree(c, want)) continue;
      levers.push({ c, op: want });
      place(want ? 'O' : 'R', c);
      placed++;
    }
    if (placed < p.operations) return null;
  }

  // cetro
  const scepter = pool.find((c) => free(c, 3) && dist[graph.id(c.x, c.y)] >= 10);
  if (!scepter) return null;
  place('S', scepter);

  // decoración
  for (const c of rng.shuffle(candidates.filter((c) => free(c, 2))).slice(0, rng.int(2, 5))) place('$', c);
  for (let i = 0; i < k; i++) {
    const stand = floors[i] - 1;
    const ty = stand - 2;
    for (let x = rng.int(3, 7); x < W - 3; x += rng.int(8, 12)) {
      if (g[ty]?.[x] === '.' && g[ty + 1][x] === '.' && g[stand][x] === '.') g[ty][x] = 'T';
    }
  }

  return {
    id: 1000 + stage,
    name: `Cámara perdida ${stage}`,
    zone: 'Modo infinito',
    width: W,
    height: H,
    map: g.map((r) => r.join('')),
    enemies: { count: p.mummies, speed: Number(p.speed.toFixed(3)), spawnDelay: Number(p.spawnDelay.toFixed(1)), spawnStagger: 5 },
    operations: p.operations,
    parTime: p.parTime,
  };
}
