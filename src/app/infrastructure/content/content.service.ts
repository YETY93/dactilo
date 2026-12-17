import { Injectable, computed, inject, signal } from '@angular/core';
import type {
  ContentLanguage,
  ContentLevel,
  ContentSource,
  ContentText,
  ContentTopic,
  DrillDef,
  GlossaryTerm,
} from '../../domain/model/contracts';
import { DactiloDb } from '../persistence/dactilo-db';
import { ProgressService } from '../../application/services/progress.service';
import {
  contentBundleSchema,
  contentTextInputSchema,
  drillBundleSchema,
  type ContentTextInput,
} from './content.schema';
import {
  canonicalTextFromSegments,
  countWords,
  createId,
  sha256Hex,
  slugify,
} from './content.utils';

export interface CustomTextDraft {
  id?: string;
  title: string;
  titleEs?: string;
  language: ContentLanguage;
  level: ContentLevel;
  difficulty?: number;
  topic: ContentTopic;
  tags: string[];
  source: ContentSource;
  paragraphs: string[];
  translations?: string[];
  glossary?: GlossaryTerm[];
  createdAt?: string;
}

@Injectable({ providedIn: 'root' })
export class ContentService {
  private readonly db = inject(DactiloDb);
  private readonly progress = inject(ProgressService);

  private readonly _bundled = signal<ContentText[]>([]);
  private readonly _custom = signal<ContentText[]>([]);
  private readonly _drills = signal<DrillDef[]>([]);
  private readonly _loading = signal(true);
  private readonly _loadError = signal<string | null>(null);
  private initPromise: Promise<void> | null = null;

  readonly bundled = this._bundled.asReadonly();
  readonly custom = this._custom.asReadonly();
  readonly drills = this._drills.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly loadError = this._loadError.asReadonly();

  readonly allTexts = computed(() => [...this._bundled(), ...this._custom()]);
  readonly lessons = computed(() =>
    this._drills()
      .filter((d) => d.kind === 'lesson')
      .sort((a, b) => a.order - b.order),
  );
  readonly spanishDrills = computed(() =>
    this._drills()
      .filter((d) => d.kind === 'drill')
      .sort((a, b) => a.order - b.order),
  );

