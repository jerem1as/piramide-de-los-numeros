import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { applyAudioSettings, persistence, ui } from '../context';
import { MenuList } from '../ui/menuList';
import { COLORS, setTxt, txt } from '../ui/text';
import { backdrop, footer, onBack } from './common';

export class SettingsScene extends Phaser.Scene {
  private confirmReset = false;

  constructor() {
    super('Settings');
  }

  create() {
    this.confirmReset = false;
    backdrop(this, 'CONFIGURACIÓN');
    const s = () => persistence.settings;
    const bar = (v: number) => '█'.repeat(Math.round(v * 10)).padEnd(10, '·');
    const vol = (k: 'musicVolume' | 'sfxVolume', d: number) => {
      persistence.updateSettings({ [k]: Phaser.Math.Clamp(Math.round((s()[k] + d) * 10) / 10, 0, 1) });
      applyAudioSettings();
      if (k === 'sfxVolume') audio.play('correct');
    };
    const msg = txt(this, 320, 360, '', { ox: 0.5, color: COLORS.orange });
    new MenuList(
      this,
      170,
      110,
      [
        { label: () => `VOLUMEN MÚSICA   ◀ ${bar(s().musicVolume)} ▶`, left: () => vol('musicVolume', -0.1), right: () => vol('musicVolume', 0.1) },
        { label: () => `VOLUMEN EFECTOS  ◀ ${bar(s().sfxVolume)} ▶`, left: () => vol('sfxVolume', -0.1), right: () => vol('sfxVolume', 0.1) },
        {
          label: () => `SONIDO           ${s().muted ? 'DESACTIVADO' : 'ACTIVADO'}`,
          action: () => {
            persistence.updateSettings({ muted: !s().muted });
            applyAudioSettings();
          },
        },
        {
          label: () => `PANTALLA COMPLETA ${this.scale.isFullscreen ? 'SÍ' : 'NO'}`,
          action: () => this.scale.toggleFullscreen(),
        },
        {
          label: () => `MODO DEPURACIÓN  ${ui.debug ? 'SÍ' : 'NO'}`,
          action: () => {
            ui.debug = !ui.debug;
          },
        },
        {
          label: () => (this.confirmReset ? '¿SEGURO? PULSA OTRA VEZ PARA BORRAR' : 'BORRAR PROGRESO Y RÉCORDS'),
          action: () => {
            if (!this.confirmReset) {
              this.confirmReset = true;
              setTxt(msg, 'SE PERDERÁN LOS NIVELES DESBLOQUEADOS Y LOS RÉCORDS');
            } else {
              persistence.resetAll();
              this.confirmReset = false;
              setTxt(msg, 'PROGRESO BORRADO');
            }
          },
        },
        { label: () => 'VOLVER', action: () => this.scene.start('Menu') },
      ],
      { spacing: 26 },
    );
    footer(this, 'ESC: VOLVER');
    onBack(this, () => this.scene.start('Menu'));
  }
}
