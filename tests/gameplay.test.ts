import { describe, it, expect } from 'vitest';
import { LeverSystem } from '../src/core/gameplay/levers';
import { GameSession } from '../src/core/gameplay/session';
import { generateOperations } from '../src/core/math/generator';
import { Rng } from '../src/core/rng';
import { BALANCE } from '../src/config/balance';

function makeSystem(n = 3) {
  const ops = generateOperations('facil', n, new Rng(7));
  const opCells = Array.from({ length: n }, (_, i) => ({ x: 2 + i * 10, y: 5 }));
  const resCells = Array.from({ length: n }, (_, i) => ({ x: 6 + i * 10, y: 10 }));
  return new LeverSystem(ops, opCells, resCells, new Rng(1));
}

describe('Palancas', () => {
  it('cada operación tiene exactamente una palanca con su resultado', () => {
    const s = makeSystem(4);
    for (const op of s.opLevers) {
      const matches = s.resultLevers.filter((r) => s.operations[r.opIndex].value.equals(s.operations[op.opIndex].value));
      expect(matches).toHaveLength(1);
      expect(matches[0].label).toBe(s.operations[op.opIndex].answer);
    }
  });

  it('flujo: seleccionar, fallar, acertar y quedar resuelta', () => {
    const s = makeSystem(3);
    const op = s.opLevers[0];
    const right = s.resultLevers.find((r) => r.opIndex === op.opIndex)!;
    const wrong = s.resultLevers.find((r) => r.opIndex !== op.opIndex)!;

    expect(s.interact(right).type).toBe('noActive');
    expect(s.interact(op).type).toBe('selected');
    expect(op.state).toBe('active');
    expect(s.interact(wrong).type).toBe('wrong');
    expect(op.state).toBe('active'); // sigue activa tras el error
    expect(wrong.state).toBe('idle');
    expect(s.interact(right).type).toBe('correct');
    expect(op.state).toBe('resolved');
    expect(right.state).toBe('resolved');
    expect(s.activeOp).toBeNull();
    expect(s.interact(op).type).toBe('alreadyResolved');
    expect(s.interact(right).type).toBe('alreadyResolved');
    expect(s.resolvedCount).toBe(1);
  });

  it('solo una operación activa; se puede cambiar o desactivar', () => {
    const s = makeSystem(3);
    const [a, b] = s.opLevers;
    s.interact(a);
    const r = s.interact(b);
    expect(r.type).toBe('selected');
    if (r.type === 'selected') expect(r.previous).toBe(a);
    expect(a.state).toBe('idle');
    expect(b.state).toBe('active');
    expect(s.levers.filter((l) => l.state === 'active')).toHaveLength(1);
    expect(s.interact(b).type).toBe('deselected');
    expect(s.activeOp).toBeNull();
  });

  it('se resuelven en cualquier orden hasta completar', () => {
    const s = makeSystem(4);
    for (const op of [...s.opLevers].reverse()) {
      s.interact(op);
      s.interact(s.resultLevers.find((r) => r.opIndex === op.opIndex)!);
    }
    expect(s.allResolved()).toBe(true);
  });

  it('detecta la palanca al alcance del jugador', () => {
    const s = makeSystem(3);
    expect(s.leverAt(2.4, 5, 0.7)?.kind).toBe('op');
    expect(s.leverAt(3.5, 5, 0.7)).toBeNull();
    expect(s.leverAt(2, 6, 0.7)).toBeNull();
  });
});

describe('Sesión: victoria y derrota', () => {
  it('puntuación por aciertos, errores, cetro y bonos', () => {
    const g = new GameSession('campaign', 'facil');
    g.startLevel();
    expect(g.correctAnswer(false)).toBe(100);
    expect(g.wrongAnswer()).toBe(-50);
    expect(g.score).toBe(50);
    expect(g.collectScepter()).toBe(0); // todavía no apareció
    g.correctAnswer(true);
    expect(g.phase).toBe('scepter');
    expect(g.collectScepter()).toBe(BALANCE.scoring.scepter);
    expect(g.phase).toBe('exit');
    g.elapsed = 30;
    const b = g.reachExit(100)!;
    expect(b.levelComplete).toBe(500);
    expect(b.speed).toBe(Math.min(600, 70 * 5));
    expect(b.noDeath).toBe(300);
    expect(b.noMistake).toBe(0);
    expect(g.phase).toBe('complete');
  });

  it('no se puede salir sin el cetro', () => {
    const g = new GameSession('campaign', 'facil');
    expect(g.reachExit(100)).toBeNull();
    g.correctAnswer(true);
    expect(g.reachExit(100)).toBeNull();
  });

  it('pierde vidas y termina la partida', () => {
    const g = new GameSession('infinite', 'dificil');
    expect(g.lives).toBe(3);
    expect(g.caught()).toBe(false);
    expect(g.caught()).toBe(false);
    expect(g.caught()).toBe(true);
    expect(g.phase).toBe('gameover');
    expect(g.lives).toBe(0);
  });

  it('el multiplicador de dificultad se aplica a puntos positivos', () => {
    const g = new GameSession('campaign', 'experto');
    expect(g.correctAnswer(false)).toBe(200);
    expect(g.wrongAnswer()).toBe(-50);
  });

  it('reiniciar el nivel restaura puntos y vidas del inicio', () => {
    const g = new GameSession('campaign', 'facil', 3, 1000);
    g.startLevel();
    g.correctAnswer(false);
    g.caught();
    g.restartLevel();
    expect(g.score).toBe(1000);
    expect(g.lives).toBe(3);
    expect(g.phase).toBe('solving');
  });

  it('el puntaje nunca es negativo', () => {
    const g = new GameSession('campaign', 'facil');
    g.wrongAnswer();
    expect(g.score).toBe(0);
  });
});
