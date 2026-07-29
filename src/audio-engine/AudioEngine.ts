import type { AudioRegionRef } from './types';

const DECLICK_SECONDS = 0.005;

export interface Voice {
  source: AudioBufferSourceNode;
  voiceGain: GainNode;
  stop: (fadeSeconds?: number) => void;
}

class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  /** Buffer original decodificado, sin procesar — nunca se sobreescribe. */
  private originalBuffer: AudioBuffer | null = null;
  /** Buffer activo para reproducción (original o repitchado offline). */
  private buffer: AudioBuffer | null = null;
  private padChannels: GainNode[] = [];
  private previewChannel: GainNode | null = null;
  private activeVoices = new Set<Voice>();

  private ensureContext(): { ctx: AudioContext; masterGain: GainNode } {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return { ctx: this.ctx, masterGain: this.masterGain! };
  }

  get currentTime(): number {
    return this.ctx?.currentTime ?? 0;
  }

  createBuffer(numberOfChannels: number, length: number, sampleRate: number): AudioBuffer {
    const { ctx } = this.ensureContext();
    return ctx.createBuffer(numberOfChannels, length, sampleRate);
  }

  async loadFile(file: File | Blob): Promise<AudioBuffer> {
    const { ctx } = this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    const buffer = await ctx.decodeAudioData(arrayBuffer);
    this.originalBuffer = buffer;
    this.buffer = buffer;
    return buffer;
  }

  getBuffer(): AudioBuffer | null {
    return this.buffer;
  }

  /** El buffer decodificado tal cual, nunca repitchado — base para reprocesar el pitch. */
  getOriginalBuffer(): AudioBuffer | null {
    return this.originalBuffer;
  }

  /** Reemplaza el buffer activo de reproducción (ej. tras un render offline de pitch-shift). */
  setActiveBuffer(buffer: AudioBuffer): void {
    this.buffer = buffer;
  }

  createChannelGain(): GainNode {
    const { ctx, masterGain } = this.ensureContext();
    const gain = ctx.createGain();
    gain.connect(masterGain);
    return gain;
  }

  setChannelGain(channelGain: GainNode, value: number): void {
    const { ctx } = this.ensureContext();
    const t = ctx.currentTime;
    channelGain.gain.cancelScheduledValues(t);
    channelGain.gain.linearRampToValueAtTime(value, t + DECLICK_SECONDS);
  }

  triggerRegion(
    region: AudioRegionRef,
    destination: GainNode,
    opts: { loop?: boolean; when?: number } = {}
  ): Voice | null {
    const { ctx } = this.ensureContext();
    if (!this.buffer) return null;

    const sampleRate = this.buffer.sampleRate;
    const startTime = region.startSample / sampleRate;
    const duration = (region.endSample - region.startSample) / sampleRate;
    const when = opts.when ?? ctx.currentTime;

    const source = ctx.createBufferSource();
    source.buffer = this.buffer;

    const voiceGain = ctx.createGain();
    source.connect(voiceGain);
    voiceGain.connect(destination);

    voiceGain.gain.setValueAtTime(0, when);
    voiceGain.gain.linearRampToValueAtTime(1, when + DECLICK_SECONDS);

    if (opts.loop) {
      source.loop = true;
      source.loopStart = startTime;
      source.loopEnd = startTime + duration;
      source.start(when, startTime);
    } else {
      source.start(when, startTime, duration);
    }

    const stop = (fadeSeconds = DECLICK_SECONDS) => {
      const t = ctx.currentTime;
      voiceGain.gain.cancelScheduledValues(t);
      voiceGain.gain.setValueAtTime(voiceGain.gain.value, t);
      voiceGain.gain.linearRampToValueAtTime(0, t + fadeSeconds);
      source.stop(t + fadeSeconds + 0.01);
    };

    const voice: Voice = { source, voiceGain, stop };
    this.activeVoices.add(voice);

    source.onended = () => {
      source.disconnect();
      voiceGain.disconnect();
      this.activeVoices.delete(voice);
    };

    return voice;
  }

  /** Detiene todas las voces activas (opcionalmente excepto una), usado por el modo autocut. */
  stopAllVoices(except?: Voice, fadeSeconds = DECLICK_SECONDS): void {
    for (const voice of this.activeVoices) {
      if (voice === except) continue;
      voice.stop(fadeSeconds);
    }
  }

  private getPadChannel(index: number): GainNode {
    if (!this.padChannels[index]) {
      this.padChannels[index] = this.createChannelGain();
    }
    return this.padChannels[index];
  }

  triggerPad(index: number, region: AudioRegionRef, opts: { loop?: boolean; when?: number } = {}): Voice | null {
    return this.triggerRegion(region, this.getPadChannel(index), opts);
  }

  setPadGain(index: number, value: number): void {
    this.setChannelGain(this.getPadChannel(index), value);
  }

  private getPreviewChannel(): GainNode {
    if (!this.previewChannel) {
      this.previewChannel = this.createChannelGain();
    }
    return this.previewChannel;
  }

  /** Reproducción de preview del editor de waveform (independiente de los pads). */
  triggerPreview(region: AudioRegionRef, opts: { when?: number } = {}): Voice | null {
    return this.triggerRegion(region, this.getPreviewChannel(), opts);
  }
}

export const audioEngine = new AudioEngine();
