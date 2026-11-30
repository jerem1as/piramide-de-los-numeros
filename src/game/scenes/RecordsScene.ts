import Phaser from 'phaser';
import { DIFFICULTIES, DIFFICULTY_LABEL, GameMode } from '../../config/balance';
import { audio } from '../audio/audio';
import { persistence } from '../context';
import { COLORS, txt } from '../ui/text';
import { backdrop, footer, onBack } from './common';

/** Tablas de récords locales por modo y dificultad. */
export class RecordsScene extends Phaser.Scene {
  private table = 0;
  private objs: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super('Records');
  }

  init(data: { mode?: GameMode; difficulty?: string; highlight?: number }) {
    const modes: GameMode[] = ['campaign', 'infinite'];
    if (data?.mode) this.table = modes.indexOf(data.mode) * 4 + Math.max(0, DIFFICULTIES.indexOf(data.difficulty as never));
  }

  create() {
    backdrop(this, 'RÉCORDS');
    footer(this, '◀ ▶ CAMBIAR TABLA · ESC: VOLVER');
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.table = (this.table + 7) % 8;
      else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Enter' || e.code === 'Space') this.table = (this.table + 1) % 8;
      else return;
      audio.play('menu');
      this.draw();
    });
    this.input.on('pointerdown', () => {
      this.table = (this.table + 1) % 8;
      this.draw();
    });
    onBack(this, () => this.scene.start('Menu'));
    this.draw();
  }

  private draw() {
    this.objs.forEach((o) => o.destroy());
    this.objs = [];
    const mode: GameMode = this.table < 4 ? 'campaign' : 'infinite';
    const diff = DIFFICULTIES[this.table % 4];
    this.objs.push(
      txt(this, 320, 76, `◀ ${mode === 'campaign' ? 'CAMPAÑA' : 'MODO INFINITO'} · ${DIFFICULTY_LABEL[diff]} ▶`, { ox: 0.5, scale: 2, color: COLORS.sand }),
    );
    const list = persistence.records(mode, diff);
    this.objs.push(txt(this, 150, 116, 'POS', { color: COLORS.dim }));
    this.objs.push(txt(this, 200, 116, 'NOMBRE', { color: COLORS.dim }));
    this.objs.push(txt(this, 330, 116, 'PUNTOS', { color: COLORS.dim, ox: 1 }));
    this.objs.push(txt(this, 410, 116, mode === 'campaign' ? 'CÁMARA' : 'ETAPA', { color: COLORS.dim, ox: 1 }));
    this.objs.push(txt(this, 490, 116, 'FECHA', { color: COLORS.dim, ox: 1 }));
    if (!list.length) this.objs.push(txt(this, 320, 220, 'TODAVÍA NO HAY RÉCORDS', { ox: 0.5, color: COLORS.dim, scale: 2 }));
    list.forEach((r, i) => {
      const y = 140 + i * 26;
      const c = i === 0 ? COLORS.gold : COLORS.white;
      this.objs.push(txt(this, 150, y, `${i + 1}.`, { color: c, scale: 2 }));
      this.objs.push(txt(this, 200, y, r.name, { color: c, scale: 2 }));
      this.objs.push(txt(this, 330, y, String(r.score), { color: c, scale: 2, ox: 1 }));
      this.objs.push(txt(this, 410, y, String(r.reached), { color: c, scale: 2, ox: 1 }));
      this.objs.push(txt(this, 490, y + 4, r.date, { color: COLORS.dim, ox: 1 }));
    });
  }
}
