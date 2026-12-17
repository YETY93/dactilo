/**
 * Physical layout data for the ANSI US 96% (1800) compact keyboard.
 *
 * Pure data, no DOM / Angular / I/O. Geometry units are SVG units (u) and are
 * used directly as the keyboard diagram `viewBox`.
 *
 * The logical layer (`resolveChar` / `expectedKeyIdForChar`) lives in
 * `char-resolver.ts`; this module only describes the physical keys, their
 * geometry and the blind-typing finger assignment (SPEC §6.3).
 */

import type { FingerId, FingerInfo, Hand, LayoutKey, LayoutProfile } from '../model/contracts';

// ── Fingers ───────────────────────────────────────────────────────────────────

const finger = (
  id: FingerId,
  hand: Hand,
  labelEs: string,
  labelEn: string,
  colorToken: string,
): FingerInfo => ({ id, hand, labelEs, labelEn, colorToken });

export const FINGERS: Record<FingerId, FingerInfo> = {
  'pinky-left': finger(
    'pinky-left',
    'left',
    'Meñique izquierdo',
    'Left pinky',
    'finger-pinky-left',
  ),
  'ring-left': finger('ring-left', 'left', 'Anular izquierdo', 'Left ring', 'finger-ring-left'),
  'middle-left': finger(
    'middle-left',
    'left',
    'Medio izquierdo',
    'Left middle',
    'finger-middle-left',
  ),
  'index-left': finger('index-left', 'left', 'Índice izquierdo', 'Left index', 'finger-index-left'),
  'thumb-left': finger('thumb-left', 'left', 'Pulgar izquierdo', 'Left thumb', 'finger-thumb-left'),
  'thumb-right': finger(
    'thumb-right',
    'right',
    'Pulgar derecho',
    'Right thumb',
    'finger-thumb-right',
  ),
  thumb: finger('thumb', 'both', 'Pulgar', 'Thumb', 'finger-thumb'),
  'index-right': finger(
    'index-right',
    'right',
    'Índice derecho',
    'Right index',
    'finger-index-right',
  ),
  'middle-right': finger(
    'middle-right',
    'right',
    'Medio derecho',
    'Right middle',
    'finger-middle-right',
  ),
  'ring-right': finger('ring-right', 'right', 'Anular derecho', 'Right ring', 'finger-ring-right'),
  'pinky-right': finger(
    'pinky-right',
    'right',
    'Meñique derecho',
    'Right pinky',
    'finger-pinky-right',
  ),
};

// ── Key builder ───────────────────────────────────────────────────────────────

interface KeyOpts {
  shiftLegend?: string;
  fingerId?: FingerId;
  hand?: Hand;
  isHomeKey?: boolean;
  isModifier?: boolean;
}

const key = (
  code: string,
  legend: string,
  x: number,
  y: number,
  w: number,
  h: number,
  zone: LayoutKey['zone'],
  opts: KeyOpts = {},
): LayoutKey => {
  const k: LayoutKey = { code, legend, x, y, w, h, zone };
  if (opts.shiftLegend !== undefined) k.shiftLegend = opts.shiftLegend;
  if (opts.fingerId !== undefined) k.fingerId = opts.fingerId;
  if (opts.hand !== undefined) k.hand = opts.hand;
  if (opts.isHomeKey) k.isHomeKey = true;
  if (opts.isModifier) k.isModifier = true;
  return k;
};

// ── Layout ────────────────────────────────────────────────────────────────────

const keys: LayoutKey[] = [];

// ---- fn row (y = 0) ----
keys.push(key('Escape', 'Esc', 0, 0, 1, 1, 'fn'));
keys.push(key('F1', 'F1', 1, 0, 1, 1, 'fn'));
keys.push(key('F2', 'F2', 2, 0, 1, 1, 'fn'));
keys.push(key('F3', 'F3', 3, 0, 1, 1, 'fn'));
keys.push(key('F4', 'F4', 4, 0, 1, 1, 'fn'));
keys.push(key('F5', 'F5', 5.25, 0, 1, 1, 'fn'));
keys.push(key('F6', 'F6', 6.25, 0, 1, 1, 'fn'));
keys.push(key('F7', 'F7', 7.25, 0, 1, 1, 'fn'));
keys.push(key('F8', 'F8', 8.25, 0, 1, 1, 'fn'));
keys.push(key('F9', 'F9', 9.5, 0, 1, 1, 'fn'));
keys.push(key('F10', 'F10', 10.5, 0, 1, 1, 'fn'));
keys.push(key('F11', 'F11', 11.5, 0, 1, 1, 'fn'));
keys.push(key('F12', 'F12', 12.5, 0, 1, 1, 'fn'));
keys.push(key('Delete', 'Del', 15.5, 0, 1, 1, 'fn'));

