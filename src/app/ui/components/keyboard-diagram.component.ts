import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { FingerId, LayoutKey, LayoutProfile } from '../../domain/model/contracts';
import { ANSI_US_96_LAYOUT, FINGERS } from '../../domain/keyboard/layout-data';
import { I18nService } from '../../infrastructure/i18n/i18n.service';
import {
  buildFingerPoses,
  buildPalmPoses,
  type FingerPose,
  type HandPoseOptions,
} from './keyboard-hands';
import { activeFingerGuideTokens, buildFingerGuideItems } from './keyboard-finger-guide';

export type HeatmapMode = 'none' | 'volume' | 'error';

interface KeyView extends LayoutKey {
  fingerLabel: string;
  fingerColorVar: string | null;
  title: string;
}

@Component({
  selector: 'app-keyboard-diagram',
  standalone: true,
  templateUrl: './keyboard-diagram.component.html',
  styleUrl: './keyboard-diagram.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KeyboardDiagramComponent {
  readonly i18n = inject(I18nService);

  readonly layout = input<LayoutProfile>(ANSI_US_96_LAYOUT);
  readonly nextKeyCode = input<string | null>(null);
  readonly pressedKeyCode = input<string | null>(null);
  readonly flashErrorKey = input<string | null>(null);
  readonly altHintKeys = input<string[]>([]);
  readonly transpositionKeys = input<string[]>([]);
  readonly activeModifiers = input<{ shift: boolean; ctrl: boolean; alt: boolean; meta: boolean }>({
    shift: false,
    ctrl: false,
    alt: false,
    meta: false,
  });
  readonly heatmap = input<Record<string, { attempts: number; errors: number }> | null>(null);
  readonly heatmapMode = input<HeatmapMode>('none');
  readonly showHands = input(false);
  readonly showFingerGuide = input(true);
  readonly activeFingerIds = input<readonly FingerId[]>([]);

  private readonly poseOptions = computed<HandPoseOptions>(() => ({
    layout: this.layout(),
    activeFingerIds: this.activeFingerIds(),
    nextKeyCode: this.nextKeyCode(),
    pressedKeyCode: this.pressedKeyCode(),
    altHintKeys: this.altHintKeys(),
  }));

  readonly handPoses = computed(() =>
    this.showHands() ? buildFingerPoses(this.poseOptions()) : [],
  );
  readonly fingerTokens = computed(() => {
    if (!this.showFingerGuide() || this.showHands()) return [];
    return activeFingerGuideTokens(buildFingerGuideItems(this.poseOptions()));
  });
  readonly palmPoses = computed(() => buildPalmPoses(this.handPoses()));
  readonly restingHandPoses = computed(() => this.handPoses().filter((pose) => !pose.active));
  readonly activeHandPoses = computed(() => this.handPoses().filter((pose) => pose.active));

  readonly maxVolume = computed(() => {
    const map = this.heatmap();
    if (!map) return 1;
    return Math.max(1, ...Object.values(map).map((v) => v.attempts));
  });

  readonly keys = computed<KeyView[]>(() => {
    const layout = this.layout();
    return layout.keys.map((key) => {
      const finger = key.fingerId ? FINGERS[key.fingerId] : undefined;
      const label = finger ? (this.i18n.lang() === 'en' ? finger.labelEn : finger.labelEs) : '';
      const heat = this.heatmap()?.[key.code];
      const parts = [`${key.legend || key.code}`];
      if (label) parts.push(label);
      if (heat) parts.push(`${heat.attempts} pulsaciones, ${heat.errors} errores`);
      return {
        ...key,
        fingerLabel: label,
        fingerColorVar: finger ? `var(--finger-${finger.id})` : null,
        title: parts.join(' · '),
      };
    });
  });

  isAltHint(code: string): boolean {
    return this.altHintKeys().includes(code);
  }

  isTransposition(code: string): boolean {
    return this.transpositionKeys().includes(code);
  }

  isModifierActive(key: LayoutKey): boolean {
    const mods = this.activeModifiers();
    if (!mods) return false;
    if (key.code === 'ShiftLeft' || key.code === 'ShiftRight') return mods.shift;
    if (key.code === 'ControlLeft' || key.code === 'ControlRight') return mods.ctrl;
    if (key.code === 'AltLeft' || key.code === 'AltRight') return mods.alt;
    if (key.code === 'MetaLeft') return mods.meta;
    return false;
  }

  isActiveState(code: string): boolean {
    return (
      this.nextKeyCode() === code ||
      this.pressedKeyCode() === code ||
      this.flashErrorKey() === code ||
      this.isAltHint(code) ||
      this.isTransposition(code)
    );
  }

  heatFill(code: string): string | null {
    const mode = this.heatmapMode();
    if (mode === 'none' || this.isActiveState(code)) return null;
    const entry = this.heatmap()?.[code];
    if (!entry || entry.attempts === 0) return null;
    if (mode === 'volume') {
      const intensity = Math.min(1, entry.attempts / this.maxVolume());
      return `color-mix(in srgb, var(--primary) ${Math.round(12 + intensity * 48)}%, var(--key-bg))`;
    }
    const rate = entry.errors / entry.attempts;
    if (entry.errors === 0) return 'color-mix(in srgb, var(--success) 10%, var(--key-bg))';
    const intensity = Math.min(1, rate * 2.4);
    return `color-mix(in srgb, var(--danger) ${Math.round(12 + intensity * 55)}%, var(--key-bg))`;
  }

  keyClasses(key: KeyView): Record<string, boolean> {
    const code = key.code;
    return {
      'kb-key': true,
      'is-next': this.nextKeyCode() === code,
      'is-pressed': this.pressedKeyCode() === code,
      'is-error': this.flashErrorKey() === code || this.isModifierActive(key),
      'is-transposition': this.isTransposition(code),
      'is-alt': this.isAltHint(code),
      'is-finger': !!key.fingerColorVar,
      'is-home': !!key.isHomeKey,
    };
  }

  keyStyle(key: KeyView): string | null {
    const parts: string[] = [];
    if (key.fingerColorVar) parts.push(`--finger-color: ${key.fingerColorVar}`);
    const fill = this.heatFill(key.code);
    if (fill) parts.push(`fill: ${fill}`);
    return parts.length ? parts.join('; ') : null;
  }

  legendFontSize(key: LayoutKey): number {
    const label = key.legend;
    if (key.code === 'Space') return 0.2;
    if (label.length <= 1) return 0.36;
    if (label.length <= 3) return 0.25;
    if (label.length <= 6) return 0.17;
    return 0.14;
  }

  rectWidth(key: LayoutKey): number {
    return Math.max(0.1, key.w - 0.07);
  }

  rectHeight(key: LayoutKey): number {
    return Math.max(0.1, key.h - 0.07);
  }

  labelX(key: LayoutKey): number {
    return key.shiftLegend ? key.w / 2 + 0.04 : key.w / 2 - 0.03;
  }

  labelY(key: LayoutKey): number {
    return key.shiftLegend ? key.h / 2 + 0.03 : key.h / 2 + 0.115;
  }

  shiftFontSize(key: LayoutKey): number {
    const label = key.shiftLegend ?? '';
    if (label.length <= 1) return 0.22;
    if (label.length <= 3) return 0.17;
    return 0.13;
  }

  fingerTitle(pose: FingerPose): string {
    const finger = FINGERS[pose.id];
    const label = this.i18n.lang() === 'en' ? finger.labelEn : finger.labelEs;
    const key = this.layout().keys.find((item) => item.code === pose.targetCode);
    return `${label} → ${key?.legend || pose.targetCode}`;
  }
}
