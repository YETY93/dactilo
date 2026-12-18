import { Injectable, effect, inject, signal } from '@angular/core';
import type { Settings, SoundSettings } from '../../domain/model/contracts';
import { DactiloDb } from '../../infrastructure/persistence/dactilo-db';

export const DEFAULT_SETTINGS: Settings = {
  profileId: 'local',
  uiLang: 'es',
  theme: 'system',
  palette: 'default',
  fontSizeScale: 1,
  fontFamily: 'mono',
  handsMode: 'hidden',
  sound: {
    muted: false,
    volume: 0.55,
    pack: 'synth',
    events: {
      click: true,
      error: true,
      transposition: true,
      complete: true,
      streak: true,
    },
  },
  translationPolicy: 'pause',
  altCodeHints: true,
  defaultPolicy: 'strict',
  idleThresholdMs: 5000,
  idleCloseMs: 300_000,
  lastExportAt: null,
  retention: { sessions: 200, eventsDays: 90 },
  showFingerHints: true,
  announceFingerHints: false,
  reduceMotion: false,
  onboardingCompleted: false,
  logicalLayout: 'en-US',
};

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly db = inject(DactiloDb);
  private readonly _settings = signal<Settings>({ ...DEFAULT_SETTINGS });
  private readonly _loaded = signal(false);
  private initPromise: Promise<void> | null = null;

  readonly settings = this._settings.asReadonly();
  readonly loaded = this._loaded.asReadonly();

  constructor() {
    effect(() => {
      this.applyAppearance(this._settings());
    });
    if (typeof window !== 'undefined' && window.matchMedia) {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      media.addEventListener?.('change', () => this.applyAppearance(this._settings()));
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
      reduced.addEventListener?.('change', () => this.applyAppearance(this._settings()));
    }
  }

  init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.load();
    return this.initPromise;
  }

  private async load(): Promise<void> {
    const available = await this.db.ensureOpen();
    if (available) {
      try {
        const stored = await this.db.settings.get('local');
        if (stored) {
          this._settings.set(this.mergeWithDefaults(stored));
        } else {
          await this.db.settings.put(this._settings());
        }
      } catch {
        // fall back to defaults in memory
      }
    }
    this._loaded.set(true);
  }

  async reload(): Promise<void> {
    const available = await this.db.ensureOpen();
    if (!available) return;
    try {
      const stored = await this.db.settings.get('local');
      if (stored) this._settings.set(this.mergeWithDefaults(stored));
    } catch {
      // keep current in-memory settings
    }
  }

  async update(partial: Partial<Settings>): Promise<void> {
    const current = this._settings();
    const next: Settings = {
      ...current,
      ...partial,
      sound: partial.sound
        ? {
            ...current.sound,
            ...partial.sound,
            events: { ...current.sound.events, ...(partial.sound.events ?? {}) },
          }
        : current.sound,
      retention: { ...current.retention, ...(partial.retention ?? {}) },
    };
    this._settings.set(next);
    const available = await this.db.ensureOpen();
    if (available) {
      try {
        await this.db.settings.put(next);
      } catch {
        // keep in memory; UI may warn
      }
    }
  }

  async updateSound(partial: Partial<SoundSettings>): Promise<void> {
    const current = this._settings().sound;
    await this.update({
      sound: {
        ...current,
        ...partial,
        events: { ...current.events, ...(partial.events ?? {}) },
      },
    });
  }

  async updateSoundEvent(event: keyof SoundSettings['events'], value: boolean): Promise<void> {
    const current = this._settings().sound;
    await this.updateSound({ events: { ...current.events, [event]: value } });
  }

  async completeOnboarding(): Promise<void> {
    await this.update({ onboardingCompleted: true });
  }

  private mergeWithDefaults(stored: Partial<Settings>): Settings {
    return {
      ...DEFAULT_SETTINGS,
      ...stored,
      sound: {
        ...DEFAULT_SETTINGS.sound,
        ...(stored.sound ?? {}),
        events: {
          ...DEFAULT_SETTINGS.sound.events,
          ...(stored.sound?.events ?? {}),
        },
      },
      retention: {
        ...DEFAULT_SETTINGS.retention,
        ...(stored.retention ?? {}),
      },
    };
  }

  private applyAppearance(settings: Settings): void {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    let resolvedTheme: 'light' | 'dark' = 'light';
    if (settings.theme === 'dark') {
      resolvedTheme = 'dark';
    } else if (settings.theme === 'light') {
      resolvedTheme = 'light';
    } else if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      resolvedTheme = 'dark';
    }
    root.dataset['theme'] = resolvedTheme;
    root.dataset['palette'] = settings.palette;
    root.dataset['font'] = settings.fontFamily;
    root.style.setProperty('--font-scale', String(settings.fontSizeScale));
    const mediaReduced =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false;
    root.dataset['reduceMotion'] = settings.reduceMotion || mediaReduced ? 'true' : 'false';
    root.lang = settings.uiLang;
  }
}
