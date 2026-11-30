import Phaser from 'phaser';
import { BALANCE, DIFFICULTY_LABEL } from '../../config/balance';
import { CAMPAIGN } from '../../core/level/campaign';
import { parseLevel } from '../../core/level/grid';
import { generateLevel } from '../../core/level/procgen';
import { ParsedLevel } from '../../core/level/types';
import { NavGraph } from '../../core/nav/navGraph';
import { bfsDistances } from '../../core/nav/pathfinding';
import { generateOperations } from '../../core/math/generator';
import { Lever, LeverSystem } from '../../core/gameplay/levers';
import { GameSession, LevelBonuses } from '../../core/gameplay/session';
import { Rng, hashString } from '../../core/rng';
import { MoveIntent } from '../../core/physics/mover';
import { audio } from '../audio/audio';
import { persistence, RunState, ui } from '../context';
import { Player } from '../entities/Player';
import { Mummy } from '../entities/Mummy';
import { LeverView } from '../entities/LeverView';
import { renderLevel } from '../render/levelRenderer';
import { DEPTH, px, py } from '../render/layout';
import { Hud } from '../ui/hud';
import { COLORS, panel, txt } from '../ui/text';
import { MenuList } from '../ui/menuList';
import { DebugOverlay } from '../debug/debugOverlay';
import { closeSlabs, openSlabs } from '../ui/transition';

type Keys = Record<string, Phaser.Input.Keyboard.Key>;

/**
 * Escena principal: una cámara de la pirámide. Nunca se detiene mientras
 * el jugador piensa: las momias siguen moviéndose durante todo el cálculo.
 */
export class GameScene extends Phaser.Scene {
  private run!: RunState;
  private level!: ParsedLevel;
  private graph!: NavGraph;
  private session!: GameSession;
  private levers!: LeverSystem;
  private leverViews: LeverView[] = [];
  private player!: Player;
  private mummies: Mummy[] = [];
  private sarcSprites: Phaser.GameObjects.Sprite[] = [];
  private hud!: Hud;
  private debug!: DebugOverlay;
  private keys!: Keys;
  private scepter!: Phaser.GameObjects.Image;
  private scepterGlow!: Phaser.GameObjects.Image;
  private doorSlab!: Phaser.GameObjects.Image;
  private arrow!: Phaser.GameObjects.Image;
  private sparkles!: Phaser.GameObjects.Particles.ParticleEmitter;
  private dust!: Phaser.GameObjects.Particles.ParticleEmitter;

  private spawnTimers: number[] = [];
  private angryTimer = 0;
  private stepTimer = 0;
  private interactQueued = false;
  private frozen = true;
  private paused = false;
  private dying = false;
  private finished = false;
  private pauseMenu: { menu: MenuList; objects: Phaser.GameObjects.GameObject[] } | null = null;
  private levelLabel = '';
  /** tiempo de creación de la escena (ms), visible en modo depuración */
  private createMs = 0;

  constructor() {
    super('Game');
  }

  init(run: RunState) {
    this.run = { ...run };
    this.leverViews = [];
    this.mummies = [];
    this.sarcSprites = [];
    this.spawnTimers = [];
    this.angryTimer = 0;
    this.frozen = true;
    this.paused = false;
    this.dying = false;
    this.finished = false;
    this.pauseMenu = null;
    this.interactQueued = false;
  }

