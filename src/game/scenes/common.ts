import Phaser from 'phaser';
import { COLORS, txt } from '../ui/text';

/** Fondo de pirámide con oscurecido para pantallas secundarias. */
export function backdrop(scene: Phaser.Scene, title: string, dim = 0.6) {
  scene.add.image(0, 0, 'menu_bg').setOrigin(0, 0);
  scene.add.rectangle(0, 0, 640, 480, 0x000000, dim).setOrigin(0, 0);
  txt(scene, 320, 24, title, { ox: 0.5, scale: 3, color: COLORS.gold });
  const g = scene.add.graphics();
  g.fillStyle(0xc8900c, 1);
  g.fillRect(120, 60, 400, 2);
}

/** ESC o retroceso para volver al menú principal */
export function onBack(scene: Phaser.Scene, fn: () => void) {
  scene.input.keyboard!.on('keydown-ESC', fn);
  scene.input.keyboard!.on('keydown-BACKSPACE', fn);
}

export function footer(scene: Phaser.Scene, s: string) {
  txt(scene, 320, 458, s, { ox: 0.5, color: COLORS.dim });
}
