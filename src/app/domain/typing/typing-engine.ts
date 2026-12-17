/**
 * Deterministic typing engine.
 *
 * Pure domain: no DOM, no timers, no I/O. Every intent carries its own `ts`.
 * The engine compares NFC-normalized input against a code-point target,
 * classifies errors and detects adjacent transpositions positionally (a
 * PENDING_SWAP is resolved by the next committed character, Backspace, or
 * session end — never by a wall-clock timer).
 *
 * Design notes:
 * - `cells` start as `untouched`; the UI derives the caret/"current" cell from
 *   `cursor`. The engine never writes a `current` status.
 * - `physicalKeypresses` is incremented when each `CharIntent`/`BackspaceIntent`
 *   is consumed (including a pending char at receipt). Correct/wrong char
 *   keystrokes for a pending char are only counted when the pending resolves.
 * - `activeMs` sums inter-keystroke deltas up to `idleThresholdMs`; pause and
 *   resume never add time.
 */

import type {
  AdvancePolicy,
  AttemptRecord,
  BackspaceIntent,
  CharCell,
  CharIntent,
  EngineEvent,
  EngineOptions,
  EngineSnapshot,
  ErrorKind,
  ErrorRecord,
  FinishReason,
  Intent,
  PendingSwap,
  Phase,
} from '../model/contracts';
import { expectedKeyIdForChar } from '../keyboard/char-resolver';
import { classifyMismatch, normalizeText } from './normalizer';

const EMPTY_ERRORS_BY_TYPE = (): Record<ErrorKind, number> => ({
  substitution: 0,
  transposition: 0,
  diacritic: 0,
  case: 0,
  space: 0,
});

export class TypingEngine {
  private readonly policy: AdvancePolicy;
  private readonly allowBackspaceInStrict: boolean;
  private readonly idleThresholdMs: number;
  private readonly keyForChar: (char: string) => string;

  private readonly targetText: string;
  private readonly target: string[];

  private cursorPos: number;
  private phaseState: Phase = 'idle';
  private finishReasonState: FinishReason | undefined;

  private cellsState: CharCell[];
  private pendingState: PendingSwap | null = null;

  private startedAtState: number | null = null;
  private lastEventTsState: number | null = null;
  private activeMsState = 0;

  private correctKeystrokesState = 0;
  private wrongKeystrokesState = 0;
  private errorEventsState = 0;
  private errorsByTypeState: Record<ErrorKind, number> = EMPTY_ERRORS_BY_TYPE();
  private correctionsState = 0;
  private physicalKeypressesState = 0;

  private correctEventsState: { ts: number; activeOffsetMs: number }[] = [];
  private errorsState: ErrorRecord[] = [];
  private attemptsState: AttemptRecord[] = [];
  private correctedSet: Set<number> = new Set();
  private erroredSet: Set<number> = new Set();
  private completedState = false;

  constructor(options: EngineOptions) {
    this.policy = options.policy;
    this.allowBackspaceInStrict = options.allowBackspaceInStrict ?? false;
    this.idleThresholdMs = options.idleThresholdMs ?? 5000;
    this.keyForChar = options.keyForChar ?? expectedKeyIdForChar;

    this.targetText = normalizeText(options.targetText);
    this.target = Array.from(this.targetText);
    this.cellsState = this.target.map(() => ({ status: 'untouched' as const }));
    this.cursorPos = 0;
  }

  get cursor(): number {
    return this.cursorPos;
  }

  get phase(): Phase {
    return this.phaseState;
  }

  dispatch(intent: Intent): EngineEvent[] {
    switch (intent.kind) {
      case 'char':
        return this.handleChar(intent);
      case 'backspace':
        return this.handleBackspace(intent);
      case 'pause':
        return this.handlePause(intent);
      case 'resume':
        return this.handleResume(intent);
      case 'abort':
        return this.handleAbort(intent);
    }
  }

  finish(reason: FinishReason, ts: number): EngineEvent[] {
    return this.finishSession(reason, ts);
  }

  snapshot(): EngineSnapshot {
    return {
      target: this.targetText,
      policy: this.policy,
      cursor: this.cursorPos,
      phase: this.phaseState,
      finishReason: this.finishReasonState,
      cells: this.cellsState.map((c) => ({ ...c })),
      pending: this.pendingState ? { ...this.pendingState } : null,
      startedAt: this.startedAtState,
      lastEventTs: this.lastEventTsState,
      activeMs: this.activeMsState,
      correctKeystrokes: this.correctKeystrokesState,
      wrongKeystrokes: this.wrongKeystrokesState,
      errorEvents: this.errorEventsState,
      errorsByType: { ...this.errorsByTypeState },
      corrections: this.correctionsState,
      physicalKeypresses: this.physicalKeypressesState,
      correctEvents: this.correctEventsState.map((e) => ({ ...e })),
      errors: this.errorsState.map((e) => ({
        ...e,
        pair: e.pair ? { ...e.pair } : undefined,
      })),
      attempts: this.attemptsState.map((a) => ({ ...a })),
      correctedPositions: Array.from(this.correctedSet).sort((a, b) => a - b),
      completed: this.completedState,
    };
  }