  create() {
    const t0 = performance.now();
    const run = this.run;
    // nivel: campaña (JSON) o procedural (semilla + etapa)
    if (run.mode === 'campaign') {
      this.level = parseLevel(CAMPAIGN[run.levelIndex]);
      this.levelLabel = `CÁMARA ${String(run.levelIndex + 1).padStart(2, '0')}/${CAMPAIGN.length}`;
    } else {
      this.level = generateLevel(run.seed, run.stage).level;
      this.levelLabel = `ETAPA ${String(run.stage).padStart(2, '0')}`;
    }
    const def = this.level.def;
    this.session = new GameSession(run.mode, run.difficulty, run.lives, run.score);
    this.session.startLevel();

    const seedLabel = run.mode === 'campaign' ? `c${def.id}` : `${run.seed}:${run.stage}`;
    const { grid, sarcophagi } = renderLevel(this, this.level, seedLabel);
    this.graph = new NavGraph(grid);
    this.sarcSprites = sarcophagi;

    // operaciones: nuevas en cada intento, deterministas en modo infinito
    const opRng = run.mode === 'infinite' ? new Rng(hashString(`${run.seed}:${run.stage}:ops`)) : new Rng(Date.now() ^ (Math.random() * 1e9));
    const ops = generateOperations(run.difficulty, def.operations, opRng);
    this.levers = new LeverSystem(ops, this.level.opLevers, this.level.resultLevers, opRng.fork('levers'));
    this.leverViews = this.levers.levers.map((l) => new LeverView(this, l));

    // puerta de salida
    const ex = this.level.exit;
    this.add.image(px(ex.x), py(ex.y), 'door_frame').setOrigin(0.5, 1).setDepth(DEPTH.door);
    this.doorSlab = this.add.image(px(ex.x), py(ex.y) - 26, 'door_slab').setOrigin(0.5, 0).setDepth(DEPTH.door);

    // cetro (oculto hasta resolver todo)
    const sc = this.level.scepter;
    this.scepterGlow = this.add.image(px(sc.x), py(sc.y) - 12, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.scepter).setVisible(false).setTint(0xfff080);
    this.scepter = this.add.image(px(sc.x), py(sc.y) - 2, 'scepter').setOrigin(0.5, 1).setDepth(DEPTH.scepter).setVisible(false);
    this.arrow = this.add.image(0, 0, 'arrow').setDepth(DEPTH.fx).setVisible(false).setScale(2);
    this.sparkles = this.add.particles(0, 0, 'spark', {
      lifespan: 700,
      speed: { min: 10, max: 40 },
      scale: { start: 1, end: 0 },
      tint: [0xfff080, 0xffffff, 0xf8d030],
      frequency: -1,
      blendMode: 'ADD',
    });
    this.sparkles.setDepth(DEPTH.fx);
    this.dust = this.add.particles(0, 0, 'dust', {
      lifespan: 600,
      speed: { min: 8, max: 30 },
      angle: { min: 200, max: 340 },
      gravityY: 40,
      tint: [0xc8a068, 0x8a6838],
      alpha: { start: 0.9, end: 0 },
      frequency: -1,
    });
    this.dust.setDepth(DEPTH.fx);

    // personajes
    this.player = new Player(this, grid, this.level.player);
    for (let i = 0; i < def.enemies.count; i++) this.mummies.push(new Mummy(this, grid, this.graph, i));
    this.scheduleSpawns(def.enemies.spawnDelay);

    this.hud = new Hud(this);
    this.debug = new DebugOverlay(this, this.graph);
    this.debug.setVisible(ui.debug);

    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D,SPACE,ESC,R,F2') as Keys;
    // se memoriza la pulsación: un toque muy corto (bajada y subida en el
    // mismo frame) no se pierde, a diferencia de JustDown
    this.keys.SPACE.on('down', () => (this.interactQueued = true));
    kb.on('keydown-ESC', () => this.togglePause());
    kb.on('keydown-R', () => {
      if (!this.paused && !this.finished) this.restartLevel();
    });
    kb.on('keydown-F2', () => {
      ui.debug = !ui.debug;
      this.debug.setVisible(ui.debug);
    });
    this.game.events.on('blur', this.onBlur, this);
    this.events.once('shutdown', () => this.game.events.off('blur', this.onBlur, this));

    audio.playMusic('game');
    audio.intensity = 0;

    this.createMs = performance.now() - t0;
    const zone = def.zone.toUpperCase();
    const title = run.mode === 'campaign' ? `CÁMARA ${run.levelIndex + 1}` : `ETAPA ${run.stage}`;
    openSlabs(this, [title, def.name, zone], () => {
      this.frozen = false;
      this.hud.flash('¡ACTIVA UNA PALANCA DE OPERACIÓN!', COLORS.gold, 3);
    });
  }

  private onBlur() {
    if (!this.paused && !this.finished && !this.frozen) this.togglePause();
  }

  /* ------------------------------ apariciones ------------------------------ */

  private scheduleSpawns(firstDelay: number) {
    const stagger = this.level.def.enemies.spawnStagger ?? 6;
    this.spawnTimers = this.mummies.map((_, i) => firstDelay + i * stagger);
  }

