import { Injectable, inject, signal } from '@angular/core';
import type {
  ContentText,
  DrillDef,
  PracticeConfig,
  SessionRecord,
} from '../../domain/model/contracts';
import { generateAdaptiveDrill } from '../../domain/drills/drill-generator';
import { ContentService } from '../../infrastructure/content/content.service';
import { ProgressService } from './progress.service';
import { SettingsService } from './settings.service';
import { I18nService } from '../../infrastructure/i18n/i18n.service';

@Injectable({ providedIn: 'root' })
export class PracticeSetupService {
  private readonly content = inject(ContentService);
  private readonly progress = inject(ProgressService);
  private readonly settings = inject(SettingsService);
  private readonly i18n = inject(I18nService);

  readonly config = signal<PracticeConfig | null>(null);

  prepare(config: PracticeConfig): void {
    this.config.set(config);
  }

  clear(): void {
    this.config.set(null);
  }

  startDrill(drill: DrillDef): PracticeConfig {
    const localizedTitle =
      this.settings.settings().uiLang === 'en' && drill.titleEn ? drill.titleEn : drill.title;
    const config: PracticeConfig = {
      kind: drill.kind === 'lesson' ? 'lesson' : 'drill',
      title: localizedTitle,
      subtitle: drill.description,
      targetText: drill.targetTexts.join(' ').normalize('NFC'),
      policy: drill.policy,
      language: drill.language,
      lessonId: drill.kind === 'lesson' ? drill.id : undefined,
      lessonMinAccuracy: drill.minAccuracy,
      altCodeHints: drill.altCodeHints,
    };
    this.prepare(config);
    return config;
  }

  startContent(content: ContentText, segmentIndex = 0): PracticeConfig {
    const index = Math.max(0, Math.min(segmentIndex, content.segments.length - 1));
    const segment = content.segments[index];
    if (!segment) throw new Error('El texto no tiene párrafos.');
    const uiLang = this.settings.settings().uiLang;
    const config: PracticeConfig = {
      kind: 'content',
      title: this.content.titleFor(content, uiLang),
      subtitle: `${this.i18n.t('practice.segmentLabel', { i: index + 1, n: content.segments.length })} · ${content.title}`,
      targetText: segment.en.normalize('NFC'),
      policy: 'tolerant',
      language: content.language,
      contentId: content.id,
      contentHash: content.contentHash,
      contentTitle: content.title,
      contentTopic: content.topic,
      contentWordCount: content.wordCount,
      segmentIndex: index,
      segmentCount: content.segments.length,
      translation: segment.es,
      glossary: content.glossary,
      translationPolicy: this.settings.settings().translationPolicy,
    };
    this.prepare(config);
    return config;
  }

  startCustomText(text: string, title?: string): PracticeConfig {
    const normalized = text.trim().normalize('NFC');
    const config: PracticeConfig = {
      kind: 'custom',
      title: title?.trim() || this.i18n.t('library.custom'),
      targetText: normalized
        .split(/\n{2,}/)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim(),
      policy: 'tolerant',
      language: 'es',
      translationPolicy: this.settings.settings().translationPolicy,
    };
    this.prepare(config);
    return config;
  }

  startTest(): PracticeConfig {
    const architecture = this.content
      .allTexts()
      .find((text) => text.topic === 'architecture' && text.language === 'en');
    const fallback = 'Architecture is about making decisions that are expensive to change.';
    const targetText = architecture
      ? architecture.segments.map((segment) => segment.en).join(' ')
      : fallback;
    const config: PracticeConfig = {
      kind: 'test',
      title: this.i18n.t('home.timedTest'),
      subtitle: this.i18n.t('home.timedTestDesc'),
      targetText: targetText.normalize('NFC'),
      policy: 'free',
      language: 'en',
      timeLimitSec: 60,
    };
    this.prepare(config);
    return config;
  }

  startCalibration(): PracticeConfig {
    const base = 'asdf jkl; fj dk sl asdf jkl; a sad lad; ask dad; fall ';
    const config: PracticeConfig = {
      kind: 'calibration',
      title: this.i18n.t('home.baselineTyping'),
      subtitle: this.i18n.t('home.baselineTypingHint'),
      targetText: (base + base + base).normalize('NFC'),
      policy: 'free',
      language: 'en',
      timeLimitSec: 20,
    };
    this.prepare(config);
    return config;
  }

  startAdaptive(): PracticeConfig {
    const bigrams = this.progress.weakBigrams();
    const words = this.progress.weakWords();
    const items = [
      ...bigrams.slice(0, 4).map((b) => ({ text: b.bigram, kind: 'bigram' as const })),
      ...words.slice(0, 4).map((w) => ({ text: w.word, kind: 'word' as const })),
    ];
    const drill = generateAdaptiveDrill({
      items: items.length > 0 ? items : [],
      seed: Date.now(),
      language: 'en',
    });
    const itemLabels = items.map((i) => i.text);
    const config: PracticeConfig = {
      kind: 'adaptive',
      title: this.i18n.t('home.adaptiveDrill'),
      subtitle:
        itemLabels.length > 0
          ? `${this.i18n.t('practice.adaptiveItems')}: ${itemLabels.join(', ')}`
          : this.i18n.t('home.adaptiveDrillDesc'),
      targetText: drill.targetText.normalize('NFC'),
      policy: 'strict',
      language: 'en',
      adaptiveItems: itemLabels.length > 0 ? itemLabels : drill.items,
    };
    this.prepare(config);
    return config;
  }

  startFailed(source?: SessionRecord | null): PracticeConfig {
    const last =
      source ?? this.progress.validSessions().find((s) => (s.failedWords?.length ?? 0) > 0);
    let failedWords = last?.failedWords ?? [];
    let language = last?.language ?? 'en';
    if (failedWords.length === 0) {
      failedWords = this.progress
        .weakWords()
        .slice(0, 8)
        .map((w) => w.word);
    }
    const generated = generateAdaptiveDrill({
      items:
        failedWords.length > 0
          ? failedWords.map((word) => ({ text: word, kind: 'word' as const }))
          : [],
      seed: Date.now(),
      language,
    });
    const targetText: string = generated.targetText;
    const items: string[] = failedWords.length > 0 ? failedWords : generated.items;
    const config: PracticeConfig = {
      kind: 'failed',
      title: this.i18n.t('practice.practiceFailed'),
      subtitle: items.length > 0 ? items.join(', ') : undefined,
      targetText: targetText.normalize('NFC'),
      policy: 'strict',
      language,
      adaptiveItems: items,
    };
    this.prepare(config);
    return config;
  }
}
