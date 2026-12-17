/**
 * Dactilo domain contracts.
 * These types are the frozen contract between domain, application, infrastructure and UI.
 * Changes require an ADR update and coordination.
 */

// ── Input / engine ────────────────────────────────────────────────────────────

export type AdvancePolicy = 'strict' | 'tolerant' | 'free';

export type ProducedBy = 'layout' | 'shift' | 'altcode' | 'deadkey' | 'ime';

export type ErrorKind = 'substitution' | 'transposition' | 'diacritic' | 'case' | 'space';

export type DiagnosticKind =
  'char-not-produced' | 'unknown-altcode' | 'keyrepeat' | 'paste-blocked' | 'extra-char';

export type SessionKind =
  'lesson' | 'content' | 'drill' | 'test' | 'adaptive' | 'failed' | 'custom' | 'calibration';

export type SessionStatus = 'completed' | 'timeout' | 'aborted' | 'abandoned';

export type Phase = 'idle' | 'running' | 'paused' | 'finished';

export type FinishReason = 'completed' | 'timeout' | 'aborted';

export type CharVisualStatus =
  'untouched' | 'current' | 'correct' | 'corrected' | 'error' | 'transposition' | 'pending';

export type FingerId =
  | 'pinky-left'
  | 'ring-left'
  | 'middle-left'
  | 'index-left'
  | 'thumb-left'
  | 'thumb-right'
  | 'thumb'
  | 'index-right'
  | 'middle-right'
  | 'ring-right'
  | 'pinky-right';

export type Hand = 'left' | 'right' | 'both';

export interface FingerInfo {
  id: FingerId;
  hand: Hand;
  labelEs: string;
  labelEn: string;
  /** CSS color token name, e.g. 'finger-pinky-left'. */
  colorToken: string;
}

export interface LayoutKey {
  code: string;
  legend: string;
  shiftLegend?: string;
  zone: 'main' | 'fn' | 'nav' | 'numpad' | 'arrows';
  /** Geometry in layout units (u). */
  x: number;
  y: number;
  w: number;
  h: number;
  fingerId?: FingerId;
  hand?: Hand;
  isHomeKey?: boolean;
  isModifier?: boolean;
}

export interface LayoutProfile {
  id: string;
  name: string;
  units: string;
  width: number;
  height: number;
  keys: LayoutKey[];
}

export interface CharIntent {
  kind: 'char';
  char: string;
  physicalCodes: string[];
  producedBy: ProducedBy;
  ts: number;
}

export interface BackspaceIntent {
  kind: 'backspace';
  ts: number;
}

export interface PauseIntent {
  kind: 'pause';
  ts: number;
}

export interface ResumeIntent {
  kind: 'resume';
  ts: number;
}

export interface AbortIntent {
  kind: 'abort';
  ts: number;
}

export type Intent = CharIntent | BackspaceIntent | PauseIntent | ResumeIntent | AbortIntent;

export interface PendingSwap {
  at: number;
  char: string;
  ts: number;
}

export interface ErrorRecord {
  at: number;
  errorKind: ErrorKind;
  expected: string;
  got: string;
  pair?: { expected: string; typed: string };
  policyEffect: 'rejected' | 'committed';
}

export interface AttemptRecord {
  at: number;
  expectedKeyId: string;
  outcome: 'correct' | 'error' | 'transposition';
  errorKind?: ErrorKind;
  committed: boolean;
  ts: number;
}

export type EngineEvent =
  | { kind: 'started'; ts: number }
  | { kind: 'correct'; at: number; corrected: boolean }
  | {
      kind: 'error';
      errorKind: ErrorKind;
      at: number;
      expected: string;
      got: string;
      pair?: { expected: string; typed: string };
      policyEffect: 'rejected' | 'committed';
    }
  | { kind: 'pendingSwap'; at: number; expected: string; got: string }
  | { kind: 'pendingCleared'; at: number; reason: 'backspace' | 'transposition' | 'other' }
  | {
      kind: 'advanced';
      from: number;
      to: number;
      outcome: 'correct' | 'error' | 'transposition';
    }
  | { kind: 'rewound'; from: number; to: number }
  | { kind: 'paused' }
  | { kind: 'resumed' }
  | { kind: 'finished'; reason: FinishReason }
  | { kind: 'diagnostic'; diagnostic: DiagnosticKind; detail?: string };

