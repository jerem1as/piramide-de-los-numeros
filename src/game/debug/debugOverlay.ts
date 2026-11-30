import Phaser from 'phaser';
import { NavGraph } from '../../core/nav/navGraph';
import { DEPTH, px, py, TILE } from '../render/layout';
import { Player } from '../entities/Player';
import { Mummy } from '../entities/Mummy';
import { BALANCE } from '../../config/balance';
import { COLORS, setTxt, txt } from '../ui/text';

const PATH_COLORS = [0xff4040, 0x40c0ff, 0xff40ff];

/** Modo de depuración (F2): grafo, rutas, colisiones, FPS y estados. */
export class DebugOverlay {
  private graphG: Phaser.GameObjects.Graphics;
  private dyn: Phaser.GameObjects.Graphics;
  private info: Phaser.GameObjects.BitmapText;
  visible = false;

  constructor(
    private scene: Phaser.Scene,
    private graph: NavGraph,
  ) {
    this.graphG = scene.add.graphics().setDepth(DEPTH.debug).setVisible(false);
    this.dyn = scene.add.graphics().setDepth(DEPTH.debug).setVisible(false);
    this.info = txt(scene, 4, 36, '', { color: COLORS.green, depth: DEPTH.debug + 1 }).setVisible(false);
    this.drawGraph();
  }

  private cy(y: number) {
    return py(y) - TILE / 2;
  }

  private drawGraph() {
    const g = this.graphG;
    const colors = { walk: 0x40ff40, climb: 0x40a0ff, fall: 0xff9020 };
    this.graph.edges.forEach((es, u) => {
      const a = this.graph.nodes[u];
      for (const e of es) {
        const b = this.graph.nodes[e.to];
        g.lineStyle(1, colors[e.kind], 0.45);
        g.lineBetween(px(a.x), this.cy(a.y), px(b.x), this.cy(b.y));
      }
    });
    g.fillStyle(0xffffff, 0.6);
    for (const n of this.graph.nodes) g.fillRect(px(n.x) - 1, this.cy(n.y) - 1, 2, 2);
  }

  setVisible(v: boolean) {
    this.visible = v;
    this.graphG.setVisible(v);
    this.dyn.setVisible(v);
    this.info.setVisible(v);
  }

  update(player: Player, mummies: Mummy[], extra: string[]) {
    if (!this.visible) return;
    const g = this.dyn;
    g.clear();
    // cajas de colisión
    const pm = player.mover;
    g.lineStyle(1, 0x00ff00, 1);
    g.strokeRect(px(pm.x) - 6, py(pm.y) - 22, 12, 22);
    const cx = BALANCE.mummy.catchDistanceX * TILE;
    mummies.forEach((m, i) => {
      if (m.state === 'dormant') return;
      const mm = m.mover;
      g.lineStyle(1, 0xff0000, 1);
      g.strokeRect(px(mm.x) - cx, py(mm.y) - 22, cx * 2, 22);
      // ruta calculada
      const path = m.brain.plannedNodes();
      g.lineStyle(3, PATH_COLORS[i % PATH_COLORS.length], 0.85);
      for (let k = 1; k < path.length; k++) {
        const a = this.graph.nodes[path[k - 1]];
        const b = this.graph.nodes[path[k]];
        g.lineBetween(px(a.x), this.cy(a.y), px(b.x), this.cy(b.y));
      }
    });
    const fps = this.scene.game.loop.actualFps.toFixed(0);
    const lines = [
      `FPS ${fps}  NODOS ${this.graph.nodes.length}`,
      `JUGADOR (${pm.x.toFixed(2)},${pm.y.toFixed(2)}) ${pm.state.toUpperCase()}`,
      ...mummies.map(
        (m, i) =>
          `MOMIA ${i + 1}: ${m.state.toUpperCase()} (${m.mover.x.toFixed(1)},${m.mover.y.toFixed(1)}) RUTA ${m.brain.plannedNodes().length} REPLAN ${m.brain.replans}`,
      ),
      ...extra,
    ];
    setTxt(this.info, lines.join('\n'));
  }
}
