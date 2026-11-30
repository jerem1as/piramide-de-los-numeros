import { BALANCE } from '../../config/balance';

export const TILE = BALANCE.screen.tile;
export const OY = BALANCE.screen.hudHeight;

/** centro horizontal de una columna (acepta fracciones) */
export const px = (x: number) => x * TILE + TILE / 2;
/** borde inferior (pies) de una fila (acepta fracciones) */
export const py = (y: number) => OY + (y + 1) * TILE;

export const DEPTH = {
  bg: 0,
  decor: 1,
  ladder: 2,
  door: 3,
  sarcophagus: 4,
  lever: 5,
  plaque: 6,
  scepter: 7,
  mummy: 10,
  player: 11,
  fx: 12,
  vignette: 20,
  debug: 25,
  hud: 30,
  overlay: 60,
  transition: 100,
};
