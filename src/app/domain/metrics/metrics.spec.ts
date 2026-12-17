import { beforeEach, describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { TypingEngine } from '../typing/typing-engine';
import type { AdvancePolicy, CharIntent, EngineSnapshot, ErrorKind } from '../model/contracts';
import { buildStatsDelta, computeConsistency, computeMetrics } from './metrics';

function char(char: string, ts: number): CharIntent {
  return { kind: 'char', char, physicalCodes: ['KeyA'], producedBy: 'layout', ts };
}

let now = 0;
const next = (): number => (now += 1000);
function type(engine: TypingEngine, text: string): void {
  for (const ch of text) engine.dispatch(char(ch, next()));
}

const ZERO = (): Record<ErrorKind, number> => ({
  substitution: 0,
  transposition: 0,
  diacritic: 0,
  case: 0,
  space: 0,
});

function snap(partial: Partial<EngineSnapshot>): EngineSnapshot {
  return {
    target: '',
    policy: 'tolerant',
    cursor: 0,
    phase: 'finished',
    cells: [],
    pending: null,
    startedAt: 0,
    lastEventTs: 0,
    activeMs: 0,
    correctKeystrokes: 0,
    wrongKeystrokes: 0,
    errorEvents: 0,
    errorsByType: ZERO(),
    corrections: 0,
    physicalKeypresses: 0,
    correctEvents: [],
    errors: [],
    attempts: [],
    correctedPositions: [],
    completed: true,
    ...partial,
  };
}

beforeEach(() => {
  now = 0;
});

describe('computeMetrics', () => {
  it('accuracy 80% for casa tolerant (4/5 keystrokes)', () => {
    const e = new TypingEngine({ targetText: 'casa', policy: 'tolerant' });
    type(e, 'ca');
    e.dispatch(char('x', next()));
    e.dispatch({ kind: 'backspace', ts: next() });
    type(e, 'sa');

    const m = computeMetrics(e.snapshot());
    expect(m.accuracy).toBeCloseTo(80);
    expect(m.correctChars).toBe(4);
    expect(m.corrections).toBe(1);
    expect(m.errorEvents).toBe(1);
    expect(m.errorsByType.substitution).toBe(1);
  });

  it('transposition accuracy 66.7% for pagina tolerant (4 correct / 2 wrong)', () => {
    const e = new TypingEngine({ targetText: 'pagina', policy: 'tolerant' });
    type(e, 'pagian');

    const m = computeMetrics(e.snapshot());
    expect(m.accuracy).toBeCloseTo(66.6666667, 3);
    expect(m.correctChars).toBe(4);
    expect(m.errorEvents).toBe(1);
    expect(m.errorsByType.transposition).toBe(1);
    expect(m.totalCharKeystrokes).toBe(6);
  });

  it('gross/net WPM and CPM from a synthetic snapshot', () => {
    const cells = Array.from({ length: 8 }, () => ({ status: 'correct' as const }));
    const m = computeMetrics(
      snap({
        activeMs: 60_000,
        correctKeystrokes: 8,
        wrongKeystrokes: 2,
        cells,
      }),
    );
    expect(m.grossWpm).toBeCloseTo(2); // 10 keystrokes / 5 / 1 min
    expect(m.netWpm).toBeCloseTo(1.6); // 8 correct chars / 5 / 1 min
    expect(m.cpm).toBeCloseTo(8);
    expect(m.accuracy).toBeCloseTo(80);
  });

  it('zero active time → WPM/CPM are 0', () => {
    const m = computeMetrics(snap({ activeMs: 0, correctKeystrokes: 5 }));
    expect(m.grossWpm).toBe(0);
    expect(m.netWpm).toBe(0);
    expect(m.cpm).toBe(0);
  });
});

describe('computeConsistency', () => {
  it('μ = 0 (no correct events) → null', () => {
    expect(computeConsistency(snap({ correctEvents: [] }))).toBeNull();
  });

  it('a single bucket → null', () => {
    const correctEvents = [
      { ts: 0, activeOffsetMs: 100 },
      { ts: 0, activeOffsetMs: 900 },
    ];
    expect(computeConsistency(snap({ correctEvents }))).toBeNull();
  });

  it('two constant buckets → 100', () => {
    const correctEvents = [
      { ts: 0, activeOffsetMs: 500 },
      { ts: 0, activeOffsetMs: 1500 },
    ];
    expect(computeConsistency(snap({ correctEvents }))).toBeCloseTo(100);
  });

  it('two uneven buckets → bounded below 100', () => {
    const correctEvents = [
      { ts: 0, activeOffsetMs: 500 },
      { ts: 0, activeOffsetMs: 600 },
      { ts: 0, activeOffsetMs: 700 },
      { ts: 0, activeOffsetMs: 1500 },
    ];
    const c = computeConsistency(snap({ correctEvents }));
    expect(c).not.toBeNull();
    expect(c!).toBeGreaterThanOrEqual(0);
    expect(c!).toBeLessThanOrEqual(100);
  });
});

describe('buildStatsDelta', () => {
  it('perKey aggregates correct attempts', () => {
    const e = new TypingEngine({ targetText: 'aa', policy: 'strict' });
    type(e, 'aa');
    const d = buildStatsDelta(e.snapshot());
    expect(d.perKey['KeyA']).toEqual({
      attempts: 2,
      correct: 2,
      errors: 0,
      transpositions: 0,
    });
  });

  it('perBigram aggregates correct bigrams', () => {
    const e = new TypingEngine({ targetText: 'the', policy: 'strict' });
    type(e, 'the');
    const d = buildStatsDelta(e.snapshot());
    expect(d.perBigram['th']).toEqual({
      attempts: 1,
      correct: 1,
      errors: 0,
      transpositions: 0,
    });
    expect(d.perBigram['he']?.correct).toBe(1);
  });

  it('perBigram records a transposition on the expected pair', () => {
    const e = new TypingEngine({ targetText: 'pagina', policy: 'tolerant' });
    type(e, 'pagian');
    const d = buildStatsDelta(e.snapshot());
    expect(d.perBigram['na']?.transpositions).toBe(1);
    expect(d.perBigram['na']?.errors).toBeGreaterThanOrEqual(1);
  });

  it('perWord marks touched words once per session', () => {
    const e = new TypingEngine({ targetText: 'hola mundo', policy: 'strict' });
    type(e, 'hola mundo');
    const d = buildStatsDelta(e.snapshot());
    expect(d.perWord['hola']).toEqual({
      attempts: 1,
      correct: 1,
      errors: 0,
      transpositions: 0,
    });
    expect(d.perWord['mundo']?.correct).toBe(1);
  });

  it('perWord reflects a substitution error', () => {
    const e = new TypingEngine({ targetText: 'casa', policy: 'tolerant' });
    type(e, 'ca');
    e.dispatch(char('x', next()));
    e.dispatch({ kind: 'backspace', ts: next() });
    type(e, 'sa');
    const d = buildStatsDelta(e.snapshot());
    expect(d.perWord['casa']).toEqual({
      attempts: 1,
      correct: 0,
      errors: 1,
      transpositions: 0,
    });
  });

  it('dailyChars equals correct cells and activeMs is copied', () => {
    const e = new TypingEngine({ targetText: 'casa', policy: 'tolerant' });
    type(e, 'casa');
    const d = buildStatsDelta(e.snapshot());
    expect(d.dailyChars).toBe(4);
    expect(d.activeMs).toBe(e.snapshot().activeMs);
  });
});

describe('metrics property-based invariants', () => {
  it('metrics stay within bounds for arbitrary sessions', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 10 }),
        fc.constantFrom<AdvancePolicy>('strict', 'tolerant', 'free'),
        fc.array(fc.integer({ min: 0, max: 9 }), {
          minLength: 1,
          maxLength: 30,
        }),
        (target, policy, seeds) => {
          const e = new TypingEngine({ targetText: target, policy });
          const alphabet = ['a', 'b', 'x', ' '];
          for (let i = 0; i < seeds.length; i++) {
            const roll = seeds[i]! % 3;
            const ch = alphabet[seeds[i]! % alphabet.length]!;
            if (roll === 0) {
              e.dispatch({
                kind: 'char',
                char: ch,
                physicalCodes: ['KeyA'],
                producedBy: 'layout',
                ts: i * 1000,
              });
            } else if (roll === 1) {
              e.dispatch({ kind: 'backspace', ts: i * 1000 });
            } else if (e.phase === 'running') {
              e.dispatch({ kind: 'pause', ts: i * 1000 });
            } else if (e.phase === 'paused') {
              e.dispatch({ kind: 'resume', ts: i * 1000 });
            }
          }
          const s = e.snapshot();
          const m = computeMetrics(s);
          expect(m.accuracy).toBeGreaterThanOrEqual(0);
          expect(m.accuracy).toBeLessThanOrEqual(100);
          expect(m.grossWpm).toBeGreaterThanOrEqual(0);
          expect(m.netWpm).toBeGreaterThanOrEqual(0);
          expect(m.cpm).toBeGreaterThanOrEqual(0);
          expect(m.correctChars).toBeGreaterThanOrEqual(0);
          expect(m.totalCharKeystrokes).toBe(s.correctKeystrokes + s.wrongKeystrokes);
          if (m.consistency !== null) {
            expect(m.consistency).toBeGreaterThanOrEqual(0);
            expect(m.consistency).toBeLessThanOrEqual(100);
          }
          const d = buildStatsDelta(s);
          expect(d.dailyChars).toBeGreaterThanOrEqual(0);
          expect(d.activeMs).toBe(s.activeMs);
        },
      ),
      { numRuns: 150 },
    );
  });
});
