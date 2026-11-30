import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { COLORS, txt } from '../ui/text';
import { backdrop, footer, onBack } from './common';

const PAGES: { title: string; lines: string[] }[] = [
  {
    title: 'OBJETIVO',
    lines: [
      'ERES UN PEQUEÑO FARAÓN ATRAPADO EN UNA PIRÁMIDE.',
      'EN CADA CÁMARA HAY PALANCAS DE OPERACIÓN (PLACA AZUL)',
      'Y PALANCAS DE RESULTADO (PLACA ROJA).',
      '',
      '1. ACÉRCATE A UNA OPERACIÓN Y PULSA ESPACIO.',
      '2. CALCULA EL RESULTADO MENTALMENTE.',
      '3. CORRE HASTA LA PALANCA CON EL RESULTADO CORRECTO',
      '   Y PULSA ESPACIO OTRA VEZ.',
      '',
      'CUANDO RESUELVAS TODAS APARECERÁ EL CETRO DE ISIS.',
      'RECÓGELO PARA ABRIR LA PUERTA Y ESCAPA POR ELLA.',
    ],
  },
  {
    title: 'LAS MOMIAS',
    lines: [
      'POCOS SEGUNDOS DESPUÉS DE ENTRAR, UNA MOMIA',
      'DESPIERTA EN SU SARCÓFAGO Y TE PERSIGUE.',
      '',
      'EL JUEGO NUNCA SE DETIENE MIENTRAS PIENSAS.',
      'LAS MOMIAS SUBEN ESCALERAS, CAEN POR HUECOS Y',
      'BUSCAN CAMINOS ALTERNATIVOS PARA ALCANZARTE.',
      '',
      'SI TE TOCAN PIERDES UNA VIDA. LAS OPERACIONES YA',
      'RESUELTAS SE CONSERVAN.',
      '',
      'SI TE EQUIVOCAS, LAS MOMIAS SE ENFURECEN UN MOMENTO.',
    ],
  },
  {
    title: 'CONTROLES',
    lines: [
      '← →  O  A D     CAMINAR',
      '↑ ↓  O  W S     SUBIR Y BAJAR ESCALERAS',
      'ESPACIO         ACCIONAR PALANCA',
      'ESC             PAUSA',
      'R               REINICIAR NIVEL',
      'M               SONIDO SÍ/NO',
      'F               PANTALLA COMPLETA',
      'F2              MODO DEPURACIÓN',
      '',
      'NO HAY SALTOS: USA ESCALERAS Y HUECOS DEL SUELO.',
      'PUEDES CAMBIAR DE OPERACIÓN ACTIVANDO OTRA.',
    ],
  },
  {
    title: 'PUNTUACIÓN',
    lines: [
      'RESPUESTA CORRECTA          +100',
      'RESPUESTA INCORRECTA         −50',
      'CETRO DE ISIS               +250',
      'CÁMARA COMPLETADA           +500',
      'BONO DE VELOCIDAD        HASTA +600',
      'SIN PERDER VIDAS            +300',
      'SIN EQUIVOCACIONES          +400',
      '',
      'LOS PUNTOS POSITIVOS SE MULTIPLICAN SEGÚN LA',
      'DIFICULTAD: ×1 · ×1,25 · ×1,5 · ×2',
      'EN FRACCIONES, ESCRIBIMOS 3/4 PARA TRES CUARTOS.',
    ],
  },
];

export class InstructionsScene extends Phaser.Scene {
  private page = 0;
  private objs: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super('Instructions');
  }

  create() {
    this.page = 0;
    backdrop(this, 'INSTRUCCIONES', 0.75);
    footer(this, '◀ ▶ PÁGINA · ESC: VOLVER');
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.page = Math.max(0, this.page - 1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Enter' || e.code === 'Space') {
        if (this.page === PAGES.length - 1 && e.code !== 'ArrowRight' && e.code !== 'KeyD') return this.scene.start('Menu');
        this.page = Math.min(PAGES.length - 1, this.page + 1);
      } else return;
      audio.play('menu');
      this.draw();
    });
    this.input.on('pointerdown', () => {
      this.page = (this.page + 1) % PAGES.length;
      this.draw();
    });
    onBack(this, () => this.scene.start('Menu'));
    this.draw();
  }

  private draw() {
    this.objs.forEach((o) => o.destroy());
    this.objs = [];
    const p = PAGES[this.page];
    this.objs.push(txt(this, 320, 76, `${p.title}  (${this.page + 1}/${PAGES.length})`, { ox: 0.5, scale: 2, color: COLORS.sand }));
    p.lines.forEach((l, i) => this.objs.push(txt(this, 92, 112 + i * 18, l, { color: COLORS.white })));
    if (this.page === 0) {
      // ilustración de palancas
      const a = this.add.image(560, 140, 'lever', 0).setScale(2);
      const b = this.add.image(560, 200, 'lever', 2).setScale(2);
      const c = this.add.image(560, 260, 'scepter').setScale(2);
      this.objs.push(a, b, c);
    }
    if (this.page === 1) {
      const m = this.add.sprite(560, 200, 'mummy').setScale(3).play('mu-walk');
      const s = this.add.image(560, 300, 'sarcophagus', 0).setScale(2);
      this.objs.push(m, s);
    }
  }
}
