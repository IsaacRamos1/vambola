import type { MatchEventType } from '../types';

/**
 * Motor de efeitos sonoros procedurais via Web Audio API.
 * Leve, sem dependência de arquivos externos, compatível com GitHub Pages.
 */
class MatchAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freq: number,
    startOffset: number,
    duration: number,
    gainPeak: number,
    type: OscillatorType = 'sine',
    endFreq?: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.02, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playFilteredNoise(
    startOffset: number,
    duration: number,
    gainPeak: number,
    filterFreq: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const sampleRate = ctx.sampleRate;
    const frameCount = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.2;

    const gain = ctx.createGain();
    const now = ctx.currentTime + startOffset;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + duration * 0.2);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    source.start(now);
    source.stop(now + duration + 0.02);
  }

  playWhistle(kind: 'kickoff' | 'halftime' | 'fulltime'): void {
    const blast = (offset: number, dur: number) => {
      this.playTone(2650, offset, dur, 0.075, 'sine', 2780);
      this.playTone(2720, offset, dur, 0.04, 'triangle', 2600);
    };

    if (kind === 'kickoff') {
      blast(0, 0.28);
    } else if (kind === 'halftime') {
      blast(0, 0.16);
      blast(0.22, 0.34);
    } else {
      blast(0, 0.14);
      blast(0.2, 0.14);
      blast(0.4, 0.45);
    }
  }

  playGoal(): void {
    // Rugido estilizado da torcida + acorde comemorativo
    this.playFilteredNoise(0, 0.85, 0.11, 950);
    this.playFilteredNoise(0.08, 0.75, 0.07, 1650);
    this.playTone(523.25, 0.02, 0.18, 0.07, 'triangle'); // C5
    this.playTone(659.25, 0.12, 0.2, 0.07, 'triangle'); // E5
    this.playTone(783.99, 0.22, 0.32, 0.085, 'triangle'); // G5
  }

  playWoodwork(): void {
    // Som metálico característico da bola na trave
    this.playTone(920, 0, 0.22, 0.09, 'square', 610);
    this.playTone(1480, 0, 0.16, 0.05, 'triangle', 1120);
  }

  playSave(): void {
    this.playTone(190, 0, 0.11, 0.07, 'sine', 95);
    this.playFilteredNoise(0, 0.08, 0.05, 1800);
  }

  playCard(): void {
    this.playTone(440, 0, 0.1, 0.06, 'sawtooth', 390);
    this.playTone(340, 0.11, 0.14, 0.06, 'sawtooth', 310);
  }

  playClick(): void {
    this.playTone(640, 0, 0.04, 0.035, 'sine', 520);
  }

  playForEvent(type: MatchEventType): void {
    switch (type) {
      case 'kickoff':
        this.playWhistle('kickoff');
        break;
      case 'halftime':
        this.playWhistle('halftime');
        break;
      case 'fulltime':
        this.playWhistle('fulltime');
        break;
      case 'goal':
      case 'penalty_goal':
        this.playGoal();
        break;
      case 'woodwork':
        this.playWoodwork();
        break;
      case 'save':
        this.playSave();
        break;
      case 'yellow_card':
      case 'red_card':
        this.playCard();
        break;
      case 'substitution':
      case 'tactical_change':
        this.playClick();
        break;
      default:
        break;
    }
  }
}

export const matchAudio = new MatchAudioEngine();
