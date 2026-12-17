/**
 * Logical (en-US) character resolver.
 *
 * Maps a single input character to the physical key that produces it, the
 * required Shift modifier, the fingers involved and the stable stat key id
 * (`KeyX`, `Space` or `char:ñ`). Pure; no DOM / Angular.
 */

import type { CharResolution, FingerId, Hand } from '../model/contracts';
import { ALT_CODES, FINGER_BY_CODE, HAND_BY_CODE } from './layout-data';

/** Base keys for ASCII digits, keyed by the produced character. */
const DIGIT_CODE: Record<string, string> = (() => {
  const m: Record<string, string> = {};
  for (let d = 0; d <= 9; d++) {
    m[String(d)] = `Digit${d}`;
  }
  return m;
})();

/** Punctuation/symbol → [base code, requiresShift]. */
const SYMBOL_CODE: Record<string, readonly [string, boolean]> = {
  ' ': ['Space', false],
  '-': ['Minus', false],
  _: ['Minus', true],
  '=': ['Equal', false],
  '+': ['Equal', true],
  '[': ['BracketLeft', false],
  '{': ['BracketLeft', true],
  ']': ['BracketRight', false],
  '}': ['BracketRight', true],
  '\\': ['Backslash', false],
  '|': ['Backslash', true],
  ';': ['Semicolon', false],
  ':': ['Semicolon', true],
  "'": ['Quote', false],
  '"': ['Quote', true],
  ',': ['Comma', false],
  '<': ['Comma', true],
  '.': ['Period', false],
  '>': ['Period', true],
  '/': ['Slash', false],
  '?': ['Slash', true],
  '`': ['Backquote', false],
  '~': ['Backquote', true],
};

/**
 * Cross-hand Shift finger: when a key belongs to the left hand, suggest the
 * right pinky (`ShiftRight`); when it belongs to the right hand, the left
 * pinky (`ShiftLeft`). Defaults to the left pinky when unknown.
 */
function shiftFingerFor(hand: Hand | undefined): FingerId {
  return hand === 'left' ? 'pinky-right' : 'pinky-left';
}

/** Finger of a physical key, or `null` if it has none assigned. */
function fingerOf(code: string): FingerId | null {
  const f = FINGER_BY_CODE[code];
  return f ?? null;
}

/** Builds the `AltLeft` + `NumpadX` physical codes for an Alt code number. */
function altPhysicalCodes(code: number): string[] {
  const digits = String(code).split('');
  return ['AltLeft', ...digits.map((d) => `Numpad${d}`)];
}

/**
 * Resolve a single character against the en-US logical layout.
 *
 * - ASCII letter → `KeyX` (+ opposite-hand Shift finger when uppercase).
 * - digit → `DigitN`.
 * - symbol → base key + optional Shift.
 * - Alt-code character (ñ/á/…) → `isDirect:false`, `expectedKeyId:'char:…'`,
 *   `altCode`, `physicalCodes` (`AltLeft` + `Numpad*`), `fingerIds:['thumb-left']`
 *   (the held Alt; the digit fingers are shown separately by the UI).
 * - anything else → `isDirect:false`, empty `physicalCodes`/`fingerIds`.
 */
export function resolveChar(char: string): CharResolution {
  const c = char.normalize('NFC');
  const cps = Array.from(c);
  if (cps.length !== 1) {
    return {
      char: c,
      expectedKeyId: `char:${c}`,
      keyCode: null,
      shift: false,
      fingerIds: [],
      physicalCodes: [],
      isDirect: false,
    };
  }
  const ch = cps[0] as string;

  if (/^[A-Za-z]$/.test(ch)) {
    const code = `Key${ch.toUpperCase()}`;
    const shift = ch !== ch.toLowerCase();
    const baseFinger = fingerOf(code);
    const fingerIds: FingerId[] = baseFinger ? [baseFinger] : [];
    if (shift) fingerIds.push(shiftFingerFor(HAND_BY_CODE[code]));
    return {
      char: ch,
      expectedKeyId: code,
      keyCode: code,
      shift,
      fingerIds,
      physicalCodes: [code],
      isDirect: true,
    };
  }

  const digit = DIGIT_CODE[ch];
  if (digit !== undefined) {
    const baseFinger = fingerOf(digit);
    const fingerIds: FingerId[] = baseFinger ? [baseFinger] : [];
    return {
      char: ch,
      expectedKeyId: digit,
      keyCode: digit,
      shift: false,
      fingerIds,
      physicalCodes: [digit],
      isDirect: true,
    };
  }

  const sym = SYMBOL_CODE[ch];
  if (sym !== undefined) {
    const [code, shift] = sym;
    const baseFinger = fingerOf(code);
    const fingerIds: FingerId[] = baseFinger ? [baseFinger] : [];
    if (shift) fingerIds.push(shiftFingerFor(HAND_BY_CODE[code]));
    return {
      char: ch,
      expectedKeyId: code,
      keyCode: code,
      shift,
      fingerIds,
      physicalCodes: [code],
      isDirect: true,
    };
  }

  const alt = ALT_CODES[ch];
  if (alt !== undefined) {
    return {
      char: ch,
      expectedKeyId: `char:${ch}`,
      keyCode: null,
      shift: false,
      fingerIds: ['thumb-left'],
      altCode: alt,
      altCodeDigits: String(alt),
      physicalCodes: altPhysicalCodes(alt),
      isDirect: false,
    };
  }

  return {
    char: ch,
    expectedKeyId: `char:${ch}`,
    keyCode: null,
    shift: false,
    fingerIds: [],
    physicalCodes: [],
    isDirect: false,
  };
}

/** Stable stat key for a character: `KeyX`, `Space` or `char:ñ`. */
export function expectedKeyIdForChar(char: string): string {
  return resolveChar(char).expectedKeyId;
}
