export function computePeaks(
  buffer: AudioBuffer,
  startSample: number,
  endSample: number,
  numPoints: number
): Float32Array {
  const channelData = buffer.getChannelData(0);
  const length = Math.max(1, endSample - startSample);
  const samplesPerPoint = Math.max(1, Math.floor(length / numPoints));
  const peaks = new Float32Array(numPoints * 2);

  for (let i = 0; i < numPoints; i++) {
    const start = startSample + i * samplesPerPoint;
    const end = Math.min(startSample + length, start + samplesPerPoint);
    let min = 0;
    let max = 0;
    for (let j = start; j < end; j++) {
      const v = channelData[j] ?? 0;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    peaks[i * 2] = min;
    peaks[i * 2 + 1] = max;
  }

  return peaks;
}