export interface EngineOptions {
  targetText: string;
  policy: AdvancePolicy;
  /** Default false (lecciones strict no permiten borrar). */
  allowBackspaceInStrict?: boolean;
  /** Default 5000 ms. */
  idleThresholdMs?: number;
  /** Maps an expected character to a stable stat key (KeyX or char:ñ). */
  keyForChar?: (char: string) => string;
}

export interface CharCell {
  status: CharVisualStatus;
  typed?: string;
  corrected?: boolean;
}

export interface EngineSnapshot {
  target: string;
  policy: AdvancePolicy;
  cursor: number;
  phase: Phase;
  finishReason?: FinishReason;
  cells: CharCell[];
  pending: PendingSwap | null;
  startedAt: number | null;
  lastEventTs: number | null;
  activeMs: number;
  correctKeystrokes: number;
  wrongKeystrokes: number;
  errorEvents: number;
  errorsByType: Record<ErrorKind, number>;
  corrections: number;
  physicalKeypresses: number;
  /** Timestamps (active clock offset in ms) of correct character keystrokes. */
  correctEvents: { ts: number; activeOffsetMs: number }[];
  errors: ErrorRecord[];
  attempts: AttemptRecord[];
  correctedPositions: number[];
  completed: boolean;
}

export interface EngineMetrics {
  grossWpm: number;
  netWpm: number;
  cpm: number;
  accuracy: number;
  consistency: number | null;
  activeMs: number;
  correctChars: number;
  totalCharKeystrokes: number;
  errorEvents: number;
  errorsByType: Record<ErrorKind, number>;
  corrections: number;
  physicalKeypresses: number;
}

export interface SrsState {
  ef: number;
  intervalDays: number;
  repetitions: number;
  dueDate: number | null;
  lastReviewedAt: number | null;
}

export interface StatCounter {
  attempts: number;
  correct: number;
  errors: number;
  transpositions?: number;
}

export interface StatsDelta {
  perKey: Record<string, StatCounter>;
  perBigram: Record<string, StatCounter>;
  perWord: Record<string, StatCounter>;
  dailyChars: number;
  activeMs: number;
}

// ── Content ──────────────────────────────────────────────────────────────────

export type ContentLanguage = 'en' | 'es';
export type ContentLevel = 'beginner' | 'intermediate' | 'advanced';
export type ContentTopic = 'architecture' | 'story' | 'general' | 'drill' | 'vocabulary';

export interface GlossaryTerm {
  term: string;
  translation: string;
  definition?: string;
}

export interface ContentSource {
  name: string;
  author?: string;
  url?: string;
  license: string;
}

export interface ContentSegment {
  index: number;
  en: string;
  es?: string;
}

export interface ContentText {
  id: string;
  slug: string;
  title: string;
  titleEs?: string;
  language: ContentLanguage;
  level: ContentLevel;
  difficulty: number;
  topic: ContentTopic;
  tags: string[];
  estimatedMinutes: number;
  wordCount: number;
  charCount: number;
  source: ContentSource;
  contentHash: string;
  segments: ContentSegment[];
  glossary: GlossaryTerm[];
  createdAt: string;
  updatedAt: string;
  builtIn: boolean;
}

export interface DrillDef {
  id: string;
  title: string;
  titleEn?: string;
  description?: string;
  language: ContentLanguage;
  kind: 'lesson' | 'drill';
  level: ContentLevel;
  order: number;
  policy: AdvancePolicy;
  minAccuracy: number;
  estimatedMinutes: number;
  tags: string[];
  altCodeHints: boolean;
  targetTexts: string[];
}

// ── Persistence, settings, progress, sessions ────────────────────────────────

