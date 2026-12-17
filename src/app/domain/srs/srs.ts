/**
 * Simplified spaced-repetition scheduler (SPEC §5.7).
 *
 * Pure; no DOM / Angular.
 */

import type { SrsState } from '../model/contracts';

const MIN_EF = 1.3;
const DAY_MS = 86_400_000;

export function defaultSrs(_now: number | null = null): SrsState {
  return {
    ef: 2.5,
    intervalDays: 0,
    repetitions: 0,
    dueDate: null,
    lastReviewedAt: null,
  };
}

/**
 * Update SRS state after reviewing an item.
 *
 * - no error: `repetitions++`, `intervalDays = rep===1 ? 1 : rep===2 ? 3 :
 *   round(intervalDays * ef)`, `ef = max(1.3, ef + 0.1)`.
 * - error: `repetitions = 0`, `intervalDays = 1`, `ef = max(1.3, ef - 0.2)`.
 * - `lastReviewedAt = now`, `dueDate = now + intervalDays * 86400000`.
 *
 * Returns a new state (does not mutate `state`).
 */
export function updateSrs(state: SrsState, hadError: boolean, now: number): SrsState {
  let repetitions: number;
  let intervalDays: number;
  let ef: number;

  if (hadError) {
    repetitions = 0;
    intervalDays = 1;
    ef = Math.max(MIN_EF, state.ef - 0.2);
  } else {
    repetitions = state.repetitions + 1;
    // intervalDays uses the previous EF (SPEC §5.7 updates EF afterwards).
    intervalDays =
      repetitions === 1 ? 1 : repetitions === 2 ? 3 : Math.round(state.intervalDays * state.ef);
    ef = Math.max(MIN_EF, state.ef + 0.1);
  }

  return {
    ef,
    intervalDays,
    repetitions,
    dueDate: now + intervalDays * DAY_MS,
    lastReviewedAt: now,
  };
}

export function isDue(srs: SrsState, now: number): boolean {
  return srs.dueDate !== null && srs.dueDate <= now;
}

export interface AdaptiveStat {
  attempts: number;
  errors: number;
  transpositions?: number;
  srs: SrsState;
}

/**
 * Priority score for adaptive drill selection (SPEC §5.7):
 * `errorRate * log(attempts + 2) * (1 + (transpositions ? 1 : 0))`.
 * Returns `-Infinity` for items with no attempts or that are not due yet.
 */
export function adaptiveScore(stat: AdaptiveStat, now: number): number {
  if (stat.attempts <= 0) return -Infinity;
  if (!isDue(stat.srs, now)) return -Infinity;
  const errorRate = stat.errors / stat.attempts;
  const transpositionWeight = stat.transpositions ? 1 : 0;
  return errorRate * Math.log(stat.attempts + 2) * (1 + transpositionWeight);
}
