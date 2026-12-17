import { Injectable, computed, inject, signal } from '@angular/core';
import type {
  CharIntent,
  DiagnosticKind,
  EngineEvent,
  EngineMetrics,
  EngineSnapshot,
  ErrorRecord,
  PracticeConfig,
  SessionRecord,
  SessionStatus,
} from '../../domain/model/contracts';
import { TypingEngine } from '../../domain/typing/typing-engine';
import { buildStatsDelta, computeMetrics } from '../../domain/metrics/metrics';
import { expectedKeyIdForChar, resolveChar } from '../../domain/keyboard/char-resolver';
import { AudioService } from '../../infrastructure/audio/audio.service';
import { InputRouter, type RawKeyInfo } from '../../infrastructure/input/input-router';
import { SettingsService } from './settings.service';
import { ProgressService } from './progress.service';
import { ToastService } from './toast.service';

function sessionId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `session-${crypto.randomUUID()}`;
  }
  return `session-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function extractFailedWords(target: string, errors: ErrorRecord[]): string[] {
  if (errors.length === 0) return [];
  const errorPositions = new Set<number>();
  for (const error of errors) {
    errorPositions.add(error.at);
    if (error.pair) {
      errorPositions.add(error.at + 1);
    }
  }
  const words: string[] = [];
  const regex = /[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ]+/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(target)) !== null) {
    const start = match.index;
    const end = start + match[0].length - 1;
    for (const pos of errorPositions) {
      if (pos >= start && pos <= end) {
        if (!words.includes(match[0])) words.push(match[0]);
        break;
      }
    }
    if (words.length >= 12) break;
  }
  return words;
}

@Injectable({ providedIn: 'root' })
export class SessionStore {
  private readonly settings = inject(SettingsService);
  private readonly progress = inject(ProgressService);
  private readonly audio = inject(AudioService);
  private readonly toast = inject(ToastService);

  private engine: TypingEngine | null = null;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private pressedTimer: ReturnType<typeof setTimeout> | null = null;
  private errorTimer: ReturnType<typeof setTimeout> | null = null;
  private translationPaused = false;
  private activeAccumulated = 0;
  private activeStartedAt: number | null = null;

  private readonly router = new InputRouter();

  readonly config = signal<PracticeConfig | null>(null);
  readonly snapshot = signal<EngineSnapshot | null>(null);
  readonly pressedKeyCode = signal<string | null>(null);
  readonly activeModifiers = signal<{ shift: boolean; ctrl: boolean; alt: boolean; meta: boolean }>(
    {
      shift: false,
      ctrl: false,
      alt: false,
      meta: false,
    },
  );
  readonly flashErrorKey = signal<string | null>(null);
  readonly transpositionChip = signal<{ expected: string; typed: string } | null>(null);
  readonly translationVisible = signal(false);
  readonly elapsedMs = signal(0);
  readonly remainingMs = signal<number | null>(null);
  readonly resultRecord = signal<SessionRecord | null>(null);
  readonly saving = signal(false);
  readonly saved = signal(false);
  readonly saveError = signal<string | null>(null);
  readonly diagnostic = signal<{ kind: DiagnosticKind; detail?: string } | null>(null);

  readonly phase = computed(() => this.snapshot()?.phase ?? 'idle');
  readonly metrics = computed<EngineMetrics | null>(() => {
    const snap = this.snapshot();
    return snap ? computeMetrics(snap) : null;
  });

  readonly nextChar = computed(() => {
    const snap = this.snapshot();
    if (!snap || snap.phase === 'finished') return null;
    if (snap.cursor >= snap.target.length) return null;
    return snap.target[snap.cursor] ?? null;
  });

  readonly nextResolution = computed(() => {
    const ch = this.nextChar();
    return ch ? resolveChar(ch) : null;
  });

  readonly nextKeyCode = computed(() => this.nextResolution()?.keyCode ?? null);
  readonly nextFingerIds = computed(() => this.nextResolution()?.fingerIds ?? []);

  readonly altCodeHint = computed(() => {
    const config = this.config();
    if (!config) return null;
    const settings = this.settings.settings();
    const enabled = config.altCodeHints ?? settings.altCodeHints;
    if (!enabled) return null;
    const resolution = this.nextResolution();
    if (!resolution || resolution.isDirect || !resolution.altCode || !resolution.altCodeDigits)
      return null;
    return {
      char: resolution.char,
      code: resolution.altCode,
      digits: resolution.altCodeDigits,
      charKey: resolution.char,
    };
  });

  readonly progressPercent = computed(() => {
    const snap = this.snapshot();
    if (!snap || snap.target.length === 0) return 0;
    return Math.min(100, Math.round((snap.cursor / snap.target.length) * 100));
  });

  readonly errorBreakdown = computed(() => {
    const snap = this.snapshot();
    if (!snap) return [] as { kind: keyof EngineSnapshot['errorsByType']; count: number }[];
    return (Object.entries(snap.errorsByType) as [keyof EngineSnapshot['errorsByType'], number][])
      .filter(([, count]) => count > 0)
      .map(([kind, count]) => ({ kind, count }));
  });

  /** Attach the input router to the practice input element. */
  attachInput(input: HTMLInputElement): void {
    this.router.attach(input, {
      onChar: (char, physicalCodes, producedBy) => {
        this.commitChar({ kind: 'char', char, physicalCodes, producedBy, ts: this.now() });
      },
      onBackspace: () => {
        this.dispatch({ kind: 'backspace', ts: this.now() });
      },
      onRawKey: (info) => this.handleRawKey(info),
      onDiagnostic: (kind, detail) => this.handleDiagnostic(kind, detail),
    });
  }

  detachInput(): void {
    this.router.detach();
    this.stopTimer();
  }

  init(config: PracticeConfig): void {
    this.stopTimer();
    this.clearPressedTimer();
    if (this.errorTimer) clearTimeout(this.errorTimer);
    const settings = this.settings.settings();
    this.config.set(config);
    this.engine = new TypingEngine({
      targetText: config.targetText,
      policy: config.policy,
      allowBackspaceInStrict: config.allowBackspaceInStrict ?? false,
      idleThresholdMs: config.timeLimitSec
        ? Math.max(settings.idleThresholdMs, (config.timeLimitSec + 2) * 1000)
        : settings.idleThresholdMs,
      keyForChar: expectedKeyIdForChar,
    });
    const snap = this.engine.snapshot();
    this.snapshot.set(snap);
    this.pressedKeyCode.set(null);
    this.flashErrorKey.set(null);
    this.transpositionChip.set(null);
    this.resultRecord.set(null);
    this.saving.set(false);
    this.saved.set(false);
    this.saveError.set(null);
    this.diagnostic.set(null);
    this.activeAccumulated = 0;
    this.activeStartedAt = null;
    this.elapsedMs.set(0);
    this.remainingMs.set(config.timeLimitSec ? config.timeLimitSec * 1000 : null);
    this.translationPaused = false;
    this.translationVisible.set(
      config.translationPolicy === 'side' &&
        !!config.translation &&
        !this.isTranslationDisabled(config),
    );
  }

  private now(): number {
    return Date.now();
  }

  private handleRawKey(info: RawKeyInfo): void {
    this.pressedKeyCode.set(info.code);
    this.activeModifiers.set(info.modifiers);
    this.clearPressedTimer();
    this.pressedTimer = setTimeout(() => {
      this.pressedKeyCode.set(null);
    }, 120);
    if (info.silent || info.repeating) return;
    if (info.code === 'Backspace') {
      this.audio.play('backspace');
      return;
    }
    if (info.code === 'Space') {
      this.audio.play('space');
      return;
    }
    if (info.code === 'Enter') {
      this.audio.play('enter');
      return;
    }
    if (info.code === 'Tab' || info.code === 'Escape') return;
    this.audio.play('click');
  }

  private handleDiagnostic(kind: DiagnosticKind, detail?: string): void {
    this.diagnostic.set({ kind, detail });
    if (kind === 'paste-blocked') {
      this.toast.show('El pegado está bloqueado durante la práctica.', 'default');
    } else if (kind === 'unknown-altcode') {
      this.toast.error('El código Alt no produjo un carácter.');
    }
  }

  private commitChar(intent: CharIntent): void {
    const snap = this.snapshot();
    if (!snap) return;
    if (snap.phase === 'paused' || snap.phase === 'finished') return;
    this.dispatch(intent);
  }

  private dispatch(intent: Parameters<TypingEngine['dispatch']>[0]): void {
    const engine = this.engine;
    if (!engine) return;
    const before = engine.snapshot();
    const events = engine.dispatch(intent);
    const after = engine.snapshot();
    this.snapshot.set(after);
    if (before.phase === 'idle' && after.phase === 'running') {
      this.startActiveClock();
    }
    if (after.phase === 'paused' && before.phase === 'running') {
      this.pauseActiveClock();
    } else if (after.phase === 'running' && before.phase === 'paused') {
      this.startActiveClock();
    }
    this.processEvents(events, after);
    if (after.phase === 'finished') {
      this.finishFromEngine(after);
    }
  }

  private processEvents(events: EngineEvent[], snapshot: EngineSnapshot): void {
    for (const event of events) {
      if (event.kind === 'error') {
        this.audio.play(event.errorKind === 'transposition' ? 'transposition' : 'error');
        const expectedChar = snapshot.target[event.at];
        if (expectedChar) {
          const resolution = resolveChar(expectedChar);
          if (resolution.keyCode) {
            this.flashErrorKey.set(resolution.keyCode);
            if (this.errorTimer) clearTimeout(this.errorTimer);
            this.errorTimer = setTimeout(() => this.flashErrorKey.set(null), 380);
          }
        }
        if (event.pair) {
          this.transpositionChip.set({ expected: event.pair.expected, typed: event.pair.typed });
          if (this.errorTimer) clearTimeout(this.errorTimer);
          this.errorTimer = setTimeout(() => this.transpositionChip.set(null), 3200);
        }
      }
      if (event.kind === 'finished') {
        this.audio.play(event.reason === 'aborted' ? 'click' : 'complete');
      }
    }
  }

  pause(): void {
    const engine = this.engine;
    if (!engine) return;
    const snap = engine.snapshot();
    if (snap.phase !== 'running') return;
    const events = engine.dispatch({ kind: 'pause', ts: this.now() });
    const next = engine.snapshot();
    this.snapshot.set(next);
    this.pauseActiveClock();
    this.processEvents(events, next);
  }

  resume(): void {
    const engine = this.engine;
    if (!engine) return;
    const snap = engine.snapshot();
    if (snap.phase !== 'paused') return;
    const events = engine.dispatch({ kind: 'resume', ts: this.now() });
    const next = engine.snapshot();
    this.snapshot.set(next);
    this.startActiveClock();
    this.processEvents(events, next);
  }

  toggleTranslation(): void {
    const config = this.config();
    if (!config || this.isTranslationDisabled(config) || !config.translation) return;
    const opening = !this.translationVisible();
    if (opening) {
      if (config.translationPolicy !== 'side') {
        const snap = this.snapshot();
        if (snap?.phase === 'running') {
          this.pause();
          this.translationPaused = true;
        }
      }
      this.translationVisible.set(true);
    } else {
      this.translationVisible.set(false);
      if (this.translationPaused) {
        this.translationPaused = false;
        if (this.snapshot()?.phase === 'paused') this.resume();
      }
    }
  }

  openTranslationForPause(): void {
    const config = this.config();
    if (!config || this.isTranslationDisabled(config) || !config.translation) return;
    if (config.translationPolicy === 'side') {
      this.translationVisible.set(!this.translationVisible());
      return;
    }
    this.translationVisible.set(true);
    this.translationPaused = false;
  }

  private isTranslationDisabled(config: PracticeConfig): boolean {
    const policy = config.translationPolicy ?? this.settings.settings().translationPolicy;
    return policy === 'hidden';
  }

  finishManual(): void {
    const engine = this.engine;
    if (!engine) return;
    const snap = engine.snapshot();
    if (snap.phase === 'finished') return;
    engine.finish('aborted', this.now());
    const next = engine.snapshot();
    this.snapshot.set(next);
    this.pauseActiveClock();
    this.finishFromEngine(next);
  }

  restart(): void {
    const config = this.config();
    if (config) this.init(config);
  }

  private finishFromEngine(snapshot: EngineSnapshot): void {
    this.stopTimer();
    this.pauseActiveClock();
    const config = this.config();
    if (!config) return;
    if (this.resultRecord()) return;
    const reason = snapshot.finishReason ?? 'aborted';
    let status: SessionStatus = 'completed';
    if (reason === 'timeout') status = 'timeout';
    else if (reason === 'aborted') status = 'aborted';
    const endedAt = this.now();
    const startedAt = snapshot.startedAt ?? endedAt;
    const metrics = computeMetrics(snapshot);
    const statsDelta = buildStatsDelta(snapshot);
    const failedWords = extractFailedWords(snapshot.target, snapshot.errors);
    const tooShort = snapshot.activeMs < 5000;
    const lessonPassed =
      config.kind === 'lesson' && !!config.lessonId
        ? status === 'completed' && metrics.accuracy >= (config.lessonMinAccuracy ?? 95)
        : undefined;
    const record: SessionRecord = {
      id: sessionId(),
      profileId: 'local',
      kind: config.kind,
      title: config.title,
      language: config.language,
      policy: config.policy,
      startedAt,
      endedAt,
      durationActiveMs: snapshot.activeMs,
      status,
      tooShort,
      metrics,
      statsDelta,
      errors: snapshot.errors.map((e) => ({ ...e })),
      targetLength: snapshot.target.length,
      correctChars: metrics.correctChars,
      contentId: config.contentId,
      contentHash: config.contentHash,
      contentTitle: config.contentTitle,
      contentTopic: config.contentTopic,
      contentWordCount: config.contentWordCount,
      lessonId: config.lessonId,
      lessonMinAccuracy: config.lessonMinAccuracy,
      lessonPassed,
      segmentIndex: config.segmentIndex,
      segmentCount: config.segmentCount,
      adaptiveItems: config.adaptiveItems,
      failedWords,
    };
    this.resultRecord.set(record);
    this.remainingMs.set(
      config.timeLimitSec ? Math.max(0, config.timeLimitSec * 1000 - this.elapsedMs()) : null,
    );
    void this.persistResult(record, tooShort, config);
  }

  private async persistResult(
    record: SessionRecord,
    tooShort: boolean,
    config: PracticeConfig,
  ): Promise<void> {
    this.saving.set(true);
    try {
      if (config.kind === 'calibration') {
        if (!tooShort) {
          await this.progress.setTypingBaseline({
            wpm: Math.round(record.metrics.netWpm * 10) / 10,
            accuracy: Math.round(record.metrics.accuracy * 10) / 10,
            at: record.endedAt,
          });
          const saved = await this.progress.recordSession(record);
          this.saved.set(saved);
        }
      } else {
        const saved = await this.progress.recordSession(record);
        this.saved.set(saved);
      }
      if (tooShort) {
        this.saved.set(false);
        this.toast.show('La sesión fue demasiado corta y no cuenta para estadísticas.', 'default');
      } else if (this.saved()) {
        const streak = this.progress.effectiveStreak();
        if (streak > 0 && streak % 7 === 0 && record.status === 'completed') {
          this.audio.play('streak');
        }
        await this.progress.requestPersistentStorage();
      }
    } catch (error) {
      this.saveError.set(error instanceof Error ? error.message : 'No se pudo guardar la sesión.');
    } finally {
      this.saving.set(false);
    }
  }

  private startActiveClock(): void {
    if (this.activeStartedAt === null) this.activeStartedAt = this.now();
    this.startTimer();
  }

  private pauseActiveClock(): void {
    if (this.activeStartedAt !== null) {
      this.activeAccumulated += this.now() - this.activeStartedAt;
      this.activeStartedAt = null;
    }
    this.elapsedMs.set(this.currentActiveElapsed());
  }

  private currentActiveElapsed(): number {
    const running = this.activeStartedAt !== null ? this.now() - this.activeStartedAt : 0;
    return this.activeAccumulated + running;
  }

  private startTimer(): void {
    this.stopTimer();
    this.tickTimer = setInterval(() => this.tick(), 150);
    this.tick();
  }

  private stopTimer(): void {
    if (this.tickTimer !== null) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  private tick(): void {
    const elapsed = this.currentActiveElapsed();
    this.elapsedMs.set(elapsed);
    const config = this.config();
    const snap = this.snapshot();
    if (!config || !snap || snap.phase !== 'running') return;
    if (config.timeLimitSec) {
      const remaining = Math.max(0, config.timeLimitSec * 1000 - elapsed);
      this.remainingMs.set(remaining);
      if (remaining <= 0) {
        const engine = this.engine;
        if (engine) {
          engine.finish('timeout', this.now());
          const next = engine.snapshot();
          this.snapshot.set(next);
          this.pauseActiveClock();
          this.finishFromEngine(next);
        }
      }
    }
  }

  private clearPressedTimer(): void {
    if (this.pressedTimer !== null) {
      clearTimeout(this.pressedTimer);
      this.pressedTimer = null;
    }
  }

  /** Snapshots active configuration and engine for debugging/tests. */
  debugState(): { phase: string; cursor: number; targetLength: number } | null {
    const snap = this.snapshot();
    if (!snap) return null;
    return { phase: snap.phase, cursor: snap.cursor, targetLength: snap.target.length };
  }
}
