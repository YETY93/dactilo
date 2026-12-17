import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ErrorKind, SessionKind, SessionRecord } from '../../../domain/model/contracts';
import { I18nService } from '../../../infrastructure/i18n/i18n.service';
import { type UiKey } from '../../../infrastructure/i18n/dictionaries';
import { ProgressService } from '../../../application/services/progress.service';
import {
  KeyboardDiagramComponent,
  type HeatmapMode,
} from '../../components/keyboard-diagram.component';

type HistoryFilter = 'all' | SessionKind;

interface ChartDots {
  x: number;
  y: number;
  value: number;
}

@Component({
  selector: 'app-progress',
  standalone: true,
  imports: [RouterLink, KeyboardDiagramComponent],
  templateUrl: './progress.component.html',
  styleUrl: './progress.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProgressComponent {
  readonly i18n = inject(I18nService);
  readonly progress = inject(ProgressService);

  readonly heatmapMode = signal<HeatmapMode>('volume');
  readonly historyFilter = signal<HistoryFilter>('all');
  readonly expandedId = signal<string | null>(null);

  readonly chartSessions = computed(() =>
    this.progress
      .validSessions()
      .filter((s) => s.kind !== 'calibration')
      .slice(0, 12)
      .reverse(),
  );

  readonly chart = computed(() => {
    const sessions = this.chartSessions();
    const width = 560;
    const height = 170;
    const left = 26;
    const right = 14;
    const top = 16;
    const bottom = 130;
    const innerW = width - left - right;
    const innerH = bottom - top;
    if (sessions.length === 0) {
      return {
        width,
        height,
        wpmPoints: '',
        accPoints: '',
        wpmDots: [] as ChartDots[],
        accDots: [] as ChartDots[],
        hasData: false,
      };
    }
    const maxWpm = Math.max(20, ...sessions.map((s) => s.metrics.netWpm)) * 1.15;
    const count = sessions.length;
    const xAt = (index: number): number =>
      count === 1 ? left + innerW / 2 : left + (index / (count - 1)) * innerW;
    const wpmDots: ChartDots[] = sessions.map((s, i) => ({
      x: xAt(i),
      y: bottom - Math.min(1, s.metrics.netWpm / maxWpm) * innerH,
      value: s.metrics.netWpm,
    }));
    const accDots: ChartDots[] = sessions.map((s, i) => ({
      x: xAt(i),
      y: bottom - Math.min(1, s.metrics.accuracy / 100) * innerH,
      value: s.metrics.accuracy,
    }));
    const toPoints = (dots: ChartDots[]): string =>
      dots.map((d) => `${d.x.toFixed(1)},${d.y.toFixed(1)}`).join(' ');
    return {
      width,
      height,
      wpmPoints: toPoints(wpmDots),
      accPoints: toPoints(accDots),
      wpmDots,
      accDots,
      hasData: true,
      maxWpm,
    };
  });

  readonly heatmap = computed<Record<string, { attempts: number; errors: number }>>(() => {
    const data: Record<string, { attempts: number; errors: number }> = {};
    for (const stat of this.progress.keyStats()) {
      data[stat.keyId] = { attempts: stat.attempts, errors: stat.errors };
    }
    return data;
  });

  readonly filteredSessions = computed(() => {
    const filter = this.historyFilter();
    const sessions = this.progress.validSessions();
    return filter === 'all' ? sessions : sessions.filter((s) => s.kind === filter);
  });

  readonly historyFilters: { value: HistoryFilter; labelKey: UiKey }[] = [
    { value: 'all', labelKey: 'progress.allKinds' },
    { value: 'lesson', labelKey: 'progress.kindLesson' },
    { value: 'content', labelKey: 'progress.kindContent' },
    { value: 'drill', labelKey: 'progress.kindDrill' },
    { value: 'test', labelKey: 'progress.kindTest' },
    { value: 'adaptive', labelKey: 'progress.kindAdaptive' },
    { value: 'failed', labelKey: 'progress.kindFailed' },
    { value: 'custom', labelKey: 'progress.kindCustom' },
  ];

  readonly errorRows = computed(() => {
    const totals = this.progress.errorTotals();
    const map: Record<ErrorKind, UiKey> = {
      substitution: 'practice.errorSubstitution',
      transposition: 'practice.errorTransposition',
      diacritic: 'practice.errorDiacritic',
      case: 'practice.errorCase',
      space: 'practice.errorSpace',
    };
    return (Object.entries(totals) as [ErrorKind, number][]).map(([kind, count]) => ({
      kind,
      label: this.i18n.t(map[kind]),
      count,
    }));
  });

  readonly errorTotalMax = computed(() => Math.max(1, ...this.errorRows().map((r) => r.count)));

  readonly hasStats = computed(() => this.progress.validSessions().length > 0);

  setHeatmapMode(mode: HeatmapMode): void {
    this.heatmapMode.set(mode);
  }

  setHistoryFilter(filter: HistoryFilter): void {
    this.historyFilter.set(filter);
  }

  toggleSession(id: string): void {
    this.expandedId.update((current) => (current === id ? null : id));
  }

  kindLabel(kind: SessionKind): string {
    const map: Record<SessionKind, UiKey> = {
      lesson: 'progress.kindLesson',
      content: 'progress.kindContent',
      drill: 'progress.kindDrill',
      test: 'progress.kindTest',
      adaptive: 'progress.kindAdaptive',
      failed: 'progress.kindFailed',
      custom: 'progress.kindCustom',
      calibration: 'progress.kindCalibration',
    };
    return this.i18n.t(map[kind]);
  }

  statusLabel(status: SessionRecord['status']): string {
    const map: Record<SessionRecord['status'], UiKey> = {
      completed: 'progress.statusCompleted',
      timeout: 'progress.statusTimeout',
      aborted: 'progress.statusAborted',
      abandoned: 'progress.statusAbandoned',
    };
    return this.i18n.t(map[status]);
  }

  errorKindLabel(kind: ErrorKind): string {
    const map: Record<ErrorKind, UiKey> = {
      substitution: 'practice.errorSubstitution',
      transposition: 'practice.errorTransposition',
      diacritic: 'practice.errorDiacritic',
      case: 'practice.errorCase',
      space: 'practice.errorSpace',
    };
    return this.i18n.t(map[kind]);
  }

  formatKeyId(keyId: string): string {
    if (keyId.startsWith('char:')) return keyId.slice(5);
    if (keyId.startsWith('Key')) return keyId.slice(3);
    if (keyId.startsWith('Digit')) return keyId.slice(5);
    if (keyId === 'Space') return '␣';
    if (keyId.startsWith('Numpad')) return `Num ${keyId.slice(6)}`;
    return keyId;
  }

  errorRate(attempts: number, errors: number): number {
    if (attempts <= 0) return 0;
    return Math.round((errors / attempts) * 1000) / 10;
  }

  formatDate(ts: number): string {
    try {
      return new Intl.DateTimeFormat(this.i18n.lang() === 'en' ? 'en-US' : 'es-CO', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(ts));
    } catch {
      return new Date(ts).toLocaleString();
    }
  }

  formatMinutes(ms: number): string {
    if (ms <= 0) return `0 ${this.i18n.t('common.minutes')}`;
    const totalMinutes = Math.round(ms / 60000);
    if (totalMinutes < 1) return `<1 ${this.i18n.t('common.minutes')}`;
    if (totalMinutes < 60) return `${totalMinutes} ${this.i18n.t('common.minutes')}`;
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours} h ${minutes} min`;
  }

  formatDuration(ms: number): string {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }

  round(value: number): number {
    return Math.round(value);
  }

  accentLabel(ts: number): string {
    return this.formatDate(ts);
  }
}
