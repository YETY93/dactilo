import { describe, it, expect } from 'vitest';
import { classifyMismatch, normalizeText } from './normalizer';

describe('normalizeText', () => {
  it('normalizes composed/decomposed forms to NFC', () => {
    expect(normalizeText('cafe\u0301')).toBe('café');
    expect(normalizeText('n\u0303')).toBe('ñ');
  });

  it('leaves ASCII untouched', () => {
    expect(normalizeText('hola')).toBe('hola');
  });
});

describe('classifyMismatch', () => {
  it('diacritic: é vs e, ñ vs n, ü vs u', () => {
    expect(classifyMismatch('é', 'e')).toBe('diacritic');
    expect(classifyMismatch('ñ', 'n')).toBe('diacritic');
    expect(classifyMismatch('ü', 'u')).toBe('diacritic');
    expect(classifyMismatch('e', 'é')).toBe('diacritic');
  });

  it('case: A vs a', () => {
    expect(classifyMismatch('A', 'a')).toBe('case');
    expect(classifyMismatch('a', 'A')).toBe('case');
  });

  it('space: one whitespace and the other not', () => {
    expect(classifyMismatch(' ', '.')).toBe('space');
    expect(classifyMismatch('a', ' ')).toBe('space');
    expect(classifyMismatch('\t', 'a')).toBe('space');
  });

  it('substitution: unrelated characters', () => {
    expect(classifyMismatch('a', 'b')).toBe('substitution');
    expect(classifyMismatch('s', 'x')).toBe('substitution');
  });
});