  init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.load();
    return this.initPromise;
  }

  private async load(): Promise<void> {
    this._loading.set(true);
    try {
      const [enResult, esResult, drillsResult] = await Promise.all([
        this.fetchJson('content/core-en.json'),
        this.fetchJson('content/core-es.json'),
        this.fetchJson('content/drills.json'),
      ]);
      const bundles = [enResult, esResult];
      const texts: ContentText[] = [];
      for (const raw of bundles) {
        const parsed = contentBundleSchema.safeParse(raw);
        if (!parsed.success) {
          throw new Error(
            `Contenido semilla inválido: ${parsed.error.issues[0]?.message ?? 'formato'}`,
          );
        }
        for (const input of parsed.data.texts) {
          texts.push(await this.normalizeInput(input, true));
        }
      }
      const drillsParsed = drillBundleSchema.safeParse(drillsResult);
      if (!drillsParsed.success) {
        throw new Error(`Drills inválidos: ${drillsParsed.error.issues[0]?.message ?? 'formato'}`);
      }
      this._bundled.set(texts);
      this._drills.set([...drillsParsed.data.drills].sort((a, b) => a.order - b.order));

      const available = await this.db.ensureOpen();
      if (available) {
        const custom = await this.db.contentTexts.toArray();
        this._custom.set(custom.filter((t) => !t.builtIn));
      }
      this._loadError.set(null);
    } catch (error) {
      this._loadError.set(
        error instanceof Error ? error.message : 'No se pudo cargar el contenido.',
      );
    } finally {
      this._loading.set(false);
    }
  }

  private async fetchJson(path: string): Promise<unknown> {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`No se pudo cargar ${path} (${response.status})`);
    return response.json() as Promise<unknown>;
  }

  async normalizeInput(input: ContentTextInput, builtIn: boolean): Promise<ContentText> {
    const segments = [...input.segments]
      .sort((a, b) => a.index - b.index)
      .map((segment, index) => ({
        index,
        en: segment.en.trim(),
        ...(segment.es ? { es: segment.es.trim() } : {}),
      }));
    const canonical = canonicalTextFromSegments(segments);
    const words = countWords(canonical);
    const now = new Date().toISOString();
    return {
      id: input.id,
      slug: input.slug ?? slugify(input.title),
      title: input.title.trim(),
      ...(input.titleEs ? { titleEs: input.titleEs.trim() } : {}),
      language: input.language,
      level: input.level,
      difficulty: input.difficulty ?? 2,
      topic: input.topic,
      tags: input.tags ?? [],
      estimatedMinutes: input.estimatedMinutes ?? Math.max(1, Math.round(words / 20)),
      wordCount: words,
      charCount: canonical.length,
      source: {
        name: input.source.name,
        ...(input.source.author ? { author: input.source.author } : {}),
        ...(input.source.url ? { url: input.source.url } : {}),
        license: input.source.license,
      },
      contentHash: await sha256Hex(canonical),
      segments,
      glossary: input.glossary ?? [],
      createdAt: input.createdAt ?? now,
      updatedAt: input.updatedAt ?? now,
      builtIn,
    };
  }

  getById(id: string): ContentText | undefined {
    return this.allTexts().find((text) => text.id === id);
  }

  getDrill(id: string): DrillDef | undefined {
    return this._drills().find((drill) => drill.id === id);
  }

  async reloadCustom(): Promise<void> {
    const available = await this.db.ensureOpen();
    if (!available) return;
    try {
      const custom = await this.db.contentTexts.toArray();
      this._custom.set(custom.filter((t) => !t.builtIn));
    } catch {
      // keep current list
    }
  }

  titleFor(text: ContentText, lang: 'es' | 'en' = 'es'): string {
    return lang === 'es' && text.titleEs ? text.titleEs : text.title;
  }

  async addCustom(draft: CustomTextDraft): Promise<ContentText> {
    const paragraphs = draft.paragraphs.map((p) => p.trim()).filter(Boolean);
    if (!draft.title.trim()) throw new Error('El título es obligatorio.');
    if (paragraphs.length === 0) throw new Error('El texto principal no puede estar vacío.');
    const translations = (draft.translations ?? []).map((t) => t.trim());
    const segments = paragraphs.map((paragraph, index) => ({
      index,
      en: paragraph,
      ...(translations[index] ? { es: translations[index] } : {}),
    }));
    const canonical = canonicalTextFromSegments(segments);
    const words = countWords(canonical);
    const now = new Date().toISOString();
    const id = draft.id ?? createId('custom');
    const text: ContentText = {
      id,
      slug: `${slugify(draft.title)}-${id.slice(-6)}`,
      title: draft.title.trim(),
      ...(draft.titleEs?.trim() ? { titleEs: draft.titleEs.trim() } : {}),
      language: draft.language,
      level: draft.level,
      difficulty: draft.difficulty ?? 2,
      topic: draft.topic,
      tags: draft.tags.map((t) => t.trim()).filter(Boolean),
      estimatedMinutes: Math.max(1, Math.round(words / 20)),
      wordCount: words,
      charCount: canonical.length,
      source: draft.source,
      contentHash: await sha256Hex(canonical),
      segments,
      glossary: draft.glossary ?? [],
      createdAt: draft.createdAt ?? now,
      updatedAt: now,
      builtIn: false,
    };
    const available = await this.db.ensureOpen();
    if (available) {
      await this.db.contentTexts.put(text);
    }
    this._custom.update((items) => {
      const others = items.filter((item) => item.id !== text.id);
      return [...others, text];
    });
    return text;
  }

  async updateCustom(id: string, draft: CustomTextDraft): Promise<ContentText> {
    const existing = this._custom().find((t) => t.id === id);
    if (!existing) throw new Error('Texto no encontrado.');
    return this.addCustom({ ...draft, id, createdAt: existing.createdAt });
  }

  async deleteCustom(id: string): Promise<void> {
    const available = await this.db.ensureOpen();
    if (available) await this.db.contentTexts.delete(id);
    this._custom.update((items) => items.filter((item) => item.id !== id));
  }

  async duplicateBuiltIn(id: string): Promise<ContentText | null> {
    const original = this._bundled().find((t) => t.id === id);
    if (!original) return null;
    const copy: ContentText = {
      ...original,
      id: createId('custom'),
      slug: `${original.slug}-copia`,
      builtIn: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const available = await this.db.ensureOpen();
    if (available) await this.db.contentTexts.put(copy);
    this._custom.update((items) => [...items, copy]);
    return copy;
  }

  parseImportJson(jsonText: string): ContentTextInput[] {
    let raw: unknown;
    try {
      raw = JSON.parse(jsonText) as unknown;
    } catch (error) {
      throw new Error(`JSON inválido: ${error instanceof Error ? error.message : 'formato'}`);
    }
    const asRecord = raw as Record<string, unknown> | null;
    if (asRecord && asRecord['schema'] === 'ContentTextBundle@1') {
      const parsed = contentBundleSchema.safeParse(raw);
      if (!parsed.success) {
        throw new Error(
          parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
        );
      }
      return parsed.data.texts;
    }
    if (asRecord && Array.isArray(asRecord['texts']) && !('schema' in asRecord)) {
      const parsed = contentBundleSchema.safeParse({
        schema: 'ContentTextBundle@1',
        texts: asRecord['texts'],
      });
      if (!parsed.success) {
        throw new Error(
          parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
        );
      }
      return parsed.data.texts;
    }
    const parsedSingle = contentTextInputSchema.safeParse(raw);
    if (!parsedSingle.success) {
      throw new Error(
        parsedSingle.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      );
    }
    return [parsedSingle.data];
  }

  async importTexts(inputs: ContentTextInput[]): Promise<ContentText[]> {
    const existingIds = new Set(this.allTexts().map((t) => t.id));
    const created: ContentText[] = [];
    for (const input of inputs) {
      let id = input.id;
      if (existingIds.has(id) || this._bundled().some((t) => t.id === id)) {
        id = createId('custom');
      }
      existingIds.add(id);
      const text = await this.normalizeInput(
        {
          ...input,
          id,
          builtIn: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        false,
      );
      created.push(text);
    }
    if (created.length > 0) {
      const available = await this.db.ensureOpen();
      if (available) await this.db.contentTexts.bulkPut(created);
      this._custom.update((items) => [...items, ...created]);
    }
    return created;
  }

  isFavorite(id: string): boolean {
    return this.progress.progress().favorites.includes(id);
  }

  isHidden(id: string): boolean {
    return this.progress.progress().hiddenBuiltInIds.includes(id);
  }
}
