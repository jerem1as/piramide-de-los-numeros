import Phaser from 'phaser';
import { DIFFICULTY_LABEL } from '../../config/balance';
import { CAMPAIGN } from '../../core/level/campaign';
import { audio } from '../audio/audio';
import { persistence, RunState } from '../context';
import { MenuList } from '../ui/menuList';
import { NameEntry } from '../ui/nameEntry';
import { COLORS, txt } from '../ui/text';
import { today } from './GameOverScene';

/** Campaña completada: el faraón escapa con el cetro de Isis. */
export class VictoryScene extends Phaser.Scene {
  private run!: RunState;

  constructor() {
    super('Victory');
  }

  init(data: { run: RunState }) {
    this.run = data.run;
  }

  create() {
    this.add.image(0, 0, 'menu_bg').setOrigin(0, 0);
    this.add.rectangle(0, 0, 640, 480, 0x000000, 0.35).setOrigin(0, 0);
    txt(this, 320, 40, '¡ESCAPASTE DE LA', { ox: 0.5, scale: 3, color: COLORS.gold });
    txt(this, 320, 76, 'PIRÁMIDE!', { ox: 0.5, scale: 4, color: COLORS.gold });
    const glow = this.add.image(320, 300, 'glow').setScale(3).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff080);
    this.tweens.add({ targets: glow, scale: 3.6, duration: 700, yoyo: true, repeat: -1 });
    this.add.sprite(310, 340, 'pharaoh', 7).setScale(3).setOrigin(0.5, 1);
    const sc = this.add.image(345, 300, 'scepter').setScale(2);
    this.tweens.add({ targets: sc, y: 292, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const fw = this.add.particles(0, 0, 'spark', {
      lifespan: 1200,
      speed: { min: 40, max: 120 },
      gravityY: 60,
      scale: { start: 1.5, end: 0 },
      tint: [0xf8d030, 0x30b8a8, 0xff5030, 0x80a8ff, 0xffffff],
      frequency: -1,
      blendMode: 'ADD',
    });
    this.time.addEvent({
      delay: 600,
      loop: true,
      callback: () => {
        fw.explode(40, Phaser.Math.Between(80, 560), Phaser.Math.Between(110, 220));
        audio.play('ladder');
      },
    });
    audio.stopMusic();
    audio.play('complete');
    txt(this, 320, 130, `RECORRISTE LAS ${CAMPAIGN.length} CÁMARAS Y RECUPERASTE EL CETRO DE ISIS`, { ox: 0.5, color: COLORS.white });
    txt(this, 320, 150, `PUNTAJE FINAL: ${this.run.score} · ${DIFFICULTY_LABEL[this.run.difficulty]}`, { ox: 0.5, scale: 2, color: COLORS.sand });

    const showMenu = () =>
      new MenuList(
        this,
        320,
        420,
        [
          { label: () => 'VER RÉCORDS', action: () => this.scene.start('Records', { mode: 'campaign', difficulty: this.run.difficulty }) },
          { label: () => 'MENÚ PRINCIPAL', action: () => this.scene.start('Menu') },
        ],
        { spacing: 20, center: true },
      );
    if (persistence.qualifies('campaign', this.run.difficulty, this.run.score)) {
      const label = txt(this, 320, 356, '¡NUEVO RÉCORD! ESCRIBE TUS INICIALES', { ox: 0.5, color: COLORS.green });
      new NameEntry(this, 320, 374, (name) => {
        persistence.addRecord('campaign', this.run.difficulty, { name, score: this.run.score, reached: CAMPAIGN.length, date: today() });
        label.setVisible(false);
        this.time.delayedCall(150, showMenu);
      });
    } else this.time.delayedCall(1000, showMenu);
  }
}
