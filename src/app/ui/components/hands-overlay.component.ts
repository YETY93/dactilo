import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { FingerId } from '../../domain/model/contracts';
import { FINGERS } from '../../domain/keyboard/layout-data';
import { I18nService } from '../../infrastructure/i18n/i18n.service';

interface HandFingerShape {
  id: FingerId;
  x: number;
  y: number;
  w: number;
  h: number;
  rx: number;
  rotate?: string;
}

const FINGER_SHAPES: HandFingerShape[] = [
  { id: 'pinky-left', x: 32, y: 64, w: 20, h: 88, rx: 10 },
  { id: 'ring-left', x: 58, y: 42, w: 22, h: 110, rx: 11 },
  { id: 'middle-left', x: 85, y: 32, w: 23, h: 120, rx: 11 },
  { id: 'index-left', x: 112, y: 46, w: 23, h: 106, rx: 11 },
  { id: 'thumb-left', x: 138, y: 98, w: 22, h: 62, rx: 11, rotate: 'rotate(-34 149 98)' },
  { id: 'thumb-right', x: 260, y: 98, w: 22, h: 62, rx: 11, rotate: 'rotate(34 271 98)' },
  { id: 'index-right', x: 285, y: 46, w: 23, h: 106, rx: 11 },
  { id: 'middle-right', x: 312, y: 32, w: 23, h: 120, rx: 11 },
  { id: 'ring-right', x: 340, y: 42, w: 22, h: 110, rx: 11 },
  { id: 'pinky-right', x: 368, y: 64, w: 20, h: 88, rx: 10 },
];

@Component({
  selector: 'app-hands-overlay',
  standalone: true,
  templateUrl: './hands-overlay.component.html',
  styleUrl: './hands-overlay.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HandsOverlayComponent {
  readonly i18n = inject(I18nService);

  readonly activeFingerIds = input<FingerId[]>([]);
  readonly activeKeyLabel = input<string | null>(null);

  readonly fingers = computed(() => {
    const active = this.activeFingerIds();
    const lang = this.i18n.lang();
    return FINGER_SHAPES.map((shape) => {
      const info = FINGERS[shape.id];
      const isActive =
        active.includes(shape.id) || (shape.id.startsWith('thumb-') && active.includes('thumb'));
      return {
        ...shape,
        isActive,
        label: info ? (lang === 'en' ? info.labelEn : info.labelEs) : shape.id,
        colorVar: `var(--finger-${shape.id})`,
      };
    });
  });

  readonly legend = computed(() => {
    const active = this.activeFingerIds();
    const lang = this.i18n.lang();
    const ids: FingerId[] = [
      'pinky-left',
      'ring-left',
      'middle-left',
      'index-left',
      'thumb-left',
      'thumb-right',
      'index-right',
      'middle-right',
      'ring-right',
      'pinky-right',
    ];
    return ids.map((id) => {
      const info = FINGERS[id];
      const isActive = active.includes(id) || (id.startsWith('thumb-') && active.includes('thumb'));
      return {
        id,
        isActive,
        label: info ? (lang === 'en' ? info.labelEn : info.labelEs) : id,
        colorVar: `var(--finger-${id})`,
      };
    });
  });

  readonly activeLabel = computed(() => {
    const active = this.activeFingerIds();
    if (active.length === 0) return null;
    const lang = this.i18n.lang();
    const first = active[0];
    if (!first) return null;
    const info = FINGERS[first];
    return info ? (lang === 'en' ? info.labelEn : info.labelEs) : null;
  });
}