  private trySpawn(m: Mummy): boolean {
    const pc = this.player.mover.logicalCell();
    const dist = bfsDistances(this.graph, this.graph.idNear(pc.x, pc.y));
    const busy = new Set(this.mummies.filter((o) => o.state === 'emerging').map((o) => o.sarcophagus));
    let best = -1;
    let bestD = -1;
    this.level.sarcophagi.forEach((c, i) => {
      if (busy.has(i)) return;
      const d = dist[this.graph.id(c.x, c.y)];
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    });
    if (best < 0 || bestD < BALANCE.mummy.minSpawnDistance) return false;
    const cell = this.level.sarcophagi[best];
    m.beginEmerge(cell, best);
    const sarc = this.sarcSprites[best];
    sarc.setFrame(1);
    this.cameras.main.shake(300, 0.004);
    audio.play('mummy');
    this.dust.explode(14, px(cell.x), py(cell.y) - 4);
    this.hud.flash('¡UNA MOMIA DESPERTÓ!', COLORS.red, 2.5);
    m.sprite.y += 10;
    this.tweens.add({ targets: m.sprite, alpha: 1, y: py(cell.y), duration: BALANCE.mummy.emergeDuration * 1000, ease: 'Sine.easeOut' });
    this.time.delayedCall(BALANCE.mummy.emergeDuration * 1000, () => {
      if (m.state === 'emerging') m.state = 'active';
      this.time.delayedCall(1500, () => sarc.setFrame(0));
    });
    return true;
  }

  /* ------------------------------- bucle ------------------------------- */

  update(time: number, deltaMs: number) {
    const dt = Math.min(deltaMs / 1000, 0.05);
    this.leverViews.forEach((v) => v.tick(time));
    this.updateHud(dt);
    if (this.frozen || this.paused || this.dying || this.finished) {
      this.interactQueued = false;
      this.debug.update(this.player, this.mummies, this.debugLines());
      return;
    }
    this.session.tick(dt);

    // jugador
    const intent = this.readIntent();
    const P = BALANCE.player;
    this.player.update(dt, intent, { walk: P.walkSpeed, climb: P.climbSpeed, fall: P.fallSpeed });
    this.footsteps(dt);

    if (this.interactQueued) {
      this.interactQueued = false;
      this.interact();
    }

    // momias
    this.spawnTimers = this.spawnTimers.map((t) => t - dt);
    this.mummies.forEach((m, i) => {
      if (m.state === 'dormant' && this.spawnTimers[i] <= 0) {
        if (!this.trySpawn(m)) this.spawnTimers[i] = 0.5;
      }
    });
    this.angryTimer = Math.max(0, this.angryTimer - dt);
    const M = BALANCE.mummy;
    const def = this.level.def;
    let factor = Math.min(M.maxSpeed, def.enemies.speed + (M.speedRampPerMinute * this.session.elapsed) / 60);
    if (this.angryTimer > 0) factor += M.angryBoost;
    const speeds = { walk: P.walkSpeed * factor, climb: P.climbSpeed * factor, fall: P.fallSpeed };
    const target = this.player.mover.logicalCell();
    let closest = Infinity;
    this.mummies.forEach((m) => {
      if (m.state !== 'active') return;
      // penaliza las rutas de las demás momias para que busquen caminos alternativos
      const penalty = new Map<number, number>();
      this.mummies.forEach((o) => {
        if (o === m || o.state !== 'active') return;
        o.brain.plannedNodes().forEach((n, k) => {
          if (k > 1) penalty.set(n, M.sharedPathPenalty);
        });
      });
      m.update(dt, target, speeds, penalty);
      const dx = Math.abs(m.mover.x - this.player.mover.x);
      const dy = Math.abs(m.mover.y - this.player.mover.y);
      closest = Math.min(closest, Math.hypot(dx, dy));
      if (dx < M.catchDistanceX && dy < M.catchDistanceY && this.player.grace <= 0) this.caught();
    });
    audio.intensity = Number.isFinite(closest) ? Phaser.Math.Clamp(1 - (closest - 3) / 10, 0, 1) : 0;

    this.checkScepterAndExit();
    this.debug.update(this.player, this.mummies, this.debugLines());
  }

