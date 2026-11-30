import { describe, it, expect } from 'vitest';
import { LevelGrid, parseLevel } from '../src/core/level/grid';
import { NavGraph } from '../src/core/nav/navGraph';
import { astar, bfs } from '../src/core/nav/pathfinding';
import { GridMover } from '../src/core/physics/mover';
import { MummyBrain } from '../src/core/ai/mummyBrain';
import { makeDef, SMALL } from './helpers';

const SPEEDS = { walk: 5, climb: 4, fall: 9 };

function setup(map = SMALL) {
  const level = parseLevel(makeDef(map));
  const grid = LevelGrid.from(level);
  return { level, grid, graph: new NavGraph(grid) };
}

describe('Grilla y grafo de navegación', () => {
  it('reconoce casillas transitables', () => {
    const { grid } = setup();
    expect(grid.isStandable(1, 5)).toBe(true); // suelo
    expect(grid.isStandable(3, 4)).toBe(true); // escalera
    expect(grid.isStandable(3, 2)).toBe(true); // tope de escalera
    expect(grid.isStandable(5, 1)).toBe(false); // aire
    expect(grid.isStandable(7, 3)).toBe(false); // hueco
  });

  it('BFS y A* encuentran el camino por la escalera', () => {
    const { graph, level } = setup();
    const s = graph.id(level.player.x, level.player.y);
    const g = graph.id(level.opLevers[0].x, level.opLevers[0].y);
    const p1 = bfs(graph, s, g)!;
    const p2 = astar(graph, s, g)!;
    expect(p1).not.toBeNull();
    expect(p2).not.toBeNull();
    expect(p1[0]).toBe(s);
    expect(p1[p1.length - 1]).toBe(g);
    // el camino pasa por la escalera de la columna 3
    expect(p1.some((id) => graph.nodes[id].x === 3 && graph.nodes[id].y === 4)).toBe(true);
    // cada paso del camino es una arista válida
    for (const path of [p1, p2]) {
      for (let i = 1; i < path.length; i++) {
        expect(graph.edges[path[i - 1]].some((e) => e.to === path[i])).toBe(true);
      }
    }
  });

  it('las caídas son de un solo sentido', () => {
    const { graph } = setup();
    const top = graph.id(6, 2);
    const fallEdge = graph.edges[top].find((e) => e.kind === 'fall');
    expect(fallEdge).toBeDefined();
    expect(graph.nodes[fallEdge!.to]).toEqual({ x: 7, y: 5 });
    const bottom = graph.id(7, 5);
    expect(graph.edges[bottom].some((e) => graph.nodes[e.to].y < 5)).toBe(false);
  });

  it('A* evita nodos penalizados si hay alternativa', () => {
    const { graph } = setup([
      '##############',
      '#M.O......S..#',
      '###H######H###',
      '#..H......H..#',
      '#P.H...R..H.E#',
      '##############',
    ]);
    const s = graph.id(1, 4);
    const g = graph.id(12, 1);
    const base = astar(graph, s, g)!;
    expect(base.some((id) => graph.nodes[id].x === 10 && graph.nodes[id].y === 3)).toBe(true);
    const penalty = new Map<number, number>();
    for (let y = 1; y <= 4; y++) penalty.set(graph.id(10, y), 50);
    const alt = astar(graph, s, g, { penalty })!;
    expect(alt.some((id) => graph.nodes[id].x === 3 && graph.nodes[id].y === 3)).toBe(true);
    // la penalización es blanda: sin alternativa igual encuentra camino
    expect(astar(setup().graph, setup().graph.id(1, 5), setup().graph.id(12, 2), { penalty })).not.toBeNull();
  });

  it('devuelve null si no hay camino', () => {
    const { graph } = setup(['#######', '#PS#ME#', '#######']);
    const a = graph.id(1, 1);
    const b = graph.id(5, 1);
    expect(bfs(graph, a, b)).toBeNull();
    expect(astar(graph, a, b)).toBeNull();
  });
});

describe('Movimiento (GridMover)', () => {
  it('camina, se detiene en paredes y sube escaleras', () => {
    const { grid } = setup();
    const m = new GridMover(grid, { x: 1, y: 5 });
    for (let i = 0; i < 60; i++) m.update(1 / 60, { dx: -1, dy: 0 }, SPEEDS);
    expect(m.x).toBe(1); // pared a la izquierda
    for (let i = 0; i < 60; i++) m.update(1 / 60, { dx: 1, dy: 0 }, SPEEDS);
    expect(m.x).toBeGreaterThan(3);
    // vuelve hacia la escalera y sube (con asistencia de alineación)
    m.reset({ x: 3, y: 5 });
    m.x = 3.3;
    for (let i = 0; i < 120; i++) m.update(1 / 60, { dx: 0, dy: -1 }, SPEEDS);
    expect(m.x).toBe(3);
    expect(m.y).toBe(2);
  });

  it('no puede subir sin escalera ni atravesar el techo', () => {
    const { grid } = setup();
    const m = new GridMover(grid, { x: 5, y: 5 });
    for (let i = 0; i < 60; i++) m.update(1 / 60, { dx: 0, dy: -1 }, SPEEDS);
    expect(m.y).toBe(5);
  });

  it('cae por los huecos hasta el piso inferior', () => {
    const { grid } = setup();
    const m = new GridMover(grid, { x: 6, y: 2 });
    for (let i = 0; i < 120; i++) m.update(1 / 60, { dx: 1, dy: 0 }, SPEEDS);
    expect(m.y).toBe(5);
  });
});

describe('IA de la momia', () => {
  it('alcanza al jugador siguiendo el grafo', () => {
    const { grid, graph } = setup();
    const mover = new GridMover(grid, { x: 12, y: 5 });
    const brain = new MummyBrain(graph, mover);
    const target = { x: 2, y: 2 };
    let t = 0;
    while (t < 20) {
      const intent = brain.think(1 / 60, target);
      mover.update(1 / 60, intent, SPEEDS);
      t += 1 / 60;
      if (Math.abs(mover.x - target.x) < 0.5 && Math.abs(mover.y - target.y) < 0.5) break;
    }
    expect(t).toBeLessThan(20);
    // no recalcula en cada frame
    expect(brain.replans).toBeLessThan(t * 60 / 4);
  });

  it('actualiza la ruta cuando el jugador se mueve', () => {
    const { grid, graph } = setup();
    const mover = new GridMover(grid, { x: 12, y: 5 });
    const brain = new MummyBrain(graph, mover);
    brain.think(1 / 60, { x: 1, y: 5 });
    const first = [...brain.path];
    for (let i = 0; i < 30; i++) mover.update(1 / 60, brain.think(1 / 60, { x: 12, y: 2 }), SPEEDS);
    expect(brain.path).not.toEqual(first);
    expect(graph.nodes[brain.path[brain.path.length - 1]]).toEqual({ x: 12, y: 2 });
  });
});
