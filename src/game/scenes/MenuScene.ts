import Phaser from 'phaser';
import { BALANCE, DIFFICULTIES, DIFFICULTY_LABEL } from '../../config/balance';
import { CAMPAIGN } from '../../core/level/campaign';
import { randomSeedString } from '../../core/rng';
import { audio } from '../audio/audio';
import { persistence, RunState } from '../context';
import { MenuList } from '../ui/menuList';
import { COLORS, panel, txt } from '../ui/text';

/** Menú principal con pirámide, antorchas y una momia persiguiendo al faraón. */
export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    this.add.image(0, 0, 'menu_bg').setOrigin(0, 0);
    const t1 = txt(this, 320, 18, 'LA PIRÁMIDE', { ox: 0.5, scale: 5, color: COLORS.gold });
    txt(this, 320, 76, 'DE LOS NÚMEROS', { ox: 0.5, scale: 3, color: COLORS.sand });
    this.tweens.add({ targets: t1, y: 21, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // antorchas a los lados del panel
    for (const x of [176, 464]) {
      const glow = this.add.image(x, 214, 'glow').setBlendMode(Phaser.BlendModes.ADD).setScale(1.6);
      this.tweens.add({ targets: glow, alpha: { from: 0.7, to: 1 }, duration: 200, yoyo: true, repeat: -1 });
      this.add.sprite(x, 226, 'torch').setScale(2).play('torch');
    }

    panel(this, 196, 186, 248, 182, 1);
    const s = () => persistence.settings;
    const changeDiff = (d: number) => {
      const i = DIFFICULTIES.indexOf(s().difficulty);
      persistence.updateSettings({ difficulty: DIFFICULTIES[(i + d + DIFFICULTIES.length) % DIFFICULTIES.length] });
    };
    const start = (run: RunState) => {
      audio.unlock();
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this.time.delayedCall(320, () => this.scene.start('Game', run));
    };
    new MenuList(
      this,
      222,
      202,
      [
        {
          label: () => 'NUEVA PARTIDA',
          action: () => {
            const run: RunState = {
              mode: 'campaign',
              difficulty: s().difficulty,
              levelIndex: 0,
              stage: 1,
              seed: '',
              lives: BALANCE.player.lives,
              score: 0,
            };
            persistence.saveGame({ mode: 'campaign', levelIndex: 0, lives: run.lives, score: 0, difficulty: run.difficulty });
            start(run);
          },
        },
        {
          label: () => {
            const g = persistence.savedGame;
            return g ? `CONTINUAR (CÁMARA ${g.levelIndex + 1})` : 'CONTINUAR PARTIDA';
          },
          enabled: () => persistence.savedGame !== null && persistence.savedGame.levelIndex < CAMPAIGN.length,
          action: () => {
            const g = persistence.savedGame!;
            start({ mode: 'campaign', difficulty: g.difficulty, levelIndex: g.levelIndex, stage: 1, seed: '', lives: g.lives, score: g.score });
          },
        },
        { label: () => 'SELECCIONAR NIVEL', action: () => this.scene.start('LevelSelect') },
        { label: () => 'MODO INFINITO', action: () => this.scene.start('Infinite', { seed: randomSeedString() }) },
        {
          label: () => `DIFICULTAD ◀ ${DIFFICULTY_LABEL[s().difficulty]} ▶`,
          left: () => changeDiff(-1),
          right: () => changeDiff(1),
        },
        { label: () => 'RÉCORDS', action: () => this.scene.start('Records') },
        { label: () => 'INSTRUCCIONES', action: () => this.scene.start('Instructions') },
        { label: () => 'CONFIGURACIÓN', action: () => this.scene.start('Settings') },
      ],
      { spacing: 20, depth: 10 },
    );

    txt(this, 320, 380, 'FLECHAS: ELEGIR · ENTER/ESPACIO: ACEPTAR', { ox: 0.5, color: COLORS.dim });

    // persecución animada al pie de la pirámide
    const ph = this.add.sprite(-40, 440, 'pharaoh').setOrigin(0.5, 1).setScale(2).play('ph-walk');
    const mu = this.add.sprite(-120, 440, 'mummy').setOrigin(0.5, 1).setScale(2).play('mu-walk');
    const loop = () => {
      const dir = ph.flipX ? -1 : 1;
      ph.setX(dir > 0 ? -40 : 680);
      mu.setX(dir > 0 ? -130 : 770);
      this.tweens.add({ targets: ph, x: dir > 0 ? 700 : -60, duration: 7000 });
      this.tweens.add({
        targets: mu,
        x: dir > 0 ? 700 : -60,
        duration: 8200,
        onComplete: () => {
          ph.setFlipX(!ph.flipX);
          mu.setFlipX(!mu.flipX);
          loop();
        },
      });
    };
    loop();
    txt(this, 636, 470, 'V1.0', { ox: 1, color: 0x7a5a3a });
    this.cameras.main.fadeIn(300);
    audio.intensity = 0;
    audio.playMusic('menu');
  }
}
