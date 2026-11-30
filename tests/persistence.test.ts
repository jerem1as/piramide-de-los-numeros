import { describe, it, expect } from 'vitest';
import { MemoryStore, Persistence } from '../src/core/persistence/storage';

describe('Persistencia', () => {
  it('guarda y recupera configuración, progreso y partida', () => {
    const store = new MemoryStore();
    const p = new Persistence(store);
    expect(p.unlockedLevel).toBe(1);
    expect(p.savedGame).toBeNull();
    p.updateSettings({ musicVolume: 0.3, difficulty: 'experto' });
    p.unlockLevel(5);
    p.unlockLevel(3); // no retrocede
    p.saveGame({ mode: 'campaign', levelIndex: 4, lives: 2, score: 1234, difficulty: 'experto' });

    const q = new Persistence(store);
    expect(q.settings.musicVolume).toBe(0.3);
    expect(q.settings.difficulty).toBe('experto');
    expect(q.unlockedLevel).toBe(5);
    expect(q.savedGame).toEqual({ mode: 'campaign', levelIndex: 4, lives: 2, score: 1234, difficulty: 'experto' });
    q.clearSavedGame();
    expect(new Persistence(store).savedGame).toBeNull();
  });

  it('récords separados por modo y dificultad, ordenados y limitados', () => {
    const p = new Persistence(new MemoryStore());
    for (let i = 1; i <= 12; i++) p.addRecord('campaign', 'facil', { name: `J${i}`, score: i * 100, reached: i, date: '01/01/26' });
    p.addRecord('infinite', 'facil', { name: 'INF', score: 50, reached: 2, date: '01/01/26' });
    const list = p.records('campaign', 'facil');
    expect(list).toHaveLength(10);
    expect(list[0].score).toBe(1200);
    expect(list[9].score).toBe(300);
    expect(p.records('infinite', 'facil')).toHaveLength(1);
    expect(p.records('campaign', 'dificil')).toHaveLength(0);
    expect(p.qualifies('campaign', 'facil', 250)).toBe(false);
    expect(p.qualifies('campaign', 'facil', 350)).toBe(true);
    expect(p.qualifies('campaign', 'dificil', 1)).toBe(true);
  });

  it('tolera datos corruptos', () => {
    const store = new MemoryStore();
    store.setItem('piramide-numeros:v1', '{esto no es json');
    const p = new Persistence(store);
    expect(p.unlockedLevel).toBe(1);
    expect(p.settings.muted).toBe(false);
  });

  it('borrar progreso conserva la configuración', () => {
    const p = new Persistence(new MemoryStore());
    p.updateSettings({ sfxVolume: 0.1 });
    p.unlockLevel(9);
    p.resetAll();
    expect(p.unlockedLevel).toBe(1);
    expect(p.settings.sfxVolume).toBe(0.1);
  });
});