// ---- number row (y = 1.25) ----
keys.push(
  key('Backquote', '`', 0, 1.25, 1, 1, 'main', {
    shiftLegend: '~',
    fingerId: 'pinky-left',
    hand: 'left',
  }),
);
keys.push(
  key('Digit1', '1', 1, 1.25, 1, 1, 'main', {
    shiftLegend: '!',
    fingerId: 'pinky-left',
    hand: 'left',
  }),
);
keys.push(
  key('Digit2', '2', 2, 1.25, 1, 1, 'main', {
    shiftLegend: '@',
    fingerId: 'ring-left',
    hand: 'left',
  }),
);
keys.push(
  key('Digit3', '3', 3, 1.25, 1, 1, 'main', {
    shiftLegend: '#',
    fingerId: 'middle-left',
    hand: 'left',
  }),
);
keys.push(
  key('Digit4', '4', 4, 1.25, 1, 1, 'main', {
    shiftLegend: '$',
    fingerId: 'index-left',
    hand: 'left',
  }),
);
keys.push(
  key('Digit5', '5', 5, 1.25, 1, 1, 'main', {
    shiftLegend: '%',
    fingerId: 'index-left',
    hand: 'left',
  }),
);
keys.push(
  key('Digit6', '6', 6, 1.25, 1, 1, 'main', {
    shiftLegend: '^',
    fingerId: 'index-right',
    hand: 'right',
  }),
);
keys.push(
  key('Digit7', '7', 7, 1.25, 1, 1, 'main', {
    shiftLegend: '&',
    fingerId: 'index-right',
    hand: 'right',
  }),
);
keys.push(
  key('Digit8', '8', 8, 1.25, 1, 1, 'main', {
    shiftLegend: '*',
    fingerId: 'middle-right',
    hand: 'right',
  }),
);
keys.push(
  key('Digit9', '9', 9, 1.25, 1, 1, 'main', {
    shiftLegend: '(',
    fingerId: 'ring-right',
    hand: 'right',
  }),
);
keys.push(
  key('Digit0', '0', 10, 1.25, 1, 1, 'main', {
    shiftLegend: ')',
    fingerId: 'pinky-right',
    hand: 'right',
  }),
);
keys.push(
  key('Minus', '-', 11, 1.25, 1, 1, 'main', {
    shiftLegend: '_',
    fingerId: 'pinky-right',
    hand: 'right',
  }),
);
keys.push(
  key('Equal', '=', 12, 1.25, 1, 1, 'main', {
    shiftLegend: '+',
    fingerId: 'pinky-right',
    hand: 'right',
  }),
);
keys.push(
  key('Backspace', '⌫', 13, 1.25, 2, 1, 'main', { fingerId: 'pinky-right', hand: 'right' }),
);

// ---- top row (y = 2.25) ----
keys.push(key('Tab', 'Tab', 0, 2.25, 1.5, 1, 'main', { fingerId: 'pinky-left', hand: 'left' }));
keys.push(
  key('KeyQ', 'q', 1.5, 2.25, 1, 1, 'main', {
    shiftLegend: 'Q',
    fingerId: 'pinky-left',
    hand: 'left',
  }),
);
keys.push(
  key('KeyW', 'w', 2.5, 2.25, 1, 1, 'main', {
    shiftLegend: 'W',
    fingerId: 'ring-left',
    hand: 'left',
  }),
);
keys.push(
  key('KeyE', 'e', 3.5, 2.25, 1, 1, 'main', {
    shiftLegend: 'E',
    fingerId: 'middle-left',
    hand: 'left',
  }),
);
keys.push(
  key('KeyR', 'r', 4.5, 2.25, 1, 1, 'main', {
    shiftLegend: 'R',
    fingerId: 'index-left',
    hand: 'left',
  }),
);
keys.push(
  key('KeyT', 't', 5.5, 2.25, 1, 1, 'main', {
    shiftLegend: 'T',
    fingerId: 'index-left',
    hand: 'left',
  }),
);
keys.push(
  key('KeyY', 'y', 6.5, 2.25, 1, 1, 'main', {
    shiftLegend: 'Y',
    fingerId: 'index-right',
    hand: 'right',
  }),
);
keys.push(
  key('KeyU', 'u', 7.5, 2.25, 1, 1, 'main', {
    shiftLegend: 'U',
    fingerId: 'index-right',
    hand: 'right',
  }),
);
keys.push(
  key('KeyI', 'i', 8.5, 2.25, 1, 1, 'main', {
    shiftLegend: 'I',
    fingerId: 'middle-right',
    hand: 'right',
  }),
);
keys.push(
  key('KeyO', 'o', 9.5, 2.25, 1, 1, 'main', {
    shiftLegend: 'O',
    fingerId: 'ring-right',
    hand: 'right',
  }),
);
keys.push(
  key('KeyP', 'p', 10.5, 2.25, 1, 1, 'main', {
    shiftLegend: 'P',
    fingerId: 'pinky-right',
    hand: 'right',
  }),
);
keys.push(
  key('BracketLeft', '[', 11.5, 2.25, 1, 1, 'main', {
    shiftLegend: '{',
    fingerId: 'pinky-right',
    hand: 'right',
  }),
);
keys.push(
  key('BracketRight', ']', 12.5, 2.25, 1, 1, 'main', {
    shiftLegend: '}',
    fingerId: 'pinky-right',
    hand: 'right',
  }),
);
keys.push(
  key('Backslash', '\\', 13.5, 2.25, 1.5, 1, 'main', {
    shiftLegend: '|',
    fingerId: 'pinky-right',
    hand: 'right',
  }),
);

