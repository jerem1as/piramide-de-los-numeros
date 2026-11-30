import Phaser from 'phaser';
import { buildPixelFont } from '../gfx/pixelFont';
import { buildTextures } from '../gfx/textures';

/** Genera todos los recursos gráficos (pixel art definido en código). */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }
  create() {
    buildPixelFont(this);
    buildTextures(this);
    this.scene.start('Menu');
  }
}
