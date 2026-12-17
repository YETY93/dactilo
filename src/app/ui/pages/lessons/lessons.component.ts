import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import type { DrillDef } from '../../../domain/model/contracts';
import { I18nService } from '../../../infrastructure/i18n/i18n.service';
import { ContentService } from '../../../infrastructure/content/content.service';
import { ProgressService } from '../../../application/services/progress.service';
import { PracticeSetupService } from '../../../application/services/practice-setup.service';

interface LessonCard {
  drill: DrillDef;
  index: number;
  unlocked: boolean;
  completed: boolean;
}

@Component({
  selector: 'app-lessons',
  standalone: true,
  templateUrl: './lessons.component.html',
  styleUrl: './lessons.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LessonsComponent {
  readonly i18n = inject(I18nService);
  readonly content = inject(ContentService);
  readonly progress = inject(ProgressService);
  private readonly setup = inject(PracticeSetupService);
  private readonly router = inject(Router);

  readonly lessonCards = computed<LessonCard[]>(() => {
    const lessons = this.content.lessons();
    const completed = this.progress.progress().lessonsCompleted;
    return lessons.map((drill, index) => {
      const previous = lessons[index - 1];
      const unlocked = index === 0 || (!!previous && completed.includes(previous.id));
      return { drill, index, unlocked, completed: completed.includes(drill.id) };
    });
  });

  readonly drillCards = computed(() => this.content.spanishDrills());

  startDrill(drill: DrillDef): void {
    this.setup.startDrill(drill);
    void this.router.navigate(['/practicar']);
  }

  levelLabel(drill: DrillDef): string {
    return this.i18n.levelLabel(drill.level);
  }

  drillTitle(drill: DrillDef): string {
    return this.i18n.lang() === 'en' && drill.titleEn ? drill.titleEn : drill.title;
  }
}
