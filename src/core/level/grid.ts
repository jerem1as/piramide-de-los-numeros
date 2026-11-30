import { Cell, LevelDef, ParsedLevel, TileKind } from './types';

/** Consulta de colisiones sobre la grilla del nivel. */
export class LevelGrid {
  constructor(
    readonly width: number,
    readonly height: number,
    readonly tiles: TileKind[][],
  ) {}

  static from(level: ParsedLevel): LevelGrid {
    return new LevelGrid(level.width, level.height, level.tiles);
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }
  isSolid(x: number, y: number): boolean {
    if (!this.inBounds(x, y)) return true;
    return this.tiles[y][x] === 'solid';
  }
  isLadder(x: number, y: number): boolean {
    if (!this.inBounds(x, y)) return false;
    return this.tiles[y][x] === 'ladder';
  }
  /** una entidad puede permanecer en la casilla sin caer */
  isStandable(x: number, y: number): boolean {
    if (this.isSolid(x, y)) return false;
    return this.isLadder(x, y) || this.isSolid(x, y + 1) || this.isLadder(x, y + 1);
  }
  /** casilla de aterrizaje al caer desde (x, y) */
  landing(x: number, y: number): Cell {
    let yy = y;
    while (!this.isStandable(x, yy)) {
      yy++;
      if (yy >= this.height) return { x, y: this.height - 1 };
    }
    return { x, y: yy };
  }
}

const OBJECT_CHARS = 'PMORSETC$~';

export function parseLevel(def: LevelDef): ParsedLevel {
  const { width, height, map } = def;
  if (map.length !== height) throw new Error(`Nivel ${def.id}: alto ${map.length} ≠ ${height}`);
  const tiles: TileKind[][] = [];
  const res: Omit<ParsedLevel, 'def' | 'width' | 'height' | 'tiles' | 'player' | 'scepter' | 'exit'> & {
    player?: Cell;
    scepter?: Cell;
    exit?: Cell;
  } = {
    sarcophagi: [],
    opLevers: [],
    resultLevers: [],
    torches: [],
    columns: [],
    treasures: [],
    glyphs: [],
  };
  for (let y = 0; y < height; y++) {
    const row = map[y];
    if (row.length !== width) throw new Error(`Nivel ${def.id}: fila ${y} mide ${row.length} ≠ ${width}`);
    const line: TileKind[] = [];
    for (let x = 0; x < width; x++) {
      const c = row[x];
      if (c === '#') line.push('solid');
      else if (c === 'H') line.push('ladder');
      else if (c === '.' || OBJECT_CHARS.includes(c)) line.push('empty');
      else throw new Error(`Nivel ${def.id}: carácter desconocido '${c}' en (${x},${y})`);
      const cell = { x, y };
      switch (c) {
        case 'P':
          res.player = cell;
          break;
        case 'M':
          res.sarcophagi.push(cell);
          break;
        case 'O':
          res.opLevers.push(cell);
          break;
        case 'R':
          res.resultLevers.push(cell);
          break;
        case 'S':
          res.scepter = cell;
          break;
        case 'E':
          res.exit = cell;
          break;
        case 'T':
          res.torches.push(cell);
          break;
        case 'C':
          res.columns.push(cell);
          break;
        case '$':
          res.treasures.push(cell);
          break;
        case '~':
          res.glyphs.push(cell);
          break;
      }
    }
    tiles.push(line);
  }
  if (!res.player) throw new Error(`Nivel ${def.id}: falta jugador (P)`);
  if (!res.scepter) throw new Error(`Nivel ${def.id}: falta cetro (S)`);
  if (!res.exit) throw new Error(`Nivel ${def.id}: falta salida (E)`);
  if (res.sarcophagi.length === 0) throw new Error(`Nivel ${def.id}: faltan sarcófagos (M)`);
  return { ...res, def, width, height, tiles, player: res.player, scepter: res.scepter, exit: res.exit } as ParsedLevel;
}
