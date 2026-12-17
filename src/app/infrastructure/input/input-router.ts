import type { DiagnosticKind, ProducedBy } from '../../domain/model/contracts';
import { ALT_CODES } from '../../domain/keyboard/layout-data';

export interface RawKeyInfo {
  code: string;
  key: string;
  repeating: boolean;
  silent: boolean;
  modifiers: { shift: boolean; ctrl: boolean; alt: boolean; meta: boolean };
}

export interface InputRouterCallbacks {
  onChar: (char: string, physicalCodes: string[], producedBy: ProducedBy) => void;
  onBackspace: () => void;
  onRawKey: (info: RawKeyInfo) => void;
  onDiagnostic?: (diagnostic: DiagnosticKind, detail?: string) => void;
}

const ALT_CODE_ALTERNATIVES: Record<number, string> = {
  225: 'á',
  193: 'Á',
  233: 'é',
  201: 'É',
  237: 'í',
  205: 'Í',
  243: 'ó',
  211: 'Ó',
  250: 'ú',
  218: 'Ú',
  241: 'ñ',
  209: 'Ñ',
  252: 'ü',
  220: 'Ü',
  191: '¿',
  161: '¡',
};

function buildAltCodeLookup(): Map<number, string> {
  const map = new Map<number, string>();
  for (const [char, code] of Object.entries(ALT_CODES)) {
    map.set(code, char);
  }
  for (const [code, char] of Object.entries(ALT_CODE_ALTERNATIVES)) {
    map.set(Number(code), char);
  }
  return map;
}

const ALT_LOOKUP = buildAltCodeLookup();

/**
 * Captures DOM keyboard/composition events and emits semantic character intents.
 * Text is evaluated from `input` / `compositionend`; physical identity and timing come from `keydown`.
 */
export class InputRouter {
  private input: HTMLInputElement | null = null;
  private callbacks: InputRouterCallbacks | null = null;
  private composing = false;
  private altDigits = '';
  private altCodes: string[] = [];
  private altFallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private lastKeyCode: string | null = null;
  private lastKeyTs = 0;
  private shiftHeld = false;
  private lastKeyWasDead = false;
  private ignoreNextInput = false;

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    const cb = this.callbacks;
    if (!cb) return;
    const isAltDigit =
      event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      /^(Numpad[0-9]|Digit[0-9])$/.test(event.code);
    const isModifierOnly = [
      'ShiftLeft',
      'ShiftRight',
      'ControlLeft',
      'ControlRight',
      'AltLeft',
      'AltRight',
      'MetaLeft',
      'MetaRight',
      'CapsLock',
    ].includes(event.code);
    cb.onRawKey({
      code: event.code,
      key: event.key,
      repeating: event.repeat,
      silent:
        isAltDigit ||
        event.key === 'Dead' ||
        isModifierOnly ||
        event.repeat ||
        event.ctrlKey ||
        event.metaKey,
      modifiers: {
        shift: event.shiftKey,
        ctrl: event.ctrlKey,
        alt: event.altKey,
        meta: event.metaKey,
      },
    });
    if (event.defaultPrevented) return;
    if (event.repeat) return;

    this.shiftHeld = event.shiftKey;

    if (event.key === 'Dead') {
      this.lastKeyWasDead = true;
      this.lastKeyCode = event.code;
      this.lastKeyTs = performance.now();
      return;
    }

    if (isAltDigit) {
      const digit = event.code.endsWith('0') ? '0' : event.code.slice(-1);
      this.altDigits += digit;
      this.altCodes.push(event.code);
      if (this.altFallbackTimer !== null) {
        clearTimeout(this.altFallbackTimer);
        this.altFallbackTimer = null;
      }
      // Do not prevent default: the OS/browser may deliver the composed character as input text.
      return;
    }

    if (event.ctrlKey || event.metaKey) {
      return;
    }

    if (event.key === 'Backspace') {
      event.preventDefault();
      cb.onBackspace();
      return;
    }