  private readIntent(): MoveIntent {
    const k = this.keys;
    const left = k.LEFT.isDown || k.A.isDown;
    const right = k.RIGHT.isDown || k.D.isDown;
    const up = k.UP.isDown || k.W.isDown;
    const down = k.DOWN.isDown || k.S.isDown;
    return { dx: left === right ? 0 : left ? -1 : 1, dy: up === down ? 0 : up ? -1 : 1 };
  }

  private footsteps(dt: number) {
    const m = this.player.mover;
    if (m.moved < 1e-5 || m.state === 'fall' || m.state === 'idle') {
      this.stepTimer = 0;
      return;
    }
    this.stepTimer -= dt;
    if (this.stepTimer <= 0) {
      if (m.state === 'climb') {
        audio.play('ladder');
        this.stepTimer = BALANCE.audio.ladderInterval;
      } else {
        audio.play('step');
        this.stepTimer = BALANCE.audio.stepInterval;
      }
    }
  }

  private updateHud(dt: number) {
    const s = this.session;
    let objective = 'RESUELVE TODAS LAS OPERACIONES';
    if (s.phase === 'scepter') objective = 'BUSCA EL CETRO DE ISIS';
    else if (s.phase === 'exit') objective = '¡ESCAPA POR LA PUERTA!';
    else if (s.phase === 'complete') objective = '¡CÁMARA SUPERADA!';
    else if (s.phase === 'gameover') objective = 'FIN DE LA PARTIDA';
    this.hud.update(dt, {
      levelLabel: this.levelLabel,
      lives: s.lives,
      score: s.score,
      time: s.elapsed,
      difficulty: DIFFICULTY_LABEL[this.run.difficulty],
      resolved: this.levers.resolvedCount,
      total: this.levers.total,
      active: this.levers.activeOp?.label ?? null,
      objective,
    });
  }

  private debugLines(): string[] {
    return [
      `CREACIÓN ${this.createMs.toFixed(0)} MS`,
      `FASE ${this.session.phase.toUpperCase()}  ERRORES ${this.session.mistakes}  MUERTES ${this.session.deaths}`,
      `APARICIÓN EN ${this.spawnTimers.map((t) => Math.max(0, t).toFixed(1)).join(' / ')}  FURIA ${this.angryTimer.toFixed(1)}`,
    ];
  }

  /* ------------------------------- palancas ------------------------------- */

  private interact() {
    const m = this.player.mover;
    if (m.falling || !m.alignedY) return;
    const lever = this.levers.leverAt(m.x, m.y, BALANCE.player.interactRange);
    if (!lever) return;
    const view = this.leverViews[lever.id];
    const res = this.levers.interact(lever);
    switch (res.type) {
      case 'selected':
        audio.play('lever');
        view.pulse();
        if (res.previous) this.leverViews[res.previous.id].redraw();
        view.redraw();
        this.hud.flash(`OPERACIÓN ${res.lever.label}`, COLORS.gold);
        break;
      case 'deselected':
        audio.play('lever');
        view.redraw();
        this.hud.flash('OPERACIÓN DESACTIVADA', COLORS.dim);
        break;
      case 'noActive':
        audio.play('denied');
        this.hud.flash('PRIMERO ACTIVA UNA OPERACIÓN', COLORS.orange);
        break;
      case 'alreadyResolved':
        audio.play('denied');
        this.hud.flash('ESTA PALANCA YA FUE RESUELTA', COLORS.dim);
        break;
      case 'correct': {
        audio.play('lever');
        audio.play('correct');
        view.pulse();
        this.leverViews[res.op.id].redraw();
        view.redraw();
        const pts = this.session.correctAnswer(this.levers.allResolved());
        this.floatText(`+${pts}`, px(lever.cell.x), py(lever.cell.y) - 34, COLORS.green);
        this.sparkles.explode(16, px(lever.cell.x), py(lever.cell.y) - 10);
        this.hud.flash(`¡CORRECTO! ${res.op.label} = ${res.result.label}`, COLORS.green);
        if (this.levers.allResolved()) this.revealScepter();
        break;
      }
      case 'wrong': {
        audio.play('lever');
        audio.play('wrong');
        view.flashWrong();
        const pts = this.session.wrongAnswer();
        this.floatText(`${pts}`.replace('-', '−'), px(lever.cell.x), py(lever.cell.y) - 34, COLORS.red);
        this.cameras.main.shake(200, 0.006);
        this.angryTimer = BALANCE.mummy.angryDuration;
        this.hud.flash('¡INCORRECTO! LAS MOMIAS SE ENFURECEN', COLORS.red);
        break;
      }
    }
  }