// ---- home row (y = 3.25) ----
keys.push(
  key('CapsLock', 'Caps', 0, 3.25, 1.75, 1, 'main', { fingerId: 'pinky-left', hand: 'left' }),
);
keys.push(
  key('KeyA', 'a', 1.75, 3.25, 1, 1, 'main', {
    shiftLegend: 'A',
    fingerId: 'pinky-left',
    hand: 'left',
  }),
);
keys.push(
  key('KeyS', 's', 2.75, 3.25, 1, 1, 'main', {
    shiftLegend: 'S',
    fingerId: 'ring-left',
    hand: 'left',
  }),
);
keys.push(
  key('KeyD', 'd', 3.75, 3.25, 1, 1, 'main', {
    shiftLegend: 'D',
    fingerId: 'middle-left',
    hand: 'left',
  }),
);
keys.push(
  key('KeyF', 'f', 4.75, 3.25, 1, 1, 'main', {
    shiftLegend: 'F',
    fingerId: 'index-left',
    hand: 'left',
    isHomeKey: true,
  }),
);
keys.push(
  key('KeyG', 'g', 5.75, 3.25, 1, 1, 'main', {
    shiftLegend: 'G',
    fingerId: 'index-left',
    hand: 'left',
  }),
);
keys.push(
  key('KeyH', 'h', 6.75, 3.25, 1, 1, 'main', {
    shiftLegend: 'H',
    fingerId: 'index-right',
    hand: 'right',
  }),
);
keys.push(
  key('KeyJ', 'j', 7.75, 3.25, 1, 1, 'main', {
    shiftLegend: 'J',
    fingerId: 'index-right',
    hand: 'right',
    isHomeKey: true,
  }),
);
keys.push(
  key('KeyK', 'k', 8.75, 3.25, 1, 1, 'main', {
    shiftLegend: 'K',
    fingerId: 'middle-right',
    hand: 'right',
  }),
);
keys.push(
  key('KeyL', 'l', 9.75, 3.25, 1, 1, 'main', {
    shiftLegend: 'L',
    fingerId: 'ring-right',
    hand: 'right',
  }),
);
keys.push(
  key('Semicolon', ';', 10.75, 3.25, 1, 1, 'main', {
    shiftLegend: ':',
    fingerId: 'pinky-right',
    hand: 'right',
  }),
);
keys.push(
  key('Quote', "'", 11.75, 3.25, 1, 1, 'main', {
    shiftLegend: '"',
    fingerId: 'pinky-right',
    hand: 'right',
  }),
);
keys.push(
  key('Enter', 'Enter', 12.75, 3.25, 2.25, 1, 'main', { fingerId: 'pinky-right', hand: 'right' }),
);

