import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { ContentText } from '../../../domain/model/contracts';
import { I18nService } from '../../../infrastructure/i18n/i18n.service';
import { ContentService } from '../../../infrastructure/content/content.service';
import { ProgressService } from '../../../application/services/progress.service';
import { PracticeSetupService } from '../../../application/services/practice-setup.service';
import { ToastService } from '../../../application/services/toast.service';

@Component({
  selector: 'app-content-detail',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './content-detail.component.html',
  styleUrl: './content-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContentDetailComponent {
  readonly i18n = inject(I18nService);
  readonly content = inject(ContentService);
  readonly progress = inject(ProgressService);
  private readonly setup = inject(PracticeSetupService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly textId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly showTranslation = signal(false);
  readonly busy = signal(false);

  readonly text = computed<ContentText | null>(() => this.content.getById(this.textId) ?? null);
  readonly favorite = computed(() => this.progress.progress().favorites.includes(this.textId));

  displayTitle(text: ContentText): string {
    return this.content.titleFor(text, this.i18n.lang());
  }

  levelLabel(text: ContentText): string {
    return this.i18n.levelLabel(text.level);
  }

  topicLabel(text: ContentText): string {
    if (text.topic === 'architecture') return this.i18n.t('library.filterArchitecture');
    if (text.topic === 'story') return this.i18n.t('library.filterStory');
    return this.i18n.t('add.topicGeneral');
  }

  toggleTranslation(): void {
    this.showTranslation.update((v) => !v);
  }

  practiceSegment(text: ContentText, index: number): void {
    this.setup.startContent(text, index);
    void this.router.navigate(['/practicar']);
  }

  async toggleFavorite(): Promise<void> {
    if (!this.text()) return;
    await this.progress.toggleFavorite(this.textId);
  }

  async hideText(): Promise<void> {
    const text = this.text();
    if (!text || !text.builtIn) return;
    await this.progress.toggleHiddenBuiltIn(text.id);
    this.toast.show(this.i18n.t('library.hiddenToast'));
    void this.router.navigate(['/biblioteca']);
  }

  async duplicateAndEdit(): Promise<void> {
    const copy = await this.content.duplicateBuiltIn(this.textId);
    if (!copy) return;
    this.toast.success(this.i18n.t('library.duplicatedToast'));
    void this.router.navigate(['/biblioteca/agregar'], { queryParams: { edit: copy.id } });
  }

  editText(): void {
    const text = this.text();
    if (!text) return;
    void this.router.navigate(['/biblioteca/agregar'], { queryParams: { edit: text.id } });
  }

  async deleteText(): Promise<void> {
    const text = this.text();
    if (!text || text.builtIn) return;
    if (typeof confirm === 'function' && !confirm(this.i18n.t('common.deleteConfirm'))) return;
    this.busy.set(true);
    try {
      await this.content.deleteCustom(text.id);
      this.toast.success(this.i18n.t('library.deletedToast'));
      void this.router.navigate(['/biblioteca']);
    } finally {
      this.busy.set(false);
    }
  }

  sourceLine(text: ContentText): string {
    const source = text.source;
    const author = source.author ? ` · ${source.author}` : '';
    return `${source.name}${author} · ${source.license}`;
  }
}
