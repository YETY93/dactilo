import { beforeEach, describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { TypingEngine } from './typing-engine';
import type {
  AdvancePolicy,
  BackspaceIntent,
  CharIntent,
  EngineEvent,
  ProducedBy,
} from '../model/contracts';

// ── helpers ───────────────────────────────────────────────────────────────────

let now = 0;
const next = (): number => (now += 1000);

function char(
  char: string,
  opts: { codes?: string[]; producedBy?: ProducedBy; ts?: number } = {},
): CharIntent {
  return {
    kind: 'char',
    char,
    physicalCodes: opts.codes ?? ['KeyA'],
    producedBy: opts.producedBy ?? 'layout',
    ts: opts.ts ?? next(),
  };
}

function backspace(ts?: number): BackspaceIntent {
  return { kind: 'backspace', ts: ts ?? next() };
}

function pause(ts?: number): { kind: 'pause'; ts: number } {
  return { kind: 'pause', ts: ts ?? next() };
}

function resume(ts?: number): { kind: 'resume'; ts: number } {
  return { kind: 'resume', ts: ts ?? next() };
}

function abort(ts?: number): { kind: 'abort'; ts: number } {
  return { kind: 'abort', ts: ts ?? next() };
}

/** Dispatch a string of single characters in sequence. */
function type(engine: TypingEngine, text: string): EngineEvent[] {
  const all: EngineEvent[] = [];
  for (const ch of text) all.push(...engine.dispatch(char(ch)));
  return all;
}

function kinds(events: EngineEvent[]): string[] {
  return events.map((e) => e.kind);
}

beforeEach(() => {
  now = 0;
});

// ── T-01..T-20 ────────────────────────────────────────────────────────────────

describe('TypingEngine — golden vectors (SPEC §8.2)', () => {
  it('T-01 pagina/pagian strict → transposition pos 4–5, no advance', () => {
    const e = new TypingEngine({ targetText: 'pagina', policy: 'strict' });
    const events = type(e, 'pagian');
    const snap = e.snapshot();

    expect(snap.cursor).toBe(4);
    expect(snap.phase).toBe('running');
    expect(snap.errorEvents).toBe(1);
    expect(snap.wrongKeystrokes).toBe(2);
    expect(snap.errorsByType.transposition).toBe(1);
    expect(snap.errors).toHaveLength(1);
    expect(snap.errors[0]?.errorKind).toBe('transposition');
    expect(snap.errors[0]?.pair).toEqual({ expected: 'na', typed: 'an' });
    expect(snap.cells[4]?.status).toBe('transposition');
    expect(snap.cells[5]?.status).toBe('transposition');

    expect(kinds(events)).toContain('pendingSwap');
    expect(kinds(events)).toContain('pendingCleared');
    const errEvent = events.find((x) => x.kind === 'error');
    expect(errEvent?.kind === 'error' && errEvent.errorKind).toBe('transposition');
  });

  it('T-02 pagina/pagian tolerant → transposition, advances 2, completes', () => {
    const e = new TypingEngine({ targetText: 'pagina', policy: 'tolerant' });
    const events = type(e, 'pagian');
    const snap = e.snapshot();

    expect(snap.cursor).toBe(6);
    expect(snap.phase).toBe('finished');
    expect(snap.finishReason).toBe('completed');
    expect(snap.completed).toBe(true);
    expect(snap.errorEvents).toBe(1);
    expect(snap.wrongKeystrokes).toBe(2);
    expect(snap.cells[4]?.status).toBe('transposition');
    expect(snap.cells[5]?.status).toBe('transposition');
    expect(kinds(events)).toContain('finished');
  });

  it('T-03 the/teh strict → transposition pos 1–2', () => {
    const e = new TypingEngine({ targetText: 'the', policy: 'strict' });
    type(e, 'teh');
    const snap = e.snapshot();

    expect(snap.errorEvents).toBe(1);
    expect(snap.errorsByType.transposition).toBe(1);
    expect(snap.errors[0]?.pair).toEqual({ expected: 'he', typed: 'eh' });
    expect(snap.cursor).toBe(1);
  });

  it('T-04 form/from tolerant → transposition pos 1–2 then completes', () => {
    const e = new TypingEngine({ targetText: 'form', policy: 'tolerant' });
    type(e, 'from');
    const snap = e.snapshot();

    expect(snap.errorsByType.transposition).toBe(1);
    expect(snap.correctKeystrokes).toBe(2); // f, m
    expect(snap.wrongKeystrokes).toBe(2); // r, o pair
    expect(snap.completed).toBe(true);
    expect(snap.cursor).toBe(4);
  });

  it('T-05 código/codigo strict → diacritic at pos 1, rest correct after fix', () => {
    const e = new TypingEngine({ targetText: 'código', policy: 'strict' });
    const events: EngineEvent[] = [];
    events.push(...e.dispatch(char('c')));
    events.push(...e.dispatch(char('o')));
    expect(e.snapshot().errorsByType.diacritic).toBe(1);
    expect(e.snapshot().cursor).toBe(1);
    events.push(...e.dispatch(char('ó')));
    events.push(...e.dispatch(char('d')));
    events.push(...e.dispatch(char('i')));
    events.push(...e.dispatch(char('g')));
    events.push(...e.dispatch(char('o')));

    const snap = e.snapshot();
    expect(snap.completed).toBe(true);
    expect(snap.errorsByType.diacritic).toBe(1);
    expect(snap.errorEvents).toBe(1);
    expect(snap.cells[1]?.status).toBe('corrected');
  });

  it('T-06 ñ via Alt+164 strict → correct, no intermediate key errors', () => {
    const e = new TypingEngine({ targetText: 'ñ', policy: 'strict' });
    const events = e.dispatch(
      char('ñ', {
        codes: ['AltLeft', 'Numpad1', 'Numpad6', 'Numpad4'],
        producedBy: 'altcode',
      }),
    );
    const snap = e.snapshot();

    expect(snap.completed).toBe(true);
    expect(snap.correctKeystrokes).toBe(1);
    expect(snap.wrongKeystrokes).toBe(0);
    expect(snap.errorEvents).toBe(0);
    expect(snap.physicalKeypresses).toBe(4);
    expect(kinds(events)).toContain('correct');
    expect(kinds(events)).not.toContain('error');
  });

  it('T-07 ñ/n strict → diacritic', () => {
    const e = new TypingEngine({ targetText: 'ñ', policy: 'strict' });
    e.dispatch(char('n'));
    const snap = e.snapshot();
    expect(snap.errorsByType.diacritic).toBe(1);
    expect(snap.errorEvents).toBe(1);
    expect(snap.cursor).toBe(0);
  });

  it('T-08 A/a strict → case', () => {
    const e = new TypingEngine({ targetText: 'A', policy: 'strict' });
    e.dispatch(char('a'));
    const snap = e.snapshot();
    expect(snap.errorsByType.case).toBe(1);
    expect(snap.errors[0]?.errorKind).toBe('case');
  });

  it('T-09 hola mundo with "." at the space tolerant → space', () => {
    const e = new TypingEngine({ targetText: 'hola mundo', policy: 'tolerant' });
    type(e, 'hola');
    e.dispatch(char('.'));
    const snap = e.snapshot();
    expect(snap.errorsByType.space).toBe(1);
    expect(snap.cursor).toBe(5);
  });

  it('T-10 aa/a a → two corrects, never a transposition', () => {
    const e = new TypingEngine({ targetText: 'aa', policy: 'strict' });
    const events = type(e, 'aa');
    const snap = e.snapshot();
    expect(snap.completed).toBe(true);
    expect(snap.correctKeystrokes).toBe(2);
    expect(snap.errorsByType.transposition).toBe(0);
    expect(kinds(events).filter((k) => k === 'correct')).toHaveLength(2);
  });

  it('T-11 casa tolerant c a x Backspace s a → 80% accuracy', () => {
    const e = new TypingEngine({ targetText: 'casa', policy: 'tolerant' });
    type(e, 'ca');
    e.dispatch(char('x'));
    e.dispatch(backspace());
    type(e, 'sa');
    const snap = e.snapshot();

    expect(snap.completed).toBe(true);
    expect(snap.correctKeystrokes).toBe(4);
    expect(snap.wrongKeystrokes).toBe(1);
    expect(snap.corrections).toBe(1);
    expect(snap.errorEvents).toBe(1);
    expect(snap.errorsByType.substitution).toBe(1);
    expect(snap.cells[2]?.status).toBe('corrected');
    expect(snap.cells[2]?.corrected).toBe(true);
  });

  it('T-12 a with repeat → a single event (repeat filtered upstream)', () => {
    const e = new TypingEngine({ targetText: 'a', policy: 'strict' });
    const events = e.dispatch(char('a'));
    expect(kinds(events).filter((k) => k === 'correct')).toHaveLength(1);

    // A repeated key produces no extra effect: the session is finished.
    expect(e.dispatch(char('a'))).toEqual([]);
    expect(e.snapshot().correctKeystrokes).toBe(1);
  });

  it('T-13 é via dead key → 1 correct, producedBy deadkey, no error', () => {
    const e = new TypingEngine({ targetText: 'é', policy: 'strict' });
    const events = e.dispatch(char('é', { producedBy: 'deadkey' }));
    const snap = e.snapshot();
    expect(snap.completed).toBe(true);
    expect(snap.errorEvents).toBe(0);
    expect(snap.correctKeystrokes).toBe(1);
    expect(kinds(events)).toContain('correct');
  });

  it('T-14 f after Shift alone → shift is not an error, f correct', () => {
    // Modifier-only Shift is filtered by the router; the engine only sees 'f'.
    const e = new TypingEngine({ targetText: 'f', policy: 'strict' });
    const events = e.dispatch(char('f'));
    expect(e.snapshot().completed).toBe(true);
    expect(e.snapshot().errorEvents).toBe(0);
    expect(kinds(events)).toContain('correct');
  });

  it('T-15 mañana strict → 6 correct, ñ producedBy altcode', () => {
    const e = new TypingEngine({ targetText: 'mañana', policy: 'strict' });
    const events: EngineEvent[] = [];
    events.push(...type(e, 'ma'));
    events.push(
      ...e.dispatch(
        char('ñ', {
          codes: ['AltLeft', 'Numpad1', 'Numpad6', 'Numpad4'],
          producedBy: 'altcode',
        }),
      ),
    );
    events.push(...type(e, 'ana'));
    const snap = e.snapshot();

    expect(snap.completed).toBe(true);
    expect(snap.correctKeystrokes).toBe(6);
    expect(snap.wrongKeystrokes).toBe(0);
    expect(snap.physicalKeypresses).toBe(9);
  });

  it('T-16 pagina/pagiax tolerant → pending resolves as substitution, then x', () => {
    const e = new TypingEngine({ targetText: 'pagina', policy: 'tolerant' });
    const events = type(e, 'pagiax');
    const snap = e.snapshot();

    expect(snap.completed).toBe(true);
    expect(snap.errorEvents).toBe(2);
    expect(snap.wrongKeystrokes).toBe(2);
    expect(snap.errorsByType.substitution).toBe(2);
    expect(snap.errorsByType.transposition).toBe(0);
    expect(snap.cells[4]?.status).toBe('error');
    expect(snap.cells[5]?.status).toBe('error');
    expect(kinds(events)).toContain('pendingSwap');
    expect(kinds(events)).toContain('pendingCleared');
  });

  it('T-17 paste is not an engine input (router blocks it)', () => {
    const e = new TypingEngine({ targetText: 'abc', policy: 'strict' });
    // Paste never produces a CharIntent; with no intents the engine stays idle.
    expect(e.snapshot().cursor).toBe(0);
    expect(e.snapshot().phase).toBe('idle');
    expect(e.snapshot().correctKeystrokes).toBe(0);
  });

  it('T-18 pause mid-session → no active time during absence', () => {
    const e = new TypingEngine({ targetText: 'hola', policy: 'strict' });
    e.dispatch(char('h', { ts: 1000 }));
    e.dispatch(char('o', { ts: 2000 }));
    e.dispatch(pause(3000));
    e.dispatch(resume(100_000));
    e.dispatch(char('l', { ts: 101_000 }));
    e.dispatch(char('a', { ts: 102_000 }));

    expect(e.snapshot().activeMs).toBe(3000);
    expect(e.snapshot().completed).toBe(true);
  });

  it('T-19 backspace during pending cancels without error', () => {
    for (const policy of ['strict', 'tolerant'] as const) {
      const e = new TypingEngine({ targetText: 'pagina', policy });
      type(e, 'pagia');
      const events = e.dispatch(backspace());
      const snap = e.snapshot();

      expect(snap.pending).toBeNull();
      expect(snap.cursor).toBe(4);
      expect(snap.corrections).toBe(1);
      expect(snap.errorEvents).toBe(0);
      expect(snap.wrongKeystrokes).toBe(0);
      expect(snap.cells[4]?.status).toBe('untouched');
      expect(kinds(events)).toContain('pendingCleared');
      expect(kinds(events)).not.toContain('error');
    }
  });

  it('T-20 pending survives pause/resume, then confirms transposition', () => {
    const e = new TypingEngine({ targetText: 'pagina', policy: 'tolerant' });
    type(e, 'pagi');
    e.dispatch(char('a'));
    expect(e.snapshot().pending).not.toBeNull();
    e.dispatch(pause());
    expect(e.snapshot().phase).toBe('paused');
    expect(e.snapshot().pending).not.toBeNull();
    e.dispatch(resume());
    const events = e.dispatch(char('n'));
    const snap = e.snapshot();

    expect(snap.completed).toBe(true);
    expect(snap.errorEvents).toBe(1);
    expect(snap.errorsByType.transposition).toBe(1);
    expect(snap.cursor).toBe(6);
    expect(kinds(events)).toContain('pendingCleared');
  });
});

// ── extra behaviors ───────────────────────────────────────────────────────────

describe('TypingEngine — extra behaviors', () => {
  it('two normal intents both count (repeat is not applied)', () => {
    const e = new TypingEngine({ targetText: 'aa', policy: 'strict' });
    e.dispatch(char('a'));
    e.dispatch(char('a'));
    expect(e.snapshot().correctKeystrokes).toBe(2);
  });

  it('multi-code-point CharIntent processes each sequentially', () => {
    const e = new TypingEngine({ targetText: 'ab', policy: 'strict' });
    const events = e.dispatch(char('ab', { codes: ['KeyA'] }));
    expect(e.snapshot().completed).toBe(true);
    expect(e.snapshot().correctKeystrokes).toBe(2);
    expect(kinds(events).filter((k) => k === 'correct')).toHaveLength(2);
  });

  it('extra-char diagnostic after completing via multi-char overflow', () => {
    const e = new TypingEngine({ targetText: 'a', policy: 'strict' });
    const events = e.dispatch(char('ab'));
    const diagnostics = events.filter((x) => x.kind === 'diagnostic');
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]?.kind === 'diagnostic' && diagnostics[0].diagnostic).toBe('extra-char');
  });

  it('finish(timeout) closes a running session and adds final delta', () => {
    const e = new TypingEngine({ targetText: 'hola', policy: 'tolerant' });
    e.dispatch(char('h', { ts: 1000 }));
    e.dispatch(char('o', { ts: 2000 }));
    const events = e.finish('timeout', 3000);
    const snap = e.snapshot();

    expect(snap.phase).toBe('finished');
    expect(snap.finishReason).toBe('timeout');
    expect(snap.completed).toBe(false);
    expect(snap.activeMs).toBe(2000);
    expect(kinds(events)).toContain('finished');
  });

  it('finish is idempotent (no double finalization)', () => {
    const e = new TypingEngine({ targetText: 'a', policy: 'strict' });
    e.dispatch(char('a'));
    expect(e.snapshot().phase).toBe('finished');
    expect(e.finish('aborted', 9999)).toEqual([]);
  });

  it('abort with pending classifies the pending as an error first', () => {
    const e = new TypingEngine({ targetText: 'pagina', policy: 'tolerant' });
    type(e, 'pagia');
    const events = e.dispatch(abort());
    const snap = e.snapshot();

    expect(snap.phase).toBe('finished');
    expect(snap.finishReason).toBe('aborted');
    expect(snap.errorEvents).toBe(1);
    expect(snap.wrongKeystrokes).toBe(1);
    expect(snap.pending).toBeNull();
    expect(kinds(events)).toContain('finished');
  });

  it('char while paused is ignored', () => {
    const e = new TypingEngine({ targetText: 'hola', policy: 'strict' });
    type(e, 'h');
    e.dispatch(pause());
    expect(e.dispatch(char('o'))).toEqual([]);
    expect(e.snapshot().cursor).toBe(1);
  });
});

