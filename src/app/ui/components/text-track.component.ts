import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import type { CharVisualStatus, EngineSnapshot } from '../../domain/model/contracts';
import { I18nService } from '../../infrastructure/i18n/i18n.service';

interface DisplayChar {
  index: number;
  char: string;
  classes: Record<string, boolean>;
  current: boolean;
  title: string | null;
}

@Component({
  selector: 'app-text-track',
  standalone: true,
  templateUrl: './text-track.component.html',
  styleUrl: './text-track.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TextTrackComponent {
  readonly i18n = inject(I18nService);
  readonly snapshot = input.required<EngineSnapshot>();
  private readonly container = viewChild<ElementRef<HTMLElement>>('container');

  readonly chars = (): DisplayChar[] => {
    const snap = this.snapshot();
    const chars = Array.from(snap.target);
    return chars.map((char, index) => {
      const cell = snap.cells[index];
      const status: CharVisualStatus = cell?.status ?? 'untouched';
      const isActive = index === snap.cursor && snap.phase !== 'finished';
      const isCurrent = isActive && status !== 'pending';
      const classes: Record<string, boolean> = {
        ch: true,
        'ch-space': char === ' ',
        [`ch-${status}`]: status !== 'untouched' && status !== 'current',
        'ch-current': isCurrent,
      };
      const typed = cell?.typed;
      let title: string | null = null;
      if (
        typed &&
        typed !== char &&
        (status === 'error' || status === 'transposition' || status === 'pending')
      ) {
        title = this.i18n.t('practice.typedTooltip', { char: typed });
      }
      return { index, char, classes, current: isCurrent || status === 'pending', title };
    });
  };

  constructor() {
    effect(() => {
      const snap = this.snapshot();
      const el = this.container()?.nativeElement;
      if (!el) return;
      const position = snap.cursor;
      queueMicrotask(() => {
        const current = el.querySelector<HTMLElement>(`[data-index="${position}"]`);
        if (!current) return;
        const top = current.offsetTop;
        const bottom = top + current.offsetHeight;
        if (top < el.scrollTop + 8) el.scrollTop = Math.max(0, top - 16);
        else if (bottom > el.scrollTop + el.clientHeight - 8)
          el.scrollTop = bottom - el.clientHeight + 16;
      });
    });
  }
}