  private floatText(s: string, x: number, y: number, color: number) {
    const t = txt(this, x, y, s, { color, ox: 0.5, depth: DEPTH.fx, scale: 1 });
    this.tweens.add({ targets: t, y: y - 20, alpha: 0, duration: 1100, ease: 'Sine.easeOut', onComplete: () => t.destroy() });
  }

  private revealScepter() {
    const sc = this.level.scepter;
    this.time.delayedCall(350, () => {
      audio.play('allSolved');
      this.cameras.main.flash(250, 255, 240, 160);
      this.scepter.setVisible(true).setScale(0.2);
      this.scepterGlow.setVisible(true);
      this.tweens.add({ targets: this.scepter, scale: 1, duration: 500, ease: 'Back.easeOut' });
      this.tweens.add({ targets: this.scepter, y: '-=3', duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 500 });
      this.tweens.add({ targets: this.scepterGlow, alpha: { from: 0.6, to: 1 }, scale: { from: 1.2, to: 1.8 }, duration: 500, yoyo: true, repeat: -1 });
      this.sparkles.explode(30, px(sc.x), py(sc.y) - 12);
      this.pointArrow(px(sc.x), py(sc.y) - 40);
      this.hud.flash('¡APARECIÓ EL CETRO DE ISIS!', COLORS.gold, 3);
    });
  }

