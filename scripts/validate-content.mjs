#!/usr/bin/env node
/**
 * Validates the seed content bundles in public/content/ against the same Zod
 * schemas used at runtime, plus Dactilo's authoring rules (English ASCII,
 * aligned ES translations, glossary, counts).
 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  contentBundleSchema,
  drillBundleSchema,
} from '../src/app/infrastructure/content/content.schema.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = path.join(root, 'public', 'content');

const errors = [];
const fail = (msg) => errors.push(msg);

const readJson = async (file) => {
  const raw = await readFile(path.join(contentDir, file), 'utf8');
  try {
    return JSON.parse(raw);
  } catch (error) {
    fail(`${file}: JSON inválido: ${error.message}`);
    return null;
  }
};

const isPrintableAscii = (text) => {
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 32 || code > 126) return false;
  }
  return true;
};

const englishTexts = [];

const coreEn = await readJson('core-en.json');
if (coreEn) {
  const parsed = contentBundleSchema.safeParse(coreEn);
  if (!parsed.success) {
    for (const issue of parsed.error.issues)
      fail(`core-en.json: ${issue.path.join('.')} ${issue.message}`);
  } else {
    const ids = new Set();
    for (const text of parsed.data.texts) {
      if (ids.has(text.id)) fail(`core-en.json: id duplicado ${text.id}`);
      ids.add(text.id);
      if (text.language === 'en') {
        englishTexts.push(text.id);
        if (!isPrintableAscii(text.title)) fail(`${text.id}: title no es ASCII imprimible`);
        if (text.segments.length < 2) fail(`${text.id}: se esperaban al menos 2 segmentos`);
        for (const [index, segment] of text.segments.entries()) {
          if (!isPrintableAscii(segment.en))
            fail(`${text.id}: segmento ${index} EN no es ASCII imprimible`);
          if (segment.en.includes('\n') || segment.en.includes('\t'))
            fail(`${text.id}: segmento ${index} con salto de línea/tab`);
          if (/\s{2,}/.test(segment.en)) fail(`${text.id}: segmento ${index} con dobles espacios`);
          if (!segment.es || !segment.es.trim())
            fail(`${text.id}: segmento ${index} sin traducción ES`);
        }
        if ((text.glossary?.length ?? 0) < 3) fail(`${text.id}: glosario insuficiente`);
      }
    }
    const architecture = parsed.data.texts.filter((t) => t.topic === 'architecture');
    const stories = parsed.data.texts.filter((t) => t.topic === 'story');
    if (architecture.length !== 16)
      fail(`core-en.json: se esperaban 16 textos de arquitectura, hay ${architecture.length}`);
    if (stories.length !== 6) fail(`core-en.json: se esperaban 6 cuentos, hay ${stories.length}`);
    console.log(
      `core-en.json: ${parsed.data.texts.length} textos (${architecture.length} arquitectura, ${stories.length} cuentos)`,
    );
  }
}

const coreEs = await readJson('core-es.json');
if (coreEs) {
  const parsed = contentBundleSchema.safeParse(coreEs);
  if (!parsed.success) {
    for (const issue of parsed.error.issues)
      fail(`core-es.json: ${issue.path.join('.')} ${issue.message}`);
  } else {
    console.log(`core-es.json: ${parsed.data.texts.length} textos`);
  }
}

const drillsRaw = await readJson('drills.json');
if (drillsRaw) {
  const parsed = drillBundleSchema.safeParse(drillsRaw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues)
      fail(`drills.json: ${issue.path.join('.')} ${issue.message}`);
  } else {
    const ids = new Set();
    const orders = new Set();
    for (const drill of parsed.data.drills) {
      if (ids.has(drill.id)) fail(`drills.json: id duplicado ${drill.id}`);
      ids.add(drill.id);
      if (orders.has(drill.order)) fail(`drills.json: order duplicado ${drill.order}`);
      orders.add(drill.order);
      if (drill.policy !== 'strict') fail(`${drill.id}: policy debe ser strict`);
      if (drill.minAccuracy < 95) fail(`${drill.id}: minAccuracy < 95`);
      const target = drill.targetTexts.join(' ');
      if (!target.trim()) fail(`${drill.id}: targetTexts vacío`);
      if (drill.language === 'en') {
        if (drill.titleEn && !isPrintableAscii(drill.titleEn))
          fail(`${drill.id}: titleEn no ASCII`);
        for (const text of drill.targetTexts) {
          if (!isPrintableAscii(text)) fail(`${drill.id}: targetText con caracteres no ASCII`);
        }
      }
    }
    const en = parsed.data.drills.filter((d) => d.language === 'en');
    const es = parsed.data.drills.filter((d) => d.language === 'es');
    if (parsed.data.drills.length !== 14)
      fail(`drills.json: se esperaban 14 drills, hay ${parsed.data.drills.length}`);
    if (en.length !== 8 || es.length !== 6)
      fail(`drills.json: distribución esperada 8 EN + 6 ES, hay ${en.length}+${es.length}`);
    console.log(
      `drills.json: ${parsed.data.drills.length} drills (${en.length} EN, ${es.length} ES)`,
    );
  }
}

if (errors.length > 0) {
  console.error('\nContenido inválido:');
  for (const error of errors) console.error(` - ${error}`);
  process.exit(1);
}
console.log(`\nContenido válido. Textos EN: ${englishTexts.length}.`);
