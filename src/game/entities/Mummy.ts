import Phaser from 'phaser';
import { MummyBrain } from '../../core/ai/mummyBrain';
import { GridMover, MoverSpeeds } from '../../core/physics/mover';
import { NavGraph } from '../../core/nav/navGraph';
import { LevelGrid } from '../../core/level/grid';
import { Cell } from '../../core/level/types';
import { DEPTH, px, py } from '../render/layout';

export type MummyState = 'dormant' | 'emerging' | 'active';

/** Momia perseguidora: sprite + movimiento + cerebro A*. */
export class Mummy {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly mover: GridMover;
  readonly brain: MummyBrain;
  state: MummyState = 'dormant';
  sarcophagus = -1;
  emergeTime = 0;

  constructor(
    scene: Phaser.Scene,
    grid: LevelGrid,
    graph: NavGraph,
    readonly index: number,
  ) {
    this.mover = new GridMover(grid, { x: 1, y: 1 });
    this.brain = new MummyBrain(graph, this.mover);
    this.sprite = scene.add.sprite(-50, -50, 'mummy', 0).setOrigin(0.5, 1).setDepth(DEPTH.mummy).setVisible(false);
  }

  beginEmerge(cell: Cell, sarcIndex: number) {
    this.state = 'emerging';
    this.sarcophagus = sarcIndex;
    this.emergeTime = 0;
    this.mover.reset(cell);
    this.brain.resetPlan();
    this.sprite.setVisible(true).setAlpha(0);
    this.sync();
  }

  update(dt: number, target: Cell, speeds: MoverSpeeds, penalty?: Map<number, number>) {
    if (this.state !== 'active') return;
    const intent = this.brain.think(dt, target, penalty);
    this.mover.update(dt, intent, speeds);
    this.sync();
  }

  sync() {
    const m = this.mover;
    this.sprite.setPosition(Math.round(px(m.x)), Math.round(py(m.y)));
    this.sprite.setFlipX(m.facing < 0);
    if (this.state !== 'active') {
      this.sprite.play('mu-walk', true);
      this.sprite.anims.pause();
      return;
    }
    const s = this.sprite;
    if (m.state === 'climb') {
      s.play('mu-climb', true);
      if (m.moved < 1e-5) s.anims.pause();
      else s.anims.resume();
    } else if (m.state === 'walk' || m.state === 'fall') {
      s.play('mu-walk', true);
      s.anims.resume();
    } else {
      s.play('mu-walk', true);
      s.anims.pause();
    }
  }

  sleep() {
    this.state = 'dormant';
    this.sarcophagus = -1;
    this.sprite.setVisible(false);
    this.brain.resetPlan();
  }
}
