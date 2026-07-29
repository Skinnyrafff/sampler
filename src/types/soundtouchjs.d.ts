declare module 'soundtouchjs' {
  export class SoundTouch {
    pitch: number;
    pitchSemitones: number;
    tempo: number;
    rate: number;
  }

  export class WebAudioBufferSource {
    constructor(buffer: AudioBuffer);
  }

  export class SimpleFilter {
    constructor(sourceSound: WebAudioBufferSource, pipe: SoundTouch, callback?: () => void);
    sourcePosition: number;
    extract(target: Float32Array, numFrames: number): number;
  }
}
