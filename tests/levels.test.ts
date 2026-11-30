import { describe, it, expect } from 'vitest';
import { CAMPAIGN } from '../src/core/level/campaign';
import { parseLevel, LevelGrid } from '../src/core/level/grid';
import { validateLevel } from '../src/core/level/validate';
import { BALANCE } from '../src/config/balance';

describe('Campaña', () => {
  it('tiene al menos 20 niveles con ids consecutivos', () => {
    expect(CAMPAIGN.length).toBeGreaterThanOrEqual(20);
    CAMPAIGN.forEach((l, i) => expect(l.id).toBe(i + 1));
  });

  for (const def of CAMPAIGN) {
    it(`nivel ${def.id} "${def.name}" es válido y navegable`, () => {
      const level = parseLevel(def);
      expect(level.width).toBe(BALANCE.screen.cols);
      expect(level.height).toBe(BALANCE.screen.rows);
      const r = validateLevel(level, { maxCriticalConnectors: 2 });
      expect(r.errors).toEqual([]);
      expect(r.ok).toBe(true);
    });
  }

  it('cada nivel tiene una distribución distinta', () => {
    const layouts = CAMPAIGN.map((d) => d.map.map((row) => row.replace(/[^#H]/g, '.')).join(''));
    expect(new Set(layouts).size).toBe(CAMPAIGN.length);
  });

  it('la dificultad crece por zonas', () => {
    const z = (from: number, to: number) => CAMPAIGN.slice(from - 1, to);
    expect(z(1, 5).every((d) => d.enemies.count === 1 && d.operations <= 4)).toBe(true);
    expect(z(11, 15).every((d) => d.enemies.count === 2)).toBe(true);
    expect(Math.max(...z(16, 20).map((d) => d.enemies.count))).toBe(3);
    const speeds = CAMPAIGN.map((d) => d.enemies.speed);
    for (let i = 1; i < speeds.length; i++) expect(speeds[i]).toBeGreaterThanOrEqual(speeds[i - 1] - 0.03);
    const delays = CAMPAIGN.map((d) => d.enemies.spawnDelay);
    expect(delays[0]).toBeGreaterThan(delays[delays.length - 1]);
    expect(CAMPAIGN[19].operations).toBeGreaterThanOrEqual(8);
  });

  it('las operaciones y los resultados no están sistemáticamente juntos', () => {
    for (const def of CAMPAIGN) {
      const l = parseLevel(def);
      const g = LevelGrid.from(l);
      expect(g.width).toBe(40);
      // ninguna palanca de operación tiene un resultado a menos de 3 casillas en su misma fila
      for (const o of l.opLevers) {
        const near = l.resultLevers.filter((r) => r.y === o.y && Math.abs(r.x - o.x) < 3);
        expect(near).toEqual([]);
      }
    }
  });
});
