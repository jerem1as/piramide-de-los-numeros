/**
 * Formato de nivel (archivos JSON en src/levels).
 *
 * El mapa es una lista de filas de texto. Leyenda:
 *   #  bloque de piedra (sólido)
 *   H  escalera
 *   .  vacío (pared de fondo)
 *   P  posición inicial del jugador
 *   M  sarcófago (punto de aparición de momias)
 *   O  palanca de operación
 *   R  palanca de resultado
 *   S  posición del cetro de Isis
 *   E  puerta de salida
 *   T  antorcha (decoración)
 *   C  base de columna egipcia (decoración, se extiende hacia arriba)
 *   $  tesoro (decoración)
 *   ~  jeroglífico grande (decoración)
 *
 * Los objetos (P, M, O, R, S, E, T, C, $, ~) ocupan una casilla vacía.
 */
export interface LevelEnemies {
  /** cantidad de momias simultáneas */
  count: number;
  /** velocidad como fracción de la velocidad del jugador */
  speed: number;
  /** segundos antes de la primera aparición */
  spawnDelay: number;
  /** segundos entre apariciones sucesivas */
  spawnStagger?: number;
}

export interface LevelDef {
  id: number;
  name: string;
  zone: string;
  width: number;
  height: number;
  map: string[];
  enemies: LevelEnemies;
  /** cantidad de operaciones; debe coincidir con las palancas O y R del mapa */
  operations: number;
  /** tiempo objetivo (segundos) para el bono de velocidad */
  parTime: number;
}

export type TileKind = 'solid' | 'ladder' | 'empty';

export interface Cell {
  x: number;
  y: number;
}

export interface ParsedLevel {
  def: LevelDef;
  width: number;
  height: number;
  tiles: TileKind[][];
  player: Cell;
  sarcophagi: Cell[];
  opLevers: Cell[];
  resultLevers: Cell[];
  scepter: Cell;
  exit: Cell;
  torches: Cell[];
  columns: Cell[];
  treasures: Cell[];
  glyphs: Cell[];
}
