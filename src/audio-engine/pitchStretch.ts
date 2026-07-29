import { SoundTouch, SimpleFilter, WebAudioBufferSource } from 'soundtouchjs';
import { audioEngine } from './AudioEngine';

const CHUNK_FRAMES = 4096;
const YIELD_EVERY_N_CHUNKS = 40;

/**
 * Reprocesa `sourceBuffer` offline con pitch en semitonos y tempo independiente
 * (tempo=1 no cambia la duración). Nunca reprocesar un buffer ya repitchado —
 * siempre partir del buffer original para no acumular artefactos.
 */
export async function renderPitchShiftedBuffer(
  sourceBuffer: AudioBuffer,
  semitones: number,
  tempo: number,
  onProgress?: (ratio: number) => void
): Promise<AudioBuffer> {
  if (semitones === 0 && tempo === 1) return sourceBuffer;

  const soundtouch = new SoundTouch();
  soundtouch.pitchSemitones = semitones;
  soundtouch.tempo = tempo;

  const source = new WebAudioBufferSource(sourceBuffer);
  const filter = new SimpleFilter(source, soundtouch);

  const numChannels = sourceBuffer.numberOfChannels;
  const estimatedFrames = Math.ceil(sourceBuffer.length / tempo) + sourceBuffer.sampleRate;

  let left = new Float32Array(estimatedFrames);
  let right = numChannels > 1 ? new Float32Array(estimatedFrames) : null;
  let writePos = 0;
  const chunk = new Float32Array(CHUNK_FRAMES * 2);
  const totalInputFrames = sourceBuffer.length;

  let chunkCount = 0;
  for (;;) {
    const framesExtracted = filter.extract(chunk, CHUNK_FRAMES);
    if (framesExtracted === 0) break;

    if (writePos + framesExtracted > left.length) {
      const grownLeft = new Float32Array(left.length * 2);
      grownLeft.set(left);
      left = grownLeft;
      if (right) {
        const grownRight = new Float32Array(right.length * 2);
        grownRight.set(right);
        right = grownRight;
      }
    }

    for (let i = 0; i < framesExtracted; i++) {
      left[writePos + i] = chunk[i * 2];
      if (right) right[writePos + i] = chunk[i * 2 + 1];
    }
    writePos += framesExtracted;

    chunkCount += 1;
    if (chunkCount % YIELD_EVERY_N_CHUNKS === 0) {
      onProgress?.(Math.min(1, filter.sourcePosition / totalInputFrames));
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  onProgress?.(1);

  const outBuffer = audioEngine.createBuffer(numChannels, writePos, sourceBuffer.sampleRate);
  outBuffer.copyToChannel(left.subarray(0, writePos), 0);
  if (numChannels > 1 && right) {
    outBuffer.copyToChannel(right.subarray(0, writePos), 1);
  }
  return outBuffer;
}