export interface SessionRecord {
  id: string;
  profileId: 'local';
  kind: SessionKind;
  title: string;
  language: ContentLanguage;
  policy: AdvancePolicy;
  startedAt: number;
  endedAt: number;
  durationActiveMs: number;
  status: SessionStatus;
  tooShort: boolean;
  metrics: EngineMetrics;
  statsDelta: StatsDelta;
  errors: ErrorRecord[];
  targetLength: number;
  correctChars: number;
  contentId?: string;
  contentHash?: string;
  contentTitle?: string;
  contentTopic?: ContentTopic;
  contentWordCount?: number;
  lessonId?: string;
  lessonMinAccuracy?: number;
  lessonPassed?: boolean;
  segmentIndex?: number;
  segmentCount?: number;
  adaptiveItems?: string[];
  failedWords?: string[];
}

export interface KeyStat {
  keyId: string;
  attempts: number;
  correct: number;
  errors: number;
  lastErrorAt: number | null;
  srs: SrsState;
}

export interface BigramStat {
  bigram: string;
  attempts: number;
  correct: number;
  errors: number;
  transpositions: number;
  lastErrorAt: number | null;
  srs: SrsState;
}

export interface WordStat {
  word: string;
  language: ContentLanguage | 'mixed';
  attempts: number;
  correct: number;
  errors: number;
  transpositions: number;
  lastErrorAt: number | null;
  srs: SrsState;
}

export interface SoundSettings {
  muted: boolean;
  volume: number;
  pack: string;
  events: {
    click: boolean;
    error: boolean;
    transposition: boolean;
    complete: boolean;
    streak: boolean;
  };
}

export interface Settings {
  profileId: string;
  uiLang: 'es' | 'en';
  theme: 'system' | 'light' | 'dark';
  palette: 'default' | 'deuteranopia' | 'protanopia' | 'tritanopia';
  fontSizeScale: number;
  fontFamily: 'system' | 'mono';
  handsMode: 'always' | 'error' | 'hidden';
  sound: SoundSettings;
  translationPolicy: 'pause' | 'side' | 'hidden';
  altCodeHints: boolean;
  defaultPolicy: AdvancePolicy;
  idleThresholdMs: number;
  idleCloseMs: number;
  lastExportAt: number | null;
  retention: { sessions: number; eventsDays: number };
  showFingerHints: boolean;
  announceFingerHints: boolean;
  reduceMotion: boolean;
  onboardingCompleted: boolean;
  logicalLayout: 'en-US';
}

export interface BaselineTyping {
  wpm: number;
  accuracy: number;
  at: number;
}

export interface BaselineTechnical {
  contentId: string;
  wpmNet: number;
  accuracy: number;
  at: number;
}

export interface StreakState {
  current: number;
  best: number;
  lastActiveDate: string | null;
}

export interface DailyActivity {
  chars: number;
  activeMs: number;
}

export interface UserProgress {
  profileId: 'local';
  baseline: {
    typing: BaselineTyping | null;
    technical: BaselineTechnical | null;
  };
  lessonsCompleted: string[];
  unlockedLessons: string[];
  streak: StreakState;
  totals: { activeMs: number; sessions: number; chars: number };
  dailyActivity: Record<string, DailyActivity>;
  favorites: string[];
  hiddenBuiltInIds: string[];
  onboardingStep?: number;
}

export interface PracticeConfig {
  kind: SessionKind;
  title: string;
  subtitle?: string;
  targetText: string;
  policy: AdvancePolicy;
  language: ContentLanguage;
  contentId?: string;
  contentHash?: string;
  contentTitle?: string;
  contentTopic?: ContentTopic;
  contentWordCount?: number;
  titleEs?: string;
  lessonId?: string;
  lessonMinAccuracy?: number;
  segmentIndex?: number;
  segmentCount?: number;
  translation?: string;
  glossary?: GlossaryTerm[];
  translationPolicy?: 'pause' | 'side' | 'hidden';
  timeLimitSec?: number;
  adaptiveItems?: string[];
  allowBackspaceInStrict?: boolean;
  altCodeHints?: boolean;
}

// ── Keyboard resolution ──────────────────────────────────────────────────────

export interface CharResolution {
  char: string;
  /** Stable key for key stats: key code (KeyF) or synthetic char:ñ. */
  expectedKeyId: string;
  keyCode: string | null;
  shift: boolean;
  fingerIds: FingerId[];
  altCode?: number;
  altCodeDigits?: string;
  physicalCodes: string[];
  isDirect: boolean;
}
