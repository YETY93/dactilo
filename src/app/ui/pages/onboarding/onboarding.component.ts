import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { I18nService } from '../../../infrastructure/i18n/i18n.service';
import { SettingsService } from '../../../application/services/settings.service';
import { ProgressService } from '../../../application/services/progress.service';
import { PracticeSetupService } from '../../../application/services/practice-setup.service';
import { AudioService } from '../../../infrastructure/audio/audio.service';
import { KeyboardDiagramComponent } from '../../components/keyboard-diagram.component';
import { type UiKey } from '../../../infrastructure/i18n/dictionaries';

const STEP_STORAGE_KEY = 'dactilo.onboarding.step';

@Component({
  selector: 'app-onboarding',
  standalone: true,
  imports: [KeyboardDiagramComponent],
  templateUrl: './onboarding.component.html',
  styleUrl: './onboarding.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OnboardingComponent {
  readonly i18n = inject(I18nService);
  readonly settings = inject(SettingsService);
  readonly progress = inject(ProgressService);
  private readonly setup = inject(PracticeSetupService);
  private readonly audio = inject(AudioService);
  private readonly router = inject(Router);

  readonly step = signal(0);
  readonly finishing = signal(false);
  readonly steps: { titleKey: UiKey; labelKey: UiKey }[] = [
    { titleKey: 'onboarding.stepWelcome', labelKey: 'onboarding.welcomeTitle' },
    { titleKey: 'onboarding.stepKeyboard', labelKey: 'onboarding.keyboardTitle' },
    { titleKey: 'onboarding.stepPrefs', labelKey: 'onboarding.prefsTitle' },
    { titleKey: 'onboarding.stepCalibrate', labelKey: 'onboarding.calibrationTitle' },
  ];

  readonly prefs = computed(() => this.settings.settings());
  readonly soundEnabled = computed(() => !this.prefs().sound.muted);
  readonly baseline = computed(() => this.progress.progress().baseline.typing);

  constructor() {
    if (typeof localStorage !== 'undefined') {
      const saved = Number(localStorage.getItem(STEP_STORAGE_KEY));
      if (Number.isInteger(saved) && saved >= 0 && saved <= 3) {
        this.step.set(saved);
      }
    }
  }

  goTo(next: number): void {
    const clamped = Math.max(0, Math.min(this.steps.length - 1, next));
    this.step.set(clamped);
    if (typeof localStorage !== 'undefined')
      localStorage.setItem(STEP_STORAGE_KEY, String(clamped));
  }

  next(): void {
    this.goTo(this.step() + 1);
  }

  back(): void {
    this.goTo(this.step() - 1);
  }

  async setSoundEnabled(enabled: boolean): Promise<void> {
    await this.settings.updateSound({ muted: !enabled });
    if (enabled) await this.previewSound();
  }

  onSoundToggle(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    void this.setSoundEnabled(target?.checked ?? false);
  }

  async previewSound(): Promise<void> {
    await this.audio.unlock();
    this.audio.play('click');
  }

  async setHandsMode(mode: 'always' | 'error' | 'hidden'): Promise<void> {
    await this.settings.update({ handsMode: mode });
  }

  async setTheme(theme: 'system' | 'light' | 'dark'): Promise<void> {
    await this.settings.update({ theme });
  }

  async finish(calibrate: boolean): Promise<void> {
    if (this.finishing()) return;
    this.finishing.set(true);
    try {
      await this.settings.completeOnboarding();
      await this.progress.requestPersistentStorage();
      if (typeof localStorage !== 'undefined') localStorage.removeItem(STEP_STORAGE_KEY);
      if (calibrate) {
        this.setup.startCalibration();
        await this.router.navigate(['/practicar']);
      } else {
        await this.router.navigate(['/inicio']);
      }
    } finally {
      this.finishing.set(false);
    }
  }
}
