import { BALANCE, Difficulty, GameMode } from '../../config/balance';

export type LevelPhase = 'solving' | 'scepter' | 'exit' | 'complete' | 'gameover';

export interface LevelBonuses {
  levelComplete: number;
  speed: number;
  noDeath: number;
  noMistake: number;
  total: number;
}

/**
 * Estado de la partida y del nivel en curso: vidas, puntos, fases y
 * condiciones de victoria y derrota. Independiente de Phaser.
 */
export class GameSession {
  lives: number;
  score: number;
  /** puntaje al comenzar el nivel (para reiniciarlo) */
  levelStartScore: number;
  levelStartLives: number;
  phase: LevelPhase = 'solving';
  elapsed = 0;
  mistakes = 0;
  deaths = 0;

  constructor(
    readonly mode: GameMode,
    readonly difficulty: Difficulty,
    lives: number = BALANCE.player.lives,
    score = 0,
  ) {
    this.lives = lives;
    this.score = score;
    this.levelStartScore = score;
    this.levelStartLives = lives;
  }

  get multiplier(): number {
    return BALANCE.scoring.difficultyMultiplier[this.difficulty] ?? 1;
  }

  private addPoints(base: number) {
    const pts = base > 0 ? Math.round(base * this.multiplier) : base;
    this.score = Math.max(0, this.score + pts);
    return pts;
  }

  tick(dt: number) {
    if (this.phase !== 'complete' && this.phase !== 'gameover') this.elapsed += dt;
  }

  correctAnswer(allResolved: boolean): number {
    const pts = this.addPoints(BALANCE.scoring.correct);
    if (allResolved && this.phase === 'solving') this.phase = 'scepter';
    return pts;
  }

  wrongAnswer(): number {
    this.mistakes++;
    return this.addPoints(BALANCE.scoring.wrong);
  }

  collectScepter(): number {
    if (this.phase !== 'scepter') return 0;
    this.phase = 'exit';
    return this.addPoints(BALANCE.scoring.scepter);
  }

  /** el jugador fue atrapado; devuelve true si se acabó la partida */
  caught(): boolean {
    this.deaths++;
    this.lives--;
    if (this.lives <= 0) {
      this.lives = 0;
      this.phase = 'gameover';
      return true;
    }
    return false;
  }

  /** el jugador cruzó la puerta abierta */
  reachExit(parTime: number): LevelBonuses | null {
    if (this.phase !== 'exit') return null;
    this.phase = 'complete';
    const s = BALANCE.scoring;
    const m = this.multiplier;
    const speed = Math.min(s.maxSpeedBonus, Math.max(0, Math.round((parTime - this.elapsed) * s.speedBonusPerSecond)));
    const b: LevelBonuses = {
      levelComplete: Math.round(s.levelComplete * m),
      speed: Math.round(speed * m),
      noDeath: this.deaths === 0 ? Math.round(s.noDeathBonus * m) : 0,
      noMistake: this.mistakes === 0 ? Math.round(s.noMistakeBonus * m) : 0,
      total: 0,
    };
    b.total = b.levelComplete + b.speed + b.noDeath + b.noMistake;
    this.score += b.total;
    return b;
  }

  /** prepara el estado para un nuevo nivel conservando vidas y puntos */
  startLevel() {
    this.phase = 'solving';
    this.elapsed = 0;
    this.mistakes = 0;
    this.deaths = 0;
    this.levelStartScore = this.score;
    this.levelStartLives = this.lives;
  }

  /** reinicia el nivel actual (tecla R) */
  restartLevel() {
    this.score = this.levelStartScore;
    this.lives = this.levelStartLives;
    this.startLevel();
  }
}