  // ── intent handlers ─────────────────────────────────────────────────────────

  private handleChar(intent: CharIntent): EngineEvent[] {
    if (this.phaseState === 'finished' || this.phaseState === 'paused') {
      return [];
    }
    const events: EngineEvent[] = [];

    if (this.phaseState === 'idle') {
      this.phaseState = 'running';
      this.startedAtState = intent.ts;
      this.lastEventTsState = intent.ts;
      events.push({ kind: 'started', ts: intent.ts });
    } else {
      this.accumulateActive(intent.ts);
    }

    this.physicalKeypressesState += Math.max(1, intent.physicalCodes.length);

    const chars = Array.from(normalizeText(intent.char));
    for (const ch of chars) {
      events.push(...this.processCharCode(ch, intent.ts));
    }
    return events;
  }

  private handleBackspace(intent: BackspaceIntent): EngineEvent[] {
    if (this.phaseState !== 'running') return [];
    this.accumulateActive(intent.ts);
    this.physicalKeypressesState += 1;

    const events: EngineEvent[] = [];

    if (this.pendingState !== null) {
      const p = this.pendingState.at;
      this.pendingState = null;
      this.cellsState[p] = { status: 'untouched' };
      this.correctionsState += 1;
      events.push({ kind: 'pendingCleared', at: p, reason: 'backspace' });
      return events;
    }

    if (this.policy === 'free') return events; // Backspace disabled
    if (this.policy === 'strict' && !this.allowBackspaceInStrict) return events;

    if (this.cursorPos > 0) {
      const prev = this.cursorPos - 1;
      this.cellsState[prev] = { status: 'untouched' };
      this.cursorPos = prev;
      this.correctionsState += 1;
      events.push({ kind: 'rewound', from: prev + 1, to: prev });
    }
    return events;
  }

  private handlePause(intent: { ts: number }): EngineEvent[] {
    if (this.phaseState !== 'running') return [];
    this.phaseState = 'paused';
    this.lastEventTsState = null; // don't count pause time
    return [{ kind: 'paused' }];
  }

  private handleResume(intent: { ts: number }): EngineEvent[] {
    if (this.phaseState !== 'paused') return [];
    this.phaseState = 'running';
    this.lastEventTsState = intent.ts;
    return [{ kind: 'resumed' }];
  }

  private handleAbort(intent: { ts: number }): EngineEvent[] {
    return this.finishSession('aborted', intent.ts);
  }

  // ── core char processing ────────────────────────────────────────────────────

  private processCharCode(char: string, ts: number): EngineEvent[] {
    if (this.pendingState !== null) {
      const p = this.pendingState.at;
      if (char === this.target[p]) {
        return this.confirmTransposition(p, char, ts);
      }
      const resolved = this.resolvePendingAsError(ts);
      return [...resolved, ...this.processCharCode(char, ts)];
    }

    const p = this.cursorPos;
    const len = this.target.length;

    if (p >= len) {
      return [{ kind: 'diagnostic', diagnostic: 'extra-char', detail: char }];
    }

    const expected = this.target[p] as string;

    if (char === expected) {
      return this.commitCorrect(p, ts);
    }

    if (p + 1 < len && char === this.target[p + 1] && this.target[p + 1] !== expected) {
      this.pendingState = { at: p, char, ts };
      this.cellsState[p] = { status: 'pending', typed: char };
      return [{ kind: 'pendingSwap', at: p, expected, got: char }];
    }

    return this.commitSimpleError(p, char, ts);
  }

  private commitCorrect(p: number, ts: number): EngineEvent[] {
    const events: EngineEvent[] = [];
    const expected = this.target[p] as string;
    const wasErrored = this.erroredSet.has(p);

    this.correctKeystrokesState += 1;
    this.correctEventsState.push({ ts, activeOffsetMs: this.activeMsState });
    this.attemptsState.push({
      at: p,
      expectedKeyId: this.keyForChar(expected),
      outcome: 'correct',
      committed: true,
      ts,
    });

    this.cellsState[p] = { status: wasErrored ? 'corrected' : 'correct' };
    if (wasErrored) {
      this.correctedSet.add(p);
      this.cellsState[p] = { status: 'corrected', corrected: true };
    }

    events.push({ kind: 'correct', at: p, corrected: wasErrored });

    this.cursorPos = p + 1;
    events.push({ kind: 'advanced', from: p, to: p + 1, outcome: 'correct' });

    this.maybeComplete(events);
    return events;
  }

  private commitSimpleError(p: number, char: string, ts: number): EngineEvent[] {
    const events: EngineEvent[] = [];
    const expected = this.target[p] as string;
    const kind = classifyMismatch(expected, char);
    const policyEffect = this.policy === 'strict' ? 'rejected' : 'committed';

    events.push({
      kind: 'error',
      errorKind: kind,
      at: p,
      expected,
      got: char,
      policyEffect,
    });
    this.recordError(kind, p, expected, char, policyEffect, ts);

    this.erroredSet.add(p);
    this.cellsState[p] = { status: 'error', typed: char };

    if (this.policy === 'strict') {
      // do not advance / commit
      return events;
    }

    this.cursorPos = p + 1;
    events.push({ kind: 'advanced', from: p, to: p + 1, outcome: 'error' });
    this.maybeComplete(events);
    return events;
  }

