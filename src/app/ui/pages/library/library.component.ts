import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ContentText } from '../../../domain/model/contracts';
import { I18nService } from '../../../infrastructure/i18n/i18n.service';
import { ContentService } from '../../../infrastructure/content/content.service';
import { ProgressService } from '../../../application/services/progress.service';

type LibraryFilter = 'all' | 'architecture' | 'story' | 'favorites';

@Component({
  selector: 'app-library',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './library.component.html',
  styleUrl: './library.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LibraryComponent {
  readonly i18n = inject(I18nService);
  readonly content = inject(ContentService);
  readonly progress = inject(ProgressService);

  readonly filter = signal<LibraryFilter>('all');
  readonly search = signal('');

  readonly visibleTexts = computed(() => {
    const hidden = this.progress.progress().hiddenBuiltInIds;
    return this.content.allTexts().filter((text) => !hidden.includes(text.id));
  });

  readonly filteredTexts = computed(() => {
    const filter = this.filter();
    const query = this.search().trim().toLowerCase();
    const favorites = this.progress.progress().favorites;
    return this.visibleTexts().filter((text) => {
      if (filter === 'architecture' && text.topic !== 'architecture') return false;
      if (filter === 'story' && text.topic !== 'story') return false;
      if (filter === 'favorites' && !favorites.includes(text.id)) return false;
      if (!query) return true;
      const haystack = [
        text.title,
        text.titleEs ?? '',
        text.tags.join(' '),
        text.topic,
        text.source.name,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  });

  readonly counts = computed(() => {
    const texts = this.visibleTexts();
    return {
      all: texts.length,
      architecture: texts.filter((t) => t.topic === 'architecture').length,
      story: texts.filter((t) => t.topic === 'story').length,
      favorites: texts.filter((t) => this.progress.progress().favorites.includes(t.id)).length,
    };
  });

  setFilter(value: LibraryFilter): void {
    this.filter.set(value);
  }

  onSearch(value: string): void {
    this.search.set(value);
  }

  onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.search.set(target?.value ?? '');
  }

  isFavorite(text: ContentText): boolean {
    return this.progress.progress().favorites.includes(text.id);
  }

  async toggleFavorite(event: Event, text: ContentText): Promise<void> {
    event.preventDefault();
    event.stopPropagation();
    await this.progress.toggleFavorite(text.id);
  }

  displayTitle(text: ContentText): string {
    return this.content.titleFor(text, this.i18n.lang());
  }

  hasTranslation(text: ContentText): boolean {
    return text.segments.some((segment) => !!segment.es);
  }

  levelLabel(text: ContentText): string {
    return this.i18n.levelLabel(text.level);
  }

  topicLabel(text: ContentText): string {
    if (text.topic === 'architecture') return this.i18n.t('library.filterArchitecture');
    if (text.topic === 'story') return this.i18n.t('library.filterStory');
    return this.i18n.t('add.topicGeneral');
  }
}