// ---- bottom row (y = 4.25) ----
keys.push(
  key('ShiftLeft', 'Shift', 0, 4.25, 2.25, 1, 'main', {
    fingerId: 'pinky-left',
    hand: 'left',
    isModifier: true,
  }),
);
keys.push(
  key('KeyZ', 'z', 2.25, 4.25, 1, 1, 'main', {
    shiftLegend: 'Z',
    fingerId: 'pinky-left',
    hand: 'left',
  }),
);
keys.push(
  key('KeyX', 'x', 3.25, 4.25, 1, 1, 'main', {
    shiftLegend: 'X',
    fingerId: 'ring-left',
    hand: 'left',
  }),
);
keys.push(
  key('KeyC', 'c', 4.25, 4.25, 1, 1, 'main', {
    shiftLegend: 'C',
    fingerId: 'middle-left',
    hand: 'left',
  }),
);
keys.push(
  key('KeyV', 'v', 5.25, 4.25, 1, 1, 'main', {
    shiftLegend: 'V',
    fingerId: 'index-left',
    hand: 'left',
  }),
);
keys.push(
  key('KeyB', 'b', 6.25, 4.25, 1, 1, 'main', {
    shiftLegend: 'B',
    fingerId: 'index-left',
    hand: 'left',
  }),
);
keys.push(
  key('KeyN', 'n', 7.25, 4.25, 1, 1, 'main', {
    shiftLegend: 'N',
    fingerId: 'index-right',
    hand: 'right',
  }),
);
keys.push(
  key('KeyM', 'm', 8.25, 4.25, 1, 1, 'main', {
    shiftLegend: 'M',
    fingerId: 'index-right',
    hand: 'right',
  }),
);
keys.push(
  key('Comma', ',', 9.25, 4.25, 1, 1, 'main', {
    shiftLegend: '<',
    fingerId: 'middle-right',
    hand: 'right',
  }),
);
keys.push(
  key('Period', '.', 10.25, 4.25, 1, 1, 'main', {
    shiftLegend: '>',
    fingerId: 'ring-right',
    hand: 'right',
  }),
);
keys.push(
  key('Slash', '/', 11.25, 4.25, 1, 1, 'main', {
    shiftLegend: '?',
    fingerId: 'pinky-right',
    hand: 'right',
  }),
);
keys.push(
  key('ShiftRight', 'Shift', 12.25, 4.25, 2.75, 1, 'main', {
    fingerId: 'pinky-right',
    hand: 'right',
    isModifier: true,
  }),
);

// ---- space row (y = 5.25) ----
keys.push(
  key('ControlLeft', 'Ctrl', 0, 5.25, 1.25, 1, 'main', {
    fingerId: 'pinky-left',
    hand: 'left',
    isModifier: true,
  }),
);
keys.push(
  key('MetaLeft', 'Win', 1.25, 5.25, 1.25, 1, 'main', {
    fingerId: 'pinky-left',
    hand: 'left',
    isModifier: true,
  }),
);
keys.push(
  key('AltLeft', 'Alt', 2.5, 5.25, 1.25, 1, 'main', {
    fingerId: 'thumb-left',
    hand: 'left',
    isModifier: true,
  }),
);
keys.push(key('Space', '', 3.75, 5.25, 6.25, 1, 'main', { fingerId: 'thumb', hand: 'both' }));
keys.push(
  key('AltRight', 'Alt', 10, 5.25, 1.25, 1, 'main', {
    fingerId: 'thumb-right',
    hand: 'right',
    isModifier: true,
  }),
);
keys.push(key('Fn', 'Fn', 11.25, 5.25, 1.25, 1, 'main', {}));
keys.push(key('ContextMenu', 'Menu', 12.5, 5.25, 1.25, 1, 'main', {}));
keys.push(
  key('ControlRight', 'Ctrl', 13.75, 5.25, 1.25, 1, 'main', {
    fingerId: 'pinky-right',
    hand: 'right',
    isModifier: true,
  }),
);

// ---- nav column (x = 15.5) ----
keys.push(key('Insert', 'Ins', 15.5, 1.25, 1, 1, 'nav'));
keys.push(key('Home', 'Home', 15.5, 2.25, 1, 1, 'nav'));
keys.push(key('End', 'End', 15.5, 3.25, 1, 1, 'nav'));
keys.push(key('PageUp', 'PgUp', 15.5, 4.25, 1, 1, 'nav'));
keys.push(key('PageDown', 'PgDn', 15.5, 5.25, 1, 1, 'nav'));

// ---- arrows (staggered block) ----
keys.push(key('ArrowUp', '↑', 15.5, 6.25, 1, 1, 'arrows'));
keys.push(key('ArrowLeft', '←', 14.5, 7.25, 1, 1, 'arrows'));
keys.push(key('ArrowDown', '↓', 15.5, 7.25, 1, 1, 'arrows'));
keys.push(key('ArrowRight', '→', 16.5, 7.25, 1, 1, 'arrows'));

