export type AmbientPresetId = 'off' | 'rain' | 'brown' | 'cafe' | 'forest';

export interface AmbientPresetMeta {
  readonly id: AmbientPresetId;
  readonly label: string;
  readonly shortDesc: string;
}

export const AMBIENT_PRESETS: readonly AmbientPresetMeta[] = [
  { id: 'off', label: 'Hening', shortDesc: 'Tanpa suara latar' },
  { id: 'rain', label: 'Hujan Tenang', shortDesc: 'Rintik hujan lembut' },
  { id: 'brown', label: 'Deep Focus', shortDesc: 'Derau hangat peredam distraksi' },
  { id: 'cafe', label: 'Suasana Kafe', shortDesc: 'Gema ruang belajar santai' },
  { id: 'forest', label: 'Angin Malam', shortDesc: 'Hembusan angin pelan' },
];

export interface AmbientVolumeLevel {
  readonly id: 'low' | 'mid' | 'high';
  readonly label: string;
  readonly gain: number;
}

export const AMBIENT_VOLUME_LEVELS: readonly AmbientVolumeLevel[] = [
  { id: 'low', label: 'Pelan', gain: 0.14 },
  { id: 'mid', label: 'Sedang', gain: 0.28 },
  { id: 'high', label: 'Kuat', gain: 0.45 },
];

interface AudioContextLike {
  readonly sampleRate: number;
  readonly currentTime: number;
  readonly state: string;
  readonly destination: AudioNode;
  resume(): Promise<void>;
  close(): Promise<void>;
  createBuffer(channels: number, length: number, sampleRate: number): AudioBuffer;
  createBufferSource(): AudioBufferSourceNode;
  createBiquadFilter(): BiquadFilterNode;
  createGain(): GainNode;
  createOscillator(): OscillatorNode;
}

function resolveAudioContextCtor(): (new () => AudioContextLike) | null {
  if (typeof globalThis === 'undefined') return null;
  const g = globalThis as unknown as {
    AudioContext?: new () => AudioContextLike;
    webkitAudioContext?: new () => AudioContextLike;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

export function isWebAudioSupported(): boolean {
  return resolveAudioContextCtor() !== null;
}

function createNoiseBuffer(
  ctx: AudioContextLike,
  kind: 'pink' | 'brown',
  seconds = 4,
): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  if (kind === 'brown') {
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = Math.max(-1, Math.min(1, lastOut * 3.2));
    }
    return buffer;
  }

  // Paul Kellet's pink noise approximation
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
    b6 = white * 0.115926;
    data[i] = Math.max(-1, Math.min(1, sample));
  }
  return buffer;
}

export class AmbientSoundEngine {
  private ctx: AudioContextLike | null = null;
  private masterGain: GainNode | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeLfo: OscillatorNode | null = null;
  private preset: AmbientPresetId = 'off';
  private volume = 0.28;

  private ensureContext(): AudioContextLike | null {
    if (this.ctx) return this.ctx;
    const Ctor = resolveAudioContextCtor();
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
      return this.ctx;
    } catch {
      return null;
    }
  }

  public getPreset(): AmbientPresetId {
    return this.preset;
  }

  public setVolume(gain: number): void {
    this.volume = Math.max(0.02, Math.min(0.8, gain));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.volume,
        this.ctx.currentTime,
        0.12,
      );
    }
  }

  public stop(): void {
    this.preset = 'off';
    try {
      this.activeSource?.stop();
    } catch {}
    try {
      this.activeLfo?.stop();
    } catch {}
    this.activeSource?.disconnect();
    this.activeLfo?.disconnect();
    this.masterGain?.disconnect();
    this.activeSource = null;
    this.activeLfo = null;
    this.masterGain = null;
    this.playGeneration += 1;
  }

  private playGeneration = 0;

  public async play(preset: AmbientPresetId, volumeGain?: number): Promise<boolean> {
    if (typeof volumeGain === 'number') {
      this.volume = Math.max(0.02, Math.min(0.8, volumeGain));
    }
    this.stop();
    const generation = ++this.playGeneration;
    if (preset === 'off') return true;

    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    if (this.playGeneration !== generation) {
      return false;
    }

    const source = ctx.createBufferSource();
    source.buffer = createNoiseBuffer(
      ctx,
      preset === 'brown' ? 'brown' : 'pink',
      5,
    );
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
    masterGain.gain.exponentialRampToValueAtTime(
      Math.max(0.01, this.volume),
      ctx.currentTime + 0.45,
    );

    if (preset === 'rain') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(950, ctx.currentTime);
      filter.Q.setValueAtTime(0.55, ctx.currentTime);
    } else if (preset === 'brown') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(280, ctx.currentTime);
      filter.Q.setValueAtTime(0.7, ctx.currentTime);
    } else if (preset === 'cafe') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, ctx.currentTime);
      filter.Q.setValueAtTime(0.9, ctx.currentTime);
    } else {
      // forest breeze
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(360, ctx.currentTime);
      filter.Q.setValueAtTime(1.1, ctx.currentTime);
    }

    source.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Subtle organic modulation for rain & forest so it never sounds static
    if (preset === 'rain' || preset === 'forest') {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(preset === 'forest' ? 0.12 : 0.22, ctx.currentTime);
      lfoGain.gain.setValueAtTime(preset === 'forest' ? 120 : 160, ctx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
      this.activeLfo = lfo;
    }

    source.start();
    this.activeSource = source;
    this.masterGain = masterGain;
    this.preset = preset;
    return true;
  }

  public async playPhaseChime(target: 'break' | 'focus'): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return;
      }
    }

    const notes = target === 'break' ? [523.25, 659.25] : [440, 587.33];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + idx * 0.18;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.68);
    });
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
