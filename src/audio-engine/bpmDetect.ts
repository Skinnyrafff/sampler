import { guess } from 'web-audio-beat-detector';

/** Detecta el BPM de un buffer completo. Devuelve null si el análisis falla
 *  (puede pasar con samples muy cortos o sin contenido rítmico claro). */
export async function detectBpm(buffer: AudioBuffer): Promise<number | null> {
  try {
    const { bpm } = await guess(buffer, { minTempo: 60, maxTempo: 200 });
    return bpm;
  } catch {
    return null;
  }
}
