export interface MixerChannelState {
  id: string;
  label: string;
  volume: number; // 0..100
  muted: boolean;
  solo: boolean;
}

class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private step = 0;
  private isPlaying = false;
  private bpm = 113;
  private channels: MixerChannelState[] = [];
  private htmlAudio: HTMLAudioElement | null = null;
  private onTickCallback: ((step: number, elapsedSec: number) => void) | null = null;
  private elapsedSec = 0;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setChannels(channels: MixerChannelState[]) {
    this.channels = channels;
  }

  public setBpm(bpm: number) {
    this.bpm = Math.max(60, Math.min(180, bpm));
    if (this.isPlaying && !this.htmlAudio) {
      this.restartLoop();
    }
  }

  public playUrl(url: string, onTimeUpdate?: (sec: number) => void, onEnded?: () => void) {
    this.stop();
    const audio = new Audio(url);
    audio.crossOrigin = 'anonymous';
    this.htmlAudio = audio;
    this.isPlaying = true;
    audio.addEventListener('timeupdate', () => {
      onTimeUpdate?.(audio.currentTime);
    });
    audio.addEventListener('ended', () => {
      this.isPlaying = false;
      onEnded?.();
    });
    void audio.play().catch(() => {
      // Fallback to studio synth pulse if headless environment blocks external stream
      this.startSynthLoop(this.bpm, this.channels, (step, sec) => {
        onTimeUpdate?.(sec);
        void step;
      });
    });
  }

  public startSynthLoop(
    bpm: number,
    channels: MixerChannelState[],
    onTick?: (step: number, elapsedSec: number) => void,
  ) {
    this.stop();
    this.bpm = bpm;
    this.channels = channels;
    this.onTickCallback = onTick ?? null;
    this.isPlaying = true;
    this.step = 0;
    this.elapsedSec = 0;
    this.restartLoop();
  }

  private restartLoop() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
    }
    const stepMs = (60 / this.bpm / 4) * 1000;
    this.triggerStep();
    this.timer = window.setInterval(() => {
      if (!this.isPlaying) return;
      this.step = (this.step + 1) % 16;
      this.elapsedSec += stepMs / 1000;
      this.triggerStep();
      this.onTickCallback?.(this.step, this.elapsedSec);
    }, stepMs);
  }

  private isChannelAudible(id: string): number {
    if (this.channels.length === 0) return 0.75;
    const anySolo = this.channels.some((c) => c.solo);
    const ch = this.channels.find((c) => c.id === id);
    if (!ch || ch.muted) return 0;
    if (anySolo && !ch.solo) return 0;
    return Math.max(0, Math.min(1, ch.volume / 100));
  }

  private triggerStep() {
    try {
      const ctx = this.ensureContext();
      const now = ctx.currentTime;
      const masterGainLevel = this.isChannelAudible('mastering');
      if (masterGainLevel <= 0) return;

      const drumVol = this.isChannelAudible('drums') * masterGainLevel;
      const bassVol = this.isChannelAudible('bass') * masterGainLevel;
      const melodyVol = this.isChannelAudible('melody') * masterGainLevel;
      const instVol = this.isChannelAudible('instruments') * masterGainLevel;
      const vocalVol = this.isChannelAudible('vocals') * masterGainLevel;

      // Kick + shaker groove (Amapiano 4-on-floor + syncopated perc)
      if (drumVol > 0 && this.step % 4 === 0) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(118, now);
        osc.frequency.exponentialRampToValueAtTime(44, now + 0.14);
        gain.gain.setValueAtTime(0.32 * drumVol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.19);
      }

      // Log-drum syncopation
      if (bassVol > 0 && [3, 6, 10, 14].includes(this.step)) {
        const notes = [65.41, 73.42, 82.41, 61.74];
        const freq = notes[this.step % notes.length];
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq * 1.8, now);
        osc.frequency.exponentialRampToValueAtTime(freq, now + 0.06);
        gain.gain.setValueAtTime(0.36 * bassVol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.25);
      }

      // Warm Rhodes / Pad chord stab on beat 1 & 9
      if (instVol > 0 && (this.step === 0 || this.step === 8)) {
        const chord = this.step === 0 ? [220, 261.63, 329.63] : [196, 246.94, 293.66];
        chord.forEach((f) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now);
          gain.gain.setValueAtTime(0.07 * instVol, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
          osc.connect(gain).connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.46);
        });
      }

      // Top melody plucks
      if (melodyVol > 0 && [2, 7, 11, 15].includes(this.step)) {
        const scale = [440, 523.25, 587.33, 659.25];
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(scale[this.step % scale.length], now);
        gain.gain.setValueAtTime(0.09 * melodyVol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.17);
      }

      // Subtle formant vocal chop accent on step 12
      if (vocalVol > 0 && this.step === 12) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(349.23, now);
        gain.gain.setValueAtTime(0.08 * vocalVol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.21);
      }
    } catch {
      // AudioContext blocked prior to gesture
    }
  }

  public auditionChord(midiNotes: number[]) {
    try {
      const ctx = this.ensureContext();
      const now = ctx.currentTime;
      midiNotes.forEach((note, idx) => {
        const freq = 440 * Math.pow(2, (note - 69) / 12);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.02);
        gain.gain.setValueAtTime(0.001, now + idx * 0.02);
        gain.gain.linearRampToValueAtTime(idx === 0 ? 0.14 : 0.075, now + idx * 0.02 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + idx * 0.02);
        osc.stop(now + 0.88);
      });
    } catch {
      // Ignore audio errors prior to user gesture
    }
  }

  public auditionDrumHit(midiNote: number) {
    try {
      const ctx = this.ensureContext();
      const now = ctx.currentTime;
      if (midiNote === 36) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(125, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
        gain.gain.setValueAtTime(0.32, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.19);
      } else if (midiNote === 38 || midiNote === 39) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(midiNote === 39 ? 310 : 190, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.08);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.13);
      } else {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(midiNote === 70 ? 2800 : 4200, now);
        gain.gain.setValueAtTime(0.035, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + (midiNote === 46 ? 0.16 : 0.05));
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + (midiNote === 46 ? 0.17 : 0.06));
      }
    } catch {
      // Ignore audio errors prior to user gesture
    }
  }

  public stop() {
    this.isPlaying = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.htmlAudio) {
      this.htmlAudio.pause();
      this.htmlAudio = null;
    }
  }
}

export const studioAudio = new StudioAudioEngine();
