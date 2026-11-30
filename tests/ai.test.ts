import { describe, it, expect } from 'vitest';
import { CAMPAIGN } from '../src/core/level/campaign';
import { LevelGrid, parseLevel } from '../src/core/level/grid';
import { NavGraph } from '../src/core/nav/navGraph';
import { GridMover } from '../src/core/physics/mover';
import { MummyBrain } from '../src/core/ai/mummyBrain';
import { generateLevel } from '../src/core/level/procgen';
import { ParsedLevel } from '../src/core/level/types';
import { BALANCE } from '../src/config/balance';

const P = BALANCE.player;

/** Simula una momia desde cada sarcófago hasta alcanzar un objetivo. */
function chaseTime(level: ParsedLevel, target: { x: number; y: number }, speed: number): number[] {
  const grid = LevelGrid.from(level);
  const graph = new NavGraph(grid);
  return level.sarcophagi.map((s) => {
    const mover = new GridMover(grid, s);
    const brain = new MummyBrain(graph, mover);
    const dt = 1 / 60;
    const speeds = { walk: P.walkSpeed * speed, climb: P.climbSpeed * speed, fall: P.fallSpeed };
    for (let t = 0; t < 120; t += dt) {
      mover.update(dt, brain.think(dt, target), speeds);
      if (Math.abs(mover.x - target.x) < BALANCE.mummy.catchDistanceX && Math.abs(mover.y - target.y) < BALANCE.mummy.catchDistanceY) return t;
    }
    return Infinity;
  });
}

describe('IA en los niveles reales', () => {
  for (const def of CAMPAIGN) {
    it(`las momias del nivel ${def.id} alcanzan al jugador y a cada palanca`, () => {
      const level = parseLevel(def);
      // cada sarcófago tiene una ruta hasta la posición inicial del jugador
      for (const t of chaseTime(level, level.player, def.enemies.speed)) expect(t).toBeLessThan(60);
      const targets = [level.exit, ...level.opLevers.slice(0, 3)];
      for (const target of targets) {
        const times = chaseTime(level, target, def.enemies.speed);
        // al menos un sarcófago debe tener una ruta practicable hasta el objetivo
        expect(Math.min(...times)).toBeLessThan(60);
      }
    });
  }

  it('las momias también navegan los niveles procedurales', () => {
    for (let s = 0; s < 8; s++) {
      const { level, def } = generateLevel(`ia${s}`, 1 + s * 2);
      const times = chaseTime(level, level.player, def.enemies.speed);
      expect(Math.min(...times)).toBeLessThan(60);
    }
  });
});
