import { describe, it, expect } from 'vitest';
import { adaptiveScore, defaultSrs, isDue, updateSrs } from './srs';
import type { SrsState } from '../model/contracts';

describe('defaultSrs', () => {
  it('returns the initial state', () => {
    expect(defaultSrs()).toEqual({
      ef: 2.5,
      intervalDays: 0,
      repetitions: 0,
      dueDate: null,
      lastReviewedAt: null,
    });
  });
});

describe('updateSrs', () => {
  it('first correct review → interval 1 day', () => {
    const s = updateSrs(defaultSrs(), false, 1_000_000);
    expect(s.repetitions).toBe(1);
    expect(s.intervalDays).toBe(1);
    expect(s.lastReviewedAt).toBe(1_000_000);
    expect(s.dueDate).toBe(1_000_000 + 86_400_000);
  });

  it('second correct review → interval 3 days', () => {
    let s = updateSrs(defaultSrs(), false, 0);
    s = updateSrs(s, false, 86_400_000);
    expect(s.repetitions).toBe(2);
    expect(s.intervalDays).toBe(3);
  });

  it('third correct review → interval grows by EF', () => {
    let s = updateSrs(defaultSrs(), false, 0); // rep 1, interval 1, ef 2.6
    s = updateSrs(s, false, 86_400_000); // rep 2, interval 3, ef 2.7
    s = updateSrs(s, false, 86_400_000 * 4); // rep 3, interval = round(3 * 2.7) = 8
    expect(s.repetitions).toBe(3);
    expect(s.intervalDays).toBe(Math.round(3 * 2.7));
    expect(s.ef).toBeCloseTo(2.8);
  });

  it('error resets to 1 day and lowers EF', () => {
    let s = updateSrs(defaultSrs(), false, 0); // ef 2.6, rep 1
    s = updateSrs(s, false, 86_400_000); // ef 2.7, rep 2
    s = updateSrs(s, true, 86_400_000 * 4); // error
    expect(s.repetitions).toBe(0);
    expect(s.intervalDays).toBe(1);
    expect(s.ef).toBeCloseTo(2.5); // 2.7 - 0.2
    expect(s.dueDate).toBe(86_400_000 * 4 + 86_400_000);
  });

  it('EF never drops below 1.3', () => {
    let s = defaultSrs();
    for (let i = 0; i < 100; i++) s = updateSrs(s, true, i * 86_400_000);
    expect(s.ef).toBe(1.3);
  });

  it('does not mutate the input state', () => {
    const before = defaultSrs();
    updateSrs(before, false, 5);
    expect(before).toEqual(defaultSrs());
  });
});

describe('isDue', () => {
  it('null dueDate is never due', () => {
    expect(isDue(defaultSrs(), 0)).toBe(false);
  });

  it('dueDate in the past is due', () => {
    const s: SrsState = { ...defaultSrs(), dueDate: 100 };
    expect(isDue(s, 200)).toBe(true);
    expect(isDue(s, 100)).toBe(true);
    expect(isDue(s, 99)).toBe(false);
  });
});

describe('adaptiveScore', () => {
  const due: SrsState = { ...defaultSrs(), dueDate: 0, lastReviewedAt: 0 };

  it('no attempts → -Infinity', () => {
    expect(adaptiveScore({ attempts: 0, errors: 0, srs: due }, 0)).toBe(-Infinity);
  });

  it('not due → -Infinity', () => {
    const notDue: SrsState = { ...defaultSrs(), dueDate: 1_000 };
    expect(adaptiveScore({ attempts: 5, errors: 2, srs: notDue }, 0)).toBe(-Infinity);
  });

  it('computes errorRate * log(attempts+2) * (1+transposition)', () => {
    const score = adaptiveScore({ attempts: 10, errors: 5, transpositions: 1, srs: due }, 0);
    expect(score).toBeCloseTo((5 / 10) * Math.log(12) * 2);
  });
});
