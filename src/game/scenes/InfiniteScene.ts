import Phaser from 'phaser';
import { BALANCE, DIFFICULTY_LABEL } from '../../config/balance';
import { generateLevel, stageParams } from '../../core/level/procgen';
import { randomSeedString } from '../../core/rng';
import { audio } from '../audio/audio';
import { persistence, ui } from '../context';
import { MenuList } from '../ui/menuList';
import { COLORS, setTxt, txt } from '../ui/text';
import { backdrop, footer } from './common';

/** Configuración del modo infinito: semilla reproducible y vista previa. */
export class InfiniteScene extends Phaser.Scene {
  private seed = '';
  private editing = false;
  private preview!: Phaser.GameObjects.Graphics;
  private status!: Phaser.GameObjects.BitmapText;
  private menu!: MenuList;

  constructor() {
    super('Infinite');
  }

  init(data: { seed?: string }) {
    this.seed = data.seed ?? randomSeedString();
    this.editing = false;
  }

  create() {
    backdrop(this, 'MODO INFINITO');
    txt(this, 320, 74, 'CÁMARAS GENERADAS AL AZAR, CADA VEZ MÁS DIFÍCILES', { ox: 0.5, color: COLORS.sand });
    this.preview = this.add.graphics();
    this.status = txt(this, 320, 290, '', { ox: 0.5, color: COLORS.dim });
    // se registra antes que el menú para recibir primero las teclas al editar
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.menu = new MenuList(
      this,
      200,
      320,
      [
        { label: () => (this.editing ? `SEMILLA: ${this.seed}_` : `SEMILLA: ${this.seed}  (ENTER EDITA)`), action: () => this.startEditing() },
        {
          label: () => 'SEMILLA ALEATORIA',
          action: () => {
            this.seed = randomSeedString();
            this.drawPreview();
          },
        },
        { label: () => `DIFICULTAD: ${DIFFICULTY_LABEL[persistence.settings.difficulty]}`, enabled: () => false },
        { label: () => 'COMENZAR', action: () => this.start() },
        { label: () => 'VOLVER', action: () => this.scene.start('Menu') },
      ],
      { spacing: 18 },
    );
    this.menu.index = 3;
    this.menu.refresh();
    footer(this, 'LA MISMA SEMILLA GENERA SIEMPRE LAS MISMAS CÁMARAS');
    this.drawPreview();
  }

  private startEditing() {
    this.editing = true;
    ui.textEntry = true;
    this.menu.active = false;
    this.seed = '';
    this.menu.refresh();
  }

  private onKey(e: KeyboardEvent) {
    if (!this.editing) {
      if (e.code === 'Escape' && this.menu.active) this.scene.start('Menu');
      return;
    }
    if (e.code === 'Enter' || e.code === 'Escape') {
      if (!this.seed) this.seed = randomSeedString();
      this.editing = false;
      ui.textEntry = false;
      this.time.delayedCall(50, () => (this.menu.active = true));
      this.drawPreview();
    } else if (e.code === 'Backspace') this.seed = this.seed.slice(0, -1);
    else if (/^[a-zA-Z0-9]$/.test(e.key) && this.seed.length < 10) this.seed += e.key.toUpperCase();
    else return;
    audio.play('menu');
    this.menu.refresh();
  }

  private drawPreview() {
    const g = this.preview;
    g.clear();
    const t0 = performance.now();
    const gen = generateLevel(this.seed, 1);
    const ms = performance.now() - t0;
    const s = 4;
    const ox = 320 - (gen.level.width * s) / 2;
    const oy = 90;
    g.fillStyle(0x000000, 1);
    g.fillRect(ox - 4, oy - 4, gen.level.width * s + 8, gen.level.height * s + 8);
    g.lineStyle(2, 0xc8900c, 1);
    g.strokeRect(ox - 4, oy - 4, gen.level.width * s + 8, gen.level.height * s + 8);
    gen.def.map.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        const c: Record<string, number> = { '#': 0xb07a40, H: 0x8a5a2a, O: 0x4080ff, R: 0xe04030, P: 0xffffff, M: 0xe8dfc0, S: 0xf8d030, E: 0x30b8a8 };
        g.fillStyle(c[ch] ?? 0x3a2618, 1);
        g.fillRect(ox + x * s, oy + y * s, s, s);
      }),
    );
    const p = stageParams(1);
    setTxt(
      this.status,
      `ETAPA 1: ${p.operations} OPERACIONES · ${p.mummies} MOMIA · VALIDADA EN ${gen.attempts} ${gen.attempts === 1 ? 'INTENTO' : 'INTENTOS'} (${ms.toFixed(0)} MS)`,
    );
  }

  private start() {
    audio.unlock();
    this.scene.start('Game', {
      mode: 'infinite',
      difficulty: persistence.settings.difficulty,
      levelIndex: 0,
      stage: 1,
      seed: this.seed,
      lives: BALANCE.player.lives,
      score: 0,
    });
  }
}