// ---- numpad (x = 17.5) ----
keys.push(key('NumLock', 'Num', 17.5, 1.25, 1, 1, 'numpad'));
keys.push(
  key('NumpadDivide', '/', 18.5, 1.25, 1, 1, 'numpad', { fingerId: 'pinky-right', hand: 'right' }),
);
keys.push(
  key('NumpadMultiply', '*', 19.5, 1.25, 1, 1, 'numpad', {
    fingerId: 'pinky-right',
    hand: 'right',
  }),
);
keys.push(
  key('NumpadSubtract', '-', 20.5, 1.25, 1, 1, 'numpad', {
    fingerId: 'pinky-right',
    hand: 'right',
  }),
);
keys.push(
  key('Numpad7', '7', 17.5, 2.25, 1, 1, 'numpad', { fingerId: 'index-right', hand: 'right' }),
);
keys.push(
  key('Numpad8', '8', 18.5, 2.25, 1, 1, 'numpad', { fingerId: 'middle-right', hand: 'right' }),
);
keys.push(
  key('Numpad9', '9', 19.5, 2.25, 1, 1, 'numpad', { fingerId: 'ring-right', hand: 'right' }),
);
keys.push(
  key('NumpadAdd', '+', 20.5, 2.25, 1, 2, 'numpad', { fingerId: 'pinky-right', hand: 'right' }),
);
keys.push(
  key('Numpad4', '4', 17.5, 3.25, 1, 1, 'numpad', { fingerId: 'index-right', hand: 'right' }),
);
keys.push(
  key('Numpad5', '5', 18.5, 3.25, 1, 1, 'numpad', { fingerId: 'middle-right', hand: 'right' }),
);
keys.push(
  key('Numpad6', '6', 19.5, 3.25, 1, 1, 'numpad', { fingerId: 'ring-right', hand: 'right' }),
);
keys.push(
  key('Numpad1', '1', 17.5, 4.25, 1, 1, 'numpad', { fingerId: 'index-right', hand: 'right' }),
);
keys.push(
  key('Numpad2', '2', 18.5, 4.25, 1, 1, 'numpad', { fingerId: 'middle-right', hand: 'right' }),
);
keys.push(
  key('Numpad3', '3', 19.5, 4.25, 1, 1, 'numpad', { fingerId: 'ring-right', hand: 'right' }),
);
keys.push(
  key('NumpadEnter', 'Enter', 20.5, 4.25, 1, 2, 'numpad', {
    fingerId: 'pinky-right',
    hand: 'right',
  }),
);
keys.push(
  key('Numpad0', '0', 17.5, 5.25, 2, 1, 'numpad', { fingerId: 'index-right', hand: 'right' }),
);
keys.push(
  key('NumpadDecimal', '.', 19.5, 5.25, 1, 1, 'numpad', { fingerId: 'index-right', hand: 'right' }),
);

export const ANSI_US_96_LAYOUT: LayoutProfile = {
  id: 'ansi-us-96',
  name: 'ANSI US 96%',
  units: 'u',
  width: 22,
  height: 8.5,
  keys,
};

// ── Finger lookup by physical code ────────────────────────────────────────────

/**
 * Maps a physical `KeyboardEvent.code` to its blind-typing finger.
 * Built from the layout so the logical resolver stays in sync with the data.
 */
export const FINGER_BY_CODE: Record<string, FingerId> = {};
export const HAND_BY_CODE: Record<string, Hand> = {};

for (const k of keys) {
  if (k.fingerId) FINGER_BY_CODE[k.code] = k.fingerId;
  if (k.hand) HAND_BY_CODE[k.code] = k.hand;
}

// ── Alt codes (SPEC §6.4, Windows US) ─────────────────────────────────────────

/** Alt (numpad) codes for Spanish characters on a US layout. */
export const ALT_CODES: Record<string, number> = {
  á: 160,
  Á: 181,
  é: 130,
  É: 144,
  í: 161,
  Í: 214,
  ó: 162,
  Ó: 224,
  ú: 163,
  Ú: 233,
  ñ: 164,
  Ñ: 165,
  ü: 129,
  Ü: 154,
  '¿': 168,
  '¡': 173,
};

/** Alternative Alt codes with a leading zero (e.g. Alt+0225 for á). */
export const ALT_CODE_ALTERNATIVES: Record<string, number> = {
  á: 225,
  Á: 193,
  é: 233,
  É: 201,
  í: 237,
  Í: 205,
  ó: 243,
  Ó: 211,
  ú: 250,
  Ú: 218,
  ñ: 241,
  Ñ: 209,
  ü: 252,
  Ü: 220,
  '¿': 191,
  '¡': 161,
};
