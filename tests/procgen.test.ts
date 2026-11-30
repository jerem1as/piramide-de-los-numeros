import { describe, it, expect } from 'vitest';
import { generateLevel, stageParams } from '../src/core/level/procgen';
import { validateLevel } from '../src/core/level/validate';
import { LevelGrid } from '../src/core/level/grid';
import { NavGraph } from '../src/core/nav/navGraph';
import { bfsDistances } from '../src/core/nav/pathfinding';
import { generateOperations } from '../src/core/math/generator';
import { Rng } from '../src/core/rng';
import { BALANCE } from '../src/config/balance';

describe('Generación procedural', () => {
  it('genera niveles válidos para muchas semillas y etapas', () => {
    for (let s = 0; s < 40; s++) {
      for (const stage of [1, 4, 9, 15]) {
        const g = generateLevel(`semilla${s}`, stage);
        const r = validateLevel(g.level, { maxCriticalConnectors: 0 });
        expect(r.errors).toEqual([]);
        expect(g.level.opLevers.length).toBe(stageParams(stage).operations);
        expect(g.level.resultLevers.length).toBe(stageParams(stage).operations);
        // las operaciones siempre tienen un resultado presente en el escenario
        const ops = generateOperations('experto', g.def.operations, new Rng(s));
        expect(new Set(ops.map((o) => o.value.key())).size).toBe(g.def.operations);
      }
    }
  });

  it('es reproducible con la misma semilla', () => {
    expect(generateLevel('ABC123', 3).def.map).toEqual(generateLevel('ABC123', 3).def.map);
    expect(generateLevel('ABC123', 3).def.map).not.toEqual(generateLevel('ABC124', 3).def.map);
  });

  it('las momias no aparecen cerca del jugador', () => {
    for (let s = 0; s < 30; s++) {
      const { level } = generateLevel(`m${s}`, 6);
      const graph = new NavGraph(LevelGrid.from(level));
      const dist = bfsDistances(graph, graph.id(level.player.x, level.player.y));
      for (const c of level.sarcophagi) expect(dist[graph.id(c.x, c.y)]).toBeGreaterThanOrEqual(BALANCE.mummy.minSpawnDistance);
    }
  });

  it('la dificultad aumenta progresivamente', () => {
    const a = stageParams(1);
    const b = stageParams(12);
    expect(b.operations).toBeGreaterThan(a.operations);
    expect(b.mummies).toBeGreaterThan(a.mummies);
    expect(b.speed).toBeGreaterThan(a.speed);
    expect(b.spawnDelay).toBeLessThan(a.spawnDelay);
  });
});
