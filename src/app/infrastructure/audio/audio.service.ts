import { Injectable, inject } from '@angular/core';
import { SettingsService } from '../../application/services/settings.service';

export type SoundKind =
  'click' | 'space' | 'enter' | 'backspace' | 'error' | 'transposition' | 'complete' | 'streak';

type AudioContextCtor = typeof AudioContext;

@Injectable({ providedIn: 'root' })
export class AudioService {
  private readonly settings = inject(SettingsService);
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  async unlock(): Promise<void> {
    this.ensureContext();
    if (this.ctx?.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // ignore; browser may require a direct gesture
      }
    }
  }

  play(kind: SoundKind): void {
    const prefs = this.settings.settings().sound;
    if (prefs.muted || prefs.volume <= 0) return;
    const eventMap: Record<SoundKind, keyof typeof prefs.events> = {
      click: 'click',
      space: 'click',
      enter: 'click',
      backspace: 'click',
      error: 'error',
      transposition: 'transposition',
      complete: 'complete',
      streak: 'streak',
    };
    if (!prefs.events[eventMap[kind]]) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    const volume = Math.max(0, Math.min(1, prefs.volume));
    const now = ctx.currentTime;
    try {
      switch (kind) {
        case 'click':
          this.playClick(ctx, now, volume, 1900, 0.09);
          break;
        case 'space':
          this.playClick(ctx, now, volume, 1200, 0.12);
          break;
        case 'enter':
          this.playClick(ctx, now, volume, 900, 0.13);
          break;
        case 'backspace':
          this.playClick(ctx, now, volume, 800, 0.1);
          break;
        case 'error':
          this.playTone(ctx, now, 220, 0.12, volume * 0.14, 'sawtooth', 160);
          break;
        case 'transposition':
          this.playTone(ctx, now, 320, 0.07, volume * 0.12, 'triangle', 280);
          this.playTone(ctx, now + 0.08, 260, 0.08, volume * 0.12, 'triangle', 220);
          break;
        case 'complete':
          [523.25, 659.25, 783.99].forEach((freq, i) =>
            this.playTone(ctx, now + i * 0.08, freq, 0.16, volume * 0.1, 'sine'),
          );
          break;
        case 'streak':
          [659.25, 783.99, 987.77, 1318.5].forEach((freq, i) =>
            this.playTone(ctx, now + i * 0.07, freq, 0.14, volume * 0.09, 'sine'),
          );
          break;
      }
    } catch {
      // audio is an enhancement; never fail the session
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;
    const Ctor: AudioContextCtor | undefined =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  private playClick(
    ctx: AudioContext,
    now: number,
    volume: number,
    freq: number,
    gainPeak: number,
  ): void {
    if (!this.noiseBuffer) {
      const length = Math.max(1, Math.floor(ctx.sampleRate * 0.03));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      }
      this.noiseBuffer = buffer;
    }
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.9;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume * gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(now);
    source.stop(now + 0.06);

    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(freq * 0.12, now);
    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(volume * gainPeak * 0.5, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    body.connect(bodyGain).connect(ctx.destination);
    body.start(now);
    body.stop(now + 0.05);
  }

  private playTone(
    ctx: AudioContext,
    start: number,
    freq: number,
    duration: number,
    gainValue: number,
    type: OscillatorType,
    endFreq?: number,
  ): void {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq) osc.frequency.linearRampToValueAtTime(endFreq, start + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(gainValue, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }
}
