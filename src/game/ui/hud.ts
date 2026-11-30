import Phaser from 'phaser';
import { DEPTH } from '../render/layout';
import { COLORS, setTxt, txt } from './text';

export interface HudData {
  levelLabel: string;
  lives: number;
  score: number;
  time: number;
  difficulty: string;
  resolved: number;
  total: number;
  active: string | null;
  objective: string;
}

/** HUD compacto de 32 px en la parte superior. */
export class Hud {
  private level: Phaser.GameObjects.BitmapText;
  private score: Phaser.GameObjects.BitmapText;
  private time: Phaser.GameObjects.BitmapText;
  private diff: Phaser.GameObjects.BitmapText;
  private ops: Phaser.GameObjects.BitmapText;
  private active: Phaser.GameObjects.BitmapText;
  private message: Phaser.GameObjects.BitmapText;
  private lifeIcons: Phaser.GameObjects.Image[] = [];
  private boxes: Phaser.GameObjects.Graphics;
  private msgTimer = 0;
  private objective = '';

  constructor(private scene: Phaser.Scene) {
    const d = DEPTH.hud;
    const g = scene.add.graphics().setDepth(d);
    g.fillStyle(0x140a04, 1);
    g.fillRect(0, 0, 640, 32);
    g.fillStyle(0xc8900c, 1);
    g.fillRect(0, 30, 640, 1);
    g.fillStyle(0x5a3a1c, 1);
    g.fillRect(0, 31, 640, 1);
    g.fillStyle(0x2a1a0c, 1);
    g.fillRect(0, 14, 640, 1);
    this.level = txt(scene, 6, 3, '', { color: COLORS.gold, depth: d });
    for (let i = 0; i < 6; i++) this.lifeIcons.push(scene.add.image(112 + i * 10, 4, 'life').setOrigin(0, 0).setDepth(d));
    this.score = txt(scene, 186, 3, '', { color: COLORS.white, depth: d });
    this.time = txt(scene, 316, 3, '', { color: COLORS.sand, depth: d });
    this.diff = txt(scene, 634, 3, '', { color: COLORS.cyan, depth: d, ox: 1 });
    this.ops = txt(scene, 6, 18, '', { color: COLORS.sand, depth: d });
    this.boxes = scene.add.graphics().setDepth(d);
    this.active = txt(scene, 186, 18, '', { color: COLORS.gold, depth: d });
    this.message = txt(scene, 634, 18, '', { color: COLORS.white, depth: d, ox: 1 });
  }

  update(dt: number, h: HudData) {
    setTxt(this.level, h.levelLabel);
    this.lifeIcons.forEach((ic, i) => ic.setVisible(i < h.lives));
    setTxt(this.score, `PUNTOS ${String(h.score).padStart(6, '0')}`);
    const m = Math.floor(h.time / 60);
    const s = Math.floor(h.time % 60);
    setTxt(this.time, `TIEMPO ${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
    setTxt(this.diff, h.difficulty);
    setTxt(this.ops, `OPERACIONES ${h.resolved}/${h.total}`);
    this.boxes.clear();
    const bx = 6 + 16 * 6;
    for (let i = 0; i < h.total; i++) {
      this.boxes.fillStyle(i < h.resolved ? 0x60e060 : 0x3a2a1a, 1);
      this.boxes.fillRect(bx + i * 7, 19, 5, 7);
    }
    setTxt(this.active, h.active ? `ACTIVA: ${h.active}` : 'ACTIVA: —');
    this.active.setTint(h.active ? COLORS.gold : COLORS.dim);
    this.objective = h.objective;
    if (this.msgTimer > 0) {
      this.msgTimer -= dt;
      if (this.msgTimer <= 0) this.showObjective();
    } else this.showObjective();
  }

  private showObjective() {
    setTxt(this.message, this.objective);
    this.message.setTint(COLORS.dim);
  }

  flash(msg: string, color: number = COLORS.white, seconds = 2.2) {
    setTxt(this.message, msg);
    this.message.setTint(color);
    this.msgTimer = seconds;
    this.scene.tweens.add({ targets: this.message, alpha: { from: 0.2, to: 1 }, duration: 120 });
  }
}
