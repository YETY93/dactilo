import { Injectable, computed, inject, signal } from '@angular/core';
import { z } from 'zod';
import type {
  BaselineTechnical,
  BaselineTyping,
  BigramStat,
  ContentText,
  ErrorKind,
  KeyStat,
  SessionRecord,
  Settings,
  StatCounter,
  StatsDelta,
  UserProgress,
  WordStat,
} from '../../domain/model/contracts';
import { defaultSrs, updateSrs } from '../../domain/srs/srs';
import {
  DactiloDb,
  type BackupRow,
  type KeystrokeEventRow,
} from '../../infrastructure/persistence/dactilo-db';
import { SettingsService } from './settings.service';
import { sha256Hex } from '../../infrastructure/content/content.utils';

export const APP_VERSION = '1.0.0';

export interface BackupData {
  settings: Settings | null;
  progress: UserProgress;
  sessions: SessionRecord[];
  keyStats: KeyStat[];
  bigramStats: BigramStat[];
  wordStats: WordStat[];
  contentTexts: ContentText[];
  keystrokeEvents?: KeystrokeEventRow[];
}

export interface BackupPayload {
  format: 'dactilo-backup@1';
  schemaVersion: 1;
  appVersion: string;
  exportedAt: string;
  checksum: string;
  data: BackupData;
}

export interface ImportSummary {
  newSessions: number;
  newTexts: number;
  mode: 'merge' | 'replace';
}

const backupDataSchema = z.object({
  settings: z.unknown().nullable().optional(),
  progress: z.record(z.string(), z.unknown()),
  sessions: z.array(z.record(z.string(), z.unknown())),
  keyStats: z.array(z.record(z.string(), z.unknown())),
  bigramStats: z.array(z.record(z.string(), z.unknown())),
  wordStats: z.array(z.record(z.string(), z.unknown())),
  contentTexts: z.array(z.record(z.string(), z.unknown())),
  keystrokeEvents: z.array(z.record(z.string(), z.unknown())).optional(),
});

const backupSchema = z.object({
  format: z.literal('dactilo-backup@1'),
  schemaVersion: z.number().int().min(1).max(1),
  appVersion: z.string(),
  exportedAt: z.string(),
  checksum: z.string(),
  data: backupDataSchema,
});

export function localDateKey(timestamp: number | Date): string {
  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function previousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return '';
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() - 1);
  return localDateKey(date);
}

function languageForWord(word: string, fallback: 'en' | 'es'): 'en' | 'es' | 'mixed' {
  if (/[ñáéíóúü¿¡]/i.test(word)) return 'es';
  return fallback;
}

export function createDefaultProgress(): UserProgress {
  return {
    profileId: 'local',
    baseline: { typing: null, technical: null },
    lessonsCompleted: [],
    unlockedLessons: [],
    streak: { current: 0, best: 0, lastActiveDate: null },
    totals: { activeMs: 0, sessions: 0, chars: 0 },
    dailyActivity: {},
    favorites: [],
    hiddenBuiltInIds: [],
  };
}

interface FoldState {
  progress: UserProgress;
  keyStats: Map<string, KeyStat>;
  bigramStats: Map<string, BigramStat>;
  wordStats: Map<string, WordStat>;
}

function cloneProgress(progress: UserProgress): UserProgress {
  return structuredClone(progress);
}

