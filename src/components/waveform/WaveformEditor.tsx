import { useEffect, useRef, useState } from 'react';
import { useProjectStore } from '../../state/projectStore';
import { useRegionsStore } from '../../state/regionsStore';
import { audioEngine, type Voice } from '../../audio-engine/AudioEngine';
import { computePeaks } from '../../audio-engine/waveformPeaks';
import { RegionList } from './RegionList';
import { PitchControls } from './PitchControls';

const ABSOLUTE_MIN_PX_PER_SEC = 1;
const DEFAULT_PX_PER_SEC = 50;
const MAX_PX_PER_SEC = 500;
const WHEEL_ZOOM_FACTOR = 1.15;
const DRAG_THRESHOLD_PX = 4;
const CANVAS_HEIGHT = 120;

let regionCounter = 0;

interface Viewport {
  pxPerSecond: number;
  scrollSeconds: number;
}

interface Selection {
  start: number;
  end: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function WaveformEditor() {
  const containerRef = useRef<HTMLDivElement>(null);
  const peaksCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);

  const fileUrl = useProjectStore((s) => s.fileUrl);
  const duration = useProjectStore((s) => s.duration);
  const bufferVersion = useProjectStore((s) => s.bufferVersion);
  const addRegion = useRegionsStore((s) => s.addRegion);

