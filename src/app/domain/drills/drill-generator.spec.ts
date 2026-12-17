import { describe, it, expect } from 'vitest';
import {
  COMMON_TRANSPOSITION_PAIRS,
  createSeededRng,
  generateAdaptiveDrill,
} from './drill-generator';

describe('createSeededRng', () => {
  it('is deterministic for the same seed', () => {
    const a = createSeededRng(42);
    const b = createSeededRng(42);
    const seqA = [a(), a(), a(), a()];
    const seqB = [b(), b(), b(), b()];
    expect(seqA).toEqual(seqB);
  });

  it('produces values in [0, 1)', () => {
    const rng = createSeededRng(7);
    for (let i = 0; i < 1000; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('generateAdaptiveDrill', () => {
  it('is deterministic for the same seed and options', () => {
    const items = [
      { text: 'na', kind: 'bigram' as const },
      { text: 'ia', kind: 'bigram' as const },
    ];
    const a = generateAdaptiveDrill({ items, seed: 123, language: 'es' });
    const b = generateAdaptiveDrill({ items, seed: 123, language: 'es' });
    expect(a).toEqual(b);
  });

  it('includes the requested items in the target and result', () => {
    const items = [
      { text: 'na', kind: 'bigram' as const },
      { text: 'pagina', kind: 'word' as const },
    ];
    const r = generateAdaptiveDrill({ items, seed: 5, language: 'es' });
    expect(r.items).toEqual(['na', 'pagina']);
    expect(r.targetText).toContain('pagina');
  });

  it('produces a non-trivial target length', () => {
    const r = generateAdaptiveDrill({
      items: [{ text: 'th', kind: 'bigram' }],
      seed: 9,
      language: 'en',
    });
    expect(r.targetText.length).toBeGreaterThan(100);
  });

  it('falls back to common bigrams when items is empty', () => {
    const r = generateAdaptiveDrill({ items: [], seed: 1, language: 'en' });
    expect(r.items).toEqual(COMMON_TRANSPOSITION_PAIRS);
    expect(r.targetText.length).toBeGreaterThan(0);
  });

  it('generates only representable characters', () => {
    const r = generateAdaptiveDrill({
      items: [
        { text: 'na', kind: 'bigram' },
        { text: 'ue', kind: 'bigram' },
      ],
      seed: 3,
      language: 'es',
    });
    // ASCII + basic Spanish letters (NFC) only.
    expect(r.targetText).toMatch(/^[\u0000-\u024F\u00C0-\u00FF]+$/u);
  });
});
