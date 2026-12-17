import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type {
  ContentLanguage,
  ContentLevel,
  ContentTopic,
  GlossaryTerm,
} from '../../../domain/model/contracts';
import { I18nService } from '../../../infrastructure/i18n/i18n.service';
import {
  ContentService,
  type CustomTextDraft,
} from '../../../infrastructure/content/content.service';
import { ToastService } from '../../../application/services/toast.service';
import { PracticeSetupService } from '../../../application/services/practice-setup.service';

type AddMode = 'form' | 'paste' | 'json';

@Component({
  selector: 'app-add-content',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './add-content.component.html',
  styleUrl: './add-content.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddContentComponent {
  readonly i18n = inject(I18nService);
  readonly content = inject(ContentService);
  private readonly setup = inject(PracticeSetupService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  private readonly editId = this.route.snapshot.queryParamMap.get('edit');

  readonly mode = signal<AddMode>('form');
  readonly editingId = signal<string | null>(this.editId);
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);

  readonly title = signal('');
  readonly titleEs = signal('');
  readonly language = signal<ContentLanguage>('en');
  readonly level = signal<ContentLevel>('intermediate');
  readonly difficulty = signal(3);
  readonly topic = signal<ContentTopic>('general');
  readonly tags = signal('');
  readonly license = signal('Uso personal');
  readonly sourceName = signal('Usuario');
  readonly body = signal('');
  readonly translation = signal('');
  readonly glossaryText = signal('');

  readonly pasteTitle = signal('');
  readonly pasteBody = signal('');
  readonly pasteError = signal<string | null>(null);

  readonly jsonText = signal('');
  readonly jsonError = signal<string | null>(null);
  readonly parsedImports = signal<ReturnType<ContentService['parseImportJson']> | null>(null);
  readonly importing = signal(false);

  readonly isEditing = computed(() => !!this.editingId());
  readonly bodyParagraphs = computed(() => this.splitParagraphs(this.body()));
  readonly translationParagraphs = computed(() => {
    const raw = this.translation();
    return raw.trim() ? raw.split(/\n\s*\n/).map((p) => p.trim()) : [];
  });
  readonly translationMismatch = computed(
    () =>
      this.translationParagraphs().length > 0 &&
      this.translationParagraphs().length !== this.bodyParagraphs().length,
  );

  constructor() {
    const id = this.editingId();
    if (id) {
      const existing = this.content.getById(id);
      if (existing && !existing.builtIn) {
        this.title.set(existing.title);
        this.titleEs.set(existing.titleEs ?? '');
        this.language.set(existing.language);
        this.level.set(existing.level);
        this.difficulty.set(existing.difficulty);
        this.topic.set(existing.topic);
        this.tags.set(existing.tags.join(', '));
        this.license.set(existing.source.license);
        this.sourceName.set(existing.source.name);
        this.body.set(existing.segments.map((s) => s.en).join('\n\n'));
        this.translation.set(existing.segments.map((s) => s.es ?? '').join('\n\n'));
        this.glossaryText.set(
          existing.glossary
            .map((g) =>
              [g.term, g.translation, g.definition ?? '']
                .filter((part, i) => i < 2 || part)
                .join(' | '),
            )
            .join('\n'),
        );
      } else {
        this.editingId.set(null);
      }
    }
  }

  setMode(next: AddMode): void {
    if (this.isEditing()) return;
    this.mode.set(next);
    this.formError.set(null);
    this.jsonError.set(null);
    this.pasteError.set(null);
  }

  inputValue(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement | null)?.value ?? '';
  }

  selectValue(event: Event): string {
    return (event.target as HTMLSelectElement | null)?.value ?? '';
  }

  onLanguageChange(event: Event): void {
    const value = this.selectValue(event);
    if (value === 'en' || value === 'es') this.language.set(value);
  }

  onLevelChange(event: Event): void {
    const value = this.selectValue(event);
    if (value === 'beginner' || value === 'intermediate' || value === 'advanced')
      this.level.set(value);
  }

  onTopicChange(event: Event): void {
    const value = this.selectValue(event);
    if (value === 'architecture' || value === 'story' || value === 'general') this.topic.set(value);
  }

  onDifficultyChange(event: Event): void {
    const value = Number(this.selectValue(event));
    if (Number.isFinite(value)) this.difficulty.set(Math.max(1, Math.min(5, Math.round(value))));
  }

  splitParagraphs(text: string): string[] {
    return text
      .split(/\n\s*\n/)
      .map((p) => p.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
  }

  parseGlossary(): GlossaryTerm[] {
    const terms: GlossaryTerm[] = [];
    for (const line of this.glossaryText().split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const [term, translation, ...rest] = trimmed.split('|').map((part) => part.trim());
      if (!term || !translation) continue;
      const definition = rest.join(' | ').trim();
      terms.push({ term, translation, ...(definition ? { definition } : {}) });
    }
    return terms;
  }

  async saveForm(): Promise<void> {
    this.formError.set(null);
    if (!this.title().trim()) {
      this.formError.set(this.i18n.t('add.titleRequired'));
      return;
    }
    const paragraphs = this.bodyParagraphs();
    if (paragraphs.length === 0) {
      this.formError.set(this.i18n.t('add.bodyRequired'));
      return;
    }
    this.saving.set(true);
    try {
      const draft: CustomTextDraft = {
        title: this.title(),
        titleEs: this.titleEs() || undefined,
        language: this.language(),
        level: this.level(),
        difficulty: this.difficulty(),
        topic: this.topic(),
        tags: this.tags()
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        source: {
          name: this.sourceName().trim() || 'Usuario',
          license: this.license().trim() || 'Uso personal',
        },
        paragraphs,
        translations: this.translationParagraphs(),
        glossary: this.parseGlossary(),
      };
      const id = this.editingId();
      const saved = id
        ? await this.content.updateCustom(id, draft)
        : await this.content.addCustom(draft);
      this.toast.success(this.i18n.t('add.savedText'));
      await this.router.navigate(['/biblioteca', saved.id]);
    } catch (error) {
      this.formError.set(error instanceof Error ? error.message : this.i18n.t('common.error'));
    } finally {
      this.saving.set(false);
    }
  }

  async savePaste(): Promise<void> {
    this.pasteError.set(null);
    const paragraphs = this.splitParagraphs(this.pasteBody());
    if (paragraphs.length === 0) {
      this.pasteError.set(this.i18n.t('add.bodyRequired'));
      return;
    }
    this.saving.set(true);
    try {
      const text = await this.content.addCustom({
        title: this.pasteTitle().trim() || this.i18n.t('library.custom'),
        language: this.detectLanguage(paragraphs.join(' ')),
        level: 'intermediate',
        difficulty: 2,
        topic: 'general',
        tags: [],
        source: { name: 'Usuario', license: 'Uso personal' },
        paragraphs,
      });
      this.setup.startContent(text, 0);
      await this.router.navigate(['/practicar']);
    } catch (error) {
      this.pasteError.set(error instanceof Error ? error.message : this.i18n.t('common.error'));
    } finally {
      this.saving.set(false);
    }
  }

  private detectLanguage(text: string): ContentLanguage {
    if (/[ñáéíóúü¿¡]|\b(el|la|los|las|que|de|para|con|una|por)\b/i.test(text)) return 'es';
    return 'en';
  }

  parseImport(): void {
    this.jsonError.set(null);
    this.parsedImports.set(null);
    if (!this.jsonText().trim()) {
      this.jsonError.set(this.i18n.t('add.noTextsFound'));
      return;
    }
    try {
      const parsed = this.content.parseImportJson(this.jsonText());
      if (parsed.length === 0) {
        this.jsonError.set(this.i18n.t('add.noTextsFound'));
        return;
      }
      this.parsedImports.set(parsed);
    } catch (error) {
      this.jsonError.set(
        this.i18n.t('add.importError', {
          error: error instanceof Error ? error.message : 'formato',
        }),
      );
    }
  }

  async importJson(): Promise<void> {
    this.parseImport();
    const parsed = this.parsedImports();
    if (!parsed || parsed.length === 0) return;
    this.importing.set(true);
    try {
      const imported = await this.content.importTexts(parsed);
      this.toast.success(
        imported.length === 1
          ? this.i18n.t('add.importedOne')
          : this.i18n.t('add.importedMany', { n: imported.length }),
      );
      await this.router.navigate(['/biblioteca']);
    } catch (error) {
      this.jsonError.set(
        this.i18n.t('add.importError', { error: error instanceof Error ? error.message : 'error' }),
      );
    } finally {
      this.importing.set(false);
    }
  }

  async onJsonFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) return;
    try {
      this.jsonText.set(await file.text());
      this.parseImport();
    } catch {
      this.jsonError.set(this.i18n.t('add.invalidJson', { error: 'no se pudo leer el archivo' }));
    }
  }
}