  private confirmTransposition(p: number, char: string, ts: number): EngineEvent[] {
    const events: EngineEvent[] = [];
    const pend = this.pendingState as PendingSwap;
    this.pendingState = null;

    const expected = this.target[p] as string;
    const next = this.target[p + 1] as string;
    const pair = { expected: expected + next, typed: pend.char + char };
    const committed = this.policy !== 'strict';
    const policyEffect = committed ? 'committed' : 'rejected';

    events.push({ kind: 'pendingCleared', at: p, reason: 'transposition' });
    events.push({
      kind: 'error',
      errorKind: 'transposition',
      at: p,
      expected,
      got: pend.char,
      pair,
      policyEffect,
    });

    this.wrongKeystrokesState += 2;
    this.errorEventsState += 1;
    this.errorsByTypeState.transposition += 1;
    this.errorsState.push({
      at: p,
      errorKind: 'transposition',
      expected,
      got: pend.char,
      pair,
      policyEffect,
    });

    this.attemptsState.push({
      at: p,
      expectedKeyId: this.keyForChar(expected),
      outcome: 'transposition',
      errorKind: 'transposition',
      committed,
      ts,
    });
    this.attemptsState.push({
      at: p + 1,
      expectedKeyId: this.keyForChar(next),
      outcome: 'transposition',
      errorKind: 'transposition',
      committed,
      ts,
    });

    this.erroredSet.add(p);
    this.erroredSet.add(p + 1);

    if (this.policy === 'strict') {
      this.cellsState[p] = { status: 'transposition' };
      this.cellsState[p + 1] = { status: 'transposition' };
      return events; // does not advance; waits for correction
    }

    this.cellsState[p] = { status: 'transposition', typed: pend.char };
    this.cellsState[p + 1] = { status: 'transposition', typed: char };
    this.cursorPos = p + 2;
    events.push({
      kind: 'advanced',
      from: p,
      to: p + 2,
      outcome: 'transposition',
    });
    this.maybeComplete(events);
    return events;
  }

  private resolvePendingAsError(ts: number): EngineEvent[] {
    const pend = this.pendingState as PendingSwap;
    this.pendingState = null;

    const p = pend.at;
    const expected = this.target[p] as string;
    const kind = classifyMismatch(expected, pend.char);
    const policyEffect = this.policy === 'strict' ? 'rejected' : 'committed';

    const events: EngineEvent[] = [
      { kind: 'pendingCleared', at: p, reason: 'other' },
      {
        kind: 'error',
        errorKind: kind,
        at: p,
        expected,
        got: pend.char,
        policyEffect,
      },
    ];

    this.recordError(kind, p, expected, pend.char, policyEffect, ts);
    this.erroredSet.add(p);
    this.cellsState[p] = { status: 'error', typed: pend.char };

    if (this.policy === 'strict') {
      return events; // cursor stays at p
    }

    this.cursorPos = p + 1;
    events.push({ kind: 'advanced', from: p, to: p + 1, outcome: 'error' });
    return events;
  }

  private recordError(
    kind: ErrorKind,
    p: number,
    expected: string,
    got: string,
    policyEffect: 'rejected' | 'committed',
    ts: number,
  ): void {
    this.wrongKeystrokesState += 1;
    this.errorEventsState += 1;
    this.errorsByTypeState[kind] += 1;
    this.errorsState.push({
      at: p,
      errorKind: kind,
      expected,
      got,
      policyEffect,
    });
    this.attemptsState.push({
      at: p,
      expectedKeyId: this.keyForChar(expected),
      outcome: 'error',
      errorKind: kind,
      committed: policyEffect === 'committed',
      ts,
    });
  }

  // ── completion & time ───────────────────────────────────────────────────────

  private maybeComplete(events: EngineEvent[]): void {
    if (this.cursorPos >= this.target.length) {
      this.finishSession('completed', this.lastEventTsState ?? 0, events);
    }
  }

  private finishSession(reason: FinishReason, ts: number, events?: EngineEvent[]): EngineEvent[] {
    if (this.phaseState === 'finished') return events ?? [];

    const out = events ?? [];

    if (this.pendingState !== null) {
      out.push(...this.resolvePendingAsError(ts));
    }

    if (this.phaseState === 'running') {
      this.accumulateActive(ts);
    }

    this.phaseState = 'finished';
    this.finishReasonState = reason;
    this.completedState = reason === 'completed';
    out.push({ kind: 'finished', reason });
    return out;
  }

  private accumulateActive(ts: number): void {
    if (this.lastEventTsState !== null) {
      const delta = ts - this.lastEventTsState;
      if (delta >= 0 && delta <= this.idleThresholdMs) {
        this.activeMsState += delta;
      }
    }
    this.lastEventTsState = ts;
  }
}