  private pointArrow(x: number, y: number) {
    this.tweens.killTweensOf(this.arrow);
    this.arrow.setVisible(true).setPosition(x, y);
    this.tweens.add({ targets: this.arrow, y: y + 6, duration: 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private checkScepterAndExit() {
    const m = this.player.mover;
    const s = this.session;
    if (m.falling) return;
    if (s.phase === 'scepter' && this.scepter.visible) {
      const sc = this.level.scepter;
      if (Math.abs(m.x - sc.x) < 0.5 && Math.abs(m.y - sc.y) < 0.3) {
        const pts = s.collectScepter();
        audio.play('scepter');
        this.floatText(`+${pts}`, px(sc.x), py(sc.y) - 34, COLORS.gold);
        this.sparkles.explode(40, px(sc.x), py(sc.y) - 12);
        this.tweens.killTweensOf(this.scepter);
        this.tweens.add({ targets: [this.scepter, this.scepterGlow], y: '-=30', alpha: 0, duration: 600, onComplete: () => this.scepter.setVisible(false) });
        this.openDoor();
      }
    } else if (s.phase === 'exit') {
      const ex = this.level.exit;
      if (Math.abs(m.x - ex.x) < 0.4 && Math.abs(m.y - ex.y) < 0.3) this.completeLevel();
    }
  }

  private openDoor() {
    const ex = this.level.exit;
    this.time.delayedCall(300, () => {
      audio.play('door');
      this.cameras.main.shake(900, 0.003);
      this.dust.explode(20, px(ex.x), py(ex.y) - 2);
      this.tweens.add({ targets: this.doorSlab, scaleY: 0, duration: 1200, ease: 'Sine.easeIn' });
      this.pointArrow(px(ex.x), py(ex.y) - 46);
      this.hud.flash('¡LA PUERTA SE ABRIÓ! ¡ESCAPA!', COLORS.gold, 3);
    });
  }

  /* ---------------------------- vidas y final ---------------------------- */

  private caught() {
    if (this.dying) return;
    this.dying = true;
    audio.play('death');
    audio.intensity = 0;
    this.cameras.main.shake(400, 0.01);
    this.cameras.main.flash(200, 255, 40, 20);
    this.player.sprite.setTint(0xff6040);
    this.tweens.add({ targets: this.player.sprite, angle: this.player.mover.facing > 0 ? -90 : 90, duration: 500, ease: 'Bounce.easeOut' });
    const over = this.session.caught();
    this.hud.flash(over ? 'TE ATRAPARON...' : '¡TE ATRAPÓ UNA MOMIA!', COLORS.red, 3);
    this.time.delayedCall(1600, () => {
      if (over) {
        this.finished = true;
        persistence.clearSavedGame();
        audio.stopMusic();
        audio.play('gameover');
        this.scene.start('GameOver', { run: { ...this.run, lives: 0, score: this.session.score }, reached: this.reachedLabel() });
        return;
      }
      // reinicio de posiciones: se conservan las operaciones resueltas
      this.player.sprite.clearTint();
      this.player.reset(this.level.player);
      this.player.grace = BALANCE.player.respawnGrace;
      this.levers.clearSelection();
      this.leverViews.forEach((v) => v.redraw());
      this.mummies.forEach((m) => m.sleep());
      this.sarcSprites.forEach((s) => s.setFrame(0));
      const M = BALANCE.mummy;
      this.scheduleSpawns(Math.max(M.minRespawnDelay, this.level.def.enemies.spawnDelay * M.respawnDelayFactor));
      this.dying = false;
    });
  }

  private reachedLabel() {
    return this.run.mode === 'campaign' ? this.run.levelIndex + 1 : this.run.stage;
  }

  private completeLevel() {
    if (this.finished) return;
    const bonuses = this.session.reachExit(this.level.def.parTime);
    if (!bonuses) return;
    this.finished = true;
    audio.intensity = 0;
    audio.play('complete');
    this.arrow.setVisible(false);
    this.tweens.add({ targets: this.player.sprite, alpha: 0, duration: 500 });
    this.mummies.forEach((m) => this.tweens.add({ targets: m.sprite, alpha: 0.3, duration: 500 }));

    const next: RunState = { ...this.run, lives: this.session.lives, score: this.session.score };
    let campaignDone = false;
    if (this.run.mode === 'campaign') {
      next.levelIndex = this.run.levelIndex + 1;
      campaignDone = next.levelIndex >= CAMPAIGN.length;
      persistence.unlockLevel(Math.min(CAMPAIGN.length, next.levelIndex + 1));
      if (campaignDone) persistence.clearSavedGame();
      else persistence.saveGame({ mode: 'campaign', levelIndex: next.levelIndex, lives: next.lives, score: next.score, difficulty: next.difficulty });
    } else {
      next.stage = this.run.stage + 1;
    }
    this.time.delayedCall(700, () => this.showSummary(bonuses, next, campaignDone));
  }

  private showSummary(b: LevelBonuses, next: RunState, campaignDone: boolean) {
    const objs: Phaser.GameObjects.GameObject[] = [];
    const D = DEPTH.overlay;
    objs.push(panel(this, 170, 120, 300, 230, D));
    objs.push(txt(this, 320, 136, '¡CÁMARA SUPERADA!', { ox: 0.5, color: COLORS.gold, depth: D + 1, scale: 2 }));
    const m = Math.floor(this.session.elapsed / 60);
    const s = Math.floor(this.session.elapsed % 60);
    const rows: [string, string, number][] = [
      ['TIEMPO', `${m}:${String(s).padStart(2, '0')}`, COLORS.sand],
      ['NIVEL COMPLETADO', `+${b.levelComplete}`, COLORS.white],
      ['BONO VELOCIDAD', `+${b.speed}`, b.speed ? COLORS.white : COLORS.dim],
      ['SIN PERDER VIDAS', `+${b.noDeath}`, b.noDeath ? COLORS.white : COLORS.dim],
      ['SIN EQUIVOCACIONES', `+${b.noMistake}`, b.noMistake ? COLORS.white : COLORS.dim],
      ['PUNTAJE TOTAL', String(this.session.score), COLORS.gold],
    ];
    rows.forEach(([k, v, c], i) => {
      const y = 172 + i * 20 + (i === rows.length - 1 ? 8 : 0);
      const a = txt(this, 190, y, k, { color: c, depth: D + 1 });
      const bb = txt(this, 450, y, v, { color: c, depth: D + 1, ox: 1 });
      a.setAlpha(0);
      bb.setAlpha(0);
      this.tweens.add({ targets: [a, bb], alpha: 1, delay: 250 * i, duration: 150, onStart: () => audio.play('menu') });
      objs.push(a, bb);
    });
    const prompt = txt(this, 320, 326, 'PULSA ESPACIO PARA CONTINUAR', { ox: 0.5, color: COLORS.sand, depth: D + 1 });
    this.tweens.add({ targets: prompt, alpha: 0.3, duration: 500, yoyo: true, repeat: -1 });
    objs.push(prompt);
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      closeSlabs(this, () => {
        if (campaignDone) this.scene.start('Victory', { run: next });
        else this.scene.restart(next);
      });
    };
    this.time.delayedCall(800, () => {
      this.input.keyboard!.once('keydown-SPACE', go);
      this.input.keyboard!.once('keydown-ENTER', go);
      this.input.once('pointerdown', go);
    });
  }

  /* ------------------------------ pausa ------------------------------ */

  private togglePause() {
    if (this.finished || this.dying || this.frozen) return;
    if (this.paused) {
      this.closePause();
      return;
    }
    this.paused = true;
    this.tweens.pauseAll();
    this.anims.pauseAll();
    const D = DEPTH.overlay;
    const objs: Phaser.GameObjects.GameObject[] = [];
    const shade = this.add.rectangle(0, 0, 640, 480, 0x000000, 0.55).setOrigin(0, 0).setDepth(D - 1);
    objs.push(shade, panel(this, 200, 130, 240, 210, D));
    objs.push(txt(this, 320, 146, 'PAUSA', { ox: 0.5, color: COLORS.gold, scale: 2, depth: D + 1 }));
    const s = () => persistence.settings;
    const vol = (v: number) => '█'.repeat(Math.round(v * 10)).padEnd(10, '·');
    const setVol = (k: 'musicVolume' | 'sfxVolume', d: number) => {
      persistence.updateSettings({ [k]: Phaser.Math.Clamp(Math.round((s()[k] + d) * 10) / 10, 0, 1) });
      audio.setVolumes(s().musicVolume, s().sfxVolume, s().muted);
    };
    const menu = new MenuList(
      this,
      232,
      184,
      [
        { label: () => 'CONTINUAR', action: () => this.closePause() },
        { label: () => 'REINICIAR NIVEL', action: () => this.restartLevel() },
        { label: () => `MÚSICA  ◀ ${vol(s().musicVolume)} ▶`, left: () => setVol('musicVolume', -0.1), right: () => setVol('musicVolume', 0.1) },
        { label: () => `EFECTOS ◀ ${vol(s().sfxVolume)} ▶`, left: () => setVol('sfxVolume', -0.1), right: () => setVol('sfxVolume', 0.1) },
        { label: () => 'SALIR AL MENÚ', action: () => this.quitToMenu() },
      ],
      { spacing: 20, depth: D + 1 },
    );
    objs.push(txt(this, 320, 318, 'ESC: VOLVER AL JUEGO', { ox: 0.5, color: COLORS.dim, depth: D + 1 }));
    this.pauseMenu = { menu, objects: objs };
  }

  private closePause() {
    if (!this.pauseMenu) return;
    this.pauseMenu.menu.destroy();
    this.pauseMenu.objects.forEach((o) => o.destroy());
    this.pauseMenu = null;
    this.paused = false;
    // la tecla que cerró el menú no debe accionar una palanca
    this.interactQueued = false;
    this.tweens.resumeAll();
    this.anims.resumeAll();
  }

  private restartLevel() {
    if (this.paused) this.closePause();
    this.finished = true;
    this.session.restartLevel();
    const again: RunState = { ...this.run, lives: this.session.lives, score: this.session.score };
    closeSlabs(this, () => this.scene.restart(again));
  }

  private quitToMenu() {
    this.closePause();
    this.finished = true;
    audio.intensity = 0;
    closeSlabs(this, () => this.scene.start('Menu'));
  }

  /** acceso para pruebas automatizadas en el navegador */
  getDebugState() {
    return {
      phase: this.session.phase,
      player: { x: this.player.mover.x, y: this.player.mover.y },
      mummies: this.mummies.map((m) => ({ state: m.state, x: m.mover.x, y: m.mover.y })),
      levers: this.levers.levers.map((l: Lever) => ({ kind: l.kind, label: l.label, state: l.state, x: l.cell.x, y: l.cell.y, op: l.opIndex })),
      scepter: this.level.scepter,
      exit: this.level.exit,
      lives: this.session.lives,
      score: this.session.score,
    };
  }
}