function foldStatsIntoState(state: FoldState, record: SessionRecord): void {
  if (record.tooShort) return;
  const now = record.endedAt;
  const delta: StatsDelta = record.statsDelta;

  for (const [keyId, counter] of Object.entries(delta.perKey)) {
    if (counter.attempts <= 0) continue;
    const existing = state.keyStats.get(keyId) ?? {
      keyId,
      attempts: 0,
      correct: 0,
      errors: 0,
      lastErrorAt: null,
      srs: defaultSrs(),
    };
    existing.attempts += counter.attempts;
    existing.correct += counter.correct;
    existing.errors += counter.errors;
    if (counter.errors > 0) existing.lastErrorAt = now;
    existing.srs = updateSrs(existing.srs, counter.errors > 0, now);
    state.keyStats.set(keyId, existing);
  }

  for (const [bigram, counter] of Object.entries(delta.perBigram)) {
    if (counter.attempts <= 0) continue;
    const existing = state.bigramStats.get(bigram) ?? {
      bigram,
      attempts: 0,
      correct: 0,
      errors: 0,
      transpositions: 0,
      lastErrorAt: null,
      srs: defaultSrs(),
    };
    existing.attempts += counter.attempts;
    existing.correct += counter.correct;
    existing.errors += counter.errors;
    existing.transpositions += counter.transpositions ?? 0;
    if (counter.errors > 0) existing.lastErrorAt = now;
    existing.srs = updateSrs(existing.srs, counter.errors > 0, now);
    state.bigramStats.set(bigram, existing);
  }

  for (const [word, counter] of Object.entries(delta.perWord)) {
    if (counter.attempts <= 0) continue;
    const existing = state.wordStats.get(word) ?? {
      word,
      language: languageForWord(word, record.language),
      attempts: 0,
      correct: 0,
      errors: 0,
      transpositions: 0,
      lastErrorAt: null,
      srs: defaultSrs(),
    };
    existing.attempts += counter.attempts;
    existing.correct += counter.correct;
    existing.errors += counter.errors;
    existing.transpositions += counter.transpositions ?? 0;
    if (counter.errors > 0) existing.lastErrorAt = now;
    existing.srs = updateSrs(existing.srs, counter.errors > 0, now);
    state.wordStats.set(word, existing);
  }

  const progress = state.progress;
  progress.totals.activeMs += record.durationActiveMs;
  progress.totals.sessions += 1;
  progress.totals.chars += delta.dailyChars;
  const dayKey = localDateKey(now);
  const day = progress.dailyActivity[dayKey] ?? { chars: 0, activeMs: 0 };
  day.chars += delta.dailyChars;
  day.activeMs += record.durationActiveMs;
  progress.dailyActivity[dayKey] = day;

  if (record.status === 'completed' || record.status === 'timeout') {
    const last = progress.streak.lastActiveDate;
    if (last !== dayKey) {
      if (last && last === previousDateKey(dayKey)) {
        progress.streak.current += 1;
      } else {
        progress.streak.current = 1;
      }
      progress.streak.lastActiveDate = dayKey;
      progress.streak.best = Math.max(progress.streak.best, progress.streak.current);
    }
  }

  if (record.kind === 'lesson' && record.lessonId && record.lessonPassed) {
    if (!progress.lessonsCompleted.includes(record.lessonId)) {
      progress.lessonsCompleted.push(record.lessonId);
    }
    if (!progress.unlockedLessons.includes(record.lessonId)) {
      progress.unlockedLessons.push(record.lessonId);
    }
  }

  if (
    progress.baseline.technical === null &&
    record.kind === 'content' &&
    record.contentTopic === 'architecture' &&
    record.language === 'en' &&
    (record.contentWordCount ?? 0) >= 80 &&
    (record.status === 'completed' || record.status === 'timeout')
  ) {
    progress.baseline.technical = {
      contentId: record.contentId ?? '',
      wpmNet: round2(record.metrics.netWpm),
      accuracy: round2(record.metrics.accuracy),
      at: record.endedAt,
    };
  }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

@Injectable({ providedIn: 'root' })
export class ProgressService {
  private readonly db = inject(DactiloDb);
  private readonly settings = inject(SettingsService);

  private readonly _progress = signal<UserProgress>(createDefaultProgress());
  private readonly _sessions = signal<SessionRecord[]>([]);
  private readonly _keyStats = signal<KeyStat[]>([]);
  private readonly _bigramStats = signal<BigramStat[]>([]);
  private readonly _wordStats = signal<WordStat[]>([]);
  private readonly _loaded = signal(false);
  private readonly _storagePersisted = signal<boolean | null>(null);
  private readonly _storageMode = signal<'persistent' | 'best-effort' | 'ephemeral'>('best-effort');
  private initPromise: Promise<void> | null = null;

  readonly progress = this._progress.asReadonly();
  readonly sessions = this._sessions.asReadonly();
  readonly keyStats = this._keyStats.asReadonly();
  readonly bigramStats = this._bigramStats.asReadonly();
  readonly wordStats = this._wordStats.asReadonly();
  readonly loaded = this._loaded.asReadonly();
  readonly storagePersisted = this._storagePersisted.asReadonly();
  readonly storageMode = this._storageMode.asReadonly();

  readonly effectiveStreak = computed(() => {
    const streak = this._progress().streak;
    if (!streak.lastActiveDate) return 0;
    const today = localDateKey(new Date());
    if (streak.lastActiveDate === today || streak.lastActiveDate === previousDateKey(today)) {
      return streak.current;
    }
    return 0;
  });

  readonly validSessions = computed(() =>
    this._sessions()
      .filter((s) => !s.tooShort)
      .sort((a, b) => b.startedAt - a.startedAt),
  );

  readonly averageAccuracy = computed(() => {
    const sessions = this.validSessions().filter((s) => s.kind !== 'calibration');
    if (sessions.length === 0) return null;
    return sessions.reduce((sum, s) => sum + s.metrics.accuracy, 0) / sessions.length;
  });

  readonly latestNetWpm = computed(() => {
    const found = this.validSessions().find((s) => s.kind !== 'calibration');
    return found ? found.metrics.netWpm : null;
  });

  readonly weakBigrams = computed(() =>
    [...this._bigramStats()]
      .filter((b) => b.errors > 0 && b.attempts >= 2)
      .sort((a, b) => b.errors / b.attempts - a.errors / a.attempts || b.errors - a.errors)
      .slice(0, 6),
  );

  readonly weakWords = computed(() =>
    [...this._wordStats()]
      .filter((w) => w.errors > 0)
      .sort((a, b) => b.errors - a.errors || a.word.localeCompare(b.word))
      .slice(0, 8),
  );

  readonly weakKeys = computed(() =>
    [...this._keyStats()]
      .filter((k) => k.errors > 0 && k.attempts >= 2)
      .sort((a, b) => b.errors / b.attempts - a.errors / a.attempts || b.errors - a.errors)
      .slice(0, 8),
  );

  readonly errorTotals = computed(() => {
    const totals: Record<ErrorKind, number> = {
      substitution: 0,
      transposition: 0,
      diacritic: 0,
      case: 0,
      space: 0,
    };
    for (const session of this._sessions()) {
      if (session.tooShort) continue;
      for (const kind of Object.keys(totals) as ErrorKind[]) {
        totals[kind] += session.metrics.errorsByType[kind] ?? 0;
      }
    }
    return totals;
  });

  init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.load();
    return this.initPromise;
  }

  private async load(): Promise<void> {
    const available = await this.db.ensureOpen();
    if (!available) {
      this._storageMode.set('ephemeral');
      this._loaded.set(true);
      return;
    }
    try {
      let progress = await this.db.progress.get('local');
      if (!progress) {
        progress = createDefaultProgress();
        await this.db.progress.put(progress);
      } else {
        progress = {
          ...createDefaultProgress(),
          ...progress,
          baseline: { ...createDefaultProgress().baseline, ...progress.baseline },
        };
      }
      const [sessions, keyStats, bigramStats, wordStats] = await Promise.all([
        this.db.sessions.orderBy('startedAt').reverse().toArray(),
        this.db.keyStats.toArray(),
        this.db.bigramStats.toArray(),
        this.db.wordStats.toArray(),
      ]);
      this._progress.set(progress);
      this._sessions.set(sessions);
      this._keyStats.set(keyStats);
      this._bigramStats.set(bigramStats);
      this._wordStats.set(wordStats);
      this._storageMode.set('best-effort');
    } catch {
      this._storageMode.set('ephemeral');
    } finally {
      this._loaded.set(true);
    }
  }

  async reload(): Promise<void> {
    this.initPromise = null;
    await this.load();
  }

  async requestPersistentStorage(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
      this._storagePersisted.set(false);
      return;
    }
    try {
      const already = await navigator.storage.persisted?.();
      const granted = already ?? (await navigator.storage.persist());
      this._storagePersisted.set(granted);
      this._storageMode.set(granted ? 'persistent' : 'best-effort');
    } catch {
      this._storagePersisted.set(false);
    }
  }

  async getStorageEstimate(): Promise<{ usage: number; quota: number } | null> {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
    try {
      const estimate = await navigator.storage.estimate();
      return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 };
    } catch {
      return null;
    }
  }

  /**
   * Saves a session and folds its statsDelta into aggregates and progress.
   * Returns false when the session is too short and was not persisted.
   */
  async recordSession(record: SessionRecord): Promise<boolean> {
    await this.init();
    const tooShort = record.durationActiveMs < 5000;
    if (tooShort) return false;
    const normalized: SessionRecord = { ...record, tooShort: false };

    const available = await this.db.ensureOpen();
    if (available) {
      try {
        let saved = true;
        await this.db.transaction(
          'rw',
          [
            this.db.sessions,
            this.db.keyStats,
            this.db.bigramStats,
            this.db.wordStats,
            this.db.progress,
          ],
          async () => {
            const existing = await this.db.sessions.get(normalized.id);
            if (existing) {
              saved = false;
              return;
            }
            const storedProgress = await this.db.progress.get('local');
            const state: FoldState = {
              progress: cloneProgress(storedProgress ?? this._progress()),
              keyStats: new Map(
                this._keyStats().map((k) => [k.keyId, { ...k, srs: { ...k.srs } }]),
              ),
              bigramStats: new Map(
                this._bigramStats().map((b) => [b.bigram, { ...b, srs: { ...b.srs } }]),
              ),
              wordStats: new Map(
                this._wordStats().map((w) => [w.word, { ...w, srs: { ...w.srs } }]),
              ),
            };
            await this.db.sessions.put(normalized);
            foldStatsIntoState(state, normalized);
            await this.db.keyStats.bulkPut([...state.keyStats.values()]);
            await this.db.bigramStats.bulkPut([...state.bigramStats.values()]);
            await this.db.wordStats.bulkPut([...state.wordStats.values()]);
            await this.db.progress.put(state.progress);
            this._progress.set(state.progress);
            this._sessions.update((items) => [
              normalized,
              ...items.filter((s) => s.id !== normalized.id),
            ]);
            this._keyStats.set([...state.keyStats.values()]);
            this._bigramStats.set([...state.bigramStats.values()]);
            this._wordStats.set([...state.wordStats.values()]);
          },
        );
        return saved;
      } catch {
        // fall through to in-memory fold
      }
    }

    const state: FoldState = {
      progress: cloneProgress(this._progress()),
      keyStats: new Map(this._keyStats().map((k) => [k.keyId, { ...k, srs: { ...k.srs } }])),
      bigramStats: new Map(this._bigramStats().map((b) => [b.bigram, { ...b, srs: { ...b.srs } }])),
      wordStats: new Map(this._wordStats().map((w) => [w.word, { ...w, srs: { ...w.srs } }])),
    };
    foldStatsIntoState(state, normalized);
    this._progress.set(state.progress);
    this._sessions.update((items) => [normalized, ...items.filter((s) => s.id !== normalized.id)]);
    this._keyStats.set([...state.keyStats.values()]);
    this._bigramStats.set([...state.bigramStats.values()]);
    this._wordStats.set([...state.wordStats.values()]);
    return true;
  }

  async setTypingBaseline(baseline: BaselineTyping): Promise<void> {
    await this.init();
    const next = cloneProgress(this._progress());
    next.baseline.typing = baseline;
    await this.persistProgress(next);
  }

  async setTechnicalBaseline(baseline: BaselineTechnical | null): Promise<void> {
    await this.init();
    const next = cloneProgress(this._progress());
    next.baseline.technical = baseline;
    await this.persistProgress(next);
  }

  async toggleFavorite(id: string): Promise<boolean> {
    await this.init();
    const next = cloneProgress(this._progress());
    const index = next.favorites.indexOf(id);
    let added = false;
    if (index >= 0) next.favorites.splice(index, 1);
    else {
      next.favorites.push(id);
      added = true;
    }
    await this.persistProgress(next);
    return added;
  }

  async toggleHiddenBuiltIn(id: string): Promise<boolean> {
    await this.init();
    const next = cloneProgress(this._progress());
    const index = next.hiddenBuiltInIds.indexOf(id);
    let hidden = false;
    if (index >= 0) next.hiddenBuiltInIds.splice(index, 1);
    else {
      next.hiddenBuiltInIds.push(id);
      hidden = true;
    }
    await this.persistProgress(next);
    return hidden;
  }

  async persistProgress(progress: UserProgress): Promise<void> {
    this._progress.set(progress);
    const available = await this.db.ensureOpen();
    if (available) {
      try {
        await this.db.progress.put(progress);
      } catch {
        // keep in memory
      }
    }
  }

  async buildBackup(includeRaw = false): Promise<BackupPayload> {
    await this.init();
    const available = await this.db.ensureOpen();
    let sessions = this._sessions();
    let keyStats = this._keyStats();
    let bigramStats = this._bigramStats();
    let wordStats = this._wordStats();
    let contentTexts: ContentText[] = [];
    let keystrokeEvents: KeystrokeEventRow[] | undefined;
    if (available) {
      try {
        sessions = await this.db.sessions.toArray();
        keyStats = await this.db.keyStats.toArray();
        bigramStats = await this.db.bigramStats.toArray();
        wordStats = await this.db.wordStats.toArray();
        contentTexts = await this.db.contentTexts.toArray();
        if (includeRaw) keystrokeEvents = await this.db.keystrokeEvents.toArray();
      } catch {
        // use in-memory data
      }
    }
    const data: BackupData = {
      settings: this.settings.settings(),
      progress: this._progress(),
      sessions,
      keyStats,
      bigramStats,
      wordStats,
      contentTexts,
      ...(includeRaw ? { keystrokeEvents: keystrokeEvents ?? [] } : {}),
    };
    const checksum = await sha256Hex(JSON.stringify(data));
    return {
      format: 'dactilo-backup@1',
      schemaVersion: 1,
      appVersion: APP_VERSION,
      exportedAt: new Date().toISOString(),
      checksum,
      data,
    };
  }

  parseBackup(jsonText: string): BackupPayload {
    let raw: unknown;
    try {
      raw = JSON.parse(jsonText) as unknown;
    } catch (error) {
      throw new Error(`JSON inválido: ${error instanceof Error ? error.message : 'formato'}`);
    }
    const parsed = backupSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      );
    }
    return raw as BackupPayload;
  }

  async importBackup(payload: BackupPayload, mode: 'merge' | 'replace'): Promise<ImportSummary> {
    await this.init();
    await this.verifyChecksum(payload);
    const available = await this.db.ensureOpen();
    if (mode === 'replace') {
      if (available) {
        try {
          const current = await this.buildBackup(false);
          await this.db.backups.add({
            id: `backup-${Date.now()}`,
            createdAt: Date.now(),
            reason: 'before-replace',
            schemaVersion: 1,
            payload: current,
          } satisfies BackupRow);
          const backups = await this.db.backups.orderBy('createdAt').reverse().toArray();
          if (backups.length > 3) {
            await this.db.backups.bulkDelete(backups.slice(3).map((b) => b.id));
          }
        } catch {
          // backup copy is best effort
        }
        await this.db.transaction(
          'rw',
          [
            this.db.sessions,
            this.db.keystrokeEvents,
            this.db.keyStats,
            this.db.bigramStats,
            this.db.wordStats,
            this.db.contentTexts,
            this.db.progress,
            this.db.settings,
          ],
          async () => {
            await Promise.all([
              this.db.sessions.clear(),
              this.db.keystrokeEvents.clear(),
              this.db.keyStats.clear(),
              this.db.bigramStats.clear(),
              this.db.wordStats.clear(),
              this.db.contentTexts.clear(),
              this.db.progress.clear(),
            ]);
            const progress = {
              ...createDefaultProgress(),
              ...payload.data.progress,
            } as UserProgress;
            await this.db.progress.put(progress);
            if (payload.data.sessions.length) await this.db.sessions.bulkPut(payload.data.sessions);
            if (payload.data.keyStats.length) await this.db.keyStats.bulkPut(payload.data.keyStats);
            if (payload.data.bigramStats.length)
              await this.db.bigramStats.bulkPut(payload.data.bigramStats);
            if (payload.data.wordStats.length)
              await this.db.wordStats.bulkPut(payload.data.wordStats);
            if (payload.data.contentTexts.length)
              await this.db.contentTexts.bulkPut(payload.data.contentTexts);
            if (payload.data.keystrokeEvents?.length)
              await this.db.keystrokeEvents.bulkPut(payload.data.keystrokeEvents);
            if (payload.data.settings)
              await this.db.settings.put(payload.data.settings as Settings);
          },
        );
        await this.reload();
        await this.settings.reload();
        if (payload.data.settings) {
          // ensure in-memory settings reflect imported row
          this.settings.settings();
        }
      } else {
        const state: FoldState = {
          progress: createDefaultProgress(),
          keyStats: new Map(),
          bigramStats: new Map(),
          wordStats: new Map(),
        };
        for (const session of payload.data.sessions) {
          if (!session.tooShort) foldStatsIntoState(state, session);
        }
        this._progress.set({ ...state.progress, ...payload.data.progress });
        this._sessions.set(payload.data.sessions);
        this._keyStats.set(payload.data.keyStats);
        this._bigramStats.set(payload.data.bigramStats);
        this._wordStats.set(payload.data.wordStats);
      }
      return {
        newSessions: payload.data.sessions.length,
        newTexts: payload.data.contentTexts.length,
        mode,
      };
    }

    // merge (idempotent, uses statsDelta of new sessions only)
    const existingSessionIds = new Set(this._sessions().map((s) => s.id));
    const newSessions = payload.data.sessions.filter((s) => !existingSessionIds.has(s.id));
    const state: FoldState = {
      progress: cloneProgress(this._progress()),
      keyStats: new Map(this._keyStats().map((k) => [k.keyId, { ...k, srs: { ...k.srs } }])),
      bigramStats: new Map(this._bigramStats().map((b) => [b.bigram, { ...b, srs: { ...b.srs } }])),
      wordStats: new Map(this._wordStats().map((w) => [w.word, { ...w, srs: { ...w.srs } }])),
    };
    for (const session of newSessions) {
      if (!session.tooShort) foldStatsIntoState(state, session);
    }
    // merge preferences unions
    const importedProgress = payload.data.progress as Partial<UserProgress>;
    for (const favorite of importedProgress.favorites ?? []) {
      if (!state.progress.favorites.includes(favorite)) state.progress.favorites.push(favorite);
    }
    for (const hidden of importedProgress.hiddenBuiltInIds ?? []) {
      if (!state.progress.hiddenBuiltInIds.includes(hidden))
        state.progress.hiddenBuiltInIds.push(hidden);
    }
    for (const lesson of importedProgress.lessonsCompleted ?? []) {
      if (!state.progress.lessonsCompleted.includes(lesson))
        state.progress.lessonsCompleted.push(lesson);
    }
    for (const lesson of importedProgress.unlockedLessons ?? []) {
      if (!state.progress.unlockedLessons.includes(lesson))
        state.progress.unlockedLessons.push(lesson);
    }
    if (state.progress.baseline.typing === null && importedProgress.baseline?.typing) {
      state.progress.baseline.typing = importedProgress.baseline.typing;
    }
    if (state.progress.baseline.technical === null && importedProgress.baseline?.technical) {
      state.progress.baseline.technical = importedProgress.baseline.technical;
    }

    const existingTexts = new Map<string, ContentText>();
    if (available) {
      try {
        for (const text of await this.db.contentTexts.toArray()) existingTexts.set(text.id, text);
      } catch {
        // ignore
      }
    }
    const newTexts: ContentText[] = [];
    for (const text of payload.data.contentTexts) {
      const existing = existingTexts.get(text.id);
      if (!existing) {
        existingTexts.set(text.id, text);
        newTexts.push(text);
      } else if ((text.updatedAt ?? '') > (existing.updatedAt ?? '')) {
        existingTexts.set(text.id, text);
        newTexts.push(text);
      }
    }

    if (available) {
      await this.db.transaction(
        'rw',
        [
          this.db.sessions,
          this.db.keyStats,
          this.db.bigramStats,
          this.db.wordStats,
          this.db.progress,
          this.db.contentTexts,
        ],
        async () => {
          if (newSessions.length) await this.db.sessions.bulkPut(newSessions);
          await this.db.keyStats.bulkPut([...state.keyStats.values()]);
          await this.db.bigramStats.bulkPut([...state.bigramStats.values()]);
          await this.db.wordStats.bulkPut([...state.wordStats.values()]);
          await this.db.progress.put(state.progress);
          if (newTexts.length) await this.db.contentTexts.bulkPut(newTexts);
        },
      );
    }
    this._progress.set(state.progress);
    this._sessions.update((items) => [...newSessions, ...items]);
    this._keyStats.set([...state.keyStats.values()]);
    this._bigramStats.set([...state.bigramStats.values()]);
    this._wordStats.set([...state.wordStats.values()]);
    return { newSessions: newSessions.length, newTexts: newTexts.length, mode };
  }

  async verifyChecksum(payload: BackupPayload): Promise<void> {
    const expected = await sha256Hex(JSON.stringify(payload.data));
    if (expected !== payload.checksum) {
      throw new Error('checksum inválido; el archivo pudo haber sido alterado o dañado.');
    }
  }

  async resetProgress(): Promise<void> {
    await this.init();
    const available = await this.db.ensureOpen();
    if (available) {
      try {
        const current = await this.buildBackup(false);
        await this.db.backups.add({
          id: `backup-${Date.now()}`,
          createdAt: Date.now(),
          reason: 'before-reset',
          schemaVersion: 1,
          payload: current,
        });
      } catch {
        // best effort backup
      }
      await this.db.transaction(
        'rw',
        [
          this.db.sessions,
          this.db.keystrokeEvents,
          this.db.keyStats,
          this.db.bigramStats,
          this.db.wordStats,
          this.db.contentTexts,
          this.db.progress,
        ],
        async () => {
          await Promise.all([
            this.db.sessions.clear(),
            this.db.keystrokeEvents.clear(),
            this.db.keyStats.clear(),
            this.db.bigramStats.clear(),
            this.db.wordStats.clear(),
            this.db.contentTexts.clear(),
          ]);
          await this.db.progress.put(createDefaultProgress());
        },
      );
    }
    this._progress.set(createDefaultProgress());
    this._sessions.set([]);
    this._keyStats.set([]);
    this._bigramStats.set([]);
    this._wordStats.set([]);
  }
}
