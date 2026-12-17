import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { I18nService } from '../../../infrastructure/i18n/i18n.service';
import { SettingsService } from '../../../application/services/settings.service';
import { ProgressService, APP_VERSION } from '../../../application/services/progress.service';
import { ContentService } from '../../../infrastructure/content/content.service';
import { AudioService, type SoundKind } from '../../../infrastructure/audio/audio.service';
import { PracticeSetupService } from '../../../application/services/practice-setup.service';
import { ToastService } from '../../../application/services/toast.service';
import type { SoundSettings } from '../../../domain/model/contracts';

@Component({
  selector: 'app-settings',
  standalone: true,
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsComponent {
  readonly i18n = inject(I18nService);
  readonly settings = inject(SettingsService);
  readonly progress = inject(ProgressService);
  readonly content = inject(ContentService);
  private readonly audio = inject(AudioService);
  private readonly setup = inject(PracticeSetupService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly importFileInput = viewChild<ElementRef<HTMLInputElement>>('importFileInput');

  readonly appVersion = APP_VERSION;
  readonly prefs = this.settings.settings;

  readonly includeRaw = signal(false);
  readonly importMode = signal<'merge' | 'replace'>('merge');
  readonly importFile = signal<File | null>(null);
  readonly importFileName = signal('');
  readonly importing = signal(false);
  readonly exporting = signal(false);
  readonly resetConfirmText = signal('');
  readonly resetting = signal(false);
  readonly storageEstimate = signal<{ usage: number; quota: number } | null>(null);
  readonly storageLoading = signal(false);

  readonly resetKeyword = computed(() => (this.i18n.lang() === 'en' ? 'DELETE' : 'BORRAR'));
  readonly canReset = computed(
    () => this.resetConfirmText().trim().toUpperCase() === this.resetKeyword(),
  );
  readonly exportReminder = computed(() => {
    const last = this.prefs().lastExportAt;
    if (!last) return true;
    return Date.now() - last > 30 * 24 * 60 * 60 * 1000;
  });
  readonly lastExportLabel = computed(() => {
    const last = this.prefs().lastExportAt;
    if (!last) return this.i18n.t('settings.lastExportNever');
    return this.i18n.t('settings.lastExport', { date: this.formatDate(last) });
  });
  readonly storageModeLabel = computed(() => {
    const mode = this.progress.storageMode();
    if (mode === 'ephemeral') return this.i18n.t('settings.storageEphemeral');
    if (mode === 'persistent') return this.i18n.t('settings.storagePersistent');
    return this.i18n.t('settings.storageBestEffort');
  });
  readonly storageEstimateLabel = computed(() => {
    const est = this.storageEstimate();
    if (!est) return this.i18n.t('settings.storageUnknown');
    return this.i18n.t('settings.storageEstimate', {
      used: this.formatBytes(est.usage),
      quota: this.formatBytes(est.quota),
    });
  });

  constructor() {
    void this.refreshStorageEstimate();
  }

  async refreshStorageEstimate(): Promise<void> {
    this.storageLoading.set(true);
    try {
      this.storageEstimate.set(await this.progress.getStorageEstimate());
    } finally {
      this.storageLoading.set(false);
    }
  }

  inputValue(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement | null)?.value ?? '';
  }

  selectValue(event: Event): string {
    return (event.target as HTMLSelectElement | null)?.value ?? '';
  }

  checkedValue(event: Event): boolean {
    return (event.target as HTMLInputElement | null)?.checked ?? false;
  }

  async updateTheme(event: Event): Promise<void> {
    const value = this.selectValue(event);
    if (value === 'system' || value === 'light' || value === 'dark')
      await this.settings.update({ theme: value });
  }

  async updatePalette(event: Event): Promise<void> {
    const value = this.selectValue(event);
    if (
      value === 'default' ||
      value === 'deuteranopia' ||
      value === 'protanopia' ||
      value === 'tritanopia'
    ) {
      await this.settings.update({ palette: value });
    }
  }

  async updateFontFamily(event: Event): Promise<void> {
    const value = this.selectValue(event);
    if (value === 'system' || value === 'mono') await this.settings.update({ fontFamily: value });
  }

  async updateFontSize(event: Event): Promise<void> {
    const value = Number(this.selectValue(event));
    if (Number.isFinite(value)) await this.settings.update({ fontSizeScale: value });
  }

  async updateLanguage(event: Event): Promise<void> {
    const value = this.selectValue(event);
    if (value === 'es' || value === 'en') await this.settings.update({ uiLang: value });
  }

  async updateReduceMotion(event: Event): Promise<void> {
    await this.settings.update({ reduceMotion: this.checkedValue(event) });
  }

  async updateHandsMode(event: Event): Promise<void> {
    const value = this.selectValue(event);
    if (value === 'always' || value === 'error' || value === 'hidden')
      await this.settings.update({ handsMode: value });
  }

  async updateShowFingerHints(event: Event): Promise<void> {
    await this.settings.update({ showFingerHints: this.checkedValue(event) });
  }

  async updateAnnounceFingerHints(event: Event): Promise<void> {
    await this.settings.update({ announceFingerHints: this.checkedValue(event) });
  }

  async updateTranslationPolicy(event: Event): Promise<void> {
    const value = this.selectValue(event);
    if (value === 'pause' || value === 'side' || value === 'hidden') {
      await this.settings.update({ translationPolicy: value });
    }
  }

  async updateAltCodeHints(event: Event): Promise<void> {
    await this.settings.update({ altCodeHints: this.checkedValue(event) });
  }

  async updateMuted(event: Event): Promise<void> {
    await this.settings.updateSound({ muted: this.checkedValue(event) });
  }

  async updateVolume(event: Event): Promise<void> {
    const value = Number(this.inputValue(event));
    if (Number.isFinite(value))
      await this.settings.updateSound({ volume: Math.max(0, Math.min(1, value / 100)) });
  }

  async updateSoundEvent(eventName: keyof SoundSettings['events'], event: Event): Promise<void> {
    await this.settings.updateSoundEvent(eventName, this.checkedValue(event));
  }

  async previewSound(kind: SoundKind): Promise<void> {
    await this.audio.unlock();
    this.audio.play(kind);
  }

  async startRecalibration(): Promise<void> {
    this.setup.startCalibration();
    await this.router.navigate(['/practicar']);
  }

  async resetTechnicalBaseline(): Promise<void> {
    await this.progress.setTechnicalBaseline(null);
    this.toast.show(this.i18n.t('common.saved'));
  }

  async toggleIncludeRaw(event: Event): Promise<void> {
    this.includeRaw.set(this.checkedValue(event));
  }

  async exportBackup(): Promise<void> {
    if (this.exporting()) return;
    this.exporting.set(true);
    try {
      const payload = await this.progress.buildBackup(this.includeRaw());
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      anchor.href = url;
      anchor.download = `dactilo-backup-${stamp}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      await this.settings.update({ lastExportAt: Date.now() });
      this.toast.success(this.i18n.t('settings.exported'));
      await this.refreshStorageEstimate();
    } catch (error) {
      this.toast.error(error instanceof Error ? error.message : this.i18n.t('common.error'));
    } finally {
      this.exporting.set(false);
    }
  }

  onImportFile(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0] ?? null;
    this.importFile.set(file);
    this.importFileName.set(file?.name ?? '');
  }

  updateImportMode(event: Event): void {
    const value = this.selectValue(event);
    if (value === 'merge' || value === 'replace') this.importMode.set(value);
  }

  async importBackup(): Promise<void> {
    const file = this.importFile();
    if (!file) {
      this.toast.error(this.i18n.t('settings.importError', { error: 'selecciona un archivo' }));
      return;
    }
    if (this.importing()) return;
    this.importing.set(true);
    try {
      const text = await file.text();
      const payload = this.progress.parseBackup(text);
      if (this.importMode() === 'replace') {
        const ok =
          typeof confirm === 'function' ? confirm(this.i18n.t('settings.resetWarning')) : true;
        if (!ok) return;
      }
      const summary = await this.progress.importBackup(payload, this.importMode());
      await this.content.reloadCustom();
      await this.refreshStorageEstimate();
      this.toast.success(
        this.i18n.t('settings.importSummaryResult', {
          sessions: summary.newSessions,
          texts: summary.newTexts,
        }),
      );
      this.importFile.set(null);
      this.importFileName.set('');
      const inputEl = this.importFileInput()?.nativeElement;
      if (inputEl) inputEl.value = '';
    } catch (error) {
      this.toast.error(
        this.i18n.t('settings.importError', {
          error: error instanceof Error ? error.message : 'error',
        }),
      );
    } finally {
      this.importing.set(false);
    }
  }

  setResetConfirmText(event: Event): void {
    this.resetConfirmText.set(this.inputValue(event));
  }

  async resetProgress(): Promise<void> {
    if (!this.canReset() || this.resetting()) return;
    const ok =
      typeof confirm === 'function' ? confirm(this.i18n.t('settings.deleteCustomConfirm')) : true;
    if (!ok) return;
    this.resetting.set(true);
    try {
      await this.progress.resetProgress();
      await this.content.reloadCustom();
      this.resetConfirmText.set('');
      this.toast.success(this.i18n.t('settings.resetDone'));
      await this.refreshStorageEstimate();
    } catch (error) {
      this.toast.error(error instanceof Error ? error.message : this.i18n.t('common.error'));
    } finally {
      this.resetting.set(false);
    }
  }

  formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
      value /= 1024;
      unit++;
    }
    return `${value.toFixed(value >= 10 || unit === 0 ? 0 : 1)} ${units[unit]}`;
  }

  formatDate(ts: number): string {
    try {
      return new Intl.DateTimeFormat(this.i18n.lang() === 'en' ? 'en-US' : 'es-CO', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(new Date(ts));
    } catch {
      return new Date(ts).toLocaleDateString();
    }
  }

  volumePercent(): number {
    return Math.round(this.prefs().sound.volume * 100);
  }

  round(value: number): number {
    return Math.round(value);
  }

  protected readonly soundEvents: { key: keyof SoundSettings['events']; labelKey: string }[] = [
    { key: 'click', labelKey: 'settings.clickEvent' },
    { key: 'error', labelKey: 'settings.errorEvent' },
    { key: 'transposition', labelKey: 'settings.transpositionEvent' },
    { key: 'complete', labelKey: 'settings.completeEvent' },
    { key: 'streak', labelKey: 'settings.streakEvent' },
  ];

  soundEventLabel(key: keyof SoundSettings['events']): string {
    const map: Record<keyof SoundSettings['events'], Parameters<I18nService['t']>[0]> = {
      click: 'settings.clickEvent',
      error: 'settings.errorEvent',
      transposition: 'settings.transpositionEvent',
      complete: 'settings.completeEvent',
      streak: 'settings.streakEvent',
    };
    return this.i18n.t(map[key]);
  }
}