    this.lastKeyCode = event.code;
    this.lastKeyTs = performance.now();
  };

  private readonly handleInput = (event: Event): void => {
    const input = this.input;
    const cb = this.callbacks;
    if (!input || !cb) return;
    if (this.composing || (event as InputEvent).isComposing) return;
    const inputEvent = event as InputEvent;
    const data = inputEvent.data ?? input.value;
    input.value = '';
    if (this.ignoreNextInput) {
      this.ignoreNextInput = false;
      return;
    }
    if (!data) return;
    const codes: string[] =
      this.altCodes.length > 0
        ? ['AltLeft', ...this.altCodes]
        : this.lastKeyCode && performance.now() - this.lastKeyTs < 400
          ? [this.lastKeyCode]
          : [];
    const producedBy: ProducedBy =
      this.altCodes.length > 0 ? 'altcode' : this.shiftHeld ? 'shift' : 'layout';
    this.clearAltCode();
    this.lastKeyWasDead = false;
    this.lastKeyCode = null;
    this.emitChars(data, codes, producedBy);
  };

  private readonly handleCompositionStart = (): void => {
    this.composing = true;
  };

  private readonly handleCompositionEnd = (event: CompositionEvent): void => {
    this.composing = false;
    const input = this.input;
    const cb = this.callbacks;
    if (!input || !cb) return;
    const data = event.data || input.value;
    input.value = '';
    this.ignoreNextInput = true;
    setTimeout(() => {
      this.ignoreNextInput = false;
      if (this.input) this.input.value = '';
    }, 0);
    const producedBy: ProducedBy = this.lastKeyWasDead ? 'deadkey' : 'ime';
    const codes = this.lastKeyCode ? [this.lastKeyCode] : [];
    this.lastKeyWasDead = false;
    this.lastKeyCode = null;
    if (data) this.emitChars(data, codes, producedBy);
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    if (
      (event.key === 'Alt' || event.code === 'AltLeft' || event.code === 'AltRight') &&
      this.altDigits.length > 0
    ) {
      const digits = this.altDigits;
      const codes = [...this.altCodes];
      this.altFallbackTimer = setTimeout(() => {
        // If no input text arrived shortly after releasing Alt, resolve the Alt code ourselves.
        if (this.altDigits !== digits) return;
        this.clearAltCode();
        const code = Number(digits);
        const char = ALT_LOOKUP.get(code);
        if (char) {
          this.callbacks?.onChar(char, ['AltLeft', ...codes], 'altcode');
        } else {
          this.callbacks?.onDiagnostic?.('unknown-altcode', digits);
        }
      }, 70);
    }
  };

  private readonly handleBeforeInput = (event: Event): void => {
    // Some browsers/input methods deliver text only through beforeinput; if input doesn't follow,
    // the input listener handles text. We do not prevent default here to keep composition working.
    const inputEvent = event as InputEvent;
    if (inputEvent.inputType === 'insertFromPaste' || inputEvent.inputType === 'insertFromDrop') {
      event.preventDefault();
      this.callbacks?.onDiagnostic?.('paste-blocked');
    }
  };

  attach(input: HTMLInputElement, callbacks: InputRouterCallbacks): void {
    this.detach();
    this.input = input;
    this.callbacks = callbacks;
    input.value = '';
    input.addEventListener('keydown', this.handleKeyDown);
    input.addEventListener('input', this.handleInput);
    input.addEventListener('beforeinput', this.handleBeforeInput);
    input.addEventListener('compositionstart', this.handleCompositionStart);
    input.addEventListener('compositionend', this.handleCompositionEnd);
    input.addEventListener('keyup', this.handleKeyUp);
  }

  detach(): void {
    const input = this.input;
    if (input) {
      input.removeEventListener('keydown', this.handleKeyDown);
      input.removeEventListener('input', this.handleInput);
      input.removeEventListener('beforeinput', this.handleBeforeInput);
      input.removeEventListener('compositionstart', this.handleCompositionStart);
      input.removeEventListener('compositionend', this.handleCompositionEnd);
      input.removeEventListener('keyup', this.handleKeyUp);
    }
    if (this.altFallbackTimer !== null) clearTimeout(this.altFallbackTimer);
    this.input = null;
    this.callbacks = null;
    this.clearAltCode();
    this.composing = false;
    this.lastKeyWasDead = false;
    this.ignoreNextInput = false;
  }

  private clearAltCode(): void {
    this.altDigits = '';
    this.altCodes = [];
    if (this.altFallbackTimer !== null) {
      clearTimeout(this.altFallbackTimer);
      this.altFallbackTimer = null;
    }
  }

  private emitChars(data: string, codes: string[], producedBy: ProducedBy): void {
    const cb = this.callbacks;
    if (!cb) return;
    for (const char of Array.from(data)) {
      cb.onChar(char, codes, producedBy);
    }
  }
}
