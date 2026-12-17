import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type {
  ContentText,
  DrillDef,
  SessionKind,
  SessionRecord,
} from '../../../domain/model/contracts';
import { I18nService } from '../../../infrastructure/i18n/i18n.service';
import { type UiKey } from '../../../infrastructure/i18n/dictionaries';
import { ContentService } from '../../../infrastructure/content/content.service';
import { ProgressService } from '../../../application/services/progress.service';
import { PracticeSetupService } from '../../../application/services/practice-setup.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  readonly i18n = inject(I18nService);
  readonly content = inject(ContentService);
  readonly progress = inject(ProgressService);
  private readonly setup = inject(PracticeSetupService);
  private readonly router = inject(Router);

  readonly nextLesson = computed<DrillDef | null>(() => {
    const lessons = this.content.lessons();
    const completed = this.progress.progress().lessonsCompleted;
    for (let i = 0; i < lessons.length; i++) {
      const lesson = lessons[i];
      if (!lesson) continue;
      if (completed.includes(lesson.id)) continue;
      const previous = lessons[i - 1];
      if (i === 0 || (previous && completed.includes(previous.id))) return lesson;
    }
    return lessons[0] ?? null;
  });

  readonly featuredText = computed<ContentText | null>(() => {
    const texts = this.content.allTexts();
    return (
      texts.find((text) => text.topic === 'architecture' && text.language === 'en') ??
      texts[0] ??
      null
    );
  });

  readonly spanishDrill = computed<DrillDef | null>(() => this.content.spanishDrills()[0] ?? null);

  readonly recentSessions = computed(() => this.progress.validSessions().slice(0, 5));

  readonly recommendationItems = computed(() => {
    const bigrams = this.progress
      .weakBigrams()
      .slice(0, 3)
      .map((b) => b.bigram);
    const words = this.progress
      .weakWords()
      .slice(0, 3)
      .map((w) => w.word);
    return { bigrams, words, empty: bigrams.length === 0 && words.length === 0 };
  });

  readonly totalMinutes = computed(() => {
    const ms = this.progress.progress().totals.activeMs;
    if (ms <= 0) return '0';
    const minutes = ms / 60000;
    return minutes < 1 ? '<1' : String(Math.round(minutes));
  });

  readonly technicalBaseline = computed(() => this.progress.progress().baseline.technical);
  readonly typingBaseline = computed(() => this.progress.progress().baseline.typing);

  lessonTitle(drill: DrillDef | null): string {
    if (!drill) return '';
    return this.i18n.lang() === 'en' && drill.titleEn ? drill.titleEn : drill.title;
  }

  startLesson(lesson: DrillDef): void {
    this.setup.startDrill(lesson);
    void this.router.navigate(['/practicar']);
  }

  startNextLesson(): void {
    const lesson = this.nextLesson();
    if (lesson) this.startLesson(lesson);
  }

  startTechnical(): void {
    const text = this.featuredText();
    if (!text) return;
    this.setup.startContent(text, 0);
    void this.router.navigate(['/practicar']);
  }

  startAdaptive(): void {
    this.setup.startAdaptive();
    void this.router.navigate(['/practicar']);
  }

  startTest(): void {
    this.setup.startTest();
    void this.router.navigate(['/practicar']);
  }

  startSpanish(): void {
    const drill = this.spanishDrill();
    if (!drill) return;
    this.startLesson(drill);
  }

  startCalibration(): void {
    this.setup.startCalibration();
    void this.router.navigate(['/practicar']);
  }

  kindLabel(kind: SessionKind): string {
    const map: Record<SessionKind, UiKey> = {
      lesson: 'progress.kindLesson',
      content: 'progress.kindContent',
      drill: 'progress.kindDrill',
      test: 'progress.kindTest',
      adaptive: 'progress.kindAdaptive',
      failed: 'progress.kindFailed',
      custom: 'progress.kindCustom',
      calibration: 'progress.kindCalibration',
    };
    return this.i18n.t(map[kind]);
  }

  formatDate(ts: number): string {
    try {
      return new Intl.DateTimeFormat(this.i18n.lang() === 'en' ? 'en-US' : 'es-CO', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(ts));
    } catch {
      return new Date(ts).toLocaleString();
    }
  }

  round(value: number): number {
    return Math.round(value);
  }

  sessionWpm(session: SessionRecord): number {
    return Math.round(session.metrics.netWpm);
  }

  sessionAccuracy(session: SessionRecord): number {
    return Math.round(session.metrics.accuracy);
  }
}
