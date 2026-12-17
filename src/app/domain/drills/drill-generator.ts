/**
 * Deterministic adaptive drill generator (SPEC §5.7 / FR-04.7).
 *
 * Pure; no DOM / Angular. Uses a seeded PRNG (mulberry32) — no `Math.random`.
 * Generated targets are ASCII + basic Spanish letters (representable in the
 * en-US layout via Alt codes).
 */

export type DrillItemKind = 'bigram' | 'word' | 'char';

export interface DrillItem {
  text: string;
  kind: DrillItemKind;
}

export interface GenerateAdaptiveDrillOptions {
  items: DrillItem[];
  seed?: number;
  maxWords?: number;
  language?: 'en' | 'es';
}

export interface AdaptiveDrillResult {
  title: string;
  targetText: string;
  items: string[];
}

/** Common transposition pairs (fallback when no items are provided). */
export const COMMON_TRANSPOSITION_PAIRS: string[] = ['th', 'he', 'in', 'er', 'na', 'ia', 'ue'];

const ENGLISH_WORDS: string[] = [
  'the',
  'that',
  'with',
  'form',
  'from',
  'architecture',
  'contract',
  'adapter',
  'boundary',
  'transaction',
  'interface',
  'service',
  'design',
  'pattern',
  'domain',
  'model',
  'entity',
  'repository',
  'function',
  'module',
  'system',
  'worker',
  'renderer',
  'motherboard',
  'another',
  'weather',
  'whether',
  'together',
  'browser',
  'further',
  'query',
  'router',
  'session',
  'stream',
  'network',
  'error',
  'answer',
  'input',
  'port',
  'event',
  'store',
  'layer',
  'value',
  'mapper',
  'valid',
  'engine',
  'logic',
];

const SPANISH_WORDS: string[] = [
  'pagina',
  'ventana',
  'familia',
  'gracias',
  'diario',
  'ciudad',
  'historia',
  'nuevo',
  'juego',
  'escuela',
  'mañana',
  'niño',
  'año',
  'españa',
  'señal',
  'diseño',
  'código',
  'puente',
  'cuento',
  'guerra',
  'tierra',
  'viernes',
  'nacional',
  'diálogo',
  'página',
  'enero',
  'navidad',
  'caballo',
  'camino',
  'corazón',
  'calle',
  'mesa',
  'puerta',
  'libro',
  'cielo',
];

/** Mulberry32 PRNG: deterministic sequence of [0, 1) from a numeric seed. */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return function next(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)] as T;
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i] as T;
    out[i] = out[j] as T;
    out[j] = tmp;
  }
  return out;
}

function wordBankFor(language: 'en' | 'es'): string[] {
  return language === 'es' ? SPANISH_WORDS : ENGLISH_WORDS;
}

/**
 * Generate a deterministic adaptive drill target (30–90 s of typing) from a
 * set of bigram/word/char items. Ensures each item appears in at least one
 * word, then fills with words containing the items until a target length is
 * reached. Falls back to common transposition pairs when `items` is empty.
 */
export function generateAdaptiveDrill(options: GenerateAdaptiveDrillOptions): AdaptiveDrillResult {
  const rng = createSeededRng(options.seed ?? 12_345);
  const language = options.language ?? 'en';
  const maxWords = options.maxWords ?? 45;

  const items: DrillItem[] =
    options.items.length > 0
      ? options.items.slice()
      : COMMON_TRANSPOSITION_PAIRS.map((text) => ({ text, kind: 'bigram' }));

  const bank = wordBankFor(language);
  const chosen: string[] = [];

  // Ensure each item appears in at least one word.
  for (const item of items) {
    const candidates = bank.filter((w) => w.includes(item.text));
    if (candidates.length > 0) {
      chosen.push(pick(candidates, rng));
    } else if (item.text.length > 0) {
      chosen.push(item.text); // e.g. an isolated char with no bank word
    }
  }

  // Fill until the target reaches ~30–90 s (≈220–320 chars at 3–4 cps).
  let total = chosen.join(' ').length;
  const targetMin = 220;
  let guard = 0;
  while (total < targetMin && chosen.length < maxWords && guard < 500) {
    const seedItem = pick(items, rng);
    const candidates = bank.filter((w) => w.includes(seedItem.text));
    if (candidates.length > 0) {
      chosen.push(pick(candidates, rng));
      total += 1 + chosen[chosen.length - 1]!.length;
    } else if (seedItem.text.length > 0) {
      chosen.push(seedItem.text);
      total += 1 + seedItem.text.length;
    }
    guard += 1;
  }

  const shuffled = shuffle(chosen, rng);
  const targetText = shuffled.join(' ').normalize('NFC');

  const itemTexts = items.map((i) => i.text);
  const title = `Drill adaptativo: ${itemTexts.slice(0, 8).join(', ')}`;

  return { title, targetText, items: itemTexts };
}
