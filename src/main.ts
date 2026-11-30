import Phaser from 'phaser';
import { BootScene } from './game/scenes/BootScene';
import { MenuScene } from './game/scenes/MenuScene';
import { GameScene } from './game/scenes/GameScene';
import { LevelSelectScene } from './game/scenes/LevelSelectScene';
import { InfiniteScene } from './game/scenes/InfiniteScene';
import { RecordsScene } from './game/scenes/RecordsScene';
import { InstructionsScene } from './game/scenes/InstructionsScene';
import { SettingsScene } from './game/scenes/SettingsScene';
import { GameOverScene } from './game/scenes/GameOverScene';
import { VictoryScene } from './game/scenes/VictoryScene';
import { audio } from './game/audio/audio';
import { applyAudioSettings, toggleMute, ui } from './game/context';
import { BALANCE } from './config/balance';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: BALANCE.screen.width,
  height: BALANCE.screen.height,
  backgroundColor: '#000000',
  pixelArt: true,
  roundPixels: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { keyboard: { capture: [] } },
  scene: [BootScene, MenuScene, GameScene, LevelSelectScene, InfiniteScene, RecordsScene, InstructionsScene, SettingsScene, GameOverScene, VictoryScene],
});

applyAudioSettings();

// Teclas globales y bloqueo del desplazamiento de la página
const BLOCK = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'PageUp', 'PageDown', 'Home', 'End', 'Tab', 'F2']);
window.addEventListener(
  'keydown',
  (e) => {
    audio.unlock();
    if (BLOCK.has(e.code)) e.preventDefault();
    if (ui.textEntry || e.repeat) return;
    if (e.code === 'KeyM') toggleMute();
    else if (e.code === 'KeyF') {
      // debe llamarse dentro del gesto del usuario
      game.scale.toggleFullscreen();
    }
  },
  // fase de burbujeo: Phaser (registrado antes) procesa la tecla primero;
  // si se previniera en captura, Phaser ignoraría el evento
  { capture: false },
);
window.addEventListener('pointerdown', () => audio.unlock());

// acceso de depuración desde la consola / pruebas automáticas
(window as unknown as { __game: Phaser.Game }).__game = game;
