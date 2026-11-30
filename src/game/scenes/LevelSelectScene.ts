import Phaser from 'phaser';
import { BALANCE } from '../../config/balance';
import { CAMPAIGN, ZONES } from '../../core/level/campaign';
import { audio } from '../audio/audio';
import { persistence } from '../context';
import { COLORS, setTxt, txt } from '../ui/text';
import { backdrop, footer, onBack } from './common';

/** Selección de niveles desbloqueados de la campaña. */
export class LevelSelectScene extends Phaser.Scene {
  private index = 0;
  private cells: { box: Phaser.GameObjects.Graphics; t: Phaser.GameObjects.BitmapText }[] = [];
  private info!: Phaser.GameObjects.BitmapText;
  private zone!: Phaser.GameObjects.BitmapText;

  constructor() {
    super('LevelSelect');
  }

  create() {
    backdrop(this, 'SELECCIONAR NIVEL');
    this.cells = [];
    const unlocked = Math.min(persistence.unlockedLevel, CAMPAIGN.length);
    this.index = unlocked - 1;
    CAMPAIGN.forEach((_, i) => {
      const col = i % 5;
      const row = Math.floor(i / 5);
      const x = 160 + col * 80;
      const y = 110 + row * 64;
      const box = this.add.graphics();
      const t = txt(this, x, y, String(i + 1), { ox: 0.5, oy: 0.5, scale: 2 });
      const zoneBox = this.add.zone(x, y, 56, 44).setInteractive({ useHandCursor: true });
      zoneBox.on('pointerdown', () => {
        if (i < unlocked) {
          this.index = i;
          this.startLevel();
        }
      });
      zoneBox.on('pointerover', () => {
        if (i < unlocked) {
          this.index = i;
          this.refresh();
        }
      });
      this.cells.push({ box, t });
    });
    this.zone = txt(this, 320, 370, '', { ox: 0.5, color: COLORS.sand });
    this.info = txt(this, 320, 390, '', { ox: 0.5, color: COLORS.white });
    footer(this, 'FLECHAS: ELEGIR · ENTER: JUGAR · ESC: VOLVER');
    const kb = this.input.keyboard!;
    kb.on('keydown', (e: KeyboardEvent) => {
      let d = 0;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') d = -1;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') d = 1;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') d = -5;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') d = 5;
      if (d) {
        const ni = this.index + d;
        if (ni >= 0 && ni < unlocked) {
          this.index = ni;
          audio.play('menu');
          this.refresh();
        }
      }
      if (e.code === 'Enter' || e.code === 'Space') this.startLevel();
    });
    onBack(this, () => this.scene.start('Menu'));
    this.refresh();
  }

  private refresh() {
    const unlocked = persistence.unlockedLevel;
    this.cells.forEach(({ box, t }, i) => {
      const x = 160 + (i % 5) * 80;
      const y = 110 + Math.floor(i / 5) * 64;
      box.clear();
      const open = i < unlocked;
      box.fillStyle(open ? (i === this.index ? 0x5a3a10 : 0x2a1a0c) : 0x120a06, 1);
      box.fillRect(x - 28, y - 22, 56, 44);
      box.lineStyle(2, i === this.index ? 0xf8d030 : open ? 0x8a6030 : 0x3a2a1a, 1);
      box.strokeRect(x - 27, y - 21, 54, 42);
      t.setTint(open ? (i === this.index ? COLORS.gold : COLORS.sand) : 0x4a3a2a);
      setTxt(t, open ? String(i + 1) : '?');
    });
    const def = CAMPAIGN[this.index];
    const zone = ZONES.find((z) => this.index + 1 >= z.from && this.index + 1 <= z.to);
    setTxt(this.zone, zone ? zone.name : '');
    setTxt(this.info, `${def.name} · ${def.operations} OPERACIONES · ${def.enemies.count} ${def.enemies.count > 1 ? 'MOMIAS' : 'MOMIA'}`);
  }

  private startLevel() {
    audio.play('select');
    audio.unlock();
    const d = persistence.settings.difficulty;
    persistence.saveGame({ mode: 'campaign', levelIndex: this.index, lives: BALANCE.player.lives, score: 0, difficulty: d });
    this.scene.start('Game', { mode: 'campaign', difficulty: d, levelIndex: this.index, stage: 1, seed: '', lives: BALANCE.player.lives, score: 0 });
  }
}
