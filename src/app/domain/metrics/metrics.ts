/**
 * Session metrics and per-session stats delta (SPEC §5.2, §8.2).
 *
 * Pure; no DOM / Angular.
 */

import type { EngineMetrics, EngineSnapshot, StatCounter, StatsDelta } from '../model/contracts';

function counter(): StatCounter {
  return { attempts: 0, correct: 0, errors: 0, transpositions: 0 };
}

function getCounter(map: Record<string, StatCounter>, k: string): StatCounter {
  const existing = map[k];
  if (existing) return existing;
  const c = counter();
  map[k] = c;
  return c;
}

/** Population standard deviation of an array of numbers. */
function populationStddev(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, b) => a + (b - mean) * (b - mean), 0) / values.length;
  return Math.sqrt(variance);
}

/**
 * Compute session metrics from a snapshot.
 *
 * `correctChars` = cells whose final status is `correct` or `corrected`
 * (committed wrong cells in tolerant/free and rejected cells in strict are not
 * counted).
 */
export function computeMetrics(snapshot: EngineSnapshot): EngineMetrics {
  const activeMinutes = snapshot.activeMs / 60000;
  const correctKeystrokes = snapshot.correctKeystrokes;
  const wrongKeystrokes = snapshot.wrongKeystrokes;
  const totalCharKeystrokes = correctKeystrokes + wrongKeystrokes;

  const correctChars = snapshot.cells.filter(
    (c) => c.status === 'correct' || c.status === 'corrected',
  ).length;

  const grossWpm = activeMinutes > 0 ? totalCharKeystrokes / 5 / activeMinutes : 0;
  const netWpm = activeMinutes > 0 ? correctChars / 5 / activeMinutes : 0;
  const cpm = activeMinutes > 0 ? correctChars / activeMinutes : 0;
  const accuracy = totalCharKeystrokes > 0 ? (correctKeystrokes / totalCharKeystrokes) * 100 : 100;

  const consistency = computeConsistency(snapshot);

  return {
    grossWpm,
    netWpm,
    cpm,
    accuracy,
    consistency,
    activeMs: snapshot.activeMs,
    correctChars,
    totalCharKeystrokes,
    errorEvents: snapshot.errorEvents,
    errorsByType: { ...snapshot.errorsByType },
    corrections: snapshot.corrections,
    physicalKeypresses: snapshot.physicalKeypresses,
  };
}

/**
 * Consistency: `100 * (1 - min(1, σ/μ))` over correct characters per second,
 * bucketed by 1 s of active offset (`floor(activeOffsetMs / 1000)`). Returns
 * `null` when there are fewer than two non-empty buckets or `μ = 0`.
 */
export function computeConsistency(snapshot: EngineSnapshot): number | null {
  const buckets = new Map<number, number>();
  for (const ev of snapshot.correctEvents) {
    const b = Math.floor(ev.activeOffsetMs / 1000);
    buckets.set(b, (buckets.get(b) ?? 0) + 1);
  }
  const values = Array.from(buckets.values());
  if (values.length < 2) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (mean === 0) return null;
  const sd = populationStddev(values);
  return Math.max(0, 100 * (1 - Math.min(1, sd / mean)));
}

const WORD_RE = /[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ]+/g;

/**
 * Build the per-key / per-bigram / per-word stats delta of a session.
 *
 * - `perKey`: one counter per `attempt.expectedKeyId`; a transposition
 *   contributes two error attempts (one per position) and increments the
 *   `transpositions` counter on both.
 * - `perBigram`: the bigram `target[at-1]+target[at]` of every attempt gets
 *   `attempts++` and `correct`/`errors` by outcome. Additionally, each
 *   transposition error adds the expected pair bigram once with
 *   `attempts++`, `errors++`, `transpositions++` (so a transposition is only
 *   counted as a *transposition* on the expected pair bigram).
 * - `perWord`: tokens of `[A-Za-z0-9…]`; a word is "touched" when any of its
 *   cells has a non-`untouched`/`current`/`pending` status, any attempt falls
 *   in its range, or the session completed. Each touched word contributes one
 *   attempt; `correct`/`errors` are binary (had error?), `transpositions` is
 *   the real count.
 */
export function buildStatsDelta(snapshot: EngineSnapshot): StatsDelta {
  const perKey: Record<string, StatCounter> = {};
  const perBigram: Record<string, StatCounter> = {};
  const perWord: Record<string, StatCounter> = {};

  const target = Array.from(snapshot.target);

  for (const attempt of snapshot.attempts) {
    const kc = getCounter(perKey, attempt.expectedKeyId);
    kc.attempts += 1;
    if (attempt.outcome === 'correct') {
      kc.correct += 1;
    } else if (attempt.outcome === 'transposition') {
      kc.errors += 1;
      kc.transpositions = (kc.transpositions ?? 0) + 1;
    } else {
      kc.errors += 1;
    }

    if (attempt.at > 0) {
      const left = target[attempt.at - 1];
      const right = target[attempt.at];
      if (left !== undefined && right !== undefined) {
        const bigram = left + right;
        const bc = getCounter(perBigram, bigram);
        bc.attempts += 1;
        if (attempt.outcome === 'correct') bc.correct += 1;
        else bc.errors += 1;
      }
    }
  }

  for (const error of snapshot.errors) {
    if (error.pair) {
      const bc = getCounter(perBigram, error.pair.expected);
      bc.attempts += 1;
      bc.errors += 1;
      bc.transpositions = (bc.transpositions ?? 0) + 1;
    }
  }

  // ── words ────────────────────────────────────────────────────────────────
  const words: { text: string; start: number; end: number }[] = [];
  WORD_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = WORD_RE.exec(snapshot.target)) !== null) {
    words.push({ text: m[0], start: m.index, end: m.index + m[0].length });
  }

  const attemptPositions = new Set(snapshot.attempts.map((a) => a.at));

  for (const word of words) {
    const hasTouchedCell = snapshot.cells
      .slice(word.start, word.end)
      .some((c) => c.status !== 'untouched' && c.status !== 'current' && c.status !== 'pending');
    const hasAttempt = snapshot.attempts.some((a) => a.at >= word.start && a.at < word.end);
    if (!snapshot.completed && !hasTouchedCell && !hasAttempt) continue;

    const errorsInRange = snapshot.errors.filter((e) => e.at >= word.start && e.at < word.end);
    const transpositions = errorsInRange.filter((e) => e.errorKind === 'transposition').length;
    const hadError = errorsInRange.length > 0;

    const wc = getCounter(perWord, word.text);
    wc.attempts += 1;
    wc.correct += hadError ? 0 : 1;
    wc.errors += hadError ? 1 : 0;
    wc.transpositions = (wc.transpositions ?? 0) + transpositions;
  }

  return {
    perKey,
    perBigram,
    perWord,
    dailyChars: snapshot.cells.filter((c) => c.status === 'correct' || c.status === 'corrected')
      .length,
    activeMs: snapshot.activeMs,
  };
}

export function emptyStatsDelta(): StatsDelta {
  return {
    perKey: {},
    perBigram: {},
    perWord: {},
    dailyChars: 0,
    activeMs: 0,
  };
}
