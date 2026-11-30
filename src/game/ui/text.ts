import Phaser from 'phaser';
import { FONT_KEY, CHAR_W, normalizeText } from '../gfx/pixelFont';

export const COLORS = {
  gold: 0xf8d030,
  sand: 0xe8c880,
  white: 0xfff8e8,
  dim: 0x9a8468,
  red: 0xff5030,
  green: 0x60e060,
  blue: 0x80a8ff,
  orange: 0xf08018,
  cyan: 0x60e0d0,
};

export interface TextOpts {
  color?: number;
  scale?: number;
  /** origen horizontal: 0 izquierda, 0.5 centro, 1 derecha */
  ox?: number;
  oy?: number;
  depth?: number;
  align?: 0 | 1 | 2;
}

/** Texto con la fuente pixelada del juego. */
export function txt(scene: Phaser.Scene, x: number, y: number, s: string, o: TextOpts = {}) {
  const t = scene.add.bitmapText(Math.round(x), Math.round(y), FONT_KEY, normalizeText(s), CHAR_W * (o.scale ?? 1), o.align ?? 0);
  t.setOrigin(o.ox ?? 0, o.oy ?? 0);
  t.setTint(o.color ?? COLORS.white);
  if (o.depth !== undefined) t.setDepth(o.depth);
  return t;
}

export function setTxt(t: Phaser.GameObjects.BitmapText, s: string) {
  const n = normalizeText(s);
  if (t.text !== n) t.setText(n);
}

/** Panel rectangular con borde doble estilo DOS. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, depth = 50, fill = 0x1a0f08, border = 0xc8900c) {
  const g = scene.add.graphics().setDepth(depth);
  g.fillStyle(0x000000, 0.5);
  g.fillRect(x + 4, y + 4, w, h);
  g.fillStyle(fill, 0.96);
  g.fillRect(x, y, w, h);
  g.lineStyle(2, border, 1);
  g.strokeRect(x + 1, y + 1, w - 2, h - 2);
  g.lineStyle(1, 0x5a3a1c, 1);
  g.strokeRect(x + 5.5, y + 5.5, w - 11, h - 11);
  return g;
}
