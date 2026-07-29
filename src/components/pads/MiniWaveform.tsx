import { useEffect, useRef } from 'react';

interface MiniWaveformProps {
  peaks: Float32Array | null;
}

export function MiniWaveform({ peaks }: MiniWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    if (!peaks) return;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    const numPoints = peaks.length / 2;
    const mid = height / 2;

    for (let i = 0; i < numPoints; i++) {
      const min = peaks[i * 2];
      const max = peaks[i * 2 + 1];
      const x = (i / numPoints) * width;
      const barWidth = width / numPoints;
      const yTop = mid - max * mid;
      const yBottom = mid - min * mid;
      ctx.fillRect(x, yTop, Math.max(1, barWidth), Math.max(1, yBottom - yTop));
    }
  }, [peaks]);

  return <canvas ref={canvasRef} width={110} height={36} className="mini-waveform" />;
}
