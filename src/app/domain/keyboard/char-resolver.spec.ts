import { describe, it, expect } from 'vitest';
import { expectedKeyIdForChar, resolveChar } from './char-resolver';
import { ALT_CODES, ANSI_US_96_LAYOUT, FINGERS, FINGER_BY_CODE } from './layout-data';
import type { FingerId } from '../model/contracts';

describe('resolveChar — letters', () => {
  it('lowercase letter → KeyX, no shift', () => {
    const r = resolveChar('f');
    expect(r.keyCode).toBe('KeyF');
    expect(r.expectedKeyId).toBe('KeyF');
    expect(r.shift).toBe(false);
    expect(r.fingerIds).toContain('index-left');
    expect(r.physicalCodes).toEqual(['KeyF']);
    expect(r.isDirect).toBe(true);
  });

  it('uppercase letter → KeyX, shift, opposite-hand shift finger', () => {
    const r = resolveChar('F');
    expect(r.keyCode).toBe('KeyF');
    expect(r.shift).toBe(true);
    expect(r.fingerIds).toContain('index-left');
    expect(r.fingerIds).toContain('pinky-right'); // ShiftRight (left hand key)
  });

  it('right-hand uppercase uses ShiftLeft', () => {
    const r = resolveChar('J');
    expect(r.fingerIds).toContain('index-right');
    expect(r.fingerIds).toContain('pinky-left');
  });
});

describe('resolveChar — digits and symbols', () => {
  it('digits → DigitN', () => {
    expect(resolveChar('7').keyCode).toBe('Digit7');
    expect(resolveChar('0').keyCode).toBe('Digit0');
  });

  it('space → Space with thumb', () => {
    const r = resolveChar(' ');
    expect(r.keyCode).toBe('Space');
    expect(r.expectedKeyId).toBe('Space');
    expect(r.shift).toBe(false);
    expect(r.fingerIds).toContain('thumb');
  });

  it('shift symbols map to base key + shift', () => {
    expect(resolveChar(':').keyCode).toBe('Semicolon');
    expect(resolveChar(':').shift).toBe(true);
    expect(resolveChar('_').keyCode).toBe('Minus');
    expect(resolveChar('_').shift).toBe(true);
    expect(resolveChar('+').keyCode).toBe('Equal');
    expect(resolveChar('?').keyCode).toBe('Slash');
    expect(resolveChar('"').keyCode).toBe('Quote');
    expect(resolveChar('~').keyCode).toBe('Backquote');
    expect(resolveChar('{').keyCode).toBe('BracketLeft');
  });

  it('unshifted symbols', () => {
    expect(resolveChar(';').keyCode).toBe('Semicolon');
    expect(resolveChar(';').shift).toBe(false);
    expect(resolveChar('-').keyCode).toBe('Minus');
    expect(resolveChar('.').keyCode).toBe('Period');
    expect(resolveChar('/').keyCode).toBe('Slash');
  });
});

describe('resolveChar — Alt codes', () => {
  it('ñ has Alt+164 and Numpad physical codes', () => {
    const r = resolveChar('ñ');
    expect(r.isDirect).toBe(false);
    expect(r.keyCode).toBeNull();
    expect(r.expectedKeyId).toBe('char:ñ');
    expect(r.altCode).toBe(164);
    expect(r.altCodeDigits).toBe('164');
    expect(r.physicalCodes).toEqual(['AltLeft', 'Numpad1', 'Numpad6', 'Numpad4']);
    expect(r.fingerIds).toContain('thumb-left');
  });

  it('á has Alt+160', () => {
    expect(resolveChar('á').altCode).toBe(160);
    expect(resolveChar('Á').altCode).toBe(181);
  });

  it('unmapped accented char → isDirect false, empty physicalCodes', () => {
    const r = resolveChar('ê');
    expect(r.isDirect).toBe(false);
    expect(r.keyCode).toBeNull();
    expect(r.expectedKeyId).toBe('char:ê');
    expect(r.physicalCodes).toEqual([]);
    expect(r.fingerIds).toEqual([]);
  });

  it('emoji / multi-codepoint → isDirect false', () => {
    const r = resolveChar('😀');
    expect(r.isDirect).toBe(false);
    expect(r.physicalCodes).toEqual([]);
  });
});

describe('expectedKeyIdForChar', () => {
  it('returns stable keys', () => {
    expect(expectedKeyIdForChar('f')).toBe('KeyF');
    expect(expectedKeyIdForChar(' ')).toBe('Space');
    expect(expectedKeyIdForChar('ñ')).toBe('char:ñ');
  });
});

describe('layout-data — FINGERS', () => {
  it('has all finger ids with labels', () => {
    const ids: FingerId[] = [
      'pinky-left',
      'ring-left',
      'middle-left',
      'index-left',
      'thumb-left',
      'thumb-right',
      'thumb',
      'index-right',
      'middle-right',
      'ring-right',
      'pinky-right',
    ];
    for (const id of ids) {
      expect(FINGERS[id].id).toBe(id);
      expect(FINGERS[id].labelEs).toBeTruthy();
      expect(FINGERS[id].labelEn).toBeTruthy();
      expect(FINGERS[id].colorToken).toBeTruthy();
    }
    expect(FINGERS['thumb'].hand).toBe('both');
    expect(FINGERS['thumb-left'].labelEs).toBe('Pulgar izquierdo');
    expect(FINGERS['thumb-right'].labelEs).toBe('Pulgar derecho');
  });
});

