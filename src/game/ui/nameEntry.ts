import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { ui } from '../context';
import { COLORS, setTxt, txt } from './text';

const ALPHABET = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789 ';

/** Ingreso de iniciales estilo arcade (3 letras) con flechas o teclado. */
export class NameEntry {
  private letters = [0, 0, 0];
  private pos = 0;
  private texts: Phaser.GameObjects.BitmapText[] = [];
  private marker: Phaser.GameObjects.BitmapText;
  private done = false;

  constructor(
    private scene: Phaser.Scene,
    x: number,
    y: number,
    private onDone: (name: string) => void,
    depth = 70,
  ) {
    ui.textEntry = true;
    for (let i = 0; i < 3; i++) this.texts.push(txt(scene, x - 30 + i * 30, y, 'A', { scale: 3, ox: 0.5, depth, color: COLORS.gold }));
    this.marker = txt(scene, 0, y + 34, '↑', { scale: 2, ox: 0.5, depth, color: COLORS.sand });
    scene.input.keyboard!.on('keydown', this.onKey, this);
    scene.events.once('shutdown', () => this.cleanup());
    this.refresh();
  }

  private onKey(e: KeyboardEvent) {
    if (this.done) return;
    const n = ALPHABET.length;
    if (e.code === 'ArrowUp') this.letters[this.pos] = (this.letters[this.pos] + 1) % n;
    else if (e.code === 'ArrowDown') this.letters[this.pos] = (this.letters[this.pos] - 1 + n) % n;
    else if (e.code === 'ArrowLeft') this.pos = Math.max(0, this.pos - 1);
    else if (e.code === 'ArrowRight') this.pos = Math.min(2, this.pos + 1);
    else if (e.code === 'Backspace') this.pos = Math.max(0, this.pos - 1);
    else if (e.code === 'Enter' || e.code === 'Space') {
      if (this.pos < 2 && e.code === 'Space') this.pos++;
      else return this.finish();
    } else if (e.key.length === 1) {
      const idx = ALPHABET.indexOf(e.key.toUpperCase());
      if (idx < 0) return;
      this.letters[this.pos] = idx;
      if (this.pos < 2) this.pos++;
    } else return;
    audio.play('menu');
    this.refresh();
  }

  private refresh() {
    this.texts.forEach((t, i) => {
      setTxt(t, ALPHABET[this.letters[i]] === ' ' ? '_' : ALPHABET[this.letters[i]]);
      t.setTint(i === this.pos ? COLORS.gold : COLORS.sand);
    });
    this.marker.setX(this.texts[this.pos].x);
  }

  private finish() {
    this.done = true;
    audio.play('select');
    const name = this.letters.map((l) => ALPHABET[l]).join('').trim() || '???';
    this.cleanup();
    this.onDone(name);
  }

  private cleanup() {
    ui.textEntry = false;
    this.scene.input.keyboard?.off('keydown', this.onKey, this);
    this.texts.forEach((t) => t.destroy());
    this.marker.destroy();
  }
}
