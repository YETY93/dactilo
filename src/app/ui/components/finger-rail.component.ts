import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { FingerId, LayoutProfile } from '../../domain/model/contracts';
import { ANSI_US_96_LAYOUT } from '../../domain/keyboard/layout-data';
import { I18nService } from '../../infrastructure/i18n/i18n.service';
import type { UiKey } from '../../infrastructure/i18n/dictionaries';
import {
  buildFingerGuideItems,
  buildFingerRail,
  type FingerRailSlot,
} from './keyboard-finger-guide';

interface RailSlotView extends FingerRailSlot {
  label: string;
}

interface RailView {
  left: RailSlotView[];
  center: RailSlotView;
  right: RailSlotView[];
}

function labelKeyFor(id: FingerId): UiKey {
  if (id === 'thumb' || id === 'thumb-left' || id === 'thumb-right') return 'finger.thumb';
  if (id.startsWith('pinky')) return 'finger.pinky';
  if (id.startsWith('ring')) return 'finger.ring';
  if (id.startsWith('middle')) return 'finger.middle';
  return 'finger.index';
}

@Component({
  selector: 'app-finger-rail',
  standalone: true,
  templateUrl: './finger-rail.component.html',
  styleUrl: './finger-rail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FingerRailComponent {
  readonly i18n = inject(I18nService);

  readonly layout = input<LayoutProfile>(ANSI_US_96_LAYOUT);
  readonly activeFingerIds = input<readonly FingerId[]>([]);
  readonly nextKeyCode = input<string | null>(null);
  readonly pressedKeyCode = input<string | null>(null);
  readonly altHintKeys = input<string[]>([]);

  private readonly items = computed(() =>
    buildFingerGuideItems({
      layout: this.layout(),
      activeFingerIds: this.activeFingerIds(),
      nextKeyCode: this.nextKeyCode(),
      pressedKeyCode: this.pressedKeyCode(),
      altHintKeys: this.altHintKeys(),
    }),
  );

  readonly rail = computed<RailView>(() => {
    const model = buildFingerRail(this.items());
    const withLabels = (slot: FingerRailSlot): RailSlotView => ({
      ...slot,
      label: this.i18n.t(labelKeyFor(slot.id)),
    });
    return {
      left: model.left.map(withLabels),
      center: withLabels(model.center),
      right: model.right.map(withLabels),
    };
  });
}