describe('layout-data — layout', () => {
  const codes = new Set(ANSI_US_96_LAYOUT.keys.map((k) => k.code));

  it('contains all main-zone keys', () => {
    const required = [
      'Backquote',
      'Digit1',
      'Digit2',
      'Digit3',
      'Digit4',
      'Digit5',
      'Digit6',
      'Digit7',
      'Digit8',
      'Digit9',
      'Digit0',
      'Minus',
      'Equal',
      'Backspace',
      'Tab',
      'KeyQ',
      'KeyW',
      'KeyE',
      'KeyR',
      'KeyT',
      'KeyY',
      'KeyU',
      'KeyI',
      'KeyO',
      'KeyP',
      'BracketLeft',
      'BracketRight',
      'Backslash',
      'CapsLock',
      'KeyA',
      'KeyS',
      'KeyD',
      'KeyF',
      'KeyG',
      'KeyH',
      'KeyJ',
      'KeyK',
      'KeyL',
      'Semicolon',
      'Quote',
      'Enter',
      'ShiftLeft',
      'KeyZ',
      'KeyX',
      'KeyC',
      'KeyV',
      'KeyB',
      'KeyN',
      'KeyM',
      'Comma',
      'Period',
      'Slash',
      'ShiftRight',
      'ControlLeft',
      'MetaLeft',
      'AltLeft',
      'Space',
      'AltRight',
      'Fn',
      'ContextMenu',
      'ControlRight',
    ];
    for (const c of required) expect(codes.has(c)).toBe(true);
  });

  it('contains fn, nav, arrows and numpad keys', () => {
    for (const c of [
      'Escape',
      'F1',
      'F12',
      'Delete',
      'Insert',
      'Home',
      'End',
      'PageUp',
      'PageDown',
      'ArrowUp',
      'ArrowLeft',
      'ArrowDown',
      'ArrowRight',
      'NumLock',
      'NumpadDivide',
      'NumpadMultiply',
      'NumpadSubtract',
      'Numpad7',
      'Numpad8',
      'Numpad9',
      'NumpadAdd',
      'Numpad4',
      'Numpad5',
      'Numpad6',
      'Numpad1',
      'Numpad2',
      'Numpad3',
      'NumpadEnter',
      'Numpad0',
      'NumpadDecimal',
    ]) {
      expect(codes.has(c)).toBe(true);
    }
  });

  it('F and J are home keys, others are not', () => {
    const byCode = new Map(ANSI_US_96_LAYOUT.keys.map((k) => [k.code, k]));
    expect(byCode.get('KeyF')?.isHomeKey).toBe(true);
    expect(byCode.get('KeyJ')?.isHomeKey).toBe(true);
    expect(byCode.get('KeyA')?.isHomeKey).toBeFalsy();
  });

  it('modifiers are flagged', () => {
    const byCode = new Map(ANSI_US_96_LAYOUT.keys.map((k) => [k.code, k]));
    for (const c of [
      'ShiftLeft',
      'ShiftRight',
      'ControlLeft',
      'ControlRight',
      'AltLeft',
      'AltRight',
      'MetaLeft',
    ]) {
      expect(byCode.get(c)?.isModifier).toBe(true);
    }
  });

  it('Space is thumb/both', () => {
    const byCode = new Map(ANSI_US_96_LAYOUT.keys.map((k) => [k.code, k]));
    expect(byCode.get('Space')?.fingerId).toBe('thumb');
    expect(byCode.get('Space')?.hand).toBe('both');
  });

  it('numpad fingers follow the right-hand map', () => {
    const byCode = new Map(ANSI_US_96_LAYOUT.keys.map((k) => [k.code, k]));
    expect(byCode.get('Numpad7')?.fingerId).toBe('index-right');
    expect(byCode.get('Numpad5')?.fingerId).toBe('middle-right');
    expect(byCode.get('Numpad9')?.fingerId).toBe('ring-right');
    expect(byCode.get('NumpadDivide')?.fingerId).toBe('pinky-right');
    expect(byCode.get('NumpadEnter')?.fingerId).toBe('pinky-right');
    expect(byCode.get('Numpad0')?.fingerId).toBe('index-right');
    expect(byCode.get('NumpadDecimal')?.fingerId).toBe('index-right');
  });

  it('main-zone keys do not overlap', () => {
    const mains = ANSI_US_96_LAYOUT.keys.filter((k) => k.zone === 'main');
    for (let i = 0; i < mains.length; i++) {
      for (let j = i + 1; j < mains.length; j++) {
        const a = mains[i]!;
        const b = mains[j]!;
        const overlapX = a.x < b.x + b.w && b.x < a.x + a.w;
        const overlapY = a.y < b.y + b.h && b.y < a.y + a.h;
        expect(overlapX && overlapY).toBe(false);
      }
    }
  });

  it('FINGER_BY_CODE is consistent with the layout', () => {
    expect(FINGER_BY_CODE['KeyF']).toBe('index-left');
    expect(FINGER_BY_CODE['Space']).toBe('thumb');
  });
});

describe('layout-data — ALT_CODES', () => {
  it('has the SPEC §6.4 table', () => {
    expect(ALT_CODES['ñ']).toBe(164);
    expect(ALT_CODES['Ñ']).toBe(165);
    expect(ALT_CODES['á']).toBe(160);
    expect(ALT_CODES['¿']).toBe(168);
    expect(ALT_CODES['¡']).toBe(173);
    expect(ALT_CODES['ü']).toBe(129);
  });
});
