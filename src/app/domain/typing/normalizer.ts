/**
 * Unicode normalization and error classification helpers.
 *
 * Pure; no DOM / Angular. Classification priority follows SPEC §5.3
 * (rules 4–7), excluding `transposition` which is resolved positionally by the
 * engine.
 */

import type { ErrorKind } from '../model/contracts';

/** Normalize a string to Unicode NFC form. */
export function normalizeText(s: string): string {
  return s.normalize('NFC');
}

const COMBINING_MARK = /\p{M}/gu;

/** Remove combining marks (NFD skeleton without diacritics): `é` → `e`. */
function skeleton(s: string): string {
  return s.normalize('NFD').replace(COMBINING_MARK, '');
}

/** True when the single character is whitespace (space, tab, newline, …). */
function isWhitespaceChar(s: string): boolean {
  return s.length === 1 && /\s/u.test(s);
}

/**
 * Classify a mismatch between an expected and a typed single character.
 *
 * Priority (SPEC §5.3):
 * 1. `diacritic`  — same NFD skeleton without combining marks, different marks
 *                   (`é`/`e`, `ñ`/`n`, `ü`/`u`).
 * 2. `case`       — equal after Unicode simple lowercasing, different (`A`/`a`).
 * 3. `space`      — one is whitespace and the other is not.
 * 4. `substitution` — anything else.
 *
 * `transposition` is intentionally excluded (handled by the engine).
 *
 * `expected` and `got` must each be a single code point (or empty).
 */
export function classifyMismatch(
  expected: string,
  got: string,
): Exclude<ErrorKind, 'transposition'> {
  if (expected === got) return 'substitution'; // caller should have handled CORRECT

  if (skeleton(expected) === skeleton(got)) return 'diacritic';
  if (expected.toLowerCase() === got.toLowerCase()) return 'case';
  if (isWhitespaceChar(expected) !== isWhitespaceChar(got)) return 'space';
  return 'substitution';
}
