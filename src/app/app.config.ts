import {
  type ApplicationConfig,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withHashLocation } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { routes } from './app.routes';
import { SettingsService } from './application/services/settings.service';
import { ProgressService } from './application/services/progress.service';
import { ContentService } from './infrastructure/content/content.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withHashLocation()),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    provideAppInitializer(async () => {
      const settings = inject(SettingsService);
      const progress = inject(ProgressService);
      const content = inject(ContentService);
      await settings.init();
      await Promise.all([progress.init(), content.init()]);
    }),
  ],
};