  const [containerWidth, setContainerWidth] = useState(0);
  const [viewport, setViewport] = useState<Viewport>({ pxPerSecond: DEFAULT_PX_PER_SEC, scrollSeconds: 0 });
  const [selection, setSelection] = useState<Selection | null>(null);
  const [playheadTime, setPlayheadTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const minZoomRef = useRef(ABSOLUTE_MIN_PX_PER_SEC);
  const dragRef = useRef<{
    downClientX: number;
    downTime: number;
    dragging: boolean;
    anchorTime: number;
  } | null>(null);
  const voiceRef = useRef<Voice | null>(null);
  const playbackAnchorRef = useRef({ ctxStart: 0, timeStart: 0 });
  const rafRef = useRef<number | null>(null);
  const initialFitDoneRef = useRef(false);
  const playheadTimeRef = useRef(0);
  playheadTimeRef.current = playheadTime;
  const durationRef = useRef(0);
  durationRef.current = duration;

  // Reset al cargar un archivo nuevo + medir el contenedor.
  useEffect(() => {
    if (!fileUrl || !containerRef.current) return;

    setSelection(null);
    setPlayheadTime(0);
    setIsPlaying(false);
    voiceRef.current?.stop();
    voiceRef.current = null;
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    initialFitDoneRef.current = false;

    const el = containerRef.current;
    const ro = new ResizeObserver((entries) => {
      setContainerWidth(entries[0].contentRect.width);
    });
    ro.observe(el);
    setContainerWidth(el.clientWidth);

    return () => ro.disconnect();
  }, [fileUrl]);

  // El zoom inicial siempre calza el archivo completo en el contenedor (y ese
  // mismo valor es el piso: no tiene sentido "zoom out" más allá de ver todo).
  // Un resize de ventana ajusta el piso pero no resetea un zoom-in ya elegido.
  useEffect(() => {
    if (duration <= 0 || containerWidth <= 0) return;
    const fit = clamp(containerWidth / duration, ABSOLUTE_MIN_PX_PER_SEC, MAX_PX_PER_SEC);
    minZoomRef.current = fit;
    if (!initialFitDoneRef.current) {
      initialFitDoneRef.current = true;
      setViewport({ pxPerSecond: fit, scrollSeconds: 0 });
    } else {
      setViewport((vp) => (vp.pxPerSecond < fit ? { ...vp, pxPerSecond: fit } : vp));
    }
  }, [duration, containerWidth]);

  // Tamaño físico de los canvas (con devicePixelRatio para nitidez).
  useEffect(() => {
    if (containerWidth <= 0) return;
    const dpr = window.devicePixelRatio || 1;
    for (const ref of [peaksCanvasRef, overlayCanvasRef]) {
      const canvas = ref.current;
      if (!canvas) continue;
      canvas.width = Math.max(1, Math.round(containerWidth * dpr));
      canvas.height = Math.max(1, Math.round(CANVAS_HEIGHT * dpr));
      canvas.style.width = `${containerWidth}px`;
      canvas.style.height = `${CANVAS_HEIGHT}px`;
      const ctx = canvas.getContext('2d');
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }, [containerWidth]);

  // Dibuja la forma de onda (caro: recalcula picos). Solo cuando cambia el viewport o el buffer.
  useEffect(() => {
    const canvas = peaksCanvasRef.current;
    const buffer = audioEngine.getBuffer();
    if (!canvas || !buffer || containerWidth <= 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, containerWidth, CANVAS_HEIGHT);

    const sampleRate = buffer.sampleRate;
    const visibleSeconds = containerWidth / viewport.pxPerSecond;
    const startSample = Math.max(0, Math.floor(viewport.scrollSeconds * sampleRate));
    const endSample = Math.min(buffer.length, Math.ceil((viewport.scrollSeconds + visibleSeconds) * sampleRate));
    if (endSample <= startSample) return;

    const numPoints = Math.max(1, Math.round(containerWidth));
    const peaks = computePeaks(buffer, startSample, endSample, numPoints);

    ctx.fillStyle = '#6c8cff';
    const mid = CANVAS_HEIGHT / 2;
    for (let i = 0; i < numPoints; i++) {
      const min = peaks[i * 2];
      const max = peaks[i * 2 + 1];
      const yTop = mid - max * mid;
      const yBottom = mid - min * mid;
      ctx.fillRect(i, yTop, 1, Math.max(1, yBottom - yTop));
    }
  }, [viewport, containerWidth, fileUrl, bufferVersion]);

  // Dibuja la selección + el playhead (barato: sin recalcular picos).
  useEffect(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas || containerWidth <= 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, containerWidth, CANVAS_HEIGHT);

    const timeToPixel = (t: number) => (t - viewport.scrollSeconds) * viewport.pxPerSecond;

    if (selection) {
      const x1 = timeToPixel(selection.start);
      const x2 = timeToPixel(selection.end);
      ctx.fillStyle = 'rgba(108, 140, 255, 0.25)';
      ctx.fillRect(x1, 0, x2 - x1, CANVAS_HEIGHT);
    }

    const px = timeToPixel(playheadTime);
    if (px >= -1 && px <= containerWidth + 1) {
      ctx.strokeStyle = '#ff5555';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, CANVAS_HEIGHT);
      ctx.stroke();
    }
  }, [selection, playheadTime, viewport, containerWidth]);

  const pixelToTime = (px: number) => clamp(viewport.scrollSeconds + px / viewport.pxPerSecond, 0, duration);

  const stopPreview = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    voiceRef.current?.stop();
    voiceRef.current = null;
    setIsPlaying(false);
  };

  const startPreviewFrom = (time: number) => {
    const buffer = audioEngine.getBuffer();
    if (!buffer) return;
    voiceRef.current?.stop();
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);

    const startSample = Math.max(0, Math.min(buffer.length - 1, Math.round(time * buffer.sampleRate)));
    const voice = audioEngine.triggerPreview({ id: 'preview', startSample, endSample: buffer.length });
    if (!voice) return;

    voiceRef.current = voice;
    playbackAnchorRef.current = { ctxStart: audioEngine.currentTime, timeStart: time };
    setIsPlaying(true);

    voice.source.addEventListener('ended', () => {
      if (voiceRef.current !== voice) return;
      voiceRef.current = null;
      setIsPlaying(false);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    });

    const tick = () => {
      const elapsed = audioEngine.currentTime - playbackAnchorRef.current.ctxStart;
      setPlayheadTime(Math.min(durationRef.current, playbackAnchorRef.current.timeStart + elapsed));
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const togglePlay = () => {
    if (isPlaying) {
      stopPreview();
    } else {
      startPreviewFrom(playheadTime);
    }
  };

  // Barra espaciadora = play/stop del preview, en vez del scroll de página por
  // defecto del navegador. Usa refs (no isPlaying/playheadTime) para no tener
  // que re-suscribir el listener en cada render/tick del playhead.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return;
      e.preventDefault();
      if (voiceRef.current) {
        stopPreview();
      } else {
        startPreviewFrom(playheadTimeRef.current);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!audioEngine.getBuffer()) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const downTime = pixelToTime(e.clientX - rect.left);

    let anchorTime = downTime;
    if (selection) {
      const distStart = Math.abs(downTime - selection.start);
      const distEnd = Math.abs(downTime - selection.end);
      anchorTime = distStart <= distEnd ? selection.end : selection.start;
    }

    dragRef.current = { downClientX: e.clientX, downTime, dragging: false, anchorTime };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    if (!drag.dragging) {
      if (Math.abs(e.clientX - drag.downClientX) < DRAG_THRESHOLD_PX) return;
      drag.dragging = true;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const currentTime = pixelToTime(e.clientX - rect.left);
    setSelection({ start: Math.min(currentTime, drag.anchorTime), end: Math.max(currentTime, drag.anchorTime) });
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;

    if (!drag.dragging) {
      setSelection(null);
      if (isPlaying) {
        startPreviewFrom(drag.downTime);
      } else {
        setPlayheadTime(drag.downTime);
      }
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Rueda sola = zoom centrado en el cursor. Shift+rueda = desplazamiento horizontal.
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = container.getBoundingClientRect();
      const cursorX = e.clientX - rect.left;

      if (e.shiftKey) {
        // Con Shift, el navegador suele mover el delta a deltaX antes de que
        // lleguemos acá (convención nativa de "shift+rueda = scroll horizontal").
        const delta = e.deltaX !== 0 ? e.deltaX : e.deltaY;
        setViewport((vp) => {
          const maxScroll = Math.max(0, duration - rect.width / vp.pxPerSecond);
          return { ...vp, scrollSeconds: clamp(vp.scrollSeconds - delta / vp.pxPerSecond, 0, maxScroll) };
        });
      } else {
        setViewport((vp) => {
          const cursorTime = vp.scrollSeconds + cursorX / vp.pxPerSecond;
          const factor = e.deltaY < 0 ? WHEEL_ZOOM_FACTOR : 1 / WHEEL_ZOOM_FACTOR;
          const newPxPerSecond = clamp(vp.pxPerSecond * factor, minZoomRef.current, MAX_PX_PER_SEC);
          const maxScroll = Math.max(0, duration - rect.width / newPxPerSecond);
          return {
            pxPerSecond: newPxPerSecond,
            scrollSeconds: clamp(cursorTime - cursorX / newPxPerSecond, 0, maxScroll),
          };
        });
      }
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duration]);

  const handleCut = () => {
    if (!selection) return;
    const sampleRate = useProjectStore.getState().sampleRate;
    regionCounter += 1;
    const id = crypto.randomUUID();
    addRegion({
      id,
      name: `Región ${regionCounter}`,
      startSample: Math.round(selection.start * sampleRate),
      endSample: Math.round(selection.end * sampleRate),
    });
    setSelection(null);
  };

  if (!fileUrl) return null;

  return (
    <div className="waveform-editor">
      <div ref={containerRef} className="waveform-container">
        <canvas ref={peaksCanvasRef} className="waveform-peaks-canvas" />
        <canvas
          ref={overlayCanvasRef}
          className="waveform-overlay-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        />
      </div>
      <div className="waveform-toolbar">
        <button type="button" onClick={togglePlay}>
          {isPlaying ? 'Stop' : 'Play'}
        </button>
        <span className="waveform-toolbar-time">{playheadTime.toFixed(2)}s</span>
        {selection && (
          <span className="waveform-toolbar-selection">
            Selección: {selection.start.toFixed(2)}s – {selection.end.toFixed(2)}s
          </span>
        )}
        <button type="button" onClick={handleCut} disabled={!selection} className="waveform-cut-button">
          Cortar
        </button>
      </div>
      <p className="waveform-hint">Click: mover playhead · Arrastrar: seleccionar · Rueda: zoom · Shift+rueda: desplazar</p>
      <PitchControls />
      <RegionList />
    </div>
  );
}
