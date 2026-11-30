import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { COLORS, setTxt, txt } from './text';

export interface MenuItem {
  label: () => string;
  action?: () => void;
  left?: () => void;
  right?: () => void;
  enabled?: () => boolean;
}

/**
 * Lista de opciones navegable con teclado (flechas/WASD + Enter/Espacio)
 * y ratón. Las opciones con izquierda/derecha permiten cambiar valores.
 */
export class MenuList {
  index = 0;
  private texts: Phaser.GameObjects.BitmapText[] = [];
  private cursor: Phaser.GameObjects.BitmapText;
  active = true;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private items: MenuItem[],
    private opts: { spacing?: number; scale?: number; depth?: number; center?: boolean } = {},
  ) {
    const sp = opts.spacing ?? 16;
    const scale = opts.scale ?? 1;
    items.forEach((it, i) => {
      const t = txt(scene, x, y + i * sp, it.label(), { scale, ox: opts.center ? 0.5 : 0, depth: opts.depth });
      t.setInteractive({ useHandCursor: true });
      t.on('pointerover', () => {
        if (!this.active || !this.isEnabled(i)) return;
        if (this.index !== i) audio.play('menu');
        this.index = i;
        this.refresh();
      });
      t.on('pointerdown', (p: Phaser.Input.Pointer) => {
        if (!this.active || !this.isEnabled(i)) return;
        audio.unlock();
        this.index = i;
        const item = this.items[i];
        if (item.right && !item.action) {
          // clic izquierdo/derecho del valor según la mitad
          if (p.x < t.x + (opts.center ? 0 : t.width / 2)) item.left?.();
          else item.right();
          audio.play('menu');
        } else this.activate();
        this.refresh();
      });
      this.texts.push(t);
    });
    this.cursor = txt(scene, 0, 0, '▶', { scale, color: COLORS.gold, depth: opts.depth });
    const kb = scene.input.keyboard!;
    kb.addKeys('UP,DOWN,LEFT,RIGHT,W,S,A,D,ENTER,SPACE');
    kb.on('keydown', this.onKey, this);
    scene.events.once('shutdown', () => kb.off('keydown', this.onKey, this));
    while (!this.isEnabled(this.index) && this.index < items.length - 1) this.index++;
    this.refresh();
  }

  private isEnabled(i: number) {
    return this.items[i].enabled ? this.items[i].enabled!() : true;
  }

  private onKey(e: KeyboardEvent) {
    if (!this.active) return;
    const k = e.code;
    if (k === 'ArrowUp' || k === 'KeyW') this.move(-1);
    else if (k === 'ArrowDown' || k === 'KeyS') this.move(1);
    else if (k === 'ArrowLeft' || k === 'KeyA') {
      const it = this.items[this.index];
      if (it.left) {
        it.left();
        audio.play('menu');
        this.refresh();
      }
    } else if (k === 'ArrowRight' || k === 'KeyD') {
      const it = this.items[this.index];
      if (it.right) {
        it.right();
        audio.play('menu');
        this.refresh();
      }
    } else if (k === 'Enter' || k === 'Space') {
      this.activate();
    }
  }

  private move(d: number) {
    const n = this.items.length;
    let i = this.index;
    for (let s = 0; s < n; s++) {
      i = (i + d + n) % n;
      if (this.isEnabled(i)) break;
    }
    this.index = i;
    audio.play('menu');
    this.refresh();
  }

  private activate() {
    const it = this.items[this.index];
    if (!this.isEnabled(this.index)) return;
    if (it.action) {
      audio.play('select');
      it.action();
    } else if (it.right) {
      it.right();
      audio.play('menu');
    }
    this.refresh();
  }

  refresh() {
    this.texts.forEach((t, i) => {
      setTxt(t, this.items[i].label());
      const en = this.isEnabled(i);
      t.setTint(!en ? 0x5a4a3a : i === this.index ? COLORS.gold : COLORS.sand);
    });
    const t = this.texts[this.index];
    const sc = this.opts.scale ?? 1;
    const left = this.opts.center ? t.x - t.width / 2 : t.x;
    this.cursor.setPosition(left - 10 * sc, t.y);
  }

  destroy() {
    this.texts.forEach((t) => t.destroy());
    this.cursor.destroy();
    this.active = false;
  }

  setVisible(v: boolean) {
    this.texts.forEach((t) => t.setVisible(v));
    this.cursor.setVisible(v);
  }
}
