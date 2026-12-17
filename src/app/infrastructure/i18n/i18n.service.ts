import { Injectable, computed, inject } from '@angular/core';
import { SettingsService } from '../../application/services/settings.service';
import { en, es, type UiKey } from './dictionaries';

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly settings = inject(SettingsService);

  readonly lang = computed(() => this.settings.settings().uiLang);
  private readonly dict = computed(() => (this.lang() === 'en' ? en : es));

  t(key: UiKey, params?: Record<string, string | number>): string {
    const dictionary = this.dict();
    let value: string = dictionary[key] ?? es[key] ?? key;
    if (params) {
      for (const [name, replacement] of Object.entries(params)) {
        value = value.replaceAll(`{${name}}`, String(replacement));
      }
    }
    return value;
  }

  levelLabel(level: 'beginner' | 'intermediate' | 'advanced'): string {
    return this.t(`common.${level}` as UiKey);
  }
}
