import { BALANCE, Difficulty, GameMode } from '../../config/balance';

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class MemoryStore implements KeyValueStore {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

export interface Settings {
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  difficulty: Difficulty;
}

export interface SavedGame {
  mode: 'campaign';
  levelIndex: number;
  lives: number;
  score: number;
  difficulty: Difficulty;
}

export interface RecordEntry {
  name: string;
  score: number;
  /** nivel o etapa alcanzada */
  reached: number;
  date: string;
}

interface SaveData {
  version: 1;
  settings: Settings;
  unlockedLevel: number;
  saved: SavedGame | null;
  records: Record<string, RecordEntry[]>;
}

const KEY = 'piramide-numeros:v1';

export function recordKey(mode: GameMode, diff: Difficulty) {
  return `${mode}:${diff}`;
}

/** Persistencia local (localStorage) con tolerancia a datos corruptos. */
export class Persistence {
  private data: SaveData;

  constructor(private store: KeyValueStore) {
    this.data = this.load();
  }

  private defaults(): SaveData {
    return {
      version: 1,
      settings: {
        musicVolume: BALANCE.audio.defaultMusicVolume,
        sfxVolume: BALANCE.audio.defaultSfxVolume,
        muted: false,
        difficulty: 'facil',
      },
      unlockedLevel: 1,
      saved: null,
      records: {},
    };
  }

  private load(): SaveData {
    const def = this.defaults();
    try {
      const raw = this.store.getItem(KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      if (parsed.version !== 1) return def;
      return {
        version: 1,
        settings: { ...def.settings, ...(parsed.settings ?? {}) },
        unlockedLevel: Math.max(1, Number(parsed.unlockedLevel) || 1),
        saved: parsed.saved ?? null,
        records: parsed.records ?? {},
      };
    } catch {
      return def;
    }
  }

  private save() {
    try {
      this.store.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* almacenamiento lleno o bloqueado: se ignora */
    }
  }

  get settings(): Settings {
    return { ...this.data.settings };
  }
  updateSettings(p: Partial<Settings>) {
    this.data.settings = { ...this.data.settings, ...p };
    this.save();
  }

  get unlockedLevel() {
    return this.data.unlockedLevel;
  }
  unlockLevel(level: number) {
    if (level > this.data.unlockedLevel) {
      this.data.unlockedLevel = level;
      this.save();
    }
  }

  get savedGame(): SavedGame | null {
    return this.data.saved ? { ...this.data.saved } : null;
  }
  saveGame(g: SavedGame) {
    this.data.saved = { ...g };
    this.save();
  }
  clearSavedGame() {
    this.data.saved = null;
    this.save();
  }

  records(mode: GameMode, diff: Difficulty): RecordEntry[] {
    return [...(this.data.records[recordKey(mode, diff)] ?? [])];
  }
  qualifies(mode: GameMode, diff: Difficulty, score: number): boolean {
    if (score <= 0) return false;
    const list = this.records(mode, diff);
    return list.length < BALANCE.scoring.recordsPerTable || score > list[list.length - 1].score;
  }
  /** agrega un récord y devuelve su posición (0 = primero) o -1 */
  addRecord(mode: GameMode, diff: Difficulty, entry: RecordEntry): number {
    const key = recordKey(mode, diff);
    const list = [...(this.data.records[key] ?? []), entry];
    list.sort((a, b) => b.score - a.score);
    const trimmed = list.slice(0, BALANCE.scoring.recordsPerTable);
    this.data.records[key] = trimmed;
    this.save();
    return trimmed.indexOf(entry);
  }

  resetAll() {
    const settings = this.data.settings;
    this.data = this.defaults();
    this.data.settings = settings;
    this.save();
  }
}
