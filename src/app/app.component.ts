import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterOutlet } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { ToastService } from './application/services/toast.service';
import { I18nService } from './infrastructure/i18n/i18n.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent implements OnInit {
  readonly toasts = inject(ToastService);
  readonly i18n = inject(I18nService);
  private readonly swUpdate = inject(SwUpdate);
  private readonly destroyRef = inject(DestroyRef);
  readonly updateAvailable = signal(false);
  readonly offlineReady = signal(false);

  ngOnInit(): void {
    if (this.swUpdate.isEnabled) {
      this.swUpdate.versionUpdates.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
        if (event.type === 'VERSION_READY') {
          this.updateAvailable.set(true);
        }
      });
      this.swUpdate.unrecoverable.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        this.updateAvailable.set(true);
      });
      void this.swUpdate.checkForUpdate().catch(() => undefined);
    }
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.ready
        .then(() => this.offlineReady.set(true))
        .catch(() => undefined);
    }
  }

  async reloadForUpdate(): Promise<void> {
    try {
      await this.swUpdate.activateUpdate();
    } catch {
      // ignore and reload anyway
    }
    location.reload();
  }
}
