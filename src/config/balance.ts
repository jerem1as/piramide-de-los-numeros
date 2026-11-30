/**
 * Parámetros de balance centralizados.
 * Modificar estos valores ajusta el juego sin tocar la lógica.
 */
export const BALANCE = {
  /** Geometría de pantalla */
  screen: {
    width: 640,
    height: 480,
    tile: 16,
    hudHeight: 32,
    cols: 40,
    rows: 28,
  },

  player: {
    lives: 3,
    /** casillas por segundo */
    walkSpeed: 5.6,
    climbSpeed: 4.2,
    fallSpeed: 9,
    /** distancia horizontal máxima (en casillas) para accionar una palanca */
    interactRange: 0.9,
    /** segundos de invulnerabilidad al reaparecer */
    respawnGrace: 1.5,
  },

  mummy: {
    /** multiplicador sobre la velocidad del jugador si el nivel no lo define */
    defaultSpeed: 0.72,
    /** incremento de velocidad por minuto dentro de un nivel (fracción del jugador) */
    speedRampPerMinute: 0.04,
    maxSpeed: 0.98,
    /** penalización de velocidad temporal tras una respuesta incorrecta */
    angryBoost: 0.12,
    angryDuration: 4,
    /** segundos entre recálculos de ruta */
    replanInterval: 0.45,
    /** recálculo anticipado si el objetivo cambió de casilla */
    minReplanInterval: 0.15,
    /** costo extra para casillas usadas por otras momias (fomenta flanqueo) */
    sharedPathPenalty: 3,
    /** distancia mínima (en pasos del grafo) al jugador para emerger */
    minSpawnDistance: 8,
    emergeDuration: 1.1,
    /** distancia de contacto en casillas */
    catchDistanceX: 0.6,
    catchDistanceY: 0.7,
    /** tras perder una vida, las momias reaparecen tras esta fracción del tiempo inicial */
    respawnDelayFactor: 0.5,
    minRespawnDelay: 3,
  },

  scoring: {
    correct: 100,
    wrong: -50,
    scepter: 250,
    levelComplete: 500,
    /** bono por velocidad: puntos por segundo por debajo del tiempo objetivo */
    speedBonusPerSecond: 5,
    maxSpeedBonus: 600,
    noDeathBonus: 300,
    noMistakeBonus: 400,
    /** multiplicador del puntaje según dificultad matemática */
    difficultyMultiplier: { facil: 1, intermedia: 1.25, dificil: 1.5, experto: 2 } as Record<string, number>,
    recordsPerTable: 10,
  },

  infinite: {
    baseOperations: 3,
    maxOperations: 8,
    baseMummies: 1,
    maxMummies: 3,
    baseSpeed: 0.68,
    speedPerStage: 0.025,
    maxSpeed: 0.95,
    baseSpawnDelay: 14,
    spawnDelayPerStage: 0.7,
    minSpawnDelay: 4,
    parTimeBase: 90,
    parTimePerOp: 25,
  },

  audio: {
    defaultMusicVolume: 0.6,
    defaultSfxVolume: 0.8,
    stepInterval: 0.22,
    ladderInterval: 0.2,
  },

  math: {
    /** longitud máxima del texto de una operación para que entre en la placa */
    maxOperationLength: 13,
    maxGenerationAttempts: 4000,
  },
} as const;

export type Difficulty = 'facil' | 'intermedia' | 'dificil' | 'experto';
export const DIFFICULTIES: Difficulty[] = ['facil', 'intermedia', 'dificil', 'experto'];
export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  facil: 'Fácil',
  intermedia: 'Intermedia',
  dificil: 'Difícil',
  experto: 'Experto',
};

export type GameMode = 'campaign' | 'infinite';
