import Phaser from 'phaser';
import { Lever } from '../../core/gameplay/levers';
import { DEPTH, px, py } from '../render/layout';
import { COLORS, txt } from '../ui/text';

/** Representación visual de una palanca y su placa de piedra. */
export class LeverView {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly plaque: Phaser.GameObjects.Graphics;
  readonly label: Phaser.GameObjects.BitmapText;
  private w: number;
  private plaqueX: number;
  private blink = 0;

  constructor(
    private scene: Phaser.Scene,
    readonly lever: Lever,
  ) {
    const x = px(lever.cell.x);
    const y = py(lever.cell.y);
    this.sprite = scene.add.sprite(x, y, 'lever', lever.kind === 'op' ? 0 : 2).setOrigin(0.5, 1).setDepth(DEPTH.lever);
    this.label = txt(scene, x, y - 27, lever.label, { ox: 0.5, depth: DEPTH.plaque + 1 });
    this.w = Math.max(18, this.label.width + 8);
    // la placa nunca sale del área de juego (palancas junto a las paredes)
    this.plaqueX = Phaser.Math.Clamp(Math.round(x - this.w / 2), 4, 636 - this.w);
    this.label.setX(this.plaqueX + this.w / 2);
    this.plaque = scene.add.graphics().setDepth(DEPTH.plaque);
    this.redraw();
  }

  redraw() {
    const l = this.lever;
    const g = this.plaque;
    const x = this.plaqueX;
    const y = py(l.cell.y) - 30;
    const h = 14;
    let fill = l.kind === 'op' ? 0x142048 : 0x401c10;
    let border = l.kind === 'op' ? 0x5878d0 : 0xc86838;
    let text = l.kind === 'op' ? COLORS.gold : COLORS.sand;
    if (l.state === 'active') {
      fill = 0x3a3008;
      border = this.blink % 2 === 0 ? 0xfff0a0 : 0xf8d030;
      text = 0xfff8c0;
    } else if (l.state === 'resolved') {
      fill = 0x102a10;
      border = 0x3a7a3a;
      text = 0x70c070;
    }
    g.clear();
    g.fillStyle(0x000000, 0.6);
    g.fillRect(x + 2, y + 2, this.w, h);
    g.fillStyle(fill, 1);
    g.fillRect(x, y, this.w, h);
    g.lineStyle(1, border, 1);
    g.strokeRect(x + 0.5, y + 0.5, this.w - 1, h - 1);
    // cadena que une placa y palanca
    g.fillStyle(0x6a5844, 1);
    g.fillRect(Math.round(px(l.cell.x)) - 1, y + h, 2, 3);
    this.label.setTint(text);
    const frame = l.kind === 'op' ? (l.state === 'active' ? (this.blink % 2 ? 4 : 1) : l.state === 'resolved' ? 3 : 0) : l.state === 'resolved' ? 3 : 2;
    this.sprite.setFrame(frame);
  }

  tick(time: number) {
    if (this.lever.state !== 'active') return;
    const b = Math.floor(time / 250);
    if (b !== this.blink) {
      this.blink = b;
      this.redraw();
    }
  }

  flashWrong() {
    this.sprite.setTint(0xff4040);
    this.label.setTint(COLORS.red);
    this.scene.tweens.add({
      targets: [this.sprite, this.label],
      x: '+=2',
      duration: 40,
      yoyo: true,
      repeat: 4,
      onComplete: () => {
        this.sprite.clearTint();
        this.redraw();
      },
    });
  }

  pulse() {
    this.scene.tweens.add({ targets: this.sprite, scaleY: { from: 0.8, to: 1 }, duration: 160 });
  }
}
