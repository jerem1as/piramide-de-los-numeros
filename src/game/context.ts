import { Difficulty, GameMode } from '../config/balance';
import { KeyValueStore, MemoryStore, Persistence } from '../core/persistence/storage';
import { audio } from './audio/audio';

function browserStore(): KeyValueStore {
  try {
    const k = '__test__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch {
    return new MemoryStore();
  }
}

export const persistence = new Persistence(browserStore());

/** Estado global de la interfaz compartido entre escenas. */
export const ui = {
  /** cuando es true, las teclas globales (M, F) no actúan: se está escribiendo */
  textEntry: false,
  debug: false,
};

export interface RunState {
  mode: GameMode;
  difficulty: Difficulty;
  /** índice 0-based del nivel de campaña */
  levelIndex: number;
  /** etapa del modo infinito (1-based) */
  stage: number;
  seed: string;
  lives: number;
  score: number;
}

export function applyAudioSettings() {
  const s = persistence.settings;
  audio.setVolumes(s.musicVolume, s.sfxVolume, s.muted);
}

export function toggleMute() {
  const s = persistence.settings;
  persistence.updateSettings({ muted: !s.muted });
  applyAudioSettings();
}