// ── property-based invariants ─────────────────────────────────────────────────

describe('TypingEngine — property-based invariants', () => {
  it('cursor stays within bounds and counters stay non-negative', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 12 }),
        fc.constantFrom<AdvancePolicy>('strict', 'tolerant', 'free'),
        fc.array(fc.integer({ min: 0, max: 9 }), { minLength: 1, maxLength: 40 }),
        (target, policy, seeds) => {
          const e = new TypingEngine({ targetText: target, policy });
          const alphabet = ['a', 'b', 'c', 'x', ' ', 'ñ'];
          const rng = (i: number) => alphabet[seeds[i % seeds.length]! % alphabet.length]!;
          for (let i = 0; i < seeds.length; i++) {
            const roll = seeds[i]! % 3;
            if (roll === 0) e.dispatch(char(rng(i)));
            else if (roll === 1) e.dispatch(backspace());
            else if (roll === 2 && e.phase === 'running') e.dispatch(pause());
            else if (roll === 2 && e.phase === 'paused') e.dispatch(resume());
          }
          const s = e.snapshot();
          expect(s.cursor).toBeGreaterThanOrEqual(0);
          expect(s.cursor).toBeLessThanOrEqual(Array.from(s.target).length);
          expect(s.correctKeystrokes).toBeGreaterThanOrEqual(0);
          expect(s.wrongKeystrokes).toBeGreaterThanOrEqual(0);
          expect(s.errorEvents).toBeGreaterThanOrEqual(0);
          expect(s.corrections).toBeGreaterThanOrEqual(0);
          expect(s.physicalKeypresses).toBeGreaterThanOrEqual(0);
          expect(s.activeMs).toBeGreaterThanOrEqual(0);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('snapshot is serializable and a defensive copy', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 8 }),
        fc.constantFrom<AdvancePolicy>('strict', 'tolerant', 'free'),
        (target, policy) => {
          const e = new TypingEngine({ targetText: target, policy });
          type(e, target.slice(0, 3));
          e.dispatch(char('x'));
          e.dispatch(backspace());
          const s1 = e.snapshot();

          // Mutating the returned snapshot must not affect the engine.
          s1.cells[0]!.status = 'error';
          s1.activeMs = 999999;
          s1.errorsByType.substitution = 999;
          s1.errors.length = 0;
          s1.attempts.length = 0;
          s1.correctEvents.length = 0;

          const s2 = e.snapshot();
          expect(s2.activeMs).not.toBe(999999);
          expect(s2.errorsByType.substitution).not.toBe(999);

          // JSON round-trip preserves the shape.
          const parsed = JSON.parse(JSON.stringify(s1)) as typeof s1;
          expect(parsed.target).toBe(s1.target);
          expect(parsed.cursor).toBe(s1.cursor);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('abort/finish are idempotent', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 8 }), (target) => {
        const e = new TypingEngine({ targetText: target, policy: 'tolerant' });
        type(e, target.slice(0, 2));
        e.dispatch(abort());
        const before = e.snapshot();
        expect(e.dispatch(abort())).toEqual([]);
        expect(e.finish('aborted', 1)).toEqual([]);
        expect(e.snapshot().errorEvents).toBe(before.errorEvents);
      }),
      { numRuns: 50 },
    );
  });
});
