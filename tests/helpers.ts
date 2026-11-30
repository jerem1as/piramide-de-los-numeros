import { LevelDef } from '../src/core/level/types';

export function makeDef(map: string[], extra: Partial<LevelDef> = {}): LevelDef {
  return {
    id: 99,
    name: 'test',
    zone: 'test',
    width: map[0].length,
    height: map.length,
    map,
    enemies: { count: 1, speed: 0.7, spawnDelay: 5 },
    operations: 1,
    parTime: 60,
    ...extra,
  };
}

/** Mapa pequeño: dos pisos, dos escaleras y un hueco. */
export const SMALL = [
  '##############',
  '#............#',
  '#M.O......S..#',
  '###H###.##H###',
  '#..H......H..#',
  '#P.H...R..H.E#',
  '##############',
];
