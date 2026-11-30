import Phaser from 'phaser';
import { hashString } from '../../core/rng';
import { LevelGrid } from '../../core/level/grid';
import { ParsedLevel } from '../../core/level/types';
import { DEPTH, OY, TILE, px, py } from './layout';

/** Dibuja la parte estática de una cámara: piedra, fondo, escaleras y decoración. */
export function renderLevel(scene: Phaser.Scene, level: ParsedLevel, seedLabel: string) {
  const grid = LevelGrid.from(level);
  const h = (x: number, y: number, salt = 0) => hashString(`${seedLabel}:${x}:${y}:${salt}`);
  const occupied = new Set<string>();
  const mark = (x: number, y: number) => occupied.add(`${x},${y}`);
  [level.player, level.scepter, level.exit, ...level.sarcophagi, ...level.opLevers, ...level.resultLevers].forEach((c) => {
    mark(c.x, c.y);
    mark(c.x, c.y - 1);
    mark(c.x, c.y - 2);
  });

  // se compone todo lo estático en una sola textura para rendimiento
  const rt = scene.add.renderTexture(0, OY, level.width * TILE, level.height * TILE).setOrigin(0, 0).setDepth(DEPTH.bg);
  const draw = (key: string, frame: number, x: number, y: number) => rt.batchDrawFrame(key, frame, x, y);
  rt.beginDraw();

  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      const t = level.tiles[y][x];
      const X = x * TILE;
      const Y = y * TILE;
      if (t === 'solid') {
        const top = !grid.isSolid(x, y - 1);
        draw('brick', (h(x, y) % 4) + (top ? 4 : 0), X, Y);
        continue;
      }
      draw('wall', h(x, y) % 8, X, Y);
      // bandas de jeroglíficos tallados
      const band = (y + (h(0, y, 3) % 2)) % 5 === 1;
      if (band && t === 'empty' && !occupied.has(`${x},${y}`) && h(x, y, 1) % 3 === 0) draw('glyph', h(x, y, 2) % 9, X, Y);
      if (t === 'ladder') draw('ladder', 0, X, Y);
    }
  }

  // columnas (fondo)
  for (const c of level.columns) {
    let top = c.y;
    while (top - 1 > 0 && !grid.isSolid(c.x, top - 1)) top--;
    for (let y = c.y; y >= top; y--) {
      const frame = y === c.y ? 2 : y === top ? 0 : 1;
      draw('column', frame, c.x * TILE, y * TILE);
    }
  }

  rt.endDraw();

  // jeroglíficos grandes (cartuchos dorados)
  for (const c of level.glyphs) {
    const g = scene.add.image(px(c.x), py(c.y) - 20, 'glyph', h(c.x, c.y, 5) % 9).setScale(2).setTint(0xd8b060).setDepth(DEPTH.decor);
    g.setAlpha(0.85);
    const frame = scene.add.graphics().setDepth(DEPTH.decor);
    frame.lineStyle(2, 0xc8900c, 0.9);
    frame.strokeRoundedRect(g.x - 14, g.y - 16, 28, 34, 6);
  }

  // tesoros
  for (const c of level.treasures) {
    scene.add.image(px(c.x), py(c.y), 'treasure', h(c.x, c.y, 7) % 4).setOrigin(0.5, 1).setDepth(DEPTH.decor);
  }

  // antorchas animadas con resplandor
  const torches: Phaser.GameObjects.Sprite[] = [];
  for (const c of level.torches) {
    const glow = scene.add.image(px(c.x), py(c.y) - 12, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.decor).setScale(1.4);
    scene.tweens.add({ targets: glow, alpha: { from: 0.75, to: 1 }, scale: { from: 1.3, to: 1.5 }, duration: 180 + (h(c.x, c.y) % 120), yoyo: true, repeat: -1 });
    const t = scene.add.sprite(px(c.x), py(c.y), 'torch').setOrigin(0.5, 1).setDepth(DEPTH.decor);
    t.play({ key: 'torch', startFrame: h(c.x, c.y) % 3 });
    torches.push(t);
  }

  // sarcófagos
  const sarcophagi = level.sarcophagi.map((c) =>
    scene.add.sprite(px(c.x), py(c.y), 'sarcophagus', 0).setOrigin(0.5, 1).setDepth(DEPTH.sarcophagus),
  );

  scene.add.image(0, OY, 'vignette').setOrigin(0, 0).setDepth(DEPTH.vignette);

  return { grid, sarcophagi, torches };
}
