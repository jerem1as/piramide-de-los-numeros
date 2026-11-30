import Phaser from 'phaser';
import { BALANCE, DIFFICULTY_LABEL } from '../../config/balance';
import { audio } from '../audio/audio';
import { persistence, RunState } from '../context';
import { MenuList } from '../ui/menuList';
import { NameEntry } from '../ui/nameEntry';
import { COLORS, txt } from '../ui/text';

export function today() {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(2)}`;
}

/** Fin de la partida: puntaje, ingreso de récord y opciones. */
export class GameOverScene extends Phaser.Scene {
  private run!: RunState;
  private reached = 1;

  constructor() {
    super('GameOver');
  }

  init(data: { run: RunState; reached: number }) {
    this.run = data.run;
    this.reached = data.reached;
  }

  create() {
    this.cameras.main.setBackgroundColor('#0a0604');
    this.add.image(320, 250, 'glow').setScale(5).setTint(0xff4020).setAlpha(0.4).setBlendMode(Phaser.BlendModes.ADD);
    const t = txt(this, 320, 60, 'FIN DE LA PARTIDA', { ox: 0.5, scale: 4, color: COLORS.red });
    t.setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, y: 70, duration: 900 });
    // las momias celebran
    for (let i = 0; i < 3; i++) {
      const m = this.add.sprite(240 + i * 80, 210, 'mummy').setScale(3).setOrigin(0.5, 1).play('mu-walk');
      m.setFlipX(i === 2);
      this.tweens.add({ targets: m, y: 200, duration: 300 + i * 60, yoyo: true, repeat: -1 });
    }
    const where = this.run.mode === 'campaign' ? `CÁMARA ${this.reached}` : `ETAPA ${this.reached}`;
    txt(this, 320, 236, `PUNTAJE: ${this.run.score}`, { ox: 0.5, scale: 2, color: COLORS.gold });
    txt(this, 320, 262, `LLEGASTE A LA ${where} · ${DIFFICULTY_LABEL[this.run.difficulty]}`, { ox: 0.5, color: COLORS.sand });

    const showMenu = () => {
      new MenuList(
        this,
        320,
        360,
        [
          { label: () => 'REINTENTAR', action: () => this.retry() },
          { label: () => 'VER RÉCORDS', action: () => this.scene.start('Records', { mode: this.run.mode, difficulty: this.run.difficulty }) },
          { label: () => 'MENÚ PRINCIPAL', action: () => this.scene.start('Menu') },
        ],
        { spacing: 20, center: true },
      );
    };

    if (persistence.qualifies(this.run.mode, this.run.difficulty, this.run.score)) {
      const label = txt(this, 320, 290, '¡NUEVO RÉCORD! ESCRIBE TUS INICIALES', { ox: 0.5, color: COLORS.green });
      this.time.delayedCall(600, () => {
        new NameEntry(this, 320, 312, (name) => {
          const pos = persistence.addRecord(this.run.mode, this.run.difficulty, { name, score: this.run.score, reached: this.reached, date: today() });
          label.setText(`RÉCORD GUARDADO EN LA POSICIÓN ${pos + 1}`.toUpperCase().replace('Ó', 'Ó'));
          this.time.delayedCall(150, showMenu);
        });
      });
    } else this.time.delayedCall(800, showMenu);
  }

  private retry() {
    audio.unlock();
    const r = this.run;
    this.scene.start('Game', {
      ...r,
      levelIndex: r.mode === 'campaign' ? r.levelIndex : 0,
      stage: 1,
      lives: BALANCE.player.lives,
      score: 0,
    });
  }
}
