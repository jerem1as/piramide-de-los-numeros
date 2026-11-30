import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { DEPTH } from '../render/layout';
import { COLORS, txt } from './text';

/**
 * Transición entre cámaras: dos losas de piedra se cierran y se abren.
 */
export function closeSlabs(scene: Phaser.Scene, done: () => void) {
  const D = DEPTH.transition;
  const left = scene.add.image(-320, 0, 'slab').setOrigin(0, 0).setDepth(D);
  const right = scene.add.image(640, 0, 'slab').setOrigin(0, 0).setDepth(D).setFlipX(true);
  const seam = scene.add.rectangle(320, 0, 4, 480, 0x1a0f08).setOrigin(0.5, 0).setDepth(D + 1).setAlpha(0);
  scene.tweens.add({ targets: left, x: 0, duration: 450, ease: 'Quad.easeIn' });
  scene.tweens.add({
    targets: right,
    x: 320,
    duration: 450,
    ease: 'Quad.easeIn',
    onComplete: () => {
      seam.setAlpha(1);
      audio.play('slab');
      scene.cameras.main.shake(180, 0.006);
      scene.time.delayedCall(250, done);
    },
  });
}

export function openSlabs(scene: Phaser.Scene, lines: string[], done: () => void) {
  const D = DEPTH.transition;
  const left = scene.add.image(0, 0, 'slab').setOrigin(0, 0).setDepth(D);
  const right = scene.add.image(320, 0, 'slab').setOrigin(0, 0).setDepth(D).setFlipX(true);
  const seam = scene.add.rectangle(320, 0, 4, 480, 0x1a0f08).setOrigin(0.5, 0).setDepth(D + 1);
  const box = scene.add.graphics().setDepth(D + 1);
  box.fillStyle(0x140a04, 0.92);
  box.fillRect(150, 190, 340, 96);
  box.lineStyle(2, 0xc8900c, 1);
  box.strokeRect(151, 191, 338, 94);
  const texts = [
    txt(scene, 320, 202, lines[0] ?? '', { ox: 0.5, color: COLORS.gold, scale: 3, depth: D + 2 }),
    txt(scene, 320, 240, lines[1] ?? '', { ox: 0.5, color: COLORS.white, scale: 1, depth: D + 2 }),
    txt(scene, 320, 262, lines[2] ?? '', { ox: 0.5, color: COLORS.dim, scale: 1, depth: D + 2 }),
  ];
  scene.time.delayedCall(1500, () => {
    texts.forEach((t) => t.destroy());
    box.destroy();
    seam.destroy();
    audio.play('slab');
    scene.tweens.add({ targets: left, x: -320, duration: 600, ease: 'Quad.easeOut' });
    scene.tweens.add({
      targets: right,
      x: 640,
      duration: 600,
      ease: 'Quad.easeOut',
      onComplete: () => {
        left.destroy();
        right.destroy();
        done();
      },
    });
  });
}
