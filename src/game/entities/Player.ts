import Phaser from 'phaser';
import { GridMover, MoveIntent, MoverSpeeds } from '../../core/physics/mover';
import { LevelGrid } from '../../core/level/grid';
import { Cell } from '../../core/level/types';
import { DEPTH, px, py } from '../render/layout';

/** Faraón controlado por el jugador. */
export class Player {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly mover: GridMover;
  grace = 0;

  constructor(scene: Phaser.Scene, grid: LevelGrid, start: Cell) {
    this.mover = new GridMover(grid, start);
    this.sprite = scene.add.sprite(0, 0, 'pharaoh', 0).setOrigin(0.5, 1).setDepth(DEPTH.player);
    this.sync();
  }

  update(dt: number, intent: MoveIntent, speeds: MoverSpeeds) {
    this.mover.update(dt, intent, speeds);
    if (this.grace > 0) {
      this.grace -= dt;
      this.sprite.setAlpha(Math.floor(this.grace * 12) % 2 === 0 ? 0.4 : 1);
      if (this.grace <= 0) this.sprite.setAlpha(1);
    }
    this.sync();
  }

  sync() {
    const m = this.mover;
    this.sprite.setPosition(Math.round(px(m.x)), Math.round(py(m.y)));
    this.sprite.setFlipX(m.facing < 0);
    const s = this.sprite;
    switch (m.state) {
      case 'walk':
        s.play('ph-walk', true);
        break;
      case 'climb':
        s.play('ph-climb', true);
        if (m.moved < 1e-5) s.anims.pause();
        else s.anims.resume();
        break;
      case 'fall':
        s.play('ph-fall', true);
        break;
      default:
        s.play('ph-idle', true);
    }
  }

  reset(c: Cell) {
    this.mover.reset(c);
    this.mover.facing = 1;
    this.sprite.setAngle(0).setAlpha(1).setVisible(true);
    this.sync();
  }
}
