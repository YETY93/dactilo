import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { DrillDef, ErrorKind, PracticeConfig } from '../../../domain/model/contracts';
import { FINGERS } from '../../../domain/keyboard/layout-data';
import { I18nService } from '../../../infrastructure/i18n/i18n.service';
import { ContentService } from '../../../infrastructure/content/content.service';
import { PracticeSetupService } from '../../../application/services/practice-setup.service';
import { ProgressService } from '../../../application/services/progress.service';
import { SessionStore } from '../../../application/services/session.store';
import { SettingsService } from '../../../application/services/settings.service';
import { TextTrackComponent } from '../../components/text-track.component';
import { KeyboardDiagramComponent } from '../../components/keyboard-diagram.component';
import { FingerRailComponent } from '../../components/finger-rail.component';
import { type UiKey } from '../../../infrastructure/i18n/dictionaries';

@Component({
  selector: 'app-practice',
  standalone: true,
  imports: [RouterLink, TextTrackComponent, KeyboardDiagramComponent, FingerRailComponent],
  templateUrl: './practice.component.html',
  styleUrl: './practice.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PracticeComponent {
  readonly i18n = inject(I18nService);
  readonly session = inject(SessionStore);
  readonly setup = inject(PracticeSetupService);
  readonly settings = inject(SettingsService);
  readonly progress = inject(ProgressService);
  readonly content = inject(ContentService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly inputRef = viewChild<ElementRef<HTMLInputElement>>('captureInput');
  readonly ready = signal(false);

  readonly config = computed(() => this.session.config());
  readonly snapshot = this.session.snapshot;
  readonly phase = this.session.phase;

  readonly activeFingerLabel = computed(() => {
    const ids = this.session.nextFingerIds();
    const first = ids[0];
    if (!first) return '';
    const info = FINGERS[first];
    if (!info) return '';
    return this.i18n.lang() === 'en' ? info.labelEn : info.labelEs;
  });

  readonly displayKey = computed(() => {
    const ch = this.session.nextChar();
    if (ch === null) return '';
    if (ch === ' ') return '␣';
    return ch;
  });

  readonly fingerInstruction = computed(() => {
    const config = this.config();
    const snap = this.snapshot();
    if (!config || !snap || snap.phase === 'finished') return '';
    if (!this.settings.settings().showFingerHints) return '';
    const ch = this.session.nextChar();
    if (ch === null) return '';
    const finger = this.activeFingerLabel();
    const key = this.displayKey();
    return finger
      ? this.i18n.t('practice.fingerHint', { key, finger })
      : this.i18n.t('practice.fingerHintNoKey', { key });
  });

  readonly altHint = this.session.altCodeHint;

  readonly altHintKeys = computed(() => {
    const resolution = this.session.nextResolution();
    if (!resolution || resolution.isDirect) return [];
    return resolution.physicalCodes;
  });

  readonly showHands = computed(() => {
    const mode = this.settings.settings().handsMode;
    if (mode === 'hidden') return false;
    if (mode === 'error') {
      return this.session.flashErrorKey() !== null || this.session.transpositionChip() !== null;
    }
    return true;
  });

  readonly showTranslation = computed(() => {
    const config = this.config();
    return !!config?.translation && this.session.translationVisible();
  });

  readonly hasTranslationAction = computed(() => {
    const config = this.config();
    if (!config?.translation) return false;
    return (config.translationPolicy ?? this.settings.settings().translationPolicy) !== 'hidden';
  });

  readonly policyLabel = computed(() => {
    const policy = this.config()?.policy;
    if (policy === 'strict') return this.i18n.t('practice.policyStrict');
    if (policy === 'free') return this.i18n.t('practice.policyFree');
    return this.i18n.t('practice.policyTolerant');
  });

  readonly result = this.session.resultRecord;

  readonly resultsTitle = computed(() => {
    const record = this.result();
    if (!record) return '';
    if (record.kind === 'calibration') return this.i18n.t('practice.calibrationTitle');
    if (record.status === 'timeout') return this.i18n.t('practice.resultsTitleTimeout');
    if (record.status === 'aborted') return this.i18n.t('practice.resultsTitleAborted');
    return this.i18n.t('practice.resultsTitle');
  });

  readonly formattedTimer = computed(() => {
    const config = this.config();
    const remaining = this.session.remainingMs();
    const ms = config?.timeLimitSec && remaining !== null ? remaining : this.session.elapsedMs();
    return this.formatMs(ms);
  });

  readonly timerLabel = computed(() =>
    this.config()?.timeLimitSec
      ? this.i18n.t('practice.timeLeft')
      : this.i18n.t('practice.elapsed'),
  );

  readonly transpositionChipText = computed(() => {
    const chip = this.session.transpositionChip();
    if (!chip) return '';
    return this.i18n.t('practice.transpositionChip', {
      typed: chip.typed,
      expected: chip.expected,
    });
  });

  readonly resultTime = computed(() => {
    const record = this.result();
    return record ? this.formatMs(record.durationActiveMs) : '00:00';
  });

  readonly nextLesson = computed(() => {
    const record = this.result();
    if (!record || record.kind !== 'lesson' || !record.lessonPassed) return null;
    const lessons = this.content.lessons();
    const index = lessons.findIndex((lesson) => lesson.id === record.lessonId);
    if (index < 0) return null;
    return lessons[index + 1] ?? null;
  });

  readonly nextSegment = computed(() => {
    const record = this.result();
    const cfg = this.config();
    if (!record || record.kind !== 'content' || !cfg?.contentId) return null;
    if ((record.segmentIndex ?? 0) + 1 >= (record.segmentCount ?? 1)) return null;
    return (record.segmentIndex ?? 0) + 1;
  });

  readonly contentForResult = computed(() => {
    const cfg = this.config();
    if (!cfg?.contentId) return null;
    return this.content.getById(cfg.contentId) ?? null;
  });

  readonly canPracticeFailed = computed(() => {
    const record = this.result();
    if (!record || record.kind === 'calibration') return false;
    return (record.failedWords?.length ?? 0) > 0 || this.progress.weakWords().length > 0;
  });

  readonly errorRows = computed(() => {
    const record = this.result();
    if (!record) return [] as { kind: ErrorKind; label: string; count: number }[];
    return (Object.entries(record.metrics.errorsByType) as [ErrorKind, number][])
      .filter(([, count]) => count > 0)
      .map(([kind, count]) => ({ kind, label: this.errorKindLabel(kind), count }));
  });

  readonly instructions = computed(() =>
    this.i18n.lang() === 'en'
      ? 'Focus the practice area and type the target text.'
      : 'Enfoca el área de práctica y escribe el texto objetivo.',
  );

  constructor() {
    const initial = this.setup.config();
    if (initial) {
      this.session.init(initial);
      this.ready.set(true);
    }
    // The practice input is destroyed while the results screen is visible and a
    // fresh one is rendered when retrying, practicing failed items or moving to
    // the next paragraph/lesson. Re-attach the router whenever that input
    // element changes so keyboard input keeps working after any result action.
    effect(() => {
      const input = this.inputRef()?.nativeElement;
      if (input) {
        this.session.attachInput(input);
        setTimeout(() => this.focusInput(), 0);
      } else {
        this.session.detachInput();
      }
    });
    document.addEventListener('keydown', this.handleDocumentKeydown);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.destroyRef.onDestroy(() => {
      document.removeEventListener('keydown', this.handleDocumentKeydown);
      window.removeEventListener('blur', this.handleWindowBlur);
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      const wasActive =
        !!this.session.config() &&
        !this.session.resultRecord() &&
        this.session.phase() !== 'idle' &&
        this.session.phase() !== 'finished';
      this.session.detachInput();
      if (wasActive) this.session.finishManual();
    });
  }

  private activateConfig(config: PracticeConfig): void {
    this.session.init(config);
    this.ready.set(true);
  }

  focusInput(): void {
    const el = this.inputRef()?.nativeElement;
    if (!el) return;
    if (this.result()) return;
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
  }

  onSurfaceClick(): void {
    this.focusInput();
  }

  toggleHands(): void {
    const nextMode = this.showHands() ? 'hidden' : 'always';
    void this.settings.update({ handsMode: nextMode });
    setTimeout(() => this.focusInput(), 0);
  }

  toggleTranslation(): void {
    if (!this.hasTranslationAction()) return;
    this.session.toggleTranslation();
    if (!this.session.translationVisible()) this.focusInput();
  }

  closeTranslationPanel(): void {
    if (this.config()?.translationPolicy === 'side') {
      this.session.toggleTranslation();
      this.focusInput();
    } else {
      this.resumeSession();
    }
  }

  resumeSession(): void {
    const config = this.config();
    if (this.session.translationVisible() && config?.translationPolicy !== 'side') {
      this.session.toggleTranslation();
    }
    if (this.session.phase() === 'paused') this.session.resume();
    setTimeout(() => this.focusInput(), 0);
  }

  pauseSession(): void {
    this.session.pause();
  }

  restartSession(): void {
    this.session.restart();
    setTimeout(() => this.focusInput(), 0);
  }

  finishSession(): void {
    this.session.finishManual();
  }

  retryResult(): void {
    this.session.restart();
    setTimeout(() => this.focusInput(), 0);
  }

  practiceFailed(): void {
    const record = this.result();
    const config = this.setup.startFailed(record);
    this.activateConfig(config);
  }

  nextParagraph(): void {
    const idx = this.nextSegment();
    const content = this.contentForResult();
    if (idx === null || !content) return;
    const config = this.setup.startContent(content, idx);
    this.activateConfig(config);
  }

  nextLessonPractice(): void {
    const next = this.nextLesson();
    if (!next) return;
    const config = this.setup.startDrill(next);
    this.activateConfig(config);
  }

  goHome(): void {
    void this.router.navigate(['/inicio']);
  }

  goTo(path: string): void {
    void this.router.navigate([path]);
  }

  formatMs(ms: number): string {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }

  round(value: number): number {
    return Math.round(value);
  }

  consistencyText(value: number | null): string {
    return value === null ? '—' : `${Math.round(value)} %`;
  }

  errorKindLabel(kind: ErrorKind): string {
    const map: Record<ErrorKind, UiKey> = {
      substitution: 'practice.errorSubstitution',
      transposition: 'practice.errorTransposition',
      diacritic: 'practice.errorDiacritic',
      case: 'practice.errorCase',
      space: 'practice.errorSpace',
    };
    return this.i18n.t(map[kind]);
  }

  private readonly handleDocumentKeydown = (event: KeyboardEvent): void => {
    if (this.result()) return;
    if (event.key === 'F2') {
      event.preventDefault();
      this.toggleTranslation();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      const phase = this.session.phase();
      if (phase === 'running') this.session.pause();
      else if (phase === 'paused') this.resumeSession();
    }
  };

  private readonly handleWindowBlur = (): void => {
    if (this.session.phase() === 'running') {
      this.session.pause();
    }
  };

  private readonly handleVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden' && this.session.phase() === 'running') {
      this.session.pause();
    }
  };

  protected readonly Math = Math;
}
