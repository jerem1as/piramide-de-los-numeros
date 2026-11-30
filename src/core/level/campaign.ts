import { LevelDef } from './types';

const modules = import.meta.glob('../../levels/level*.json', { eager: true }) as Record<string, { default: LevelDef } | LevelDef>;

/** Niveles de la campaña ordenados por id (definidos en src/levels/*.json). */
export const CAMPAIGN: LevelDef[] = Object.keys(modules)
  .sort()
  .map((k) => {
    const m = modules[k] as { default?: LevelDef };
    return (m.default ?? (modules[k] as LevelDef)) as LevelDef;
  })
  .sort((a, b) => a.id - b.id);

export const ZONES = [
  { from: 1, to: 5, name: 'Entrada de la pirámide' },
  { from: 6, to: 10, name: 'Cámaras funerarias' },
  { from: 11, to: 15, name: 'Catacumbas' },
  { from: 16, to: 20, name: 'Templo de Isis' },
];
